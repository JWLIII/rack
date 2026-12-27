<script lang="ts">
  import { store, type ListKind } from '../lib/store.svelte';
  import Stepper from '../components/Stepper.svelte';
  let { kind, owner, id, workout = false }: { kind: ListKind; owner: string; id: string; workout?: boolean } = $props();
  let lines = $derived(store.lines(kind, owner));
  let i = $derived(lines.findIndex((l) => l.id === id));
  let l = $derived(lines[i]);
</script>

{#if l}
  <h2 class="sheet-title">{l.exercise.name}</h2>
  <div class="section"><div class="group">
    {#if workout}<div class="row"><span class="main">Sets</span><Stepper value={l.sets} min={kind === 'day' ? store.minSets(id) : 1} label={l.exercise.name} onchange={(n) => store.setCount(kind, l, n)} /></div>{/if}
    <button class="row action" disabled={i === 0} onclick={() => store.moveLine(kind, owner, i, i - 1)}>Move up</button>
    <button class="row action" disabled={i === lines.length - 1} onclick={() => store.moveLine(kind, owner, i, i + 1)}>Move down</button>
    {#if workout}<button class="row action" onclick={() => { store.closeSheet(); store.tab = 'plan'; store.stacks.plan = []; store.push('DayEdit', { id: owner }); }}>Drag to reorder…</button>{/if}
    <button class="row destructive" onclick={() => { store.removeLine(kind, l); store.closeSheet(); }}>Remove exercise</button>
  </div><div class="section-footer center" aria-live="polite">Number {i + 1} of {lines.length}</div></div>
  <div class="pad"><button class="btn gray" onclick={() => store.closeSheet()}>Done</button></div>
{/if}

<style>.row { min-height: 52px; } .row:disabled { color: var(--text-3); }</style>
