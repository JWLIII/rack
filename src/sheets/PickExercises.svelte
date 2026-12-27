<script lang="ts">
  import { store } from '../lib/store.svelte';
  import { CATEGORIES, type ExerciseRow } from '../lib/types';
  import { normalName } from '../lib/plan';
  import Icon from '../components/Icon.svelte';
  let { onadd }: { onadd: (ids: string[]) => void } = $props();
  let q = $state('');
  let cat = $state<string | null>(null);
  let ticked = $state<string[]>([]);
  let list = $derived(q.trim() ? store.exercises.filter((e) => normalName(e.name).includes(normalName(q))) : store.exercises.filter((e) => e.category === cat));
  const inCat = (c: string) => store.exercises.filter((e) => e.category === c);
  const toggle = (id: string) => (ticked = ticked.includes(id) ? ticked.filter((x) => x !== id) : [...ticked, id]);
  const create = () => store.openSheet('ExerciseForm', { category: cat ?? undefined, name: q.trim(), ondone: (id: string) => {
    if (!ticked.includes(id)) ticked = [...ticked, id];
    q = ''; cat = store.exercise(id)?.category ?? cat;
  } });
</script>

{#snippet row(e: ExerciseRow)}
  {@const on = ticked.includes(e.id)}
  <button class="row" role="checkbox" aria-checked={on} onclick={() => { (document.activeElement as HTMLElement)?.blur?.(); toggle(e.id); }}>
    <span class="box" class:on>{#if on}<Icon name="check" size={16} stroke={3.5} />{/if}</span>
    <div class="main"><div class="nm">{e.name}</div>{#if q.trim() || e.note}<div class="sub wrap">{[q.trim() ? e.category : '', e.note].filter(Boolean).join(' · ')}</div>{/if}</div>
  </button>
{/snippet}

<div class="navbar">
  <div class="left">{#if cat && !q.trim()}<button class="navbtn" onclick={() => (cat = null)}><Icon name="back" />All</button>{:else}<button class="navbtn" onclick={() => store.closeSheet()}>Cancel</button>{/if}</div>
  <div class="title">{q.trim() ? 'Search' : cat ?? 'Add exercises'}</div>
  <div class="right"></div>
</div>
<div class="pad"><div class="search"><span class="glyph"><Icon name="search" size={18} /></span><input type="search" bind:value={q} placeholder="Search all exercises" aria-label="Search all exercises" /></div></div>
<div class="spacer"></div>

<div class="section">
  {#if q.trim() || cat}
    {#if list.length}<div class="group">{#each list as e (e.id)}{@render row(e)}{/each}<button class="row action left" onclick={create}><Icon name="plus" size={20} /> Add new exercise</button></div>
    {:else}<div class="empty"><strong>{q.trim() ? 'No matches' : 'No exercises yet'}</strong>Add one and it’s ticked right away.<div class="spacer"></div><button class="btn secondary" onclick={create}>Add exercise</button></div>{/if}
  {:else}
    <div class="group">
      {#each CATEGORIES as c}
        {@const n = inCat(c).filter((e) => ticked.includes(e.id)).length}
        <button class="row tall" onclick={() => (cat = c)}><span class="main">{c}</span>{#if n}<span class="badge accent">{n} ticked</span>{/if}<span class="value">{inCat(c).length}</span><span class="chev">›</span></button>
      {/each}
    </div>
  {/if}
</div>
{#if ticked.length}<div class="sticky-foot"><button class="btn primary" onclick={() => { onadd($state.snapshot(ticked)); store.closeSheet(); }}>Add ({ticked.length})</button></div>{/if}

<style>
  .tall { min-height: 50px; }
  .row { min-height: 50px; }
  .box { width: 26px; height: 26px; border-radius: 13px; border: 2px solid var(--text-3); display: inline-flex; align-items: center; justify-content: center; flex: none; }
  .box.on { background: var(--accent); border-color: var(--accent); color: #fff; }
</style>
