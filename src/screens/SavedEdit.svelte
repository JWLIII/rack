<script lang="ts">
  import { store } from '../lib/store.svelte';
  import Icon from '../components/Icon.svelte';
  import LineList from '../components/LineList.svelte';
  let { id }: { id: string } = $props();
  let s = $derived(store.savedById(id));
  let lines = $derived(store.lines('saved', id));
</script>

<div class="page pushed">
  <div class="navbar">
    <div class="left"><button class="navbtn" onclick={() => store.pop()}><Icon name="back" />Saved</button></div><div class="right"></div>
  </div>
  {#if s}
    <h1 class="large-title">{s.name}</h1>
    <div class="section"><div class="group"><label class="row"><span>Name</span>
      <input class="grow" value={s.name} maxlength="40" enterkeyhint="done" onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        onchange={(e) => { store.renameSaved(id, e.currentTarget.value); if (!e.currentTarget.value.trim()) e.currentTarget.value = s!.name; }} /></label></div></div>
    {#if lines.length}
      <div class="section"><div class="section-header"><span>Exercises</span><span>Sets</span></div><LineList kind="saved" owner={id} />
        <div class="section-footer">Changes here apply the next time you use this workout. Days you already planned stay as they are.</div></div>
    {:else}<div class="empty"><strong>No exercises yet</strong>Add some to build this workout.</div>{/if}
    <div class="pad"><button class="btn primary" onclick={() => store.openSheet('PickExercises', { onadd: (ids: string[]) => store.addToList('saved', id, ids) })}><Icon name="plus" size={20} /> Add exercises</button></div>
    <div class="spacer"></div>
    <div class="section"><div class="group"><button class="row destructive" onclick={() => { store.deleteSaved(id); store.pop(); }}>Delete saved workout</button></div></div>
  {/if}
</div>
<style>.grow { text-align: right; }</style>
