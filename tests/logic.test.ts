import { describe, expect, it } from 'vitest';
import { clockText, durationText, elapsedMs, finish, isPaused, maybeForgotten, pause, resume } from '../src/lib/clock';
import { addDays, isoDate, startOfWeek, weekFromKey, weekKey } from '../src/lib/dates';
import { byMonth, totals } from '../src/lib/summary';
import { copyWeek, dayId, reorder } from '../src/lib/plan';
import type { PlanDayRow, PlanItemRow, SetRow, WorkoutRow } from '../src/lib/types';

const MIN = 60_000;
const at = (h: number, m = 0, d = 10) => new Date(2026, 5, d, h, m).toISOString();
const ms = (s: string) => Date.parse(s);
const w0 = { start: at(9), finish: null, pauses: [], duration: null } as any;

describe('clock', () => {
  it('counts from the saved start, however long the app was closed', () => {
    expect(elapsedMs(w0, ms(at(9, 45)))).toBe(45 * MIN);
    // closed and reopened: the row is read back from storage as plain data
    expect(elapsedMs(JSON.parse(JSON.stringify(w0)), ms(at(10, 30)))).toBe(90 * MIN);
  });
  it('stops while paused and continues after resume', () => {
    let w = pause(w0, at(9, 10));
    expect(isPaused(w)).toBe(true);
    expect(elapsedMs(w, ms(at(9, 50)))).toBe(10 * MIN);
    w = resume(w, at(9, 30));
    expect(isPaused(w)).toBe(false);
    expect(elapsedMs(w, ms(at(9, 40)))).toBe(20 * MIN);
    w = resume(pause(w, at(9, 40)), at(9, 45));
    expect(finish(w, at(10)).duration).toBe(35 * 60);
  });
  it('ignores a second pause, and finishing while paused ends at the pause', () => {
    const p = pause(w0, at(9, 10));
    expect(pause(p, at(9, 20))).toBe(p);
    const f = finish(p, at(9, 30));
    expect(f.duration).toBe(600);
    expect(f.pauses.every((x: any) => x.to)).toBe(true);
  });
  it('runs past midnight', () => {
    const w = { ...w0, start: at(23, 30) };
    expect(finish(w, at(0, 20, 11)).duration).toBe(50 * 60);
  });
  it('correcting the end time trims pauses that came later', () => {
    const w = resume(pause(w0, at(9, 30)), at(12));
    expect(finish(w, at(9, 20))).toMatchObject({ duration: 1200, pauses: [] });
  });
  it('a workout whose clock never ran has no duration', () => expect(finish({ ...w0, start: null }, at(10)).duration).toBeNull());
  it('asks about Finish only after 4 hours, and waits again after "Still going"', () => {
    expect(maybeForgotten(w0, null, ms(at(13)))).toBe(false);
    expect(maybeForgotten(w0, null, ms(at(13, 1)))).toBe(true);
    expect(maybeForgotten(w0, null, ms(at(14)), ms(at(13, 1)))).toBe(false);
    expect(maybeForgotten({ ...w0, start: null }, at(9), ms(at(14)))).toBe(true);
  });
  it('formats', () => { expect(clockText(65_000)).toBe('1:05'); expect(clockText(3_725_000)).toBe('1:02:05'); expect(durationText(3900)).toBe('1 hr 5 min'); });
});

describe('weeks', () => {
  it('starts on Monday or Sunday', () => {
    expect(startOfWeek('2026-12-27', 'monday')).toBe('2026-12-21'); // a Sunday
    expect(startOfWeek('2026-12-27', 'sunday')).toBe('2026-12-27');
    expect(startOfWeek('2027-01-01', 'monday')).toBe('2026-12-28');
  });
  it('switching the week start never loses a plan', () => {
    const key = weekKey('2026-12-28', 'monday');
    expect(weekFromKey(key, 'sunday')).toBe('2026-12-27');
    expect(weekKey(weekFromKey(key, 'sunday'), 'sunday')).toBe(key);
  });
  it('steps cleanly over daylight saving changes', () => { expect(addDays('2026-03-07', 7)).toBe('2026-03-14'); expect(addDays('2026-10-31', 2)).toBe('2026-11-02'); });
});

const wk = (id: string, date: string, x = {}): WorkoutRow => ({ id, day_id: 'd', date, start: null, finish: null, pauses: [], duration: null, updated_at: 1, deleted: false, ...x });
let n = 0;
const set = (workout_id: string, category: string, effort: any = '', x = {}): SetRow => ({
  id: `s${n++}`, workout_id, item_id: 'i', exercise_id: 'e', exercise_name: 'E', category, set_no: 1, completed_at: '', effort, updated_at: 1, deleted: false, ...x
});

describe('totals', () => {
  const ws = [wk('a', '2026-12-28'), wk('b', '2026-12-31'), wk('c', '2027-01-02'), wk('gone', '2026-12-29', { deleted: true })];
  const ss = [set('a', 'Back', 'easy'), set('a', 'Back', 'max'), set('a', 'PT'), set('b', 'Legs', 'hard'), set('c', 'Back', 'medium'), set('gone', 'Abs'), set('a', 'Abs', '', { deleted: true })];
  const cat = (t: any, c: string) => t.categories.find((x: any) => x.category === c);
  it('day: completed sets only, split by effort, including PT', () => {
    const t = totals(ss, ws, '2026-12-28', '2026-12-28');
    expect(t.total).toBe(3);
    expect(cat(t, 'Back')).toMatchObject({ total: 2, counts: { easy: 1, max: 1, medium: 0, hard: 0, '': 0 } });
    expect(cat(t, 'PT').counts['']).toBe(1);
    expect(cat(t, 'Abs').total).toBe(0);
  });
  it('a week across New Year is whole; each year counts only its own dates', () => {
    const s = startOfWeek('2027-01-01', 'monday');
    expect(totals(ss, ws, s, addDays(s, 6)).total).toBe(5);
    const y26 = totals(ss, ws, '2026-01-01', '2026-12-31'), y27 = totals(ss, ws, '2027-01-01', '2027-12-31');
    expect([y26.total, y27.total]).toEqual([4, 1]);
    expect(byMonth(y26)[11]).toBe(4);
    expect(byMonth(y27)[0]).toBe(1);
  });
  it('the week-start setting changes which week a Sunday belongs to', () => {
    const w = [wk('sun', '2026-12-27')], s = [set('sun', 'Back')];
    const inWeek = (ws: 'monday' | 'sunday') => { const a = startOfWeek('2026-12-30', ws); return totals(s, w, a, addDays(a, 6)).total; };
    expect([inWeek('monday'), inWeek('sunday')]).toEqual([0, 1]);
  });
  it('uses the local calendar day', () => expect(isoDate(new Date(2026, 5, 10, 23, 59))).toBe('2026-06-10'));
});

describe('planning', () => {
  const b = { updated_at: 5, deleted: false };
  const days: PlanDayRow[] = [{ id: dayId('2026-12-21', 1), week: '2026-12-21', day: 1, name: 'Push', saved_id: 's', ...b }];
  const it_ = (id: string, sort: number, sets: number, x = {}): PlanItemRow => ({ id, day_id: days[0].id, exercise_id: `ex${id}`, sort, sets, ...b, ...x });
  it('copies exercises, order and set counts into new rows', () => {
    const out = copyWeek(days, [it_('2', 2, 4), it_('1', 1, 3), it_('x', 3, 1, { deleted: true })], '2026-12-21', '2026-12-28');
    expect(out.map((c) => c.table)).toEqual(['plan_days', 'plan_items', 'plan_items']);
    expect(out.slice(1).map((c: any) => [c.row.exercise_id, c.row.sort, c.row.sets, c.row.day_id])).toEqual([['ex1', 1, 3, dayId('2026-12-28', 1)], ['ex2', 2, 4, dayId('2026-12-28', 1)]]);
    expect(out.slice(1).some((c) => ['1', '2'].includes(c.row.id))).toBe(false);
  });
  it('reorders in both directions', () => {
    const r = ['a', 'b', 'c', 'd'].map((id, i) => ({ id, sort: i + 1 }));
    const order = (f: number, t: number) => { const ch = new Map(reorder(r, f, t).map((x) => [x.id, x.sort])); return r.map((x) => ({ id: x.id, sort: ch.get(x.id) ?? x.sort })).sort((p, q) => p.sort - q.sort).map((x) => x.id).join(''); };
    expect([order(0, 2), order(3, 0), order(1, 1)]).toEqual(['bcad', 'dabc', 'abcd']);
  });
});
