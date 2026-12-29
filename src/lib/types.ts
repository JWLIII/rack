export const CATEGORIES = ['Cardio', 'Legs', 'Abs', 'Chest', 'Shoulders', 'Triceps', 'Back', 'Biceps', 'PT'] as const;

export const EFFORTS = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
  { id: 'max', label: 'Max' }
] as const;
export type Effort = 'easy' | 'medium' | 'hard' | 'max' | '';
export const EFFORT_KEYS = ['easy', 'medium', 'hard', 'max', ''] as const;
export const effortLabel = (e: Effort) => EFFORTS.find((x) => x.id === e)?.label ?? 'Not rated';

export interface Base { id: string; updated_at: number; synced_at?: number; deleted: boolean }
export interface SettingsRow extends Base { week_start: 'monday' | 'sunday' }
export interface ExerciseRow extends Base {
  name: string; category: string; note: string; custom: boolean; archived: boolean; last_sets: number | null;
}
export interface SavedRow extends Base { name: string }
export interface SavedItemRow extends Base { saved_id: string; exercise_id: string; sort: number; sets: number }
/** week: the Monday that identifies the week (see weekKey in dates.ts). */
export interface PlanDayRow extends Base { week: string; day: number; name: string; saved_id: string }
export interface PlanItemRow extends Base { day_id: string; exercise_id: string; sort: number; sets: number }
export interface Pause { from: string; to: string | null }
/** start is null when sets were checked off before the clock was started. */
export interface WorkoutRow extends Base {
  day_id: string; date: string; start: string | null; finish: string | null; pauses: Pause[]; duration: number | null;
}
/** A completed set. Undoing a set marks the row deleted. */
export interface SetRow extends Base {
  workout_id: string; item_id: string; exercise_id: string; exercise_name: string; category: string;
  set_no: number; completed_at: string; effort: Effort;
  /** Optional, in pounds. Rows from before this existed don't have these. */
  weight?: number | null; reps?: number | null;
}
/** "50 × 10", "50 lb", "10 reps" or nothing. */
export function loadText(s?: Pick<SetRow, 'weight' | 'reps'>): string {
  const w = s?.weight ?? null, r = s?.reps ?? null;
  if (w !== null && r !== null) return `${w} × ${r}`;
  return w !== null ? `${w} lb` : r !== null ? `${r} rep${r === 1 ? '' : 's'}` : '';
}

export interface Tables {
  settings: SettingsRow[]; exercises: ExerciseRow[]; saved: SavedRow[]; saved_items: SavedItemRow[];
  plan_days: PlanDayRow[]; plan_items: PlanItemRow[]; workouts: WorkoutRow[]; sets: SetRow[];
}
export type TableName = keyof Tables;
export const TABLES: TableName[] = ['settings', 'exercises', 'saved', 'saved_items', 'plan_days', 'plan_items', 'workouts', 'sets'];

export type Change = { [K in TableName]: { table: K; row: Tables[K][number] } }[TableName];
/** What an action hands to the store: a row without bookkeeping fields. */
export const change = <K extends TableName>(table: K, row: Omit<Tables[K][number], 'updated_at' | 'deleted'> & { deleted?: boolean }): Change =>
  ({ table, row: { deleted: false, updated_at: 0, ...row } }) as unknown as Change;
