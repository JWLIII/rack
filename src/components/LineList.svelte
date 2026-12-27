<script lang="ts">
  // The exercises in a planned day or saved workout: change sets, drag to reorder, swipe to remove.
  import { store, type Line, type ListKind } from '../lib/store.svelte';
  import Icon from './Icon.svelte';
  import Stepper from './Stepper.svelte';
  import SwipeRow from './SwipeRow.svelte';
  let { kind, owner }: { kind: ListKind; owner: string } = $props();
  let lines = $derived(store.lines(kind, owner));
  let list: HTMLElement;

  let drag = $state<{ from: number; to: number; dy: number; h: number } | null>(null);
  let rects: { mid: number }[] = [];
  let scroller: HTMLElement | null = null;
  let startY = 0, startScroll = 0, y = 0, moved = false, frame = 0;

  function down(e: PointerEvent, i: number) {
    if (e.button) return;
    e.stopPropagation(); // keep the swipe gesture out of it
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    scroller = list.closest('.page, .content');
    rects = [...list.children].map((c) => { const r = c.getBoundingClientRect(); return { mid: r.top + r.height / 2 }; });
    startY = y = e.clientY; startScroll = scroller?.scrollTop ?? 0; moved = false;
    drag = { from: i, to: i, dy: 0, h: (list.children[i] as HTMLElement).offsetHeight };
    frame = requestAnimationFrame(tick);
  }
  function tick() {
    if (!drag) return;
    if (scroller && moved) {
      const r = scroller.getBoundingClientRect(), edge = 90;
      if (y < r.top + edge) scroller.scrollTop -= Math.min(12, (r.top + edge - y) / 6);
      else if (y > r.bottom - edge) scroller.scrollTop += Math.min(12, (y - r.bottom + edge) / 6);
      place();
    }
    frame = requestAnimationFrame(tick);
  }
  function place() {
    if (!drag) return;
    const dy = y - startY + ((scroller?.scrollTop ?? 0) - startScroll);
    const mid = rects[drag.from].mid + dy;
    const to = rects.filter((r, i) => i !== drag!.from && r.mid < mid).length;
    drag = { ...drag, dy, to };
  }
  function move(e: PointerEvent) { if (!drag) return; y = e.clientY; if (Math.abs(y - startY) > 5) moved = true; if (moved) place(); }
  function up(cancel = false) {
    cancelAnimationFrame(frame);
    const d = drag; drag = null;
    if (d && moved && !cancel && d.to !== d.from) store.moveLine(kind, owner, d.from, d.to);
  }
  function offset(i: number) {
    if (!drag) return 0;
    if (i === drag.from) return drag.dy;
    if (i > drag.from && i <= drag.to) return -drag.h;
    if (i < drag.from && i >= drag.to) return drag.h;
    return 0;
  }
  const menu = (l: Line) => { if (moved) { moved = false; return; } store.openSheet('LineMenu', { kind, owner, id: l.id }); };
</script>

<div class="group" class:dragging={!!drag} bind:this={list}>
  {#each lines as l, i (l.id)}
    <div class="item" class:lift={drag?.from === i} style="transform: translateY({offset(i)}px)">
      <SwipeRow onaction={() => store.removeLine(kind, l)}>
        <div class="row">
          <div class="main"><div class="nm">{l.exercise.name}</div><div class="sub">{l.exercise.category}</div></div>
          <Stepper value={l.sets} min={kind === 'day' ? store.minSets(l.id) : 1} label={l.exercise.name} onchange={(n) => store.setCount(kind, l, n)} />
          <button class="handle" aria-label="Reorder {l.exercise.name}. Drag, or tap for Move up and Move down."
            onpointerdown={(e) => down(e, i)} onpointermove={move} onpointerup={() => up()} onpointercancel={() => up(true)} onclick={() => menu(l)}>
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
  .item { position: relative; background: var(--card); }
  .item:not(:last-child)::after { content: ''; position: absolute; left: 16px; right: 0; bottom: 0; height: .5px; background: var(--sep); }
  .dragging .item { transition: transform .18s ease; }
  .dragging .item.lift { transition: none; z-index: 2; box-shadow: 0 6px 20px rgba(0, 0, 0, .22); }
  .group.dragging { overflow: visible; }
  .handle { width: 44px; height: 48px; display: inline-flex; align-items: center; justify-content: center; color: var(--text-2); touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; cursor: grab; }
</style>
