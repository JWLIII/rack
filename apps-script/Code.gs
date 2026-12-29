/**
 * Rack backend: Google Apps Script web app attached to the Rack Google Sheet.
 *
 * Script Properties (Project Settings > Script Properties):
 *   APP_TOKEN   long random secret; the app sends it with every request
 *
 * The app sends POST requests with a text/plain body (no CORS preflight):
 *   { "token": "...", "action": "ping" | "sync", ... }
 */

var BASE = ['updated_at', 'synced_at', 'deleted'];
var TABS = {
  settings: { name: 'Settings', cols: ['id', 'week_start'] },
  exercises: { name: 'Exercises', cols: ['id', 'name', 'category', 'note', 'custom', 'archived', 'last_sets'] },
  saved: { name: 'Saved_Workouts', cols: ['id', 'name'] },
  saved_items: { name: 'Saved_Workout_Items', cols: ['id', 'saved_id', 'exercise_id', 'sort', 'sets'] },
  plan_days: { name: 'Plan_Days', cols: ['id', 'week', 'day', 'name', 'saved_id'] },
  plan_items: { name: 'Plan_Items', cols: ['id', 'day_id', 'exercise_id', 'sort', 'sets'] },
  workouts: { name: 'Workouts', cols: ['id', 'day_id', 'date', 'start', 'finish', 'pauses', 'duration'] },
  sets: { name: 'Set_Log', cols: ['id', 'workout_id', 'item_id', 'exercise_id', 'exercise_name', 'category', 'set_no', 'completed_at', 'effort', 'weight', 'reps'] }
};

function doGet() {
  return json_({ ok: true, app: 'Rack', message: 'The Rack backend is running. Open the Rack app to connect.' });
}

function doPost(e) {
  var req;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, error: 'bad_request', message: 'Request was not valid JSON.' });
  }
  var token = PropertiesService.getScriptProperties().getProperty('APP_TOKEN');
  if (!token) return json_({ ok: false, error: 'server', message: 'APP_TOKEN is not set in Script Properties.' });
  if (!safeEqual_(String(req.token || ''), token)) return json_({ ok: false, error: 'unauthorized', message: 'The token does not match.' });
  try {
    if (req.action === 'ping') return json_({ ok: true, app: 'Rack', sheet: SpreadsheetApp.getActive().getName() });
    if (req.action === 'sync') return json_(sync_(req.changes || [], Number(req.since) || 0));
    return json_({ ok: false, error: 'bad_request', message: 'Unknown action.' });
  } catch (err) {
    // Never echo the request: it contains the token.
    return json_({ ok: false, error: 'server', message: String((err && err.message) || err) });
  }
}

/**
 * Save the phone's changes, then return every row changed since `since`. Rows are matched by id, so
 * sending the same change twice never adds a second row. The newest edit of a row wins.
 */
function sync_(changes, since) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var now = Date.now();
    var byTable = {};
    changes.forEach(function (c) {
      if (!c || !Object.prototype.hasOwnProperty.call(TABS, c.table) || !c.row || !c.row.id) return;
      (byTable[c.table] = byTable[c.table] || []).push(c.row);
    });
    Object.keys(byTable).forEach(function (t) { upsert_(sheet_(TABS[t]), byTable[t], now); });
    SpreadsheetApp.flush();
    var rows = {};
    Object.keys(TABS).forEach(function (t) {
      var sh = SpreadsheetApp.getActive().getSheetByName(TABS[t].name);
      if (!sh) return;
      var changed = readRows_(sh).filter(function (r) { return Number(r.synced_at) > since; });
      if (changed.length) rows[t] = changed;
    });
    return { ok: true, app: 'Rack', rows: rows, cursor: now };
  } finally {
    lock.releaseLock();
  }
}

function sheet_(tab) {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(tab.name);
  if (!sh) {
    sh = ss.insertSheet(tab.name);
    var cols = tab.cols.concat(BASE);
    // Plain text, so Sheets never turns "1/2" or "2026-12-27" into a date.
    sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).setNumberFormat('@');
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function cell_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') return JSON.stringify(v);
  // A leading apostrophe makes Sheets store text that looks like a formula as plain text.
  if (typeof v === 'string' && /^['=+]/.test(v)) return "'" + v;
  return v;
}

function upsert_(sh, rows, now) {
  var h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  var idCol = h.indexOf('id'), updCol = h.indexOf('updated_at'), synCol = h.indexOf('synced_at');
  var lastRow = sh.getLastRow();
  var existing = lastRow > 1 ? sh.getRange(2, 1, lastRow - 1, h.length).getValues() : [];
  var index = {};
  existing.forEach(function (r, i) { index[String(r[idCol])] = i; });

  var appends = [];
  rows.forEach(function (row) {
    row.synced_at = now;
    var values = h.map(function (k) { return cell_(row[k]); });
    var at = index[String(row.id)];
    if (at === undefined) {
      index[String(row.id)] = existing.length + appends.length;
      appends.push(values);
    } else if (at >= existing.length) {
      var j = at - existing.length;
      if (Number(row.updated_at) >= Number(appends[j][updCol] || 0)) appends[j] = values;
    } else if (Number(row.updated_at) >= Number(existing[at][updCol] || 0)) {
      sh.getRange(at + 2, 1, 1, h.length).setValues([values]);
      existing[at] = values;
    } else {
      // The Sheet has a newer edit: mark it as changed so the phone receives it in this reply.
      sh.getRange(at + 2, synCol + 1).setValue(now);
    }
  });
  if (appends.length) {
    var need = lastRow + appends.length - sh.getMaxRows();
    if (need > 0) {
      var max = sh.getMaxRows();
      sh.insertRowsAfter(max, need + 500);
      sh.getRange(max + 1, 1, need + 500, sh.getMaxColumns()).setNumberFormat('@');
    }
    sh.getRange(lastRow + 1, 1, appends.length, h.length).setValues(appends);
  }
}

function readRows_(sh) {
  var lastRow = sh.getLastRow(), lastCol = sh.getLastColumn();
  if (lastRow < 2) return [];
  var values = sh.getRange(1, 1, lastRow, lastCol).getValues();
  var h = values[0].map(String);
  var out = [];
  for (var i = 1; i < values.length; i++) {
    var r = {};
    for (var j = 0; j < h.length; j++) if (h[j]) r[h[j]] = values[i][j];
    if (r.id !== '' && r.id !== null) out.push(r);
  }
  return out;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function safeEqual_(a, b) {
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
