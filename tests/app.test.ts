// End-to-end through the real store, a real IndexedDB implementation and the real Apps Script code.
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Store } from '../src/lib/store.svelte';
import { closeDb } from '../src/lib/db';
import { setConnection } from '../src/lib/api';
import { exportFiles } from '../src/lib/export';
import { seedRows } from '../src/lib/seed';
import { MERGED, RENAMED } from '../src/lib/decisions';
import { STARTER_EXERCISES, STARTER_WORKOUTS } from '../src/lib/starter-data';
import { CATEGORIES, loadText } from '../src/lib/types';
import { totals } from '../src/lib/summary';
import { addDays } from '../src/lib/dates';
import { fakeGoogle, TOKEN } from './fake-google';

let g: ReturnType<typeof fakeGoogle>;
let s: Store;
let net: 'up' | 'down' | 'lose-reply';
const conn = { url: 'https://script.google.com/macros/s/x/exec', token: TOKEN };
const settle = () => vi.waitFor(() => new Promise((r) => setTimeout(r, 15)));
const reopen = async () => { await settle(); await closeDb(); const n = new Store(); n.scheduleSync = () => {}; await n.load(); return n; };

beforeEach(async () => {
  await closeDb();
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
  g = fakeGoogle(); net = 'up';
  vi.stubGlobal('fetch', vi.fn(async (_: string, o: any) => {
    if (net === 'down') throw new TypeError('offline');
    const t = g.post(o.body);
    if (net === 'lose-reply') throw new TypeError('connection lost');
    return { text: async () => t };
  }));
  s = await reopen();
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('starter data', () => {
  it('loads all 308 exercises with the right count in each category', () => {
    const want = { Cardio: 19, Legs: 35, Abs: 82, Chest: 34, Shoulders: 27, Triceps: 22, Back: 66, Biceps: 23, PT: 0 };
    const raw = seedRows({}, {}).filter((c) => c.table === 'exercises').map((c) => c.row as any);
    expect(raw).toHaveLength(308);
    expect(new Set(raw.map((r) => r.id)).size).toBe(308);
    expect(Object.fromEntries(CATEGORIES.map((c) => [c, raw.filter((r) => r.category === c).length]))).toEqual(want);
    expect(STARTER_EXERCISES.filter((e) => e[2] === 'Jump squats').map((e) => e[1])).toEqual(['Cardio', 'Legs']);
  });
  it('applies only the merges and renames that were confirmed', () => {
    const ids = new Set(STARTER_EXERCISES.map((e) => e[0]));
    for (const id of [...Object.keys(MERGED), ...Object.values(MERGED), ...Object.keys(RENAMED)]) expect(ids.has(id), id).toBe(true);
    expect(s.exercises).toHaveLength(304);
    const names = s.exercises.map((e) => e.name);
    for (const n of ['Row :45', 'Standing barbell military', 'Barbell military', 'Landmine row side grip', 'Ball plank pushup position']) expect(names).toContain(n);
    for (const n of ['Row 45', 'Weighted chin up', 'Landline row side grip']) expect(names).not.toContain(n);
  });
  it('has both saved workouts, in order, 2 sets each', () => {
    expect(s.saved.map((x) => x.name)).toEqual(['Pull 1', 'Push 1']);
    for (const w of STARTER_WORKOUTS) expect(s.lines('saved', w.id)).toHaveLength(w.items.length);
    expect(s.lines('saved', 'sw-push-1').slice(0, 2).map((l) => [l.exercise.name, l.sets])).toEqual([['Bike 30', 2], ['Hollow rock to sprinter situp', 2]]);
  });
});

const D = (n = 1) => s.weekDays(s.week())[n - 1].id;

describe('planning', () => {
  it('editing a day leaves the saved workout alone until "Update saved workout"', () => {
    s.useSaved('sw-push-1', D());
    s.useSaved('sw-push-1', D(3));
    s.setCount('day', s.lines('day', D())[0], 5);
    s.removeLine('day', s.lines('day', D())[1]);
    expect(s.lines('saved', 'sw-push-1').map((l) => l.sets)).toEqual(Array(12).fill(2));
    expect(s.lines('day', D(3))).toHaveLength(12);
    s.updateSavedFrom(D());
    expect(s.lines('saved', 'sw-push-1').map((l) => l.sets)).toEqual([5, ...Array(10).fill(2)]);
    expect(s.lines('day', D(3))).toHaveLength(12);
    s.toast!.action!.run();
    expect(s.lines('saved', 'sw-push-1')).toHaveLength(12);
  });
  it('starts new exercises at 2 sets, then remembers the last number', () => {
    const ex = 'ex-back-facepull';
    s.addToList('day', D(), [ex]);
    expect(s.lines('day', D())[0].sets).toBe(2);
    s.setCount('day', s.lines('day', D())[0], 4);
    s.addToList('day', D(2), [ex]);
    expect(s.lines('day', D(2))[0].sets).toBe(4);
  });
  it('copying last week never copies completed sets', () => {
    const last = s.week(-1), d = s.weekDays(last)[0].id;
    s.useSaved('sw-pull-1', d);
    s.completeSet(d, s.lines('day', d)[0], 1); s.finish();
    s.copyLastWeek(s.week());
    expect(s.lines('day', D())).toHaveLength(11);
    expect(s.finishedFor(D())).toBeNull();
    expect(s.day(D()).name).toBe('Pull 1');
    s.copyLastWeek(s.week());
    expect(s.lines('day', D())).toHaveLength(11);
  });
  it('clears a whole day with Undo, keeping history and the saved workout', () => {
    s.useSaved('sw-push-1', D()); s.useSaved('sw-pull-1', D(2)); s.start(D()); s.completeSet(D(), s.lines('day', D())[0], 1);
    s.clearDay(D()); // not while its workout is running
    expect(s.lines('day', D())).toHaveLength(12);
    s.finish(); s.clearDay(D());
    expect([s.lines('day', D()).length, s.day(D()).name, s.lines('day', D(2)).length, s.lines('saved', 'sw-push-1').length]).toEqual([0, '', 11, 12]);
    expect(totals(s.tables.sets, s.tables.workouts, s.today, s.today).total).toBe(1);
    s.toast!.action!.run();
    expect([s.lines('day', D()).length, s.day(D()).name, s.savedById(s.day(D()).saved_id)?.name]).toEqual([12, 'Push 1', 'Push 1']);
  });
  it('reorders days; exercises, names and finished workouts move together', () => {
    s.useSaved('sw-push-1', D(1)); s.useSaved('sw-pull-1', D(3)); s.nameDay(D(4), 'Easy');
    s.start(D(1)); s.completeSet(D(1), s.lines('day', D(1))[0], 1); s.finish();
    const look = () => [1, 2, 3, 4, 5, 6, 7].map((n) => `${s.day(D(n)).name || '-'}${s.lines('day', D(n)).length}${s.finishedFor(D(n)) ? '*' : ''}`).join(' ');
    const before = look(), order = s.lines('day', D(1)).map((l) => l.id), date = s.workouts[0].date;
    expect(before).toBe('Push 112* -0 Pull 111 Easy0 -0 -0 -0');
    s.moveDay(s.week(), 0, 3);
    expect(look()).toBe('-0 Pull 111 Easy0 Push 112* -0 -0 -0');
    expect(s.lines('day', D(4)).map((l) => l.id)).toEqual(order);
    expect([s.workouts[0].date, s.setsFor(s.workouts[0].id).length, s.nextDay()]).toEqual([date, 1, D(2)]);
    s.moveDay(s.week(), 3, 0);
    expect(look()).toBe(before);
  });
  it('a workout in progress carries on when its day moves', () => {
    s.useSaved('sw-push-1', D(1)); s.start(D(1)); s.completeSet(D(1), s.lines('day', D(1))[0], 1);
    s.moveDay(s.week(), 0, 6);
    expect(s.active!.day_id).toBe(D(7));
    expect(s.completeSet(D(7), s.lines('day', D(7))[0], 2)).toBe(true);
    expect(s.setsFor(s.active!.id)).toHaveLength(2);
  });
  it('a saved week can replace a planned one, with Undo, keeping history', () => {
    const next = s.week(1), nd = (n: number) => s.weekDays(next)[n - 1].id;
    const look = () => s.weekDays(next).map((d) => `${d.name || '-'}${s.lines('day', d.id).length}`).join(' ');
    s.useSaved('sw-push-1', D()); s.saveWeek(s.week(), 'Week A');
    const id = s.savedWeeks[0].id;
    s.useSaved('sw-pull-1', nd(1)); s.useSaved('sw-pull-1', nd(4)); s.nameDay(nd(4), 'Legs');
    s.start(nd(4)); s.completeSet(nd(4), s.lines('day', nd(4))[0], 1);
    const before = look();
    expect(s.useWeek(id, next, true)).toBe(false); // a workout is running in that week
    s.finish();
    expect(s.useWeek(id, next)).toBe(false); // never replaces unless told to
    expect(look()).toBe(before);
    expect(s.useWeek(id, next, true)).toBe(true);
    expect(look()).toBe('Push 112 -0 -0 -0 -0 -0 -0');
    expect(totals(s.tables.sets, s.tables.workouts, s.today, s.today).total).toBe(1);
    s.toast!.action!.run();
    expect(look()).toBe(before);
  });
  it('saves a week by name and reuses it any time, as separate copies', () => {
    s.useSaved('sw-push-1', D()); s.useSaved('sw-pull-1', D(3)); s.setCount('day', s.lines('day', D())[0], 5);
    s.start(D()); s.completeSet(D(), s.lines('day', D())[0], 1); s.finish();
    s.saveWeek(s.week(), 'Week A');
    const id = s.savedWeeks[0].id, later = s.week(5), day = (w: string, n: number) => s.weekDays(w)[n - 1].id;
    expect([s.savedWeeks.length, s.saved.length]).toEqual([1, 2]);
    s.useWeek(id, later);
    expect(s.weekDays(later).map((d) => [d.name, s.lines('day', d.id).length])).toEqual([['Push 1', 12], ['', 0], ['Pull 1', 11], ['', 0], ['', 0], ['', 0], ['', 0]]);
    expect(s.lines('day', day(later, 1))[0].sets).toBe(5);
    expect(s.finishedFor(day(later, 1))).toBeNull();
    // changing either planned week leaves the saved one alone
    s.removeLine('day', s.lines('day', day(later, 1))[0]); s.removeLine('day', s.lines('day', D())[1]);
    expect(s.lines('day', day(id, 1))).toHaveLength(12);
    s.useWeek(id, later); // not empty: nothing is added twice
    expect(s.lines('day', day(later, 1))).toHaveLength(11);
    const files = Object.fromEntries(exportFiles(s.tables, 'monday').map((f) => [f.name, f.text]));
    expect(files['rack-saved-weeks.csv'].trim().split('\r\n')).toHaveLength(24);
    expect(files['rack-plans.csv']).not.toContain('week-');
    expect(files['rack-plans.csv']).not.toContain('NaN');
  });
  it('saving under the same name replaces the week, and Undo restores it', () => {
    s.useSaved('sw-push-1', D()); s.useSaved('sw-pull-1', D(3)); s.saveWeek(s.week(), 'Week A');
    const id = s.savedWeeks[0].id, sizes = () => s.weekDays(id).map((d) => s.lines('day', d.id).length).join();
    const next = s.week(1); s.useSaved('sw-pull-1', s.weekDays(next)[1].id);
    s.saveWeek(next, ' week a');
    expect([s.savedWeeks.length, sizes()]).toEqual([1, '0,11,0,0,0,0,0']);
    s.toast!.action!.run();
    expect([s.savedWeeks[0].name, sizes()]).toEqual(['Week A', '12,0,11,0,0,0,0']);
    s.renameSaved(id, 'Base'); expect(s.savedWeeks[0].name).toBe('Base');
    s.deleteSaved(id); expect(s.savedWeeks).toHaveLength(0);
    s.toast!.action!.run(); expect(sizes()).toBe('12,0,11,0,0,0,0');
  });
  it('switching the week start keeps the plan', () => {
    s.today = '2026-12-30';
    s.useSaved('sw-pull-1', D(2));
    s.setWeekStart('sunday');
    expect(s.lines('day', D(2))).toHaveLength(11);
  });
  it('remove and undo', () => {
    s.useSaved('sw-pull-1', D());
    const before = s.lines('day', D()).map((l) => l.id);
    s.removeLine('day', s.lines('day', D())[3]);
    expect(s.lines('day', D())).toHaveLength(10);
    s.toast!.action!.run();
    expect(s.lines('day', D()).map((l) => l.id)).toEqual(before);
  });
});

describe('workouts', () => {
  it('survives the app closing mid-workout, and finishing leaves undone sets undone', async () => {
    s.useSaved('sw-push-1', D()); s.start(D());
    const l = s.lines('day', D())[0];
    s.completeSet(D(), l, 1); s.completeSet(D(), l, 1); s.completeSet(D(), l, 2);
    s.rateSet(s.setsFor(s.active!.id)[0], 'hard');
    s = await reopen();
    expect(s.setsFor(s.active!.id).map((x) => x.effort).sort()).toEqual(['', 'hard']);
    expect(s.active!.start).toBeTruthy();
    s.finish();
    expect(s.active).toBeNull();
    expect(totals(s.tables.sets, s.tables.workouts, s.today, s.today).total).toBe(2);
    expect(s.nextDay()).toBeNull();
  });
  it('reopening a finished workout brings its sets back, and the time away does not count', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 5, 10, 9)); s.today = '2026-06-10';
    s.useSaved('sw-push-1', D()); const d = D(); s.start(d);
    vi.setSystemTime(new Date(2026, 5, 10, 9, 30)); s.completeSet(d, s.lines('day', d)[0], 1); s.finish();
    vi.setSystemTime(new Date(2026, 5, 12, 18)); s.reopen(s.workouts[0]);
    expect(s.active).toMatchObject({ finish: null, duration: null, date: '2026-06-10' });
    expect(s.stillGoing.startsWith(s.active!.id)).toBe(true);
    s.completeSet(d, s.lines('day', d)[0], 2);
    vi.setSystemTime(new Date(2026, 5, 12, 18, 10)); s.finish();
    expect(s.workouts).toHaveLength(1);
    expect(s.workouts[0].duration).toBe(40 * 60);
    expect(totals(s.tables.sets, s.tables.workouts, '2026-06-10', '2026-06-10').total).toBe(2);
  });
  it('will not reopen while another workout is active', () => {
    s.useSaved('sw-push-1', D()); s.useSaved('sw-pull-1', D(2));
    s.start(D()); s.completeSet(D(), s.lines('day', D())[0], 1); s.finish();
    s.start(D(2)); s.reopen(s.finishedFor(D())!);
    expect(s.active!.day_id).toBe(D(2));
    expect(s.finishedFor(D())).toBeTruthy();
  });
  it('deleting a workout clears its totals and frees the day; Undo brings it back', () => {
    s.useSaved('sw-push-1', D()); s.start(D()); s.completeSet(D(), s.lines('day', D())[0], 1); s.finish();
    const total = () => totals(s.tables.sets, s.tables.workouts, s.today, s.today).total;
    s.deleteWorkout(s.workouts[0]);
    expect([total(), s.finishedFor(D()), s.nextDay(), s.lines('day', D()).length]).toEqual([0, null, D(), 12]);
    s.toast!.action!.run();
    expect([total(), !!s.finishedFor(D())]).toEqual([1, true]);
  });
  it('allows only one active workout', () => {
    s.useSaved('sw-push-1', D()); s.useSaved('sw-pull-1', D(2));
    s.start(D()); s.start(D(2));
    expect(s.completeSet(D(2), s.lines('day', D(2))[0], 1)).toBe(false);
    expect(s.workouts).toHaveLength(1);
  });
  it('keeps a set checked before Start, and undoing it leaves nothing behind', () => {
    s.useSaved('sw-push-1', D());
    s.completeSet(D(), s.lines('day', D())[0], 1);
    expect(s.active!.start).toBeNull();
    s.undoSet(s.setsFor(s.active!.id)[0]);
    expect(s.active).toBeNull();
    s.completeSet(D(), s.lines('day', D())[0], 1);
    expect(s.sheets.map((x) => x.view)).toEqual(['ClockReminder']); s.start(D());
    expect(s.active!.start).toBeTruthy();
    expect(s.setsFor(s.active!.id)).toHaveLength(1);
  });
  it('a workout past midnight belongs to the day it started', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 31, 23, 40));
    s.today = '2026-12-31'; s.useSaved('sw-push-1', D()); const d = D(); s.start(d);
    vi.setSystemTime(new Date(2027, 0, 1, 0, 30)); s.today = '2027-01-01';
    s.completeSet(d, s.lines('day', d)[0], 1); s.finish();
    expect(s.workouts[0]).toMatchObject({ date: '2026-12-31', duration: 3000 });
    expect(totals(s.tables.sets, s.tables.workouts, '2026-01-01', '2026-12-31').total).toBe(1);
    expect(totals(s.tables.sets, s.tables.workouts, '2027-01-01', '2027-12-31').total).toBe(0);
  });
  it('renaming or moving an exercise never changes history; PT works like the rest', () => {
    const id = s.addExercise({ name: 'Ankle circles', category: 'PT', note: '' });
    expect(s.sameName(' ankle  CIRCLES', 'PT')?.id).toBe(id);
    s.addToList('day', D(), [id]); s.start(D());
    s.completeSet(D(), s.lines('day', D())[0], 1); s.finish();
    s.updateExercise(id, { name: 'Other', category: 'Legs', archived: true });
    const t = totals(s.tables.sets, s.tables.workouts, s.today, s.today);
    expect(t.categories.find((c) => c.category === 'PT')!.total).toBe(1);
    expect(s.tables.sets[0].exercise_name).toBe('Ankle circles');
    expect(s.exercises.some((e) => e.id === id)).toBe(false);
    const h = exportFiles(s.tables, 'monday')[0].text;
    expect(h).toContain('Ankle circles,PT,1,Not rated');
  });
});

describe('sync', () => {
  beforeEach(async () => { setConnection(conn); });
  it('a whole workout done offline reaches the Sheet, and a lost reply never duplicates a set', async () => {
    net = 'down';
    s.useSaved('sw-push-1', D()); s.start(D());
    for (const l of s.lines('day', D())) for (const n of [1, 2]) s.completeSet(D(), l, n);
    s.rateSet(s.setsFor(s.active!.id)[0], 'max'); s.finish();
    await settle(); await s.runSync();
    expect(s.sync.state).toBe('offline');
    expect(g.rows('Set_Log')).toHaveLength(0);
    s = await reopen();
    net = 'lose-reply'; await s.runSync(); await s.runSync();
    expect(s.sync.pending).toBeGreaterThan(0);
    net = 'up'; await s.runSync();
    expect(s.sync).toMatchObject({ state: 'idle', pending: 0 });
    const log = g.rows('Set_Log');
    expect(log).toHaveLength(24);
    expect(new Set(log.map((r) => r.id)).size).toBe(24);
    expect(log.filter((r) => r.effort === 'max')).toHaveLength(1);
    expect(log.map((r) => r.completed_at)).toEqual(log.map((r) => r.completed_at).sort());
    expect(log.filter((r) => r.exercise_name === 'Bike 30' && r.category === 'Cardio')).toHaveLength(2);
    expect(g.rows('Workouts')).toHaveLength(1);
    expect(g.rows('Exercises').filter((r) => r.deleted !== 'TRUE').length).toBe(s.exercises.length);
  });
  it('a new or reinstalled phone gets everything back, and starter data never overwrites edits', async () => {
    s.useSaved('sw-push-1', D()); s.setWeekStart('sunday'); s.updateExercise('ex-back-facepull', { name: 'Face pull' });
    s.useSaved('sw-push-1', D(4)); const d = D(4); s.start(d); s.pause(); s.completeSet(d, s.lines('day', d)[0], 1);
    await settle(); await s.runSync();
    const before = s;
    await closeDb(); globalThis.indexedDB = new IDBFactory();
    s = await reopen(); await s.connect();
    expect(s.weekStart).toBe('sunday');
    expect(s.exercise('ex-back-facepull')!.name).toBe('Face pull');
    expect(s.active).toMatchObject({ id: before.active!.id, start: before.active!.start, pauses: before.active!.pauses });
    expect(s.lines('day', d).map((l) => [l.id, l.sets])).toEqual(before.lines('day', d).map((l) => [l.id, l.sets]));
    expect(s.exercises.length).toBe(before.exercises.length);
  });
  it('saved weeks sync with the existing Google script and come back on a new phone', async () => {
    s.useSaved('sw-push-1', D(2)); s.saveWeek(s.week(), 'Week A');
    await settle(); await s.runSync();
    await closeDb(); globalThis.indexedDB = new IDBFactory();
    s = await reopen(); await s.connect();
    expect(s.savedWeeks.map((w) => w.name)).toEqual(['Week A']);
    s.useWeek(s.savedWeeks[0].id, s.week(2));
    expect(s.lines('day', s.weekDays(s.week(2))[1].id)).toHaveLength(12);
  });
  it('weight and reps sync, survive on a new phone and are exported', async () => {
    s.useSaved('sw-push-1', D()); s.start(D()); const l = s.lines('day', D())[2];
    s.completeSet(D(), l, 1); s.completeSet(D(), l, 2);
    const set = () => s.setsFor(s.workouts[0].id)[0];
    s.logLoad(set(), '52,5', '10'); s.rateSet(set(), 'hard'); s.finish();
    await settle(); await s.runSync();
    expect(g.rows('Set_Log').map((r) => [r.weight, r.reps])).toEqual([['52.5', '10'], ['', '']]);
    await closeDb(); globalThis.indexedDB = new IDBFactory();
    s = await reopen(); await s.connect();
    expect(set()).toMatchObject({ weight: 52.5, reps: 10, effort: 'hard' });
    expect(exportFiles(s.tables, 'monday')[0].text).toContain('Hard,52.5,10,');
  });
  it('a Sheet made before weight and reps works, and only needs the two headings', async () => {
    s.useSaved('sw-push-1', D()); await settle(); await s.runSync();
    s.start(D()); s.completeSet(D(), s.lines('day', D())[0], 1); await settle(); await s.runSync();
    const sheet = g.sheets.get('Set_Log')!, cut = sheet.cells[0].indexOf('weight');
    sheet.cells.forEach((r) => r.splice(cut, 2));
    const set = () => s.setsFor(s.active!.id)[0];
    s.logLoad(set(), '40', '8'); await settle(); await s.runSync();
    expect(set()).toMatchObject({ weight: 40, reps: 8 }); // still on the phone
    sheet.cells[0].push('weight', 'reps');
    s.logLoad(set(), '45', '8'); await settle(); await s.runSync();
    expect(g.rows('Set_Log')[0]).toMatchObject({ weight: '45', reps: '8', deleted: 'FALSE' });
    expect(set()).toMatchObject({ weight: 45, reps: 8 });
  });
  it('shows the last finished workout of an exercise, not the current one', () => {
    s.useSaved('sw-push-1', D()); s.useSaved('sw-push-1', D(3));
    const l = s.lines('day', D())[0], id = l.exercise.id;
    s.start(D()); s.completeSet(D(), l, 1); s.logLoad(s.setsFor(s.active!.id)[0], '50', 'abc');
    expect(s.lastSets(id)).toEqual([]);
    s.finish();
    s.start(D(3)); s.completeSet(D(3), s.lines('day', D(3))[0], 1); s.logLoad(s.setsFor(s.active!.id)[0], '60', '5');
    expect(s.lastSets(id).map(loadText)).toEqual(['50 lb']);
    s.finish(); expect(s.lastSets(id).map(loadText)).toEqual(['60 × 5']);
    s.deleteWorkout(s.finishedFor(D(3))!); expect(s.lastSets(id).map(loadText)).toEqual(['50 lb']);
  });
  it('reminds you when the clock is not running, until you say not now', () => {
    s.useSaved('sw-push-1', D()); const l = s.lines('day', D())[0], n = () => s.sheets.length;
    s.completeSet(D(), l, 1); expect(s.sheets.map((x) => x.view)).toEqual(['ClockReminder']);
    s.closeSheet(); s.completeSet(D(), l, 2); expect(n()).toBe(1); // only swiped away: ask again
    s.quietClock(); s.closeSheet(); s.completeSet(D(), s.lines('day', D())[1], 1); expect(n()).toBe(0);
    s.start(D()); s.completeSet(D(), s.lines('day', D())[1], 2); expect(n()).toBe(0);
    s.pause(); s.completeSet(D(), s.lines('day', D())[2], 1); expect(n()).toBe(1);
    expect(s.setsFor(s.active!.id)).toHaveLength(5);
  });
  it('undoing a set after it synced removes it from totals everywhere', async () => {
    s.useSaved('sw-push-1', D()); s.start(D()); s.completeSet(D(), s.lines('day', D())[0], 1);
    await settle(); await s.runSync();
    s.undoSet(s.setsFor(s.active!.id)[0]);
    await settle(); await s.runSync();
    expect(g.rows('Set_Log').map((r) => r.deleted)).toEqual(['TRUE']);
    expect(s.setsFor(s.active!.id)).toHaveLength(0);
  });
  it('rejects a wrong token, writes under a lock, and grows past 1,000 rows', () => {
    expect(JSON.parse(g.post(JSON.stringify({ token: 'nope', action: 'sync', changes: [] })))).toMatchObject({ ok: false, error: 'unauthorized' });
    const changes = Array.from({ length: 2500 }, (_, i) => ({ table: 'sets', row: { id: `s${i}`, exercise_name: i ? 'Row 2:00/500m' : '=1+1', updated_at: 5 } }));
    for (let i = 0; i < 2; i++) expect(JSON.parse(g.post(JSON.stringify({ token: TOKEN, action: 'sync', changes }))).ok).toBe(true);
    expect(g.rows('Set_Log')).toHaveLength(2500);
    expect(g.rows('Set_Log')[0].exercise_name).toBe('=1+1');
    expect(g.locks).toBe(2);
  });
  it('keeps its own storage names, apart from Plate', async () => {
    localStorage.setItem('plate.connection', 'plate'); localStorage.setItem('plate.profile', 'p');
    setConnection(null); setConnection(conn);
    expect(localStorage.getItem('plate.connection')).toBe('plate');
    expect((await indexedDB.databases()).map((d) => d.name)).toEqual(['rack']);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});
