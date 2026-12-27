<script lang="ts">
  import { store } from '../lib/store.svelte';
  import { exportFiles } from '../lib/export';
  import SyncDot from '../components/SyncDot.svelte';

  async function exportData() {
    const files = exportFiles(store.tables, store.weekStart).map((f) => new File([f.text], f.name, { type: 'text/csv' }));
    try {
      if (navigator.canShare?.({ files })) { await navigator.share({ files }); return; }
    } catch (e) { if ((e as Error).name === 'AbortError') return; }
    for (const f of files) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(f); a.download = f.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    }
  }
</script>

<div class="page">
  <div class="navbar"><div class="left"></div><div class="right"><SyncDot /></div></div>
  <h1 class="large-title">Settings</h1>
  <div class="section">
    <div class="section-header">Week starts on</div>
    <div class="segmented" role="group" aria-label="Week starts on">
      {#each ['monday', 'sunday'] as const as d}
        <button class:on={store.weekStart === d} aria-pressed={store.weekStart === d} onclick={() => store.setWeekStart(d)}>{d === 'monday' ? 'Monday' : 'Sunday'}</button>
      {/each}
    </div>
    <div class="section-footer">Changing this moves each planned week by one day. Nothing is lost.</div>
  </div>
  <div class="section">
    <div class="section-header">Data</div>
    <div class="group">
      <button class="row" onclick={() => store.push('Connection')}><span class="main">Connection</span><span class="value">{store.connected ? 'Google Sheet' : 'Not set up'}</span><span class="chev">›</span></button>
      <button class="row action left" onclick={exportData}>Export my data</button>
    </div>
    <div class="section-footer">Exports your history, plans, saved workouts, saved weeks and exercises as CSV files.</div>
  </div>
</div>
<style>.segmented button { min-height: 44px; font-size: 16px; }</style>
