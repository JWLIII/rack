<script lang="ts">
  import { store } from '../lib/store.svelte';
  let { week }: { week: string } = $props();
  let days = $derived(store.weekDays(week));
  let pick = $state<string[]>(Array(7).fill(''));
  function fill() { pick.forEach((s, i) => { if (s) store.useSaved(s, days[i].id); }); store.closeSheet(); }
</script>

<div class="navbar"><div class="left"><button class="navbtn" onclick={() => store.closeSheet()}>Cancel</button></div><div class="title">Use saved workouts</div><div class="right"></div></div>
<div class="spacer"></div>
<div class="section"><div class="group">
  {#each days as d, i (d.id)}
    <label class="row"><span class="main">Day {d.day}</span>
      <select bind:value={pick[i]} aria-label="Day {d.day}"><option value="">Rest</option>{#each store.saved as s}<option value={s.id}>{s.name}</option>{/each}</select></label>
  {/each}
</div><div class="section-footer">Each day gets its own copy, so you can change it without affecting the saved workout.</div></div>
<div class="pad"><button class="btn primary" disabled={!pick.some(Boolean)} onclick={fill}>Fill week</button></div>

<style>
  .row { min-height: 52px; }
  select { border: 0; background: transparent; color: var(--accent); min-height: 44px; max-width: 60%; font-size: 17px; text-align: right; }
</style>
