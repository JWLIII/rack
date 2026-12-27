<script lang="ts">
  import { store } from '../lib/store.svelte';
  import { normalName } from '../lib/plan';
  import WeekRows from '../components/WeekRows.svelte';
  let { week }: { week: string } = $props();
  let name = $state('');
  let same = $derived(store.savedWeeks.find((w) => normalName(w.name) === normalName(name)));
  function save() { store.saveWeek(week, name); store.closeSheet(); }
</script>

<div class="navbar"><div class="left"><button class="navbtn" onclick={() => store.closeSheet()}>Cancel</button></div><div class="title">Save this week</div>
  <div class="right"><button class="navbtn strong" disabled={!name.trim()} onclick={save}>{same ? 'Replace' : 'Save'}</button></div></div>
<div class="spacer"></div>
<div class="section"><div class="group"><label class="row"><input class="grow" bind:value={name} placeholder="Name, like Week A" aria-label="Name" maxlength="40" /></label></div>
  <div class="section-footer">{same ? `This replaces what’s saved in “${same.name}”.` : 'Saves all seven days with their exercises, order and sets.'}</div></div>
{#if store.savedWeeks.length}<div class="section"><div class="section-header">Or replace one you saved</div>
  <WeekRows onpick={(id) => (name = store.savedById(id)!.name)} /></div>{/if}
