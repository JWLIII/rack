// Totals for the Summary screen. Only completed sets are counted, on the date their workout started.
import { CATEGORIES, EFFORT_KEYS, type Effort, type SetRow, type WorkoutRow } from './types';

export type Counts = Record<Effort, number>;
export interface CategoryTotal { category: string; total: number; counts: Counts }
export interface Totals { total: number; categories: CategoryTotal[]; byDate: Map<string, number> }

const zero = (): Counts => ({ easy: 0, medium: 0, hard: 0, max: 0, '': 0 });

export function totals(sets: SetRow[], workouts: WorkoutRow[], from: string, to: string): Totals {
  const dates = new Map<string, string>();
  for (const w of workouts) if (!w.deleted && w.date >= from && w.date <= to) dates.set(w.id, w.date);
  const cats = new Map<string, CategoryTotal>(CATEGORIES.map((c) => [c, { category: c, total: 0, counts: zero() }]));
  const byDate = new Map<string, number>();
  let total = 0;
  for (const s of sets) {
    const date = dates.get(s.workout_id);
    if (s.deleted || !date) continue;
    let c = cats.get(s.category);
    if (!c) cats.set(s.category, (c = { category: s.category, total: 0, counts: zero() }));
    c.total++;
    c.counts[(EFFORT_KEYS as readonly string[]).includes(s.effort) ? s.effort : '']++;
    byDate.set(date, (byDate.get(date) ?? 0) + 1);
    total++;
  }
  return { total, categories: [...cats.values()], byDate };
}

export function byMonth(t: Totals): number[] {
  const out = Array(12).fill(0);
  for (const [d, n] of t.byDate) out[Number(d.slice(5, 7)) - 1] += n;
  return out;
}
