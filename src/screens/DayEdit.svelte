<script lang="ts">
  import { store } from '../lib/store.svelte';
  import { shortDay } from '../lib/dates';
  import Icon from '../components/Icon.svelte';
  import LineList from '../components/LineList.svelte';
  let { id }: { id: string } = $props();
  let day = $derived(store.day(id));
  let lines = $derived(store.lines('day', id));
  let from = $derived(store.savedById(day.saved_id));
  let done = $derived(store.finishedFor(id));
  function clear() {
    if (confirm(`Remove all ${lines.length} exercise${lines.length === 1 ? '' : 's'} from Day ${day.day}? It becomes a rest day.`)) store.clearDay(id);
  }
  const add = () => store.openSheet('PickExercises', { onadd: (ids: string[]) => store.addToList('day', id, ids) });
</script>

<div class="page pushed">
  <div class="navbar">
    <div class="left"><button class="navbtn" onclick={() => store.pop()}><Icon name="back" />Plan</button></div>
    <div class="right"></div>
  </div>
  <h1 class="large-title">Day {day.day}</h1>
  <div class="section"><div class="group"><label class="row"><span>Name</span>
    <input class="grow" value={day.name} placeholder="Optional, like Push" maxlength="40" enterkeyhint="done"
      onchange={(e) => store.nameDay(id, e.currentTarget.value)} onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /></label></div></div>

  {#if lines.length}
    <div class="section">
      <div class="section-header"><span>Exercises</span><span>Sets</span></div>
      <LineList kind="day" owner={id} />
      {#if done}<div class="section-footer">You did this day on {shortDay(done.date)}. Changes here don’t affect that workout’s history.</div>{/if}
    </div>
  {:else}
    <div class="empty"><strong>Rest</strong>Add exercises to make this a workout day.</div>
  {/if}

  <div class="pad"><button class="btn primary" onclick={add}><Icon name="plus" size={20} /> Add exercises</button></div>
  <div class="spacer"></div>
  <div class="section"><div class="group">
    <button class="row action" onclick={() => store.openSheet('PickSaved', { onpick: (s: string) => store.useSaved(s, id) })}>Add a saved workout</button>
    {#if lines.length}
      {#if from}<button class="row action" onclick={() => store.updateSavedFrom(id)}>Update saved workout “{from.name}”</button>{/if}
      <button class="row action" onclick={() => store.openSheet('NameSaved', { day: id })}>Save as a new workout</button>
      <button class="row destructive" onclick={clear}>Remove all exercises</button>
    {/if}
  </div></div>
</div>
<style>.grow { text-align: right; }</style>
