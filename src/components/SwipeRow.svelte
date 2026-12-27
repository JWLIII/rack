<script lang="ts">
  // Swipe left to reveal one action. Vertical movement is left to the page, so scrolling still works.
  import type { Snippet } from 'svelte';
  let { children, label = 'Remove', onaction }: { children: Snippet; label?: string; onaction: () => void } = $props();
  const W = 92;
  let x = $state(0);
  let dragging = $state(false);
  let start: { x: number; y: number; base: number } | null = null;
  let horizontal: boolean | null = null;
  let swiped = false;

  function down(e: PointerEvent) { start = { x: e.clientX, y: e.clientY, base: x }; horizontal = null; swiped = false; }
  function move(e: PointerEvent) {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (horizontal === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      horizontal = Math.abs(dx) > Math.abs(dy);
      if (horizontal) (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    }
    if (horizontal) { swiped = dragging = true; x = Math.min(0, Math.max(-W - 30, start.base + dx)); }
  }
  function up() { if (start && horizontal) x = x < -W / 2 ? -W : 0; start = null; dragging = false; }
  // A swipe that ends on a button must not also press it, and a tap on an open row just closes it.
  function click(e: MouseEvent) { if (swiped || x !== 0) { e.stopPropagation(); e.preventDefault(); if (!swiped) x = 0; swiped = false; } }
</script>

<div class="swipe">
  <button class="act" style="width:{W}px" tabindex={x === 0 ? -1 : 0} aria-hidden={x === 0} onclick={() => { x = 0; onaction(); }}>{label}</button>
  <div class="front" role="presentation" style="transform: translateX({x}px); transition: {dragging ? 'none' : 'transform .25s ease'}"
    onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onclickcapture={click}>
    {@render children()}
  </div>
</div>

<style>
  .swipe { position: relative; overflow: hidden; touch-action: pan-y; }
  .act { position: absolute; right: 0; top: 0; bottom: 0; background: var(--danger); color: #fff; font-weight: 600; font-size: 15px; }
  .front { position: relative; background: var(--card); }
</style>
