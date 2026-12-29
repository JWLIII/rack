# Rack

A personal workout planner and tracker: an iPhone web app (PWA) installed from Safari to the Home Screen. It shares its look with Plate, but the two apps are separate.

- **Phone first.** Everything is saved in IndexedDB on the phone, then synced to a Google Sheet when online.
- **App:** a static site on GitHub Pages (Svelte + Vite).
- **Backend:** a Google Apps Script web app attached to the Sheet. Every request needs the secret `APP_TOKEN`, sent in the request body, never in a URL.

## Setup (once)

1. **Google Sheet + Apps Script**
   1. Create a blank Google Sheet named **Rack**.
   2. **Extensions → Apps Script.** Replace everything in `Code.gs` with [`apps-script/Code.gs`](apps-script/Code.gs) and save.
   3. **Project Settings (gear) → Script Properties → Add script property**: `APP_TOKEN` = a long random token.
   4. **Deploy → New deployment → Web app.** Execute as **Me**, access **Anyone**. Authorize, then copy the web app URL (ends in `/exec`).
2. **GitHub Pages.** Push to `main` with **Settings → Pages → Source: GitHub Actions**. The workflow tests, builds and publishes.
3. **iPhone.** Open the site in Safari → Share → **Add to Home Screen**. Open Rack **from the icon**, then **Settings → Connection**: paste the URL and token, and tap **Save and connect**.

## Updates

- **App:** push to `main`. The phone picks up the new version the next time or two Rack is opened.
- **Apps Script, keeping the same address:** paste the new code and save, then **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**. Don't use *New deployment*, which makes a new address.

## The Sheet

Tabs: `Settings`, `Exercises`, `Saved_Workouts`, `Saved_Workout_Items`, `Plan_Days`, `Plan_Items`, `Workouts`, `Set_Log`. They are created on first sync. Every row has `id`, `updated_at`, `synced_at` and `deleted`; deleted rows stay in the Sheet marked `TRUE`. Treat it as a backup to read, not a place to edit: hand edits don't reach the phone. Times are in UTC; `date` is the local date.

- Rows are matched by `id`, so a retry never adds a duplicate. The newest edit of a row wins.
- A saved week is a `Saved_Workouts` row whose id starts with `week-`; its days are in `Plan_Days` and `Plan_Items` under that id.
- For planned weeks, `Plan_Days.week` is the Monday that identifies the week, whichever day your weeks start on.
- The script saves any column that has a heading in row 1. A Sheet made before weight and reps existed needs `weight` and `reps` added as headings at the end of `Set_Log`.
- `Set_Log` stores the exercise name and category at the time, so later renames don't change history.

## Development

```bash
npm install
npm test         # logic, storage and sync, run against the real Code.gs with a stand-in Sheet
npm run check    # types
npm run dev      # http://127.0.0.1:5173/rack/
node scripts/make-icons.mjs
```

- `src/lib/clock.ts`, `dates.ts`, `summary.ts`, `plan.ts`: pure logic
- `src/lib/store.svelte.ts`: app state, every action, sync
- `src/lib/db.ts`: IndexedDB (database `rack`)
- `src/lib/starter-data.ts`, `decisions.ts`: the 308 starter exercises, and the merges and renames applied to them

Plate and Rack share one web address, so Rack uses its own database (`rack`), `rack.` storage keys, `rack-` caches and the `/rack/` service worker scope.
