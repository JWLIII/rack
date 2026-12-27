// Dates are local calendar days written as YYYY-MM-DD.
export type WeekStart = 'monday' | 'sunday';

export function isoDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function toDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(iso: string, n: number): string {
  const d = toDate(iso);
  return isoDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
}
/** First day of the week containing `iso`. */
export function startOfWeek(iso: string, ws: WeekStart): string {
  const dow = toDate(iso).getDay();
  return addDays(iso, -(ws === 'monday' ? (dow + 6) % 7 : dow));
}
/**
 * Plans are stored under the Monday of their week. A Sunday-start week uses the Monday right after
 * its first day, so switching the setting moves each week by one day and never loses a plan.
 */
export const weekKey = (start: string, ws: WeekStart) => (ws === 'monday' ? start : addDays(start, 1));
export const weekFromKey = (key: string, ws: WeekStart) => (ws === 'monday' ? key : addDays(key, -1));

const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => toDate(iso).toLocaleDateString(undefined, o);
export function weekLabel(start: string): string {
  const end = addDays(start, 6);
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  const a = fmt(start, { month: 'short', day: 'numeric' });
  return `${a} – ${sameMonth ? Number(end.slice(8)) : fmt(end, { month: 'short', day: 'numeric' })}`;
}
export function dayLabel(iso: string, today = isoDate()): string {
  if (iso === today) return 'Today';
  if (iso === addDays(today, -1)) return 'Yesterday';
  return fmt(iso, { weekday: 'long', month: 'short', day: 'numeric' });
}
export const shortDay = (iso: string) => fmt(iso, { weekday: 'short', month: 'short', day: 'numeric' });
