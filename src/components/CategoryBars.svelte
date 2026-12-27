<script lang="ts">
  import { EFFORT_KEYS, effortLabel } from '../lib/types';
  import type { CategoryTotal } from '../lib/summary';
  let { categories }: { categories: CategoryTotal[] } = $props();
  let top = $derived(Math.max(1, ...categories.map((c) => c.total)));
  let open = $state<string | null>(null);
</script>

<div class="group">
  {#each categories as c (c.category)}
    <button class="cat" disabled={!c.total} aria-expanded={open === c.category} onclick={() => (open = open === c.category ? null : c.category)}>
      <span class="name">{c.category}</span>
      <span class="track" aria-hidden="true">
        {#if c.total}<span class="bar" style="width:{(c.total / top) * 100}%">
          {#each EFFORT_KEYS as e}{#if c.counts[e]}<span class="seg" data-effort={e} style="flex:{c.counts[e]}"></span>{/if}{/each}
        </span>{/if}
      </span>
      <span class="n num" class:muted={!c.total}>{c.total}</span>
    </button>
    {#if open === c.category && c.total}
      <div class="detail small">
        {#each EFFORT_KEYS as e}<span data-effort={e}><i></i>{effortLabel(e)} <strong class="num">{c.counts[e]}</strong></span>{/each}
      </div>
    {/if}
  {/each}
  <div class="legend small muted" aria-hidden="true">
    {#each EFFORT_KEYS as e}<span data-effort={e}><i></i>{effortLabel(e)}</span>{/each}
  </div>
</div>

<style>
  .group { padding: 6px 0 0; }
  .cat { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 44px; padding: 0 16px; text-align: left; }
  .cat:not(:disabled):active { background: var(--fill); }
  .name { width: 82px; font-size: 15px; flex: none; }
  .track { flex: 1; height: 18px; display: block; }
  .bar { display: flex; gap: 2px; height: 100%; border-radius: 0 4px 4px 0; overflow: hidden; min-width: 4px; }
  .seg { background: var(--e); min-width: 2px; }
  .n { width: 34px; text-align: right; font-weight: 600; }
  i { width: 10px; height: 10px; border-radius: 3px; background: var(--e); display: inline-block; margin-right: 5px; }
  .detail, .legend { display: flex; flex-wrap: wrap; gap: 6px 14px; padding: 4px 16px 12px; }
  .detail span, .legend span { display: inline-flex; align-items: center; }
  .detail strong { margin-left: 4px; }
  .legend { border-top: .5px solid var(--sep); padding: 10px 16px 12px; margin-top: 6px; }
</style>
