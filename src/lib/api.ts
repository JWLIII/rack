// Talking to the Apps Script backend. The token travels in the POST body, never in the URL.
// Bodies are sent as text/plain so Safari makes a "simple" request with no CORS preflight.
export interface Connection { url: string; token: string }
const KEY = 'rack.connection';

export function getConnection(): Connection | null {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) || 'null');
    return c?.url && c?.token ? c : null;
  } catch { return null; }
}
export function setConnection(c: Connection | null) {
  if (c) localStorage.setItem(KEY, JSON.stringify({ url: c.url.trim(), token: c.token.trim() }));
  else localStorage.removeItem(KEY);
}

export class ApiError extends Error {
  constructor(public code: string, message: string) { super(message); }
}
const FRIENDLY: Record<string, string> = {
  not_configured: 'Rack isn’t connected yet. Add the web app address and token in Settings → Connection.',
  unauthorized: 'The token doesn’t match the one in Apps Script. Check Settings → Connection.',
  offline: 'No connection right now. Everything is saved on this phone and will sync later.',
  network: 'Couldn’t reach Google. Everything is saved on this phone and will sync later.',
  wrong_app: 'That address belongs to a different app, not Rack. Check that you copied Rack’s web app address.'
};
export const looksLikeAppsScriptUrl = (url: string) => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec\/?$/.test(url.trim());

export async function call<T = any>(action: string, payload: Record<string, unknown> = {}, conn = getConnection(), timeoutMs = 60000): Promise<T> {
  const fail = (code: string, msg?: string) => new ApiError(code, FRIENDLY[code] ?? msg ?? 'Something went wrong.');
  if (!conn) throw fail('not_configured');
  if (navigator.onLine === false) throw fail('offline');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  let text: string;
  try {
    const res = await fetch(conn.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ token: conn.token, app: 'rack', action, ...payload }),
      redirect: 'follow', signal: ctl.signal, credentials: 'omit'
    });
    text = await res.text();
  } catch { throw fail('network'); } finally { clearTimeout(timer); }
  let data: any;
  try { data = JSON.parse(text); } catch {
    throw fail('server', 'Google didn’t answer with data. Check that the script is deployed as a Web app with access set to “Anyone”.');
  }
  if (!data.ok) throw fail(data.error || 'server', data.message);
  if (data.app !== 'Rack') throw fail('wrong_app');
  return data as T;
}
