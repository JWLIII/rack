import { STARTER_EXERCISES, STARTER_WORKOUTS } from './starter-data';
import { MERGED, RENAMED } from './decisions';
import type { Change } from './types';

// Starter rows carry updated_at = 1, so on a reinstalled phone anything already in the Sheet wins.
const base = { updated_at: 1, deleted: false };

export function seedRows(merged = MERGED, renamed = RENAMED): Change[] {
  const keep = (id: string) => merged[id] ?? id;
  const out: Change[] = [{ table: 'settings', row: { id: 'settings', week_start: 'monday', ...base } }];
  for (const [id, category, name, note] of STARTER_EXERCISES) {
    if (merged[id]) continue;
    out.push({ table: 'exercises', row: { id, name: renamed[id] ?? name, category, note: note ?? '', custom: false, archived: false, last_sets: null, ...base } });
  }
  for (const w of STARTER_WORKOUTS) {
    out.push({ table: 'saved', row: { id: w.id, name: w.name, ...base } });
    w.items.forEach((ex, i) => out.push({ table: 'saved_items', row: { id: `${w.id}-${i + 1}`, saved_id: w.id, exercise_id: keep(ex), sort: i + 1, sets: 2, ...base } }));
  }
  return out;
}
