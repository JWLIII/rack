<script lang="ts">
  import { store } from '../lib/store.svelte';
  let { day }: { day: string } = $props();
  let paused = $derived(!!store.active?.start);
  function go() { if (paused) store.resume(); else store.start(day); store.closeSheet(); }
</script>

<h2 class="sheet-title">{paused ? 'The clock is paused' : 'Start the clock?'}</h2>
<p class="pad muted">Your set is saved, but the clock isn’t running.</p>
<div class="pad two">
  <button class="btn primary" onclick={go}>{paused ? 'Resume clock' : 'Start clock'}</button>
  <button class="btn gray" onclick={() => { store.quietClock(); store.closeSheet(); }}>Not now</button>
</div>

<style>p { margin-top: 0; margin-bottom: 16px; } .two { display: grid; gap: 10px; }</style>
