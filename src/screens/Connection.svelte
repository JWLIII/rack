<script lang="ts">
  import { store } from '../lib/store.svelte';
  import { call, getConnection, setConnection, looksLikeAppsScriptUrl, type ApiError } from '../lib/api';
  import Icon from '../components/Icon.svelte';
  const cur = getConnection();
  let url = $state(cur?.url ?? '');
  let token = $state(cur?.token ?? '');
  let show = $state(false);
  let busy = $state(false);
  let status = $state<{ ok: boolean; text: string } | null>(null);
  let urlOk = $derived(looksLikeAppsScriptUrl(url));

  async function test() {
    busy = true; status = null;
    try {
      const c = { url: url.trim(), token: token.trim() };
      const r = await call<{ sheet: string }>('ping', {}, c);
      setConnection(c);
      status = { ok: true, text: `Connected to “${r.sheet}”. Uploading your data…` };
      await store.connect();
      status = store.sync.state === 'idle' ? { ok: true, text: `Connected to “${r.sheet}”. Everything is saved there.` } : { ok: false, text: store.sync.message };
    } catch (e) { status = { ok: false, text: (e as ApiError).message }; } finally { busy = false; }
  }
  function disconnect() {
    if (!confirm('Disconnect this phone? Your workouts stay on the phone and in the Sheet.')) return;
    setConnection(null); store.connected = false; store.sync.state = 'unconfigured'; url = token = ''; status = null;
  }
  const states = { idle: 'Up to date', syncing: 'Syncing', offline: 'Offline', error: 'Problem', unconfigured: 'Not connected' };
</script>

<div class="page pushed">
  <div class="navbar">
    <div class="left"><button class="navbtn" onclick={() => store.pop()}><Icon name="back" />Settings</button></div><div class="title">Connection</div><div class="right"></div>
  </div>
  <div class="spacer"></div>
  <div class="section">
    <div class="section-header">Google Sheet</div>
    <div class="group">
      <label class="row col"><span class="small muted">Web app address</span>
        <input class="plain" bind:value={url} placeholder="https://script.google.com/macros/s/…/exec" autocapitalize="off" autocorrect="off" spellcheck="false" /></label>
      <div class="row col"><label class="small muted" for="tok">Token</label>
        <div class="tok"><input id="tok" class="plain" type={show ? 'text' : 'password'} bind:value={token} placeholder="Paste your APP_TOKEN" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="off" />
          <button class="navbtn" onclick={() => (show = !show)}>{show ? 'Hide' : 'Show'}</button></div></div>
    </div>
    {#if url && !urlOk}<div class="section-footer bad">That doesn’t look right. It should start with https://script.google.com and end in /exec.</div>{/if}
  </div>
  <div class="pad"><button class="btn primary" disabled={!urlOk || !token.trim() || busy} onclick={test}>{busy ? 'Connecting…' : 'Save and connect'}</button></div>
  {#if status}<p class="pad small" class:bad={!status.ok} class:good={status.ok} role="status">{status.text}</p>{/if}
  <div class="spacer"></div>
  {#if store.connected}
    <div class="section">
      <div class="section-header">Sync</div>
      <div class="group">
        <div class="row"><span class="main">Status</span><span class="value">{states[store.sync.state]}</span></div>
        <div class="row"><span class="main">Waiting to upload</span><span class="value">{store.sync.pending}</span></div>
        <div class="row"><span class="main">Last synced</span><span class="value">{store.sync.last ? new Date(store.sync.last).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '–'}</span></div>
        <button class="row action" onclick={() => store.runSync()}>Sync now</button>
      </div>
      {#if store.sync.message}<div class="section-footer bad">{store.sync.message}</div>{/if}
      <div class="section-footer">Everything saves on this phone first and uploads in the background.</div>
    </div>
    <div class="section"><div class="group"><button class="row destructive" onclick={disconnect}>Disconnect this phone</button></div></div>
  {/if}
</div>

<style>
  .col { flex-direction: column; align-items: stretch; gap: 4px; }
  .plain { border: 0; outline: none; background: transparent; width: 100%; font-size: 16px; min-height: 28px; }
  .tok { display: flex; align-items: center; }
  .bad { color: var(--danger); } .good { color: var(--accent); }
</style>
