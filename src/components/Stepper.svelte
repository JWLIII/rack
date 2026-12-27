<script lang="ts">
  import Icon from './Icon.svelte';
  let { value, min = 1, max = 20, label, onchange }: { value: number; min?: number; max?: number; label: string; onchange: (n: number) => void } = $props();
</script>

<div class="stepper" role="group" aria-label="Sets for {label}">
  <button aria-label="One set fewer" disabled={value <= min} onclick={() => onchange(value - 1)}><Icon name="minus" size={18} /></button>
  <span class="num" aria-live="polite">{value}</span>
  <button aria-label="One set more" disabled={value >= max} onclick={() => onchange(value + 1)}><Icon name="plus" size={18} /></button>
</div>

<style>
  .stepper { display: flex; align-items: center; background: var(--fill); border-radius: 10px; flex: none; }
  button { width: 44px; height: 44px; display: inline-flex; align-items: center; justify-content: center; color: var(--accent); }
  button:disabled { color: var(--text-3); }
  span { min-width: 20px; text-align: center; font-weight: 600; }
</style>
