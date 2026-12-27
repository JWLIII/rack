<script lang="ts">
  import { store } from '../lib/store.svelte';
  import Icon from '../components/Icon.svelte';
  import WeekRows from '../components/WeekRows.svelte';
</script>

<div class="page pushed">
  <div class="navbar"><div class="left"><button class="navbtn" onclick={() => store.pop()}><Icon name="back" />Plan</button></div><div class="right"></div></div>
  <h1 class="large-title">Saved weeks</h1>
  {#if store.savedWeeks.length}<div class="section"><WeekRows chev onpick={(id) => store.push('SavedWeek', { id })} /></div>
  {:else}<div class="empty"><strong>No saved weeks</strong>Plan a week, then tap Save this week below its days.</div>{/if}
</div>
