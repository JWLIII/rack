<script lang="ts">
  import { store } from '../lib/store.svelte';
  let { day }: { day?: string } = $props();
  // svelte-ignore state_referenced_locally
  let name = $state(day ? store.day(day).name : '');
  let taken = $derived(store.saved.some((s) => s.name.toLowerCase() === name.trim().toLowerCase()));
  function save() {
    const id = store.newSaved(name, day);
    store.closeSheet();
    if (day) store.showToast(`Saved “${name.trim()}”`); else store.push('SavedEdit', { id });
  }
</script>

<div class="navbar"><div class="left"><button class="navbtn" onclick={() => store.closeSheet()}>Cancel</button></div><div class="title">{day ? 'Save as a workout' : 'New saved workout'}</div>
  <div class="right"><button class="navbtn strong" disabled={!name.trim() || taken} onclick={save}>Save</button></div></div>
<div class="spacer"></div>
<div class="section"><div class="group"><label class="row"><input class="grow" bind:value={name} placeholder="Name, like Push 2" aria-label="Name" maxlength="40" /></label></div>
  {#if taken}<div class="section-footer">You already have a saved workout with that name.</div>{/if}</div>
