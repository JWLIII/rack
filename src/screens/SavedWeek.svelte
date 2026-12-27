<script lang="ts">
  import { store } from '../lib/store.svelte';
  import { planView } from '../lib/view.svelte';
  import Icon from '../components/Icon.svelte';
  import DayRow from '../components/DayRow.svelte';
  let { id }: { id: string } = $props();
  let w = $derived(store.savedById(id));
  function use(offset: number) {
    const week = store.week(offset), label = offset ? 'next week' : 'this week';
    const full = !store.weekEmpty(week);
    if (full && !confirm(`Replace what you’ve planned for ${label} with “${w!.name}”? Workouts you’ve done stay in your history.`)) return;
    if (!store.useWeek(id, week, full)) return;
    planView.offset = offset;
    store.stacks.plan = [];
  }
</script>

<div class="page pushed">
  <div class="navbar"><div class="left"><button class="navbtn" onclick={() => store.pop()}><Icon name="back" />Saved</button></div><div class="right"></div></div>
  {#if w}
    <h1 class="large-title">{w.name}</h1>
    <div class="section"><div class="group"><label class="row"><span>Name</span>
      <input class="grow" value={w.name} maxlength="40" enterkeyhint="done" onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        onchange={(e) => { store.renameSaved(id, e.currentTarget.value); e.currentTarget.value = store.savedById(id)!.name; }} /></label></div></div>
    <div class="section"><div class="group">
      <button class="row action" onclick={() => use(0)}>Use for this week</button>
      <button class="row action" onclick={() => use(1)}>Use for next week</button></div></div>
    <div class="section"><div class="group">{#each store.weekDays(id) as d (d.id)}<div class="row day"><DayRow id={d.id} /></div>{/each}</div>
      <div class="section-footer">To change this week, use it in your plan, edit the days, then save it again with the same name.</div></div>
    <div class="section"><div class="group"><button class="row destructive" onclick={() => { store.deleteSaved(id); store.pop(); }}>Delete saved week</button></div></div>
  {/if}
</div>
<style>.grow { text-align: right; } .day { min-height: 60px; }</style>
