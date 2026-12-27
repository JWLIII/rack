// Planning helpers that work on plain rows, so they are easy to test.
import { change, type Change, type PlanDayRow, type PlanItemRow, type SavedItemRow } from './types';

export const uid = () => crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
export const dayId = (week: string, day: number) => `day-${week}-${day}`;
/**
 * A saved week is a row in `saved` whose id starts with "week-". Its days are ordinary plan_days and
 * plan_items filed under that id instead of a Monday, so it needs no extra tab in the Sheet.
 */
export const isWeekId = (id: string) => id.startsWith('week-');
export const DEFAULT_SETS = 2;
export const MAX_SETS = 20;

const bySort = (a: { sort: number }, b: { sort: number }) => a.sort - b.sort;
export const liveItems = <T extends { sort: number; deleted: boolean }>(rows: T[], pick: (r: T) => boolean) =>
  rows.filter((r) => !r.deleted && pick(r)).sort(bySort);

/** Copies exercises, order, set counts and day names. Completed sets and effort live elsewhere and are never copied. */
export function copyWeek(days: PlanDayRow[], items: PlanItemRow[], from: string, to: string): Change[] {
  const out: Change[] = [];
  for (const d of days.filter((x) => !x.deleted && x.week === from)) {
    const id = dayId(to, d.day);
    out.push(change('plan_days', { id, week: to, day: d.day, name: d.name, saved_id: d.saved_id }));
    liveItems(items, (i) => i.day_id === d.id).forEach((i, n) =>
      out.push(change('plan_items', { id: uid(), day_id: id, exercise_id: i.exercise_id, sort: n + 1, sets: i.sets })));
  }
  return out;
}

/** Fresh copies of a saved workout's lines, placed after `after` existing exercises. */
export function savedToDay(saved: SavedItemRow[], savedId: string, day: string, after = 0): Change[] {
  return liveItems(saved, (i) => i.saved_id === savedId).map((i, n) =>
    change('plan_items', { id: uid(), day_id: day, exercise_id: i.exercise_id, sort: after + n + 1, sets: i.sets }));
}

/** Move one entry and renumber; returns only the rows whose position changed. */
export function reorder<T extends { sort: number }>(rows: T[], from: number, to: number): T[] {
  const next = rows.slice();
  const [m] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(to, next.length)), 0, m);
  return next.map((r, i) => (r.sort === i + 1 ? null : { ...r, sort: i + 1 })).filter((r) => r !== null) as T[];
}

export const normalName = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
