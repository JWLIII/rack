<script lang="ts">
  // Total sets per day or per month. Tapping a column opens it when onpick is given.
  let { items, onpick }: { items: { key: string; label: string; name: string; value: number; now?: boolean }[]; onpick?: (key: string) => void } = $props();
  let top = $derived(Math.max(1, ...items.map((i) => i.value)));
</script>

<div class="group cols" style="grid-template-columns: repeat({items.length}, 1fr)">
  {#each items as i (i.key)}
    <button disabled={!onpick || !i.value} onclick={() => onpick?.(i.key)} aria-label="{i.name}: {i.value} sets">
      <span class="v num" class:muted={!i.value}>{i.value || '–'}</span>
      <span class="t"><span class="b" style="height:{(i.value / top) * 100}%"></span></span>
      <span class="l" class:now={i.now}>{i.label}</span>
    </button>
  {/each}
</div>

<style>
  .cols { display: grid; gap: 2px; padding: 14px 10px 10px; }
  button { display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 0; font-size: 13px; }
  .t { height: 90px; width: 100%; display: flex; align-items: flex-end; justify-content: center; border-bottom: .5px solid var(--sep); }
  .b { width: 62%; max-width: 24px; background: var(--accent); border-radius: 4px 4px 0 0; }
  .v { font-weight: 600; font-size: 12px; }
  .l { color: var(--text-2); font-size: 12px; }
  .now { color: var(--accent); font-weight: 700; }
</style>
