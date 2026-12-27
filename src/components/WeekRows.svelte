<script lang="ts">
  import { store } from '../lib/store.svelte';
  let { onpick, chev = false }: { onpick: (id: string) => void; chev?: boolean } = $props();
  const about = (id: string) => {
    const days = store.weekDays(id).filter((d) => store.lines('day', d.id).length);
    return `${days.length} workout day${days.length === 1 ? '' : 's'}${days.some((d) => d.name) ? ` · ${days.map((d) => d.name || `Day ${d.day}`).join(', ')}` : ''}`;
  };
</script>

<div class="group">
  {#each store.savedWeeks as w (w.id)}
    <button class="row" onclick={() => onpick(w.id)}><div class="main"><div class="name">{w.name}</div><div class="sub">{about(w.id)}</div></div>{#if chev}<span class="chev">›</span>{/if}</button>
  {/each}
</div>
<style>.row { min-height: 56px; }</style>
