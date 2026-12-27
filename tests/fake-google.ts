// Runs the real apps-script/Code.gs against an in-memory stand-in for Google Sheets.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

class FakeSheet {
  cells: string[][] = [];
  constructor(public name: string, public maxRows = 1000) {}
  getName() { return this.name; }
  getLastRow() { return this.cells.length; }
  getLastColumn() { return this.cells[0]?.length ?? 0; }
  getMaxRows() { return this.maxRows; }
  getMaxColumns() { return 26; }
  setFrozenRows() {}
  insertRowsAfter(_: number, n: number) { this.maxRows += n; }
  getRange(r: number, c: number, nr = 1, nc = 1) {
    if (r + nr - 1 > this.maxRows) throw new Error('The coordinates of the range are outside the dimensions of the sheet.');
    const range = {
      getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => this.cells[r - 1 + i]?.[c - 1 + j] ?? '')),
      setValues: (v: unknown[][]) => {
        v.forEach((row, i) => row.forEach((x, j) => {
          (this.cells[r - 1 + i] ??= [])[c - 1 + j] = typeof x === 'boolean' ? String(x).toUpperCase() : String(x).replace(/^'/, '');
        }));
        return range;
      },
      setValue: (x: unknown) => range.setValues([[x]]),
      setNumberFormat: () => range,
      setFontWeight: () => range
    };
    return range;
  }
}

export const TOKEN = 'test-token';
export function fakeGoogle() {
  const sheets = new Map<string, FakeSheet>();
  let locks = 0, held = false;
  const ss = { getName: () => 'Rack', getSheetByName: (n: string) => sheets.get(n) ?? null, insertSheet: (n: string) => { const s = new FakeSheet(n); sheets.set(n, s); return s; } };
  const ctx: any = vm.createContext({
    SpreadsheetApp: { getActive: () => ss, flush() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => (k === 'APP_TOKEN' ? TOKEN : null) }) },
    LockService: { getScriptLock: () => ({ waitLock() { if (held) throw new Error('locked'); held = true; locks++; }, releaseLock() { held = false; } }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t: string) => ({ t, setMimeType() { return this; } }) },
    Date
  });
  vm.runInContext(readFileSync('apps-script/Code.gs', 'utf8'), ctx);
  const post = (body: string): string => ctx.doPost({ postData: { contents: body } }).t;
  const rows = (tab: string) => {
    const [h, ...r] = sheets.get(tab)?.cells ?? [[]];
    return r.map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]])));
  };
  return { post, rows, sheets, get locks() { return locks; } };
}
