<script lang="ts">
  import { store } from '../lib/store.svelte';
  import { CATEGORIES, type ExerciseRow } from '../lib/types';
  let { exercise, category = '', name: initial = '', ondone }: { exercise?: ExerciseRow; category?: string; name?: string; ondone?: (id: string) => void } = $props();
  // svelte-ignore state_referenced_locally
  let name = $state(exercise?.name ?? initial);
  // svelte-ignore state_referenced_locally
  let cat = $state(exercise?.category ?? category);
  // svelte-ignore state_referenced_locally
  let note = $state(exercise?.note ?? '');
  let same = $derived(name.trim() && cat ? store.sameName(name, cat, exercise?.id) : undefined);

  function save() {
    if (exercise) { store.updateExercise(exercise.id, { name: name.trim(), category: cat, note: note.trim() }); store.closeSheet(); }
    else { const id = store.addExercise({ name, category: cat, note }); store.closeSheet(); ondone?.(id); }
  }
  function useExisting() { if (same!.archived) store.updateExercise(same!.id, { archived: false }); const id = same!.id; store.closeSheet(); ondone?.(id); }
  function archive() {
    const e = exercise!, to = !e.archived;
    store.updateExercise(e.id, { archived: to }); store.closeSheet();
    store.showToast(`${to ? 'Archived' : 'Restored'} ${e.name}`, { label: 'Undo', run: () => store.updateExercise(e.id, { archived: !to }) });
  }
</script>

<div class="navbar"><div class="left"><button class="navbtn" onclick={() => store.closeSheet()}>Cancel</button></div><div class="title">{exercise ? 'Edit exercise' : 'New exercise'}</div>
  <div class="right"><button class="navbtn strong" disabled={!name.trim() || !cat} onclick={save}>{same ? 'Save anyway' : 'Save'}</button></div></div>
<div class="spacer"></div>
<div class="section"><div class="group">
  <label class="row"><input class="grow" bind:value={name} placeholder="Name" aria-label="Name" maxlength="80" /></label>
  <label class="row"><input class="grow" bind:value={note} placeholder="Note (optional)" aria-label="Note" maxlength="200" /></label>
</div>
{#if same}<div class="section-footer warn" role="alert">“{same.name}” is already in {cat}{same.archived ? ' (archived)' : ''}.
  {#if !exercise}<button class="link" onclick={useExisting}>{same.archived ? 'Restore it' : ondone ? 'Use that one' : 'Keep that one'}</button>{/if}</div>{/if}</div>
<div class="section"><div class="section-header">Body part</div>
  <div class="grid">{#each CATEGORIES as c}<button class="chip" class:selected={cat === c} aria-pressed={cat === c} onclick={() => (cat = c)}>{c}</button>{/each}</div></div>
{#if exercise}<div class="section"><div class="group"><button class="row action" onclick={archive}>{exercise.archived ? 'Restore exercise' : 'Archive exercise'}</button></div>
  <div class="section-footer">Archiving hides it when you add exercises. Your history never changes.</div></div>{/if}

<style>
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .chip { align-items: center; min-height: 50px; padding: 8px 4px; }
  .warn { color: var(--warn); font-size: 15px; }
  .link { color: var(--accent); font-weight: 600; min-height: 44px; padding: 0 6px; }
  .right .navbtn { white-space: nowrap; }
</style>
