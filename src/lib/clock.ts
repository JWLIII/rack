// The workout clock. Elapsed time always comes from saved timestamps, never from a ticking counter,
// so it is right after the phone locks or the app is closed.
import type { Pause } from './types';

export interface Timed { start: string | null; finish: string | null; pauses: Pause[] }
const ms = (s: string) => Date.parse(s);

export function elapsedMs(w: Timed, now: number): number {
  if (!w.start) return 0;
  const a = ms(w.start), b = w.finish ? ms(w.finish) : now;
  let paused = 0;
  for (const p of w.pauses) {
    const from = Math.max(a, ms(p.from)), to = Math.min(b, p.to ? ms(p.to) : b);
    if (to > from) paused += to - from;
  }
  return Math.max(0, b - a - paused);
}
export const isPaused = (w: Timed) => !!w.start && !w.finish && w.pauses.some((p) => !p.to);

export function pause<T extends Timed>(w: T, at: string): T {
  return !w.start || w.finish || isPaused(w) ? w : { ...w, pauses: [...w.pauses, { from: at, to: null }] };
}
export function resume<T extends Timed>(w: T, at: string): T {
  return { ...w, pauses: w.pauses.map((p) => (p.to ? p : { ...p, to: at })) };
}
/** Finish at `at`. Pauses are trimmed to the workout. Duration is in seconds, or null if the clock never ran. */
export function finish<T extends Timed & { duration: number | null }>(w: T, at: string): T {
  const pauses = w.pauses.filter((p) => ms(p.from) < ms(at)).map((p) => (!p.to || ms(p.to) > ms(at) ? { ...p, to: at } : p));
  const done = { ...w, finish: at, pauses };
  return { ...done, duration: w.start ? Math.round(elapsedMs(done, 0) / 1000) : null };
}

export const FORGOT_MS = 4 * 3600_000;
/** True when a workout began more than 4 hours ago and still isn't finished. */
export function maybeForgotten(w: Timed, firstSetAt: string | null, now: number, dismissedAt = 0): boolean {
  const began = w.start ?? firstSetAt;
  return !w.finish && !!began && now - Math.max(ms(began), dismissedAt) > FORGOT_MS;
}

export function clockText(t: number): string {
  const s = Math.floor(t / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  const p = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`;
}
export function durationText(sec: number | null): string {
  if (sec === null) return 'No time recorded';
  const m = Math.round(sec / 60);
  return sec < 60 ? 'Under 1 min' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} hr ${m % 60} min`;
}
