<script lang="ts">
  import { store } from '../lib/store.svelte';
  import { DragList } from '../lib/drag.svelte';
  import DayRow from '../components/DayRow.svelte';
  import Icon from '../components/Icon.svelte';
  let { week }: { week: string } = $props();
  const d = new DragList((from, to) => store.moveDay(week, from, to));
</script>

<div class="navbar"><div class="left"></div><div class="title">Reorder days</div><div class="right"><button class="navbtn strong" onclick={() => store.closeSheet()}>Done</button></div></div>
<div class="spacer"></div>
<div class="section">
  <div class="group" class:dragging={!!d.drag} bind:this={d.list}>
    {#each store.weekDays(week) as day, i (day.id)}
      <div class="item" class:lift={d.drag?.from === i} style="transform: translateY({d.offset(i)}px)">
        <div class="row">
          <DayRow id={day.id} />
          {#if store.finishedFor(day.id)}<span class="tick" aria-label="Done"><Icon name="check" size={18} stroke={3} /></span>{/if}
          <button class="mv" aria-label="Move Day {day.day} up" disabled={i === 0} onclick={() => store.moveDay(week, i, i - 1)}><Icon name="up" size={20} /></button>
          <button class="mv" aria-label="Move Day {day.day} down" disabled={i === 6} onclick={() => store.moveDay(week, i, i + 1)}><Icon name="down" size={20} /></button>
          <button class="handle" aria-label="Drag Day {day.day}" onpointerdown={(e) => d.down(e, i)} onpointermove={d.move} onpointerup={d.up} onpointercancel={d.cancel}><Icon name="grip" size={22} /></button>
        </div>
      </div>
    {/each}
  </div>
  <div class="section-footer">Drag a day to a new spot. The days renumber themselves, and finished workouts move with their day.</div>
</div>

<style>
  .row { padding: 6px 4px 6px 16px; min-height: 62px; gap: 0; }
  .tick { margin-right: 4px; }
  .mv { width: 44px; height: 48px; display: inline-flex; align-items: center; justify-content: center; color: var(--accent); }
  .mv:disabled { color: var(--text-3); }
</style>
