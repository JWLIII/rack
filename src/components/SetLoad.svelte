<script lang="ts">
  // Optional weight and reps for a completed set. Every keystroke is saved, so there is nothing to confirm.
  import { untrack } from 'svelte';
  import { store } from '../lib/store.svelte';
  import type { SetRow } from '../lib/types';
  let { set, ondone }: { set: SetRow; ondone: () => void } = $props();
  let weight = $state(untrack(() => set.weight?.toString() ?? ''));
  let reps = $state(untrack(() => set.reps?.toString() ?? ''));
  const save = () => store.logLoad(set, weight, reps);
  const key = (e: KeyboardEvent) => { if (e.key === 'Enter') ondone(); };
</script>

<div class="load">
  <label><input bind:value={weight} oninput={save} onkeydown={key} inputmode="decimal" autocomplete="off" maxlength="6" placeholder="–" aria-label="Weight in pounds" /><span>lb</span></label>
  <label><input bind:value={reps} oninput={save} onkeydown={key} inputmode="numeric" autocomplete="off" maxlength="4" placeholder="–" aria-label="Reps" /><span>reps</span></label>
  <button onclick={ondone}>Done</button>
</div>

<style>
  .load { display: grid; grid-template-columns: 1fr 1fr auto; gap: 8px; margin-top: 8px; }
  label { display: flex; align-items: center; gap: 4px; min-width: 0; min-height: 48px; padding: 0 12px; border-radius: 12px; background: var(--fill); }
  input { flex: 1; min-width: 0; width: 0; border: 0; background: transparent; outline: none; font-size: 17px; font-weight: 600; min-height: 48px; }
  label:focus-within { box-shadow: 0 0 0 2px var(--accent); }
  span { font-size: 14px; color: var(--text-2); }
  button { min-width: 64px; min-height: 48px; color: var(--accent); font-weight: 600; }
</style>
