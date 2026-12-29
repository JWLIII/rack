// App state: the phone's copy of the data, sync, navigation and every action.
import { call, getConnection, type ApiError } from './api';
import { clearSent, getMeta, loadAll, outbox, queueAll, save, setMeta } from './db';
import * as clock from './clock';
import { addDays, isoDate, startOfWeek, weekKey, type WeekStart } from './dates';
import { copyWeek, dayId, DEFAULT_SETS, isWeekId, liveItems, MAX_SETS, normalName, reorder, savedToDay, uid } from './plan';
import { seedRows } from './seed';
import {
  change, TABLES, type Change, type Effort, type ExerciseRow, type PlanDayRow, type PlanItemRow, type SavedItemRow,
  type SetRow, type TableName, type Tables, type WorkoutRow
} from './types';

const NUMBERS = new Set(['updated_at', 'synced_at', 'last_sets', 'sort', 'sets', 'day', 'duration', 'set_no', 'weight', 'reps']);
const BOOLEANS = new Set(['deleted', 'custom', 'archived']);

/** The Sheet stores everything as text; turn it back into proper values. */
export function decodeRow(raw: any): any {
  const row: any = {};
  for (const [k, v] of Object.entries(raw)) {
    if (NUMBERS.has(k)) row[k] = v === '' || v === null ? null : Number(v);
    else if (BOOLEANS.has(k)) row[k] = String(v).toLowerCase() === 'true';
    else if (k === 'pauses') { try { row[k] = JSON.parse(String(v) || '[]'); } catch { row[k] = []; } }
    else if (k === 'start' || k === 'finish') row[k] = v ? String(v) : null;
    else row[k] = String(v ?? '');
  }
  return row;
}

const empty = (): Tables => ({ settings: [], exercises: [], saved: [], saved_items: [], plan_days: [], plan_items: [], workouts: [], sets: [] });

export type Tab = 'today' | 'plan' | 'summary' | 'settings';
export interface Page { key: number; view: string; props: Record<string, any> }
export type SyncState = 'idle' | 'syncing' | 'offline' | 'error' | 'unconfigured';
export type ListKind = 'day' | 'saved';
export type Line = (PlanItemRow | SavedItemRow) & { exercise: ExerciseRow };

let pageKey = 1;

export class Store {
  tables = $state.raw<Tables>(empty());
  ready = $state(false);
  failed = $state(false);
  today = $state(isoDate());
  connected = $state(!!getConnection());
  sync = $state<{ state: SyncState; pending: number; last: number; message: string }>({ state: getConnection() ? 'idle' : 'unconfigured', pending: 0, last: 0, message: '' });

  tab = $state<Tab>('today');
  stacks = $state<Record<Tab, Page[]>>({ today: [], plan: [], summary: [], settings: [] });
  sheets = $state<Page[]>([]);
  toast = $state<{ text: string; action?: { label: string; run: () => void }; key: number } | null>(null);
  /** Where the Summary screen is looking; Finish points it at the workout's day. */
  view = $state<{ span: 'day' | 'week' | 'year'; date: string }>({ span: 'day', date: isoDate() });

  private syncTimer: ReturnType<typeof setTimeout> | null = null;
  private syncing: Promise<void> | null = null;
  private again = false;

  // ---------------------------------------------------------------- startup
  async load() {
    if (!(await getMeta('seeded'))) await save(seedRows(), { queue: true, meta: ['seeded', true] });
    this.tables = await loadAll();
    this.sync.pending = (await outbox()).length;
    this.ready = true;
  }
  async init() {
    try { await this.load(); } catch { this.failed = true; return; }
    // Ask the browser not to clear our data when the phone is low on space.
    navigator.storage?.persist?.().catch(() => {});
    const wake = () => { if (document.visibilityState === 'visible') { this.today = isoDate(); this.scheduleSync(300); } };
    window.addEventListener('online', () => this.scheduleSync(200));
    document.addEventListener('visibilitychange', wake);
    setInterval(wake, 60_000);
    this.scheduleSync(300);
  }

  // ---------------------------------------------------------------- saving
  /** Every change goes through here: on screen at once, then saved on the phone, then synced. */
  async write(changes: Change[]) {
    if (!changes.length) return;
    const now = Date.now();
    const rows = changes.map((c) => {
      const old = (this.tables[c.table] as any[]).find((r) => r.id === c.row.id);
      return { table: c.table, row: { ...($state.snapshot(c.row) as any), updated_at: Math.max(now, (old?.updated_at ?? 0) + 1) } } as Change;
    });
    this.merge(rows);
    try {
      await save(rows, { queue: true });
      this.sync.pending = (await outbox()).length;
    } catch {
      this.showToast('Couldn’t save on this phone. Close Rack and open it again.');
    }
    this.scheduleSync(1500);
  }
  private merge(changes: Change[]) {
    const next: any = { ...this.tables };
    for (const t of new Set(changes.map((c) => c.table))) {
      const rows = new Map<string, any>(next[t].map((r: any) => [r.id, r]));
      for (const c of changes) if (c.table === t) rows.set(c.row.id, c.row);
      next[t] = [...rows.values()];
    }
    this.tables = next;
  }
  private del = (table: TableName, rows: any[]) => rows.map((r) => ({ table, row: { ...r, deleted: true } }) as Change);
  private restore = (changes: Change[]) => this.write(changes.map((c) => ({ ...c, row: { ...c.row, deleted: false } }) as Change));

  // ---------------------------------------------------------------- sync
  scheduleSync(delay = 1500) {
    if (this.syncTimer) clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => this.runSync(), delay);
  }
  async connect() { await queueAll(); this.connected = true; await this.runSync(); }

  async runSync(): Promise<void> {
    if (!getConnection()) { this.sync.state = 'unconfigured'; return; }
    if (this.syncing) { this.again = true; return this.syncing; }
    this.syncing = (async () => {
      this.sync.state = 'syncing';
      try {
        // Send sets in the order they were done, so the Sheet reads like a log.
        const when = (c: Change) => (c.table === 'sets' ? c.row.completed_at : '');
        const pending = (await outbox()).sort((a, b) => when(a).localeCompare(when(b)));
        const since = (await getMeta<number>('cursor')) ?? 0;
        const res = await call<{ rows: Partial<Record<TableName, any[]>>; cursor: number }>('sync', {
          since, changes: pending.map((p) => ({ table: p.table, row: p.row }))
        });
        await clearSent(pending);
        const waiting = new Set((await outbox()).map((o) => o.key));
        const accept: Change[] = [];
        for (const t of TABLES) {
          const mine = new Map((this.tables[t] as any[]).map((r) => [r.id, r]));
          for (const raw of res.rows?.[t] ?? []) {
            const got = decodeRow(raw);
            const m = mine.get(got.id);
            const row = { ...m, ...got }; // a column the Sheet doesn't have must not wipe what's on the phone
            if (!waiting.has(`${t}:${row.id}`) && (!m || row.updated_at >= m.updated_at)) accept.push({ table: t, row } as Change);
          }
        }
        this.merge(accept);
        await save(accept, { queue: false, meta: ['cursor', res.cursor] });
        Object.assign(this.sync, { pending: waiting.size, last: Date.now(), state: 'idle', message: '' });
      } catch (e) {
        const err = e as ApiError;
        this.sync.state = err.code === 'offline' || err.code === 'network' ? 'offline' : err.code === 'not_configured' ? 'unconfigured' : 'error';
        this.sync.message = err.message;
        if (this.sync.state === 'offline') this.scheduleSync(30_000);
      } finally {
        this.syncing = null;
        if (this.again) { this.again = false; this.scheduleSync(500); }
      }
    })();
    return this.syncing;
  }

  // ---------------------------------------------------------------- navigation
  push(view: string, props: Record<string, any> = {}) { this.stacks[this.tab] = [...this.stacks[this.tab], { key: pageKey++, view, props }]; }
  pop() { this.stacks[this.tab] = this.stacks[this.tab].slice(0, -1); }
  selectTab(t: Tab) { if (this.tab === t) this.stacks[t] = []; this.tab = t; }
  openSheet(view: string, props: Record<string, any> = {}) { this.sheets = [...this.sheets, { key: pageKey++, view, props }]; }
  closeSheet() { this.sheets = this.sheets.slice(0, -1); }
  showToast(text: string, action?: { label: string; run: () => void }) {
    const key = pageKey++;
    this.toast = { text, action, key };
    setTimeout(() => { if (this.toast?.key === key) this.toast = null; }, action ? 6000 : 2500);
  }
  showDay(date: string) { this.view = { span: 'day', date }; this.stacks.summary = []; this.tab = 'summary'; }

  // ---------------------------------------------------------------- settings & weeks
  get weekStart(): WeekStart { return this.tables.settings[0]?.week_start === 'sunday' ? 'sunday' : 'monday'; }
  setWeekStart(ws: WeekStart) { return this.write([change('settings', { id: 'settings', week_start: ws })]); }
  /** The key of the week `offset` weeks from now. */
  week(offset = 0) { return weekKey(addDays(startOfWeek(this.today, this.weekStart), offset * 7), this.weekStart); }

  // ---------------------------------------------------------------- exercises
  private exMap = $derived(new Map(this.tables.exercises.map((e) => [e.id, e])));
  exercise(id: string) { return this.exMap.get(id); }
  exercises = $derived(this.tables.exercises.filter((e) => !e.deleted && !e.archived).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })));
  archived = $derived(this.tables.exercises.filter((e) => !e.deleted && e.archived).sort((a, b) => a.name.localeCompare(b.name)));
  sameName(name: string, category: string, exceptId?: string) {
    const n = normalName(name);
    return this.tables.exercises.find((e) => !e.deleted && e.id !== exceptId && e.category === category && normalName(e.name) === n);
  }
  addExercise(v: { name: string; category: string; note: string }): string {
    const id = uid();
    this.write([change('exercises', { id, name: v.name.trim(), category: v.category, note: v.note.trim(), custom: true, archived: false, last_sets: null })]);
    return id;
  }
  updateExercise(id: string, v: Partial<Pick<ExerciseRow, 'name' | 'category' | 'note' | 'archived'>>) {
    const e = this.exercise(id);
    if (e) this.write([change('exercises', { ...e, ...v })]);
  }

  // ---------------------------------------------------------------- exercise lists (a planned day or a saved workout)
  private rows(kind: ListKind, owner: string): (PlanItemRow | SavedItemRow)[] {
    return kind === 'day' ? liveItems(this.tables.plan_items, (i) => i.day_id === owner) : liveItems(this.tables.saved_items, (i) => i.saved_id === owner);
  }
  private table = (kind: ListKind) => (kind === 'day' ? 'plan_items' : 'saved_items') as TableName;
  lines(kind: ListKind, owner: string): Line[] {
    return this.rows(kind, owner).flatMap((i) => { const exercise = this.exercise(i.exercise_id); return exercise ? [{ ...i, exercise }] : []; });
  }
  addToList(kind: ListKind, owner: string, exerciseIds: string[]) {
    const n = this.rows(kind, owner).at(-1)?.sort ?? 0;
    this.write([...(kind === 'day' ? this.ensureDay(owner) : []), ...exerciseIds.map((ex, i) => {
      const r = { id: uid(), exercise_id: ex, sort: n + i + 1, sets: this.exercise(ex)?.last_sets || DEFAULT_SETS };
      return kind === 'day' ? change('plan_items', { ...r, day_id: owner }) : change('saved_items', { ...r, saved_id: owner });
    })]);
  }
  /** Fewest sets a line can have: sets already completed in the current workout can't be dropped. */
  minSets(itemId: string) {
    const w = this.active;
    return Math.max(1, ...(w ? this.setsFor(w.id).filter((s) => s.item_id === itemId).map((s) => s.set_no) : []));
  }
  setCount(kind: ListKind, line: Line, n: number) {
    const sets = Math.min(MAX_SETS, Math.max(this.minSets(line.id), n));
    if (sets === line.sets) return;
    const { exercise, ...row } = line;
    const out = [{ table: this.table(kind), row: { ...row, sets } } as Change];
    if (kind === 'day') out.push(change('exercises', { ...exercise, last_sets: sets }));
    this.write(out);
  }
  moveLine(kind: ListKind, owner: string, from: number, to: number) {
    this.write(reorder(this.rows(kind, owner), from, to).map((row) => ({ table: this.table(kind), row }) as Change));
  }
  removeLine(kind: ListKind, line: Line) {
    const { exercise, ...row } = line;
    const w = this.active;
    const done = kind === 'day' && w ? this.setsFor(w.id).filter((s) => s.item_id === line.id) : [];
    const out = [...this.del(this.table(kind), [row]), ...this.del('sets', done)];
    this.write(out);
    this.showToast(`Removed ${exercise.name}${done.length ? ` and its ${done.length} completed set${done.length > 1 ? 's' : ''}` : ''}`, { label: 'Undo', run: () => this.restore(out) });
  }

  // ---------------------------------------------------------------- planned days
  day(id: string): PlanDayRow {
    const m = /^day-(.+)-(\d)$/.exec(id)!;
    return this.tables.plan_days.find((d) => d.id === id && !d.deleted) ?? { id, week: m[1], day: Number(m[2]), name: '', saved_id: '', updated_at: 0, deleted: false };
  }
  private ensureDay(id: string): Change[] { const d = this.day(id); return d.updated_at ? [] : [change('plan_days', d)]; }
  weekDays(week: string) { return [1, 2, 3, 4, 5, 6, 7].map((n) => this.day(dayId(week, n))); }
  weekEmpty(week: string) { return this.weekDays(week).every((d) => !this.rows('day', d.id).length); }
  nameDay(id: string, name: string) { const d = this.day(id); if (d.name !== name.trim()) this.write([change('plan_days', { ...d, name: name.trim() })]); }
  /** Empties a day, name included. Workouts already done stay in the history. */
  clearDay(id: string) {
    if (this.active?.day_id === id) return this.showToast('Finish this day’s workout first.');
    const d = this.day(id), items = this.del('plan_items', this.rows('day', id));
    this.write([...items, change('plan_days', { ...d, name: '', saved_id: '' })]);
    this.showToast(`Day ${d.day} cleared`, { label: 'Undo', run: () => this.write([...items.map((c) => ({ ...c, row: { ...c.row, deleted: false } }) as Change), change('plan_days', d)]) });
  }
  /** Move a whole day (positions 0 to 6) and renumber the rest. Its workouts move with it, dates unchanged. */
  moveDay(week: string, from: number, to: number) {
    const days = this.weekDays(week), order = days.slice();
    order.splice(to, 0, ...order.splice(from, 1));
    this.write(order.flatMap((old, i) => {
      const at = days[i];
      if (old.id === at.id) return [];
      return [
        change('plan_days', { ...at, name: old.name, saved_id: old.saved_id }),
        ...this.rows('day', old.id).map((r) => change('plan_items', { ...(r as PlanItemRow), day_id: at.id })),
        ...this.workouts.filter((w) => w.day_id === old.id).map((w) => change('workouts', { ...w, day_id: at.id }))
      ];
    }));
  }
  copyLastWeek(week: string) {
    if (this.weekEmpty(week)) this.write(copyWeek(this.tables.plan_days, this.tables.plan_items, addDays(week, -7), week));
  }

  // ---------------------------------------------------------------- saved workouts
  private allSaved = $derived(this.tables.saved.filter((s) => !s.deleted).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })));
  saved = $derived(this.allSaved.filter((s) => !isWeekId(s.id)));
  savedWeeks = $derived(this.allSaved.filter((s) => isWeekId(s.id)));
  savedById(id: string) { return this.allSaved.find((s) => s.id === id); }
  /** Adds a copy of a saved workout. A day that was empty takes its name and remembers where it came from. */
  useSaved(savedId: string, day: string) {
    const d = this.day(day), n = this.rows('day', day), s = this.savedById(savedId);
    if (!s) return;
    const head = n.length ? this.ensureDay(day) : [change('plan_days', { ...d, name: d.name || s.name, saved_id: savedId })];
    this.write([...head, ...savedToDay(this.tables.saved_items, savedId, day, n.at(-1)?.sort ?? 0)]);
  }
  private linesToSaved(day: string, savedId: string) {
    return this.rows('day', day).map((i, n) => change('saved_items', { id: uid(), saved_id: savedId, exercise_id: i.exercise_id, sort: n + 1, sets: i.sets }));
  }
  newSaved(name: string, fromDay?: string): string {
    const id = uid();
    this.write([change('saved', { id, name: name.trim() }), ...(fromDay ? [change('plan_days', { ...this.day(fromDay), saved_id: id }), ...this.linesToSaved(fromDay, id)] : [])]);
    return id;
  }
  updateSavedFrom(day: string) {
    const id = this.day(day).saved_id, s = this.savedById(id);
    if (!s) return;
    const old = this.del('saved_items', this.rows('saved', id)), fresh = this.linesToSaved(day, id);
    this.write([...old, ...fresh]);
    this.showToast(`Updated “${s.name}”`, { label: 'Undo', run: () => this.write([...this.del('saved_items', fresh.map((f) => f.row)), ...old.map((o) => ({ ...o, row: { ...o.row, deleted: false } }) as Change)]) });
  }
  renameSaved(id: string, name: string) { const s = this.savedById(id); if (s && name.trim() && name.trim() !== s.name) this.write([change('saved', { ...s, name: name.trim() })]); }
  deleteSaved(id: string) {
    const s = this.savedById(id);
    if (!s) return;
    const out = this.del('saved', [s]);
    this.write(out);
    this.showToast(`Deleted “${s.name}”`, { label: 'Undo', run: () => this.restore(out) });
  }

  // ---------------------------------------------------------------- saved weeks
  /** Saves a copy of a planned week. A saved week with the same name is replaced. */
  saveWeek(week: string, name: string) {
    const { plan_days, plan_items, saved } = this.tables;
    const same = this.savedWeeks.find((w) => normalName(w.name) === normalName(name));
    const id = same?.id ?? `week-${uid()}`;
    const oldDays = plan_days.filter((d) => !d.deleted && d.week === id);
    const old = same ? [...this.del('plan_items', oldDays.flatMap((d) => this.rows('day', d.id))), ...this.del('plan_days', oldDays)] : [];
    const row = change('saved', { ...saved.find((s) => s.id === id), id, name: name.trim() });
    const fresh = copyWeek(plan_days, plan_items, week, id);
    this.write([row, ...old, ...fresh]);
    this.showToast(same ? `Replaced “${name.trim()}”` : `Saved “${name.trim()}”`, { label: 'Undo', run: () => this.write([
      ...fresh.map((c) => ({ ...c, row: { ...c.row, deleted: true } }) as Change),
      ...old.map((c) => ({ ...c, row: { ...c.row, deleted: false } }) as Change),
      { ...row, row: { ...row.row, name: same?.name ?? name.trim(), deleted: !same } } as Change
    ]) });
  }
  /** Fills a week with a copy of a saved one. A week that already has exercises is only changed when `replace` is set. */
  useWeek(savedId: string, week: string, replace = false): boolean {
    if (!replace && !this.weekEmpty(week)) return false;
    const before = this.weekDays(week);
    if (before.some((d) => d.id === this.active?.day_id)) { this.showToast('Finish your current workout first.'); return false; }
    const old = this.del('plan_items', before.flatMap((d) => this.rows('day', d.id)));
    const fresh = copyWeek(this.tables.plan_days, this.tables.plan_items, savedId, week);
    const filled = new Set(fresh.map((c) => c.row.id));
    const cleared = before.filter((d) => d.updated_at && !filled.has(d.id)).map((d) => change('plan_days', { ...d, name: '', saved_id: '' }));
    this.write([...old, ...cleared, ...fresh]);
    this.showToast(`Added “${this.savedById(savedId)?.name}”`, { label: 'Undo', run: () => this.write([
      ...this.del('plan_items', fresh.filter((c) => c.table === 'plan_items').map((c) => c.row)),
      ...old.map((c) => ({ ...c, row: { ...c.row, deleted: false } }) as Change),
      ...before.map((d) => change('plan_days', d))
    ]) });
    return true;
  }

  // ---------------------------------------------------------------- workouts
  workouts = $derived(this.tables.workouts.filter((w) => !w.deleted).sort((a, b) => (a.start ?? a.date).localeCompare(b.start ?? b.date)));
  active = $derived(this.workouts.filter((w) => !w.finish).at(-1) ?? null);
  finishedFor(day: string) { return this.workouts.filter((w) => w.day_id === day && w.finish).at(-1) ?? null; }
  private setsByWorkout = $derived.by(() => {
    const m = new Map<string, SetRow[]>();
    for (const s of this.tables.sets) if (!s.deleted) m.set(s.workout_id, [...(m.get(s.workout_id) ?? []), s]);
    for (const l of m.values()) l.sort((a, b) => a.completed_at.localeCompare(b.completed_at));
    return m;
  });
  /** For each exercise, the sets of the last workout that included it, one list per time it appeared. */
  private lastTime = $derived.by(() => {
    const m = new Map<string, SetRow[][]>();
    for (const w of this.workouts) {
      if (!w.finish) continue;
      const mine = new Map<string, Map<string, SetRow[]>>();
      for (const s of this.setsFor(w.id)) {
        const items = mine.get(s.exercise_id) ?? new Map<string, SetRow[]>();
        items.set(s.item_id, [...(items.get(s.item_id) ?? []), s]);
        mine.set(s.exercise_id, items);
      }
      for (const [id, items] of mine) m.set(id, [...items.values()]);
    }
    return m;
  });
  /** `nth`: 0 unless the exercise is in the day more than once. */
  lastSets(exerciseId: string, nth = 0): SetRow[] { const l = this.lastTime.get(exerciseId); return l?.[nth] ?? l?.[0] ?? []; }
  setsFor(workoutId: string): SetRow[] { return this.setsByWorkout.get(workoutId) ?? []; }

  /** This week's first planned day without a finished workout. */
  nextDay(): string | null {
    return this.weekDays(this.week()).find((d) => this.rows('day', d.id).length && !this.finishedFor(d.id))?.id ?? null;
  }
  start(day: string) {
    const w = this.active, now = new Date();
    if (w && w.day_id !== day) return this.showToast('Finish your current workout first.');
    if (w?.start) return;
    this.write([w ? change('workouts', { ...w, start: now.toISOString() })
      : change('workouts', { id: uid(), day_id: day, date: isoDate(now), start: now.toISOString(), finish: null, pauses: [], duration: null })]);
  }
  pause() { if (this.active) this.write([change('workouts', clock.pause(this.active, new Date().toISOString()))]); }
  resume() { if (this.active) this.write([change('workouts', clock.resume(this.active, new Date().toISOString()))]); }
  finish(at = new Date().toISOString()) {
    const w = this.active;
    if (!w) return;
    this.write([change('workouts', clock.finish(w, at))]);
    this.showDay(w.date);
    this.showToast('Workout finished', { label: 'Undo', run: () => {
      if (this.active) return this.showToast('Another workout has already started.');
      this.write([change('workouts', w)]); this.tab = 'today'; this.stacks.today = [];
    } });
  }
  /** Carry on with a finished workout. The time since Finish counts as a pause, so the clock stays right. */
  reopen(w: WorkoutRow) {
    if (this.active) return this.showToast('Finish your current workout first.');
    if (!w.finish) return;
    const now = new Date().toISOString();
    const pauses = w.start ? [...w.pauses, { from: w.finish, to: now }] : w.pauses;
    this.keepGoing(w.id); // it may have begun days ago, so don't ask about a forgotten Finish right away
    this.write([change('workouts', { ...w, finish: null, duration: null, pauses })]);
    this.toast = null; this.stacks.today = []; this.tab = 'today';
  }
  /** Removes a workout and its sets from history. The plan for that day stays. */
  deleteWorkout(w: WorkoutRow) {
    const out = [...this.del('workouts', [w]), ...this.del('sets', this.setsFor(w.id))];
    this.write(out);
    this.showToast('Workout deleted', { label: 'Undo', run: () => this.restore(out) });
  }
  /** "workoutId|time" of the last "Still going" answer. */
  stillGoing = $state(localStorage.getItem('rack.stillGoing') ?? '');
  keepGoing(id: string) { this.stillGoing = `${id}|${Date.now()}`; localStorage.setItem('rack.stillGoing', this.stillGoing); }
  discard() { if (this.active && !this.setsFor(this.active.id).length) this.write(this.del('workouts', [this.active])); }

  completeSet(day: string, line: Line, setNo: number): boolean {
    let w: WorkoutRow | null = this.active;
    if (w && w.day_id !== day) { this.showToast('Finish your current workout first.'); return false; }
    const now = new Date(), out: Change[] = [];
    if (!w) {
      const c = change('workouts', { id: uid(), day_id: day, date: isoDate(now), start: null, finish: null, pauses: [], duration: null });
      out.push(c); w = c.row as WorkoutRow;
    }
    // The id is built from the workout, line and set number, so one set can only ever be one row.
    out.push(change('sets', {
      id: `${w.id}:${line.id}:${setNo}`, workout_id: w.id, item_id: line.id, exercise_id: line.exercise.id,
      exercise_name: line.exercise.name, category: line.exercise.category, set_no: setNo, completed_at: now.toISOString(), effort: '',
      weight: null, reps: null
    }));
    this.write(out);
    if ((!w.start || clock.isPaused(w)) && this.quiet !== this.quietKey(w) && !this.sheets.some((x) => x.view === 'ClockReminder')) this.openSheet('ClockReminder', { day });
    return true;
  }
  /** "Not now" stops the clock reminder until the workout is next started or paused. */
  private quiet = localStorage.getItem('rack.quietClock') ?? '';
  private quietKey = (w: WorkoutRow) => `${w.id}|${w.start ? w.pauses.length : 'new'}`;
  quietClock() { if (this.active) { this.quiet = this.quietKey(this.active); localStorage.setItem('rack.quietClock', this.quiet); } }
  /** Weight and reps as typed; anything that isn't a number counts as blank. */
  logLoad(s: SetRow, weight: string, reps: string) {
    const num = (t: string) => { const n = Number(t.trim().replace(',', '.')); return t.trim() && Number.isFinite(n) && n >= 0 ? n : null; };
    const now = this.tables.sets.find((x) => x.id === s.id && !x.deleted), r = num(reps);
    if (now) this.write([change('sets', { ...now, weight: num(weight), reps: r === null ? null : Math.round(r) })]);
  }
  rateSet(s: SetRow, effort: Effort) { this.write([change('sets', { ...s, effort })]); }
  undoSet(s: SetRow) {
    const w = this.workouts.find((x) => x.id === s.workout_id);
    const last = w && !w.start && !w.finish && this.setsFor(w.id).length === 1;
    this.write([...this.del('sets', [s]), ...(last ? this.del('workouts', [w]) : [])]);
  }
}

export const store = new Store();
