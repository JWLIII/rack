<script lang="ts">
  // The exercises in a planned day or saved workout: change sets, drag to reorder, swipe to remove.
  import { store, type Line, type ListKind } from '../lib/store.svelte';
  import { DragList } from '../lib/drag.svelte';
  import Icon from './Icon.svelte';
  import Stepper from './Stepper.svelte';
  import SwipeRow from './SwipeRow.svelte';
  let { kind, owner }: { kind: ListKind; owner: string } = $props();
  let lines = $derived(store.lines(kind, owner));
  const d = new DragList((from, to) => store.moveLine(kind, owner, from, to));
  const menu = (l: Line) => { if (!d.wasDrag()) store.openSheet('LineMenu', { kind, owner, id: l.id }); };
</script>

<div class="group" class:dragging={!!d.drag} bind:this={d.list}>
  {#each lines as l, i (l.id)}
    <div class="item" class:lift={d.drag?.from === i} style="transform: translateY({d.offset(i)}px)">
      <SwipeRow onaction={() => store.removeLine(kind, l)}>
        <div class="row">
          <div class="main"><div class="nm">{l.exercise.name}</div><div class="sub">{l.exercise.category}</div></div>
          <Stepper value={l.sets} min={kind === 'day' ? store.minSets(l.id) : 1} label={l.exercise.name} onchange={(n) => store.setCount(kind, l, n)} />
          <button class="handle" aria-label="Reorder {l.exercise.name}. Drag, or tap for Move up and Move down."
            onpointerdown={(e) => d.down(e, i)} onpointermove={d.move} onpointerup={d.up} onpointercancel={d.cancel} onclick={() => menu(l)}>
            <Icon name="grip" size={22} />
          </button>
        </div>
      </SwipeRow>
    </div>
  {/each}
</div>

<style>
  .row { padding: 8px 4px 8px 16px; min-height: 62px; gap: 8px; }
  .nm { line-height: 1.25; overflow-wrap: anywhere; }
</style>
