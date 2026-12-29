import { effortLabel, type Tables } from './types';
import { weekFromKey, type WeekStart } from './dates';
import { isWeekId, liveItems } from './plan';

const cell = (v: unknown) => { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const csv = (rows: unknown[][]) => '\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
const time = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '');

export function exportFiles(t: Tables, ws: WeekStart): { name: string; text: string }[] {
  const by = <T extends { id: string }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]));
  const days = by(t.plan_days), workouts = by(t.workouts), ex = by(t.exercises);
  const live = <T extends { deleted: boolean }>(r: T[]) => r.filter((x) => !x.deleted);
  const history = live(t.sets).filter((s) => workouts.get(s.workout_id) && !workouts.get(s.workout_id)!.deleted)
    .sort((a, b) => a.completed_at.localeCompare(b.completed_at)).map((s) => {
      const w = workouts.get(s.workout_id)!, d = days.get(w.day_id);
      return [w.date, d ? `Day ${d.day}` : '', d?.name ?? '', s.exercise_name, s.category, s.set_no, effortLabel(s.effort), s.weight, s.reps,
        time(s.completed_at), time(w.start), time(w.finish), w.duration === null ? '' : Math.round(w.duration / 6) / 10];
    });
  const plan = live(t.plan_days).filter((d) => !isWeekId(d.week)).sort((a, b) => a.week.localeCompare(b.week) || a.day - b.day).flatMap((d) =>
    liveItems(t.plan_items, (i) => i.day_id === d.id).map((i) =>
      [weekFromKey(d.week, ws), d.day, d.name, ex.get(i.exercise_id)?.name, ex.get(i.exercise_id)?.category, i.sets]));
  const saved = live(t.saved).flatMap((s) => liveItems(t.saved_items, (i) => i.saved_id === s.id).map((i) =>
    [s.name, ex.get(i.exercise_id)?.name, ex.get(i.exercise_id)?.category, i.sets]));
  const weeks = live(t.saved).filter((s) => isWeekId(s.id)).flatMap((s) => live(t.plan_days).filter((d) => d.week === s.id)
    .sort((a, b) => a.day - b.day).flatMap((d) => liveItems(t.plan_items, (i) => i.day_id === d.id).map((i) =>
      [s.name, d.day, d.name, ex.get(i.exercise_id)?.name, ex.get(i.exercise_id)?.category, i.sets])));
  return [
    { name: 'rack-history.csv', text: csv([['Date', 'Day', 'Day name', 'Exercise', 'Body part', 'Set', 'Effort', 'Weight (lb)', 'Reps', 'Set completed', 'Workout started', 'Workout finished', 'Workout minutes'], ...history]) },
    { name: 'rack-plans.csv', text: csv([['Week starting', 'Day', 'Day name', 'Exercise', 'Body part', 'Planned sets'], ...plan]) },
    { name: 'rack-saved-workouts.csv', text: csv([['Saved workout', 'Exercise', 'Body part', 'Sets'], ...saved]) },
    { name: 'rack-saved-weeks.csv', text: csv([['Saved week', 'Day', 'Day name', 'Exercise', 'Body part', 'Sets'], ...weeks]) },
    { name: 'rack-exercises.csv', text: csv([['Exercise', 'Body part', 'Note', 'Added by me', 'Archived'],
      ...live(t.exercises).map((e) => [e.name, e.category, e.note, e.custom ? 'yes' : 'no', e.archived ? 'yes' : 'no'])]) }
  ];
}
