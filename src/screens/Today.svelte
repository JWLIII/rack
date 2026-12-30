<script lang="ts">
  import { store, type Line } from '../lib/store.svelte';
  import { clockText, elapsedMs, isPaused, maybeForgotten } from '../lib/clock';
  import { shortDay } from '../lib/dates';
  import { effortLabel, loadText, type Effort } from '../lib/types';
  import Icon from '../components/Icon.svelte';
  import SyncDot from '../components/SyncDot.svelte';
  import SetLoad from '../components/SetLoad.svelte';
  import EffortPicker from '../components/EffortPicker.svelte';

  let picked = $state<string | null>(null);
  let active = $derived(store.active);
  let week = $derived(store.weekDays(store.week()));
  let id = $derived(active?.day_id ?? picked ?? store.nextDay());
  let day = $derived(id ? store.day(id) : null);
  let lines = $derived(id ? store.lines('day', id) : []);
  let finished = $derived(id && !active ? store.finishedFor(id) : null);
  let done = $derived(new Map((active ? store.setsFor(active.id) : []).map((s) => [`${s.item_id}:${s.set_no}`, s])));
  const title = (d: { day: number; name: string }) => (d.name ? `Day ${d.day} · ${d.name}` : `Day ${d.day}`);

  // The clock: `now` only decides when to redraw; the time itself comes from saved timestamps.
  let now = $state(Date.now());
  $effect(() => {
    if (!active) return;
    const tick = () => (now = Date.now());
    tick();
    const t = setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  });
  let paused = $derived(!!active && isPaused(active));

  // ----- checking off sets
  // `edit`: effort, weight and undo for a set that was already done. `load`: just weight and reps, after picking the effort.
  let open = $state<{ line: string; no: number; edit: boolean; load?: boolean } | null>(null);
  let touched = $state<string | null>(null);
  const count = (l: Line) => { let n = 0; for (let i = 1; i <= l.sets; i++) if (done.has(`${l.id}:${i}`)) n++; return n; };
  const complete = (l: Line) => count(l) >= l.sets;
  let current = $derived.by(() => {
    const at = lines.findIndex((l) => l.id === touched);
    if (at >= 0 && !complete(lines[at])) return lines[at].id;
    return (lines.slice(at + 1).find((l) => !complete(l)) ?? lines.find((l) => !complete(l)))?.id ?? null;
  });

  function tapSet(l: Line, no: number) {
    touched = l.id;
    const isOpen = open?.line === l.id && open.no === no;
    if (done.has(`${l.id}:${no}`)) open = isOpen && open!.edit ? null : { line: l.id, no, edit: true };
    else if (store.completeSet(id!, l, no)) open = { line: l.id, no, edit: false };
  }
  function rate(l: Line, no: number, e: Effort) {
    const s = done.get(`${l.id}:${no}`);
    if (s) store.rateSet(s, e);
    open = { line: l.id, no, edit: false, load: true };
  }
  // The page only glides to the next exercise once the row is closed. Moving earlier would pull the
  // button out from under the finger, and iPhones ignore taps while a page is scrolling.
  function closeLoad(l: Line) { open = null; if (complete(l)) next(); }
  /** Brings the effort buttons or weight row fully into view, at once, when they open near the screen's edge. */
  function reveal(node: HTMLElement) { node.scrollIntoView({ block: 'nearest', behavior: 'instant' }); }
  function next() {
    if (!current) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    requestAnimationFrame(() => document.getElementById(`line-${current}`)?.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }));
  }
  /** Last time's sets for a line, matched by position when an exercise is in the day twice. */
  const last = (l: Line) => store.lastSets(l.exercise.id, lines.filter((x) => x.exercise.id === l.exercise.id).findIndex((x) => x.id === l.id));
  function add() { const d = id!; store.openSheet('PickExercises', { onadd: (ids: string[]) => store.addToList('day', d, ids) }); }
  function finish() {
    if (!done.size) { if (confirm('No sets are checked off. Discard this workout?')) store.discard(); return; }
    open = null; picked = null;
    store.finish();
  }

  // ----- forgot to tap Finish?
  let firstSet = $derived(active ? store.setsFor(active.id)[0]?.completed_at ?? null : null);
  let lastSet = $derived(active ? store.setsFor(active.id).at(-1)?.completed_at ?? null : null);
  let forgot = $derived(!!active && maybeForgotten(active, firstSet, now, store.stillGoing.startsWith(active.id) ? Number(store.stillGoing.split('|')[1]) : 0));
  let end = $state<string | null>(null);
  const local = (iso: string) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
  let began = $derived(active?.start ?? firstSet);
  let endMs = $derived(end ? new Date(end).getTime() : NaN);
  // The picker works in whole minutes, so compare with the start of the first minute.
  let endOk = $derived(!!began && endMs >= Math.floor(Date.parse(began) / 60000) * 60000 && endMs <= now);
  function saveEnd() { store.finish(new Date(Math.max(endMs, Date.parse(began!))).toISOString()); end = null; }
</script>

<div class="page">
  <header class="bar">
    {#if active}
      <div class="clockrow">
        <div>
          <div class="clock num" class:paused aria-label="Workout time">{active.start ? clockText(elapsedMs(active, now)) : '0:00'}</div>
          <div class="small muted">{day ? title(day) : ''}{paused ? ' · Paused' : active.start ? '' : ' · Not started'}</div>
        </div>
        <div class="btns">
          {#if !active.start}<button class="b go" onclick={() => store.start(id!)}>Start</button>
          {:else if paused}<button class="b go" onclick={() => store.resume()}>Resume</button>
          {:else}<button class="b" onclick={() => store.pause()}>Pause</button>{/if}
          <button class="b fin" onclick={finish}>Finish</button>
        </div>
      </div>
    {:else}
      <div class="navbar"><div class="left"></div><div class="right"><SyncDot /></div></div>
    {/if}
  </header>

  {#if active && forgot}
    <div class="section"><div class="group forgot">
      <strong>Did you forget to tap Finish?</strong>
      <p class="muted">This workout began {shortDay(active.date)} at {new Date(began!).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.</p>
      {#if end === null}
        <div class="two"><button class="btn gray" onclick={() => store.keepGoing(active!.id)}>Still going</button>{#if done.size}<button class="btn primary" onclick={() => (end = local(lastSet ?? began!))}>Set end time</button>{:else}<button class="btn primary" onclick={() => store.discard()}>Discard</button>{/if}</div>
      {:else}
        <label class="small muted" for="end">When did you finish?</label>
        <input id="end" class="field" type="datetime-local" bind:value={end} />
        {#if !endOk}<p class="small bad">Pick a time after the workout began and before now.</p>{/if}
        <button class="btn primary" disabled={!endOk} onclick={saveEnd}>Finish workout</button>
      {/if}
    </div></div>
  {/if}

  {#if !active}
    <h1 class="large-title">{day ? title(day) : 'Today'}</h1>
    <div class="days" role="group" aria-label="Choose a day">
      {#each week as d (d.id)}
        {@const isDone = !!store.finishedFor(d.id)}
        {@const rest = !store.lines('day', d.id).length}
        <button class:on={d.id === id} class:rest onclick={() => { picked = d.id; open = null; }} aria-pressed={d.id === id}
          aria-label="Day {d.day}{d.name ? `, ${d.name}` : ''}{isDone ? ', done' : rest ? ', rest' : ''}">
          {d.day}<span class="mark">{#if isDone}<Icon name="check" size={13} stroke={3} />{/if}</span>
        </button>
      {/each}
    </div>
  {/if}

  {#if !day}
    <div class="empty">
      {#if store.weekEmpty(store.week())}
        <strong>Nothing planned this week</strong>Fill the week to get started.
        <div class="spacer"></div><button class="btn primary" onclick={() => { store.stacks.plan = []; store.tab = 'plan'; }}>Plan this week</button>
      {:else}<strong>This week is done</strong>You finished every day you planned. Tap a day above to look back.{/if}
    </div>
  {:else if finished}
    <div class="empty"><strong>Done {shortDay(finished.date)}</strong>{store.setsFor(finished.id).length} sets completed.
      <div class="spacer"></div><button class="btn secondary" onclick={() => store.showDay(finished!.date)}>See summary</button>
      <button class="btn plain" onclick={() => store.reopen(finished!)}>Reopen workout</button></div>
  {:else if !lines.length}
    <div class="empty"><strong>Rest</strong>Add exercises if you want to train on this day.
      <div class="spacer"></div><button class="btn secondary" onclick={add}>Add exercises</button></div>
  {:else}
    {#if !active}<div class="pad start"><button class="btn primary big" onclick={() => store.start(id!)}>Start</button></div>{/if}
    {#each lines as l (l.id)}
      {@const full = complete(l)}
      {@const prev = last(l)}
      <section class="ex" class:now={active && l.id === current} class:full id="line-{l.id}" aria-label={l.exercise.name}>
        <div class="head">
          <div class="main">
            <h2>{l.exercise.name}{#if full}<span class="tick"><Icon name="check" size={20} stroke={3} /></span>{/if}</h2>
            <div class="small muted">{l.exercise.category}{prev.length ? ` · Last time ${prev.length} set${prev.length === 1 ? '' : 's'}` : ''}{l.exercise.note ? ` · ${l.exercise.note}` : ''}</div>
          </div>
          <button class="icon-btn more" aria-label="Options for {l.exercise.name}" onclick={() => store.openSheet('LineMenu', { kind: 'day', owner: id, id: l.id, workout: true })}><Icon name="more" stroke={3} /></button>
        </div>
        <div class="sets">
          {#each Array.from({ length: l.sets }, (_, i) => i + 1) as no (no)}
            {@const s = done.get(`${l.id}:${no}`)}
            {@const before = loadText(prev.find((x) => x.set_no === no))}
            {@const load = loadText(s)}
            <button class="set" class:done={!!s} class:sel={open?.line === l.id && open.no === no} data-effort={s ? s.effort : undefined}
              aria-label="Set {no}{s ? `, done, ${effortLabel(s.effort)}${load ? `, ${load}` : ''}` : `, not done${before ? `, last time ${before}` : ''}`}" onclick={() => tapSet(l, no)}>
              <span class="circle">{#if s}<Icon name="check" size={28} stroke={3} />{:else}{no}{/if}</span>
              <span class="lab" class:before={!s}>{s ? effortLabel(s.effort) : before}</span>
              {#if load}<span class="lab own">{load}</span>{/if}
            </button>
          {/each}
        </div>
        {#if open?.line === l.id && done.has(`${l.id}:${open.no}`)}
          {@const no = open.no}
          {@const s = done.get(`${l.id}:${no}`)!}
          {#key `${s.id}${open.load}`}<div class="panel" use:reveal>
            {#if open.load}<SetLoad set={s} skip ondone={() => closeLoad(l)} />
            {:else if open.edit}
              <EffortPicker value={s.effort} onpick={(e) => rate(l, no, e)} onundo={() => { store.undoSet(s); open = null; }}><SetLoad set={s} ondone={() => (open = null)} /></EffortPicker>
            {:else}<EffortPicker value={s.effort} onpick={(e) => rate(l, no, e)} />{/if}
          </div>{/key}
        {/if}
      </section>
    {/each}
    <div class="pad"><button class="btn plain" onclick={add}><Icon name="plus" size={20} /> Add exercises</button></div>
  {/if}
</div>

<style>
  .page { padding-top: 0; }
  .bar { position: sticky; top: 0; z-index: 10; padding-top: calc(var(--safe-top) + 8px); background: var(--bg); }
  .clockrow { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 2px 16px 10px; border-bottom: .5px solid var(--sep); margin-bottom: 14px; }
  .clock { font-size: 38px; font-weight: 700; line-height: 1.1; letter-spacing: -.5px; }
  .clock.paused { color: var(--text-2); }
  .btns { display: flex; gap: 8px; }
  .b { min-height: 50px; min-width: 82px; padding: 0 14px; border-radius: 14px; font-weight: 600; background: var(--fill); }
  .b.go { background: var(--accent); color: #fff; }
  .b.fin { background: var(--accent-soft); color: var(--accent); }
  .b:active { opacity: .7; }
  .days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; margin: 0 16px 16px; }
  .days button { min-height: 52px; border-radius: 12px; background: var(--card); font-weight: 600; display: flex; flex-direction: column; align-items: center; justify-content: center; border: 1.5px solid transparent; }
  .days .rest { color: var(--text-3); }
  .days .on { border-color: var(--accent); background: var(--accent-soft); }
  .mark { height: 13px; color: var(--accent); display: flex; }
  .start { margin-bottom: 18px; }
  .big { min-height: 60px; font-size: 20px; }
  .ex { margin: 0 16px 12px; padding: 12px 16px 14px; background: var(--card); border-radius: var(--radius); border: 2px solid transparent; }
  .panel { scroll-margin: calc(var(--safe-top) + 90px) 0 calc(var(--safe-bottom) + var(--tabbar-h) + 24px); }
  .ex.now { border-color: var(--accent); }
  .head { display: flex; align-items: flex-start; gap: 8px; }
  .main { flex: 1; min-width: 0; }
  h2 { font-size: 19px; font-weight: 600; margin: 2px 0 1px; line-height: 1.25; overflow-wrap: anywhere; }
  h2 .tick { margin-left: 6px; vertical-align: -3px; }
  .full h2 { color: var(--text-2); }
  .more { margin: -6px -12px 0 0; color: var(--text-2); }
  .sets { display: flex; flex-wrap: wrap; gap: 6px 10px; margin: 10px 0 2px; }
  .set { width: 64px; display: flex; flex-direction: column; align-items: center; gap: 3px; }
  .circle { width: 60px; height: 60px; border-radius: 30px; border: 2.5px solid var(--text-3); display: flex; align-items: center; justify-content: center; font-size: 20px; font-weight: 600; color: var(--text-2); }
  .set.done .circle { background: var(--e); border-color: var(--e); color: var(--on-e); }
  .set.sel .circle { box-shadow: 0 0 0 2px var(--card), 0 0 0 4px var(--text); }
  .set:active .circle { transform: scale(.94); }
  .lab { font-size: 12px; min-height: 16px; color: var(--text-2); white-space: nowrap; }
  .lab.before { font-size: 11px; }
  .lab.own { margin-top: -3px; font-size: 11px; font-weight: 600; color: var(--text); }
  .forgot { padding: 14px 16px 16px; display: flex; flex-direction: column; gap: 8px; }
  .forgot p { margin: 0; }
  .forgot .field { background: var(--card-2); }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .bad { color: var(--danger); }
  .btn { white-space: nowrap; }
</style>
