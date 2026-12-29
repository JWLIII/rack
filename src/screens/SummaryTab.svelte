<script lang="ts">
  import { store } from '../lib/store.svelte';
  import { byMonth, totals } from '../lib/summary';
  import { addDays, dayLabel, isoDate, shortDay, startOfWeek, toDate, weekLabel } from '../lib/dates';
  import { durationText } from '../lib/clock';
  import { effortLabel, loadText, type SetRow, type WorkoutRow } from '../lib/types';
  import Icon from '../components/Icon.svelte';
  import SyncDot from '../components/SyncDot.svelte';
  import CategoryBars from '../components/CategoryBars.svelte';
  import Columns from '../components/Columns.svelte';
  import SetLoad from '../components/SetLoad.svelte';
  import EffortPicker from '../components/EffortPicker.svelte';

  let v = $derived(store.view);
  let range = $derived.by(() => {
    if (v.span === 'day') return [v.date, v.date];
    if (v.span === 'week') { const s = startOfWeek(v.date, store.weekStart); return [s, addDays(s, 6)]; }
    return [`${v.date.slice(0, 4)}-01-01`, `${v.date.slice(0, 4)}-12-31`];
  });
  let t = $derived(totals(store.tables.sets, store.tables.workouts, range[0], range[1]));
  let label = $derived(v.span === 'day' ? dayLabel(v.date, store.today) : v.span === 'week' ? weekLabel(range[0]) : v.date.slice(0, 4));
  let atEnd = $derived(range[1] >= store.today);
  function step(n: number) {
    const d = toDate(v.date);
    const date = v.span === 'year' ? isoDate(new Date(d.getFullYear() + n, 0, 1)) : addDays(v.date, v.span === 'week' ? n * 7 : n);
    store.view = { ...v, date: date > store.today ? store.today : date };
    open = null;
  }
  const months = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1));
  let columns = $derived(v.span === 'week'
    ? Array.from({ length: 7 }, (_, i) => { const d = addDays(range[0], i); return { key: d, label: toDate(d).toLocaleDateString(undefined, { weekday: 'short' }), name: shortDay(d), value: t.byDate.get(d) ?? 0, now: d === store.today }; })
    : byMonth(t).map((value, i) => ({ key: String(i), label: months[i].toLocaleDateString(undefined, { month: 'narrow' }), name: months[i].toLocaleDateString(undefined, { month: 'long' }), value, now: `${v.date.slice(0, 4)}-${String(i + 1).padStart(2, '0')}` === store.today.slice(0, 7) })));

  let workouts = $derived(v.span === 'day' ? store.workouts.filter((w) => w.date === v.date) : []);
  function groups(id: string) {
    const m = new Map<string, SetRow[]>();
    for (const s of store.setsFor(id)) m.set(s.item_id, [...(m.get(s.item_id) ?? []), s]);
    return [...m.entries()].map(([key, sets]) => ({ key, sets: sets.sort((a, b) => a.set_no - b.set_no) }));
  }
  let open = $state<string | null>(null);
  function remove(w: WorkoutRow) {
    const n = store.setsFor(w.id).length;
    if (confirm(`Delete this workout${n ? ` and its ${n} completed set${n === 1 ? '' : 's'}` : ''}? Your plan for the day stays.`)) store.deleteWorkout(w);
  }
  const dayName = (id: string) => { const d = store.day(id); return `Day ${d.day}${d.name ? ` · ${d.name}` : ''}`; };
</script>

<div class="page">
  <div class="navbar"><div class="left"></div><div class="right"><SyncDot /></div></div>
  <h1 class="large-title">Summary</h1>
  <div class="pad"><div class="segmented" role="group" aria-label="Period">
    {#each ['day', 'week', 'year'] as const as s}
      <button class:on={v.span === s} aria-pressed={v.span === s} onclick={() => { store.view = { ...v, span: s }; open = null; }}>{s[0].toUpperCase() + s.slice(1)}</button>
    {/each}
  </div></div>
  <div class="nav">
    <button class="icon-btn" aria-label="Back" onclick={() => step(-1)}><Icon name="back" /></button>
    <strong>{label}</strong>
    <button class="icon-btn" aria-label="Forward" disabled={atEnd} onclick={() => step(1)}><Icon name="next" /></button>
  </div>
  <div class="hero"><div class="big num">{t.total.toLocaleString()}</div><div class="muted">completed set{t.total === 1 ? '' : 's'}</div></div>

  {#if t.total}
    <div class="section">
      <div class="section-header">Sets by body part</div>
      <CategoryBars categories={v.span === 'day' ? t.categories.filter((c) => c.total) : t.categories} />
    </div>
    {#if v.span !== 'day'}
      <div class="section">
        <div class="section-header">{v.span === 'week' ? 'Sets each day' : 'Sets each month'}</div>
        <Columns items={columns} onpick={v.span === 'week' ? (d) => (store.view = { span: 'day', date: d }) : undefined} />
      </div>
    {/if}
  {:else}
    <div class="empty">Nothing here yet. Completed sets show up as soon as you check them off.</div>
  {/if}

  {#each workouts as w (w.id)}
    {@const gs = groups(w.id)}
    {#if gs.length || w.finish}
      <div class="section">
        <div class="section-header"><span>{dayName(w.day_id)}</span><span class="dur">{w.finish ? durationText(w.duration) : 'In progress'}</span></div>
        <div class="group">
          {#each gs as g (g.key)}
            <div class="exrow">
              <div>{g.sets[0].exercise_name}</div><div class="small muted">{g.sets[0].category}</div>
              <div class="chipset">
                {#each g.sets as s (s.id)}
                  <button class="set" data-effort={s.effort} class:sel={open === s.id} aria-expanded={open === s.id}
                    aria-label="Set {s.set_no}, {effortLabel(s.effort)}{loadText(s) ? `, ${loadText(s)}` : ''}. Tap to change." onclick={() => (open = open === s.id ? null : s.id)}><i></i>{s.set_no} · {effortLabel(s.effort)}{#if loadText(s)}<span class="small muted">{loadText(s)}</span>{/if}</button>
                {/each}
              </div>
              {#each g.sets.filter((s) => s.id === open) as s (s.id)}
                <EffortPicker value={s.effort} onpick={(e) => { store.rateSet(s, e); open = null; }} onundo={() => { store.undoSet(s); open = null; }}><SetLoad set={s} ondone={() => (open = null)} /></EffortPicker>
              {/each}
            </div>
          {/each}
          {#if w.finish}
            <button class="row action" onclick={() => store.reopen(w)}>Reopen workout</button>
            <button class="row destructive" onclick={() => remove(w)}>Delete workout</button>
          {/if}
        </div>
      </div>
    {/if}
  {/each}
</div>

<style>
  .nav { display: flex; align-items: center; justify-content: space-between; margin: 8px 8px 0; }
  .nav button:disabled { color: var(--text-3); }
  .hero { text-align: center; margin: 4px 0 18px; }
  .big { font-size: 56px; font-weight: 700; line-height: 1.05; }
  .dur { text-transform: none; }
  .exrow { padding: 12px 16px; position: relative; }
  .exrow::after { content: ''; position: absolute; left: 16px; right: 0; bottom: 0; height: .5px; background: var(--sep); }
  .chipset { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 8px; margin: 8px 0 2px; }
  .row { min-height: 50px; }
  .set { min-height: 44px; padding: 0 12px; border-radius: 12px; background: var(--fill); display: inline-flex; align-items: center; gap: 7px; font-size: 15px; }
  .set.sel { box-shadow: 0 0 0 2px var(--accent); }
  .set i { width: 14px; height: 14px; border-radius: 7px; background: var(--e); }
</style>
