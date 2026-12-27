<script lang="ts">
  import { store } from '../lib/store.svelte';
  import Icon from '../components/Icon.svelte';
</script>

<div class="page pushed">
  <div class="navbar">
    <div class="left"><button class="navbtn" onclick={() => store.pop()}><Icon name="back" />Plan</button></div>
    <div class="right"><button class="icon-btn" aria-label="New saved workout" onclick={() => store.openSheet('NameSaved')}><Icon name="plus" /></button></div>
  </div>
  <h1 class="large-title">Saved workouts</h1>
  {#if store.saved.length}
    <div class="section"><div class="group">
      {#each store.saved as s (s.id)}
        <button class="row" onclick={() => store.push('SavedEdit', { id: s.id })}>
          <div class="main"><div class="name">{s.name}</div><div class="sub">{store.lines('saved', s.id).length} exercises</div></div><span class="chev">›</span>
        </button>
      {/each}
    </div></div>
  {:else}<div class="empty"><strong>No saved workouts</strong>Tap + to make one, or save any day from your plan.</div>{/if}
</div>
