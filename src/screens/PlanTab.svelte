<script lang="ts">
  import { store } from '../lib/store.svelte';
  import { addDays, shortDay, weekFromKey, weekLabel } from '../lib/dates';
  import Icon from '../components/Icon.svelte';
  import SyncDot from '../components/SyncDot.svelte';
  import DayRow from '../components/DayRow.svelte';
  import { planView } from '../lib/view.svelte';

  let week = $derived(store.week(planView.offset));
  let days = $derived(store.weekDays(week));
  let isEmpty = $derived(store.weekEmpty(week));
  let lastEmpty = $derived(store.weekEmpty(addDays(week, -7)));
  let name = $derived(planView.offset === 0 ? 'This week' : planView.offset === 1 ? 'Next week' : planView.offset === -1 ? 'Last week' : 'Week');
  let noWeeks = $derived(!store.savedWeeks.length);
</script>

<div class="page">
  <div class="navbar"><div class="left"></div><div class="right"><SyncDot /></div></div>
  <h1 class="large-title">Plan</h1>
  <div class="weeknav">
    <button class="icon-btn" aria-label="Previous week" onclick={() => planView.offset--}><Icon name="back" /></button>
    <div class="center"><strong>{name}</strong><div class="small muted">{weekLabel(weekFromKey(week, store.weekStart))}</div></div>
    <button class="icon-btn" aria-label="Next week" onclick={() => planView.offset++}><Icon name="next" /></button>
  </div>

  {#if isEmpty && planView.blank !== week}
    <div class="section">
      <div class="section-header">Fill this week</div>
      <div class="group">
        <button class="row" disabled={lastEmpty} class:off={lastEmpty} onclick={() => store.copyLastWeek(week)}>
          <span class="main">Copy last week{#if lastEmpty}<span class="sub">The week before is empty</span>{/if}</span><span class="chev">›</span></button>
        <button class="row" disabled={noWeeks} class:off={noWeeks} onclick={() => store.openSheet('PickWeek', { week })}>
          <span class="main">Use a saved week{#if noWeeks}<span class="sub">You haven’t saved a week yet</span>{/if}</span><span class="chev">›</span></button>
        <button class="row" onclick={() => store.openSheet('FillWeek', { week })}><span class="main">Use saved workouts</span><span class="chev">›</span></button>
        <button class="row" onclick={() => (planView.blank = week)}><span class="main">Start blank</span><span class="chev">›</span></button>
      </div>
    </div>
  {/if}

  <div class="section">
    <div class="group">
      {#each days as d (d.id)}
        {@const w = store.finishedFor(d.id)}
        <button class="row day" onclick={() => store.push('DayEdit', { id: d.id })}>
          <DayRow id={d.id} />
          {#if w}<span class="small muted">{shortDay(w.date)}</span><span class="tick" aria-label="Done"><Icon name="check" size={20} stroke={3} /></span>{/if}
          <span class="chev">›</span>
        </button>
      {/each}
      {#if !isEmpty}<button class="row action" onclick={() => store.openSheet('ReorderDays', { week })}>Reorder days</button>
        <button class="row action" onclick={() => store.openSheet('SaveWeek', { week })}>Save this week</button>{/if}
    </div>
  </div>

  <div class="section">
    <div class="section-header">Library</div>
    <div class="group">
      <button class="row" onclick={() => store.push('SavedList')}><span class="main">Saved workouts</span><span class="value">{store.saved.length}</span><span class="chev">›</span></button>
      <button class="row" onclick={() => store.push('SavedWeeks')}><span class="main">Saved weeks</span><span class="value">{store.savedWeeks.length}</span><span class="chev">›</span></button>
      <button class="row" onclick={() => store.push('Exercises')}><span class="main">Exercises</span><span class="value">{store.exercises.length}</span><span class="chev">›</span></button>
    </div>
  </div>
</div>

<style>
  .weeknav { display: flex; align-items: center; justify-content: space-between; margin: 0 8px 14px; }
  .day { min-height: 60px; }
  .off { opacity: .45; }
  .main .sub { display: block; }
</style>
