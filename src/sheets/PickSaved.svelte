<script lang="ts">
  import { store } from '../lib/store.svelte';
  let { onpick }: { onpick: (id: string) => void } = $props();
</script>

<div class="navbar"><div class="left"><button class="navbtn" onclick={() => store.closeSheet()}>Cancel</button></div><div class="title">Saved workouts</div><div class="right"></div></div>
<div class="spacer"></div>
{#if store.saved.length}
  <div class="section"><div class="group">
    {#each store.saved as s (s.id)}
      <button class="row" onclick={() => { onpick(s.id); store.closeSheet(); }}><div class="main"><div class="name">{s.name}</div><div class="sub">{store.lines('saved', s.id).length} exercises</div></div></button>
    {/each}
  </div></div>
{:else}<div class="empty"><strong>No saved workouts</strong>Build a day, then save it as a workout.</div>{/if}
