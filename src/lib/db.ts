// IndexedDB: a full copy of every table on the phone, plus an outbox of changes waiting to sync.
import { openDB, type IDBPDatabase } from 'idb';
import { TABLES, type Change, type Tables } from './types';

export const DB_NAME = 'rack'; // Plate uses "plate"; both can live on the same web address.
export type OutboxItem = Change & { key: string };
const keyOf = (c: Change) => `${c.table}:${c.row.id}`;

let dbp: Promise<IDBPDatabase> | null = null;
function open() {
  dbp ??= openDB(DB_NAME, 1, {
    upgrade(d) {
      for (const t of TABLES) d.createObjectStore(t, { keyPath: 'id' });
      d.createObjectStore('outbox', { keyPath: 'key' });
      d.createObjectStore('meta');
    },
    terminated() { dbp = null; }
  });
  dbp.catch(() => { dbp = null; });
  return dbp;
}
/** iOS sometimes drops the database connection while the app is in the background: reopen and try once more. */
async function run<T>(fn: (d: IDBPDatabase) => Promise<T>): Promise<T> {
  try { return await fn(await open()); } catch { dbp = null; return fn(await open()); }
}

export const loadAll = () => run(async (d) => {
  const out: any = {};
  await Promise.all(TABLES.map(async (t) => { out[t] = await d.getAll(t); }));
  return out as Tables;
});

/** Save rows and queue them for sync in one step, so a row can never be saved without also being queued. */
export const save = (changes: Change[], opts: { queue: boolean; meta?: [string, unknown] }) => run(async (d) => {
  const tx = d.transaction([...TABLES, 'outbox', 'meta'], 'readwrite');
  for (const c of changes) {
    tx.objectStore(c.table).put(c.row);
    if (opts.queue) tx.objectStore('outbox').put({ key: keyOf(c), ...c });
  }
  if (opts.meta) tx.objectStore('meta').put(opts.meta[1], opts.meta[0]);
  await tx.done;
});

export const outbox = () => run((d) => d.getAll('outbox') as Promise<OutboxItem[]>);

/** Remove sent items, unless they were changed again while the request was on its way. */
export const clearSent = (sent: OutboxItem[]) => run(async (d) => {
  const tx = d.transaction('outbox', 'readwrite');
  for (const s of sent) {
    const cur = await tx.store.get(s.key);
    if (cur && cur.row.updated_at === s.row.updated_at) await tx.store.delete(s.key);
  }
  await tx.done;
});
/** Queue every row again: used when the app is connected to a (possibly new) Sheet. */
export const queueAll = () => run(async (d) => {
  const tx = d.transaction([...TABLES, 'outbox', 'meta'], 'readwrite');
  for (const t of TABLES) for (const row of await tx.objectStore(t).getAll()) {
    tx.objectStore('outbox').put({ key: `${t}:${row.id}`, table: t, row });
  }
  tx.objectStore('meta').put(0, 'cursor');
  await tx.done;
});
export const getMeta = <T>(key: string) => run((d) => d.get('meta', key) as Promise<T | undefined>);
export const setMeta = (key: string, value: unknown) => run(async (d) => { await d.put('meta', value, key); });
export const closeDb = async () => { if (dbp) (await dbp).close(); dbp = null; };
