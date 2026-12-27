<script lang="ts">
  import { store } from '../lib/store.svelte';
  import { CATEGORIES, type ExerciseRow } from '../lib/types';
  import { normalName } from '../lib/plan';
  import Icon from '../components/Icon.svelte';
  let q = $state('');
  let cat = $state<string | null>(null);
  let hits = $derived(q.trim() ? store.exercises.filter((e) => normalName(e.name).includes(normalName(q))) : cat === 'Archived' ? store.archived : store.exercises.filter((e) => e.category === cat));
  const count = (c: string) => store.exercises.filter((e) => e.category === c).length;
  const add = () => store.openSheet('ExerciseForm', { category: cat && cat !== 'Archived' ? cat : undefined, name: q.trim() });
</script>

{#snippet row(e: ExerciseRow)}
  <button class="row" onclick={() => store.openSheet('ExerciseForm', { exercise: e })}>
    <div class="main"><div class="nm">{e.name}</div>{#if q || cat === 'Archived' || e.note}<div class="sub wrap">{[q || cat === 'Archived' ? e.category : '', e.note].filter(Boolean).join(' · ')}</div>{/if}</div>
    <span class="chev">›</span>
  </button>
{/snippet}

<div class="page pushed">
  <div class="navbar">
    <div class="left"><button class="navbtn" onclick={() => (cat ? (cat = null) : store.pop())}><Icon name="back" />{cat ? 'Exercises' : 'Plan'}</button></div>
    <div class="right"><button class="icon-btn" aria-label="Add exercise" onclick={add}><Icon name="plus" /></button></div>
  </div>
  <h1 class="large-title">{cat ?? 'Exercises'}</h1>
  {#if !cat}<div class="pad"><div class="search"><span class="glyph"><Icon name="search" size={18} /></span><input type="search" bind:value={q} placeholder="Search all exercises" aria-label="Search all exercises" /></div></div><div class="spacer"></div>{/if}
  <div class="section">
    {#if q.trim() || cat}
      {#if hits.length}<div class="group">{#each hits as e (e.id)}{@render row(e)}{/each}</div>
      {:else}<div class="empty"><strong>{q ? 'No matches' : 'No exercises yet'}</strong>Add one to use it in your workouts.<div class="spacer"></div><button class="btn secondary" onclick={add}>Add exercise</button></div>{/if}
    {:else}
      <div class="group">
        {#each CATEGORIES as c}<button class="row" onclick={() => (cat = c)}><span class="main">{c}</span><span class="value">{count(c)}</span><span class="chev">›</span></button>{/each}
      </div>
      {#if store.archived.length}<div class="spacer"></div><div class="group"><button class="row" onclick={() => (cat = 'Archived')}><span class="main">Archived</span><span class="value">{store.archived.length}</span><span class="chev">›</span></button></div>{/if}
    {/if}
  </div>
</div>
