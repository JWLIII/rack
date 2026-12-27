<script lang="ts">
  import { store } from '../lib/store.svelte';
  import WeekRows from '../components/WeekRows.svelte';
  let { week }: { week: string } = $props();
</script>

<div class="navbar"><div class="left"><button class="navbtn" onclick={() => store.closeSheet()}>Cancel</button></div><div class="title">Use a saved week</div><div class="right"></div></div>
<div class="spacer"></div>
<div class="section"><WeekRows onpick={(id) => { store.useWeek(id, week); store.closeSheet(); }} />
  <div class="section-footer">You get a copy, so you can change the week without affecting the saved one.</div></div>
