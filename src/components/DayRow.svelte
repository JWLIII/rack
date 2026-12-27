<script lang="ts">
  // One line for a planned day: its name and how much is in it.
  import { store } from '../lib/store.svelte';
  let { id }: { id: string } = $props();
  let d = $derived(store.day(id));
  let lines = $derived(store.lines('day', id));
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
</script>

<div class="main">
  <div class="name">Day {d.day}{d.name ? ` · ${d.name}` : ''}</div>
  <div class="sub">{lines.length ? `${plural(lines.length, 'exercise')} · ${plural(lines.reduce((a, l) => a + l.sets, 0), 'set')}` : 'Rest'}</div>
</div>
