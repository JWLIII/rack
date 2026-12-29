<script lang="ts">
  import { store } from './lib/store.svelte';
  import TabBar from './components/TabBar.svelte';
  import Sheet from './components/Sheet.svelte';
  import Toast from './components/Toast.svelte';
  import Today from './screens/Today.svelte';
  import PlanTab from './screens/PlanTab.svelte';
  import SummaryTab from './screens/SummaryTab.svelte';
  import SettingsTab from './screens/SettingsTab.svelte';
  import DayEdit from './screens/DayEdit.svelte';
  import SavedList from './screens/SavedList.svelte';
  import SavedEdit from './screens/SavedEdit.svelte';
  import SavedWeeks from './screens/SavedWeeks.svelte';
  import SavedWeek from './screens/SavedWeek.svelte';
  import Exercises from './screens/Exercises.svelte';
  import Connection from './screens/Connection.svelte';
  import PickExercises from './sheets/PickExercises.svelte';
  import ExerciseForm from './sheets/ExerciseForm.svelte';
  import FillWeek from './sheets/FillWeek.svelte';
  import PickSaved from './sheets/PickSaved.svelte';
  import NameSaved from './sheets/NameSaved.svelte';
  import SaveWeek from './sheets/SaveWeek.svelte';
  import PickWeek from './sheets/PickWeek.svelte';
  import ReorderDays from './sheets/ReorderDays.svelte';
  import ClockReminder from './sheets/ClockReminder.svelte';
  import LineMenu from './sheets/LineMenu.svelte';

  const roots = { today: Today, plan: PlanTab, summary: SummaryTab, settings: SettingsTab } as const;
  const pages: Record<string, any> = { DayEdit, SavedList, SavedEdit, SavedWeeks, SavedWeek, Exercises, Connection };
  const sheets: Record<string, any> = { PickExercises, ExerciseForm, FillWeek, PickSaved, NameSaved, SaveWeek, PickWeek, ReorderDays, LineMenu, ClockReminder };
  const short = new Set(['LineMenu', 'ClockReminder']);

  let top = $derived(store.stacks[store.tab].at(-1));
  let Root = $derived(roots[store.tab]);
</script>

{#if store.failed}
  <div class="page"><div class="empty"><strong>Rack couldn’t open its data</strong>Close Rack completely and open it again. Nothing has been deleted.</div></div>
{:else if store.ready}
  {#if top}
    {@const P = pages[top.view]}
    {#key top.key}<P {...top.props} />{/key}
  {:else}
    <Root />
  {/if}
  <TabBar />
{/if}

{#each store.sheets as s, i (s.key)}
  {@const S = sheets[s.view]}
  <Sheet depth={i} tall={!short.has(s.view)} onclose={() => (store.sheets = store.sheets.filter((x) => x.key !== s.key))}>
    <S {...s.props} />
  </Sheet>
{/each}

<Toast />
