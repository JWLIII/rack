<script lang="ts">
  import type { Snippet } from 'svelte';
  import { EFFORTS, type Effort } from '../lib/types';
  let { value, onpick, onundo, children }: { value: Effort; onpick: (e: Effort) => void; onundo?: () => void; children?: Snippet } = $props();
</script>

<div class="pick" role="group" aria-label="How hard was it?">
  {#each EFFORTS as e}
    <button data-effort={e.id} class:on={value === e.id} aria-pressed={value === e.id} onclick={() => onpick(e.id)}>{e.label}</button>
  {/each}
</div>
{@render children?.()}
{#if onundo}<button class="undo" onclick={onundo}>Undo this set</button>{/if}

<style>
  .pick { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 8px; animation: in .18s ease; }
  .pick button { min-height: 60px; border-radius: 14px; background: var(--e); color: var(--on-e); font-weight: 600; font-size: 16px; }
  .pick button.on { box-shadow: 0 0 0 2px var(--card), 0 0 0 4px var(--text); }
  .pick button:active { opacity: .75; }
  .undo { width: 100%; min-height: 48px; color: var(--danger); margin-top: 6px; }
  @keyframes in { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
  @media (prefers-reduced-motion: reduce) { .pick { animation: none; } }
</style>
