<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { registerSW } from 'virtual:pwa-register';
  import DecimalDial from './components/DecimalDial.svelte';
  import SettingsPanel from './components/SettingsPanel.svelte';
  import Icon from './components/Icon.svelte';
  import Cat from './components/Cat.svelte';
  import { snapshot, pad, resolveZone } from './lib/time';
  import { defaults, loadSettings, saveSettings } from './lib/settings';

  type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
  const initialSettings = loadSettings();
  const initialModel = snapshot(Date.now(), initialSettings.mode, initialSettings.zone);
  let settings = $state(initialSettings);
  let model = $state(initialModel);
  let fraction = $state(initialModel.fraction);
  let systemReduced = $state(false);
  let systemDark = $state(false);
  let offlineReady = $state(false);
  let updateReady = $state(false);
  let online = $state(navigator.onLine);
  let focused = $state(false);
  let modal = $state<'install' | 'timezone' | null>(null);
  let dialog: HTMLDialogElement;
  let installEvent = $state<InstallEvent | null>(null);
  let installed = $state(false);
  let zoneDraft = $state(initialSettings.zone);
  let deviceZone = $state(resolveZone());
  let audioContext: AudioContext | undefined;
  let refresh: () => void = () => {};
  let updateWorker: ((reload?: boolean) => Promise<void>) | undefined;
  const zones = ['local', ...Intl.supportedValuesOf('timeZone')];
  let smooth = $derived(settings.motion === 'smooth' && !systemReduced);
  let dark = $derived(settings.appearance === 'dark' || (settings.appearance === 'system' && systemDark));
  let zone = $derived(settings.zone === 'local' ? deviceZone : settings.zone);
  let zoneName = $derived(zone.split('/').pop()?.replaceAll('_', ' ') ?? zone);
  let dayPercent = $derived((model.fraction * 100).toFixed(1));

  $effect(() => {
    saveSettings(settings);
    document.documentElement.dataset.palette = settings.palette;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#222622' : '#f4f1e9');
  });
  $effect(() => {
    // Restart when clock semantics or animation preference changes.
    void settings.mode; void settings.zone; void smooth;
    untrack(() => refresh());
  });
  $effect(() => {
    if (modal && dialog && !dialog.open) dialog.showModal();
    else if (!modal && dialog?.open) dialog.close();
  });

  function tickSound() {
    if (!audioContext || audioContext.state !== 'running') return;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.connect(gain); gain.connect(audioContext.destination);
    oscillator.frequency.value = 1100;
    gain.gain.setValueAtTime(.022, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + .025);
    oscillator.start(); oscillator.stop(audioContext.currentTime + .03);
  }
  async function toggleSound() {
    if (settings.sound) { settings.sound = false; return; }
    try {
      audioContext ??= new AudioContext();
      await audioContext.resume();
      settings.sound = true; tickSound();
    } catch { settings.sound = false; }
  }
  async function install() {
    if (!installEvent) { modal = 'install'; return; }
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === 'accepted') installed = true;
    installEvent = null;
  }
  function openZone() { zoneDraft = settings.zone; modal = 'timezone'; }

  onMount(() => {
    let timer: ReturnType<typeof setTimeout>;
    let frame = 0;
    let previousSecond: number | undefined;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const color = matchMedia('(prefers-color-scheme: dark)');
    const standalone = matchMedia('(display-mode: standalone)');
    const preferences = () => {
      systemReduced = reduced.matches; systemDark = color.matches;
      installed = standalone.matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    };
    preferences();

    const update = () => {
      deviceZone = resolveZone();
      const current = snapshot(Date.now(), settings.mode, settings.zone);
      if (previousSecond !== undefined && previousSecond !== current.decimalSecond && settings.sound) tickSound();
      previousSecond = current.decimalSecond;
      model = current;
      if (!smooth) fraction = current.decimalSecond / 100_000;
      timer = setTimeout(update, Math.ceil(current.nextUpdateMs));
    };
    const animate = () => {
      const now = Date.now();
      // Re-anchor promptly after a device clock adjustment, without accumulating timer drift.
      if (Math.abs(now - model.timestamp) > 2000) {
        model = snapshot(now, settings.mode, settings.zone);
      }
      fraction = Math.max(0, Math.min(1, model.fraction + (now - model.timestamp) / (model.decimalSecondMs * 100_000)));
      frame = requestAnimationFrame(animate);
    };
    refresh = () => {
      clearTimeout(timer); cancelAnimationFrame(frame);
      previousSecond = undefined;
      if (document.hidden) return;
      update();
      fraction = smooth ? model.fraction : model.decimalSecond / 100_000;
      if (smooth) frame = requestAnimationFrame(animate);
    };
    const connectivity = () => online = navigator.onLine;
    const beforeInstall = (event: Event) => { event.preventDefault(); installEvent = event as InstallEvent; };
    const didInstall = () => { installed = true; installEvent = null; modal = null; };
    const escapeFocus = (event: KeyboardEvent) => { if (event.key === 'Escape' && focused) focused = false; };
    document.addEventListener('visibilitychange', refresh);
    document.addEventListener('keydown', escapeFocus);
    window.addEventListener('online', connectivity);
    window.addEventListener('offline', connectivity);
    window.addEventListener('beforeinstallprompt', beforeInstall);
    window.addEventListener('appinstalled', didInstall);
    reduced.addEventListener('change', preferences);
    color.addEventListener('change', preferences);
    standalone.addEventListener('change', preferences);
    updateWorker = registerSW({
      onOfflineReady() { offlineReady = true; },
      onNeedRefresh() { updateReady = true; }
    });
    // A returning controlled page already has a cached application shell.
    if (navigator.serviceWorker?.controller) offlineReady = true;
    refresh();
    return () => {
      clearTimeout(timer); cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', refresh);
      document.removeEventListener('keydown', escapeFocus);
      window.removeEventListener('online', connectivity);
      window.removeEventListener('offline', connectivity);
      window.removeEventListener('beforeinstallprompt', beforeInstall);
      window.removeEventListener('appinstalled', didInstall);
      reduced.removeEventListener('change', preferences);
      color.removeEventListener('change', preferences);
      standalone.removeEventListener('change', preferences);
      void audioContext?.close();
    };
  });
</script>

<svelte:window onfocus={() => refresh()} />

<div class="app-shell" class:focus-mode={focused}>
  <a class="skip-link" href="#clock">Skip to clock</a>
  <header class="site-header">
    <a class="wordmark" href="#clock" aria-label="D10 home"><span class="brand-symbol">d<span>10</span><i></i></span><span class="brand-divider"></span><span class="brand-caption">A DAILY<br />INSTRUMENT</span></a>
    <div class="header-actions"><span class="local-first"><span class="status-dot"></span>On your time.</span><button class="install-button" onclick={install}><Icon name={installed ? 'check' : 'download'} size={15} /><span>{installed ? 'App installed' : 'Install app'}</span></button></div>
  </header>

  <main>
    <div class="intro">
      <div><p class="eyebrow intro-eyebrow"><span></span>LOCAL TIME, REIMAGINED</p><h1>A different measure of time<span>.</span></h1></div>
      <p class="intro-note">The familiar day. A new perspective.<br />Take a moment. Make it yours.</p>
    </div>

    <div class="workspace">
      <section class="clock-column" id="clock" aria-label="Your clock">
        <div class="clock-card">
          <div class="clock-toolbar"><span class="eyebrow">THE DECIMAL DIAL</span><div><span class="live-badge"><span class="status-dot"></span>LIVE</span><button class="icon-button focus-button" aria-label={focused ? 'Exit focus mode' : 'Enter focus mode'} aria-pressed={focused} title="Focus mode · Esc to exit" onclick={() => focused = !focused}><Icon name={focused ? 'close' : 'expand'} size={17} /></button></div></div>
          <DecimalDial {fraction} mascot={settings.mascot} reference={settings.conventional && (settings.mode === 'classic' || model.day.duration === 86_400_000)} mode={settings.mode} />
          <div class="digital-readout" aria-label={`Decimal time ${model.hour} hours ${model.minute} minutes ${model.second} seconds`}>
            <span>{model.hour}</span><span class="time-separator">:</span><span>{pad(model.minute)}</span><span class="time-separator">:</span><span class="decimal-seconds">{pad(model.second)}</span>
          </div>
          <div class="readout-caption">DECIMAL TIME<span>·</span>{settings.mode === 'civil' ? 'CIVIL DAY' : 'CLASSIC 24H'}</div>
          <div class="day-progress"><div><span style:width={`${dayPercent}%`}></span></div><span>{dayPercent}% of your day</span></div>
          <button class="timezone-button" onclick={openZone} aria-label="Select timezone"><Icon name="globe" size={14} /><span>{zoneName}</span><span class="timezone-auto">{settings.zone === 'local' ? 'Device timezone' : 'Selected timezone'}</span><Icon name="chevron" size={12} /></button>
        </div>

        {#if settings.conventional || settings.metric}
          <div class="secondary-readouts">
            {#if settings.conventional}<div class="readout-card"><div class="readout-card-label"><Icon name="clock" size={15} /><span>24-HOUR TIME</span></div><div class="secondary-time" data-testid="conventional-time">{model.conventional}</div><span class="readout-footnote">The time you know</span></div>{/if}
            {#if settings.metric}<div class="readout-card"><div class="readout-card-label"><span class="metric-icon">ks</span><span>METRIC TIME</span></div><div class="secondary-time" data-testid="metric-time">{model.kiloseconds.toFixed(3)}<span class="unit">ks</span></div><span class="readout-footnote">Kiloseconds since local midnight</span></div>{/if}
          </div>
        {/if}
        <div class="date-line"><span class="date-diamond">◇</span>{model.dateLabel}<span class="date-diamond">◇</span></div>
      </section>

      <div class="customize-column"><SettingsPanel bind:settings {systemReduced} onSound={toggleSound} onReset={() => settings = { ...defaults }} /><div class="companion-note">{#if settings.mascot}<Cat size={37} />{/if}<p>{settings.mascot ? 'No hurry. I’m right here.' : 'A small pause in a busy world.'}<span>A little less rush. A little more now.</span></p></div></div>
    </div>
  </main>

  <footer class="site-footer"><span><span class="footer-mark">d10</span>A quieter kind of clock.</span><span class="offline-status"><span class="status-dot" class:pending={!offlineReady}></span>{offlineReady ? online ? 'Ready to wander offline' : 'Offline. Still on time.' : import.meta.env.DEV ? 'Local development preview' : 'Preparing offline access…'}</span><span class="footer-right">Your device. Your time. Your pace.</span></footer>
  {#if updateReady}<div class="update-toast" role="status">A fresh version is ready.<button onclick={() => updateWorker?.(true)}>Update app<Icon name="arrow" size={14} /></button></div>{/if}
</div>

<dialog bind:this={dialog} onclose={() => modal = null} onclick={(event) => { if (event.target === dialog) modal = null; }} onkeydown={(event) => { if (event.key === 'Escape') modal = null; }} aria-labelledby="dialog-title">
  <div class="dialog-content">
    <button class="dialog-close icon-button" aria-label="Close dialog" onclick={() => modal = null}><Icon name="close" /></button>
    {#if modal === 'timezone'}
      <p class="eyebrow">WHERE YOUR DAY BEGINS</p><h2 id="dialog-title">Set your timezone.</h2><p>The dial and both readouts follow this timezone.</p>
      <label for="timezone">Timezone</label><select id="timezone" bind:value={zoneDraft}>{#each [...new Set([...zones, settings.zone])] as tz}<option value={tz}>{tz === 'local' ? `Automatic · ${resolveZone()}` : tz.replaceAll('_', ' ')}</option>{/each}</select>
      <button class="primary-button" onclick={() => { settings.zone = zoneDraft; modal = null; }}>Use this timezone<Icon name="arrow" size={17} /></button>
    {:else}
      <p class="eyebrow">A CLOCK TO KEEP</p><h2 id="dialog-title">Make yourself at home.</h2>
      {#if installed}<p>D10 is already installed. Open it from your home screen or applications.</p>{:else}<p>Keep D10 in its own window, ready even when you’re offline.</p><ul class="install-instructions"><li><strong>iPhone & iPad</strong>In Safari, tap Share, then “Add to Home Screen”.</li><li><strong>Android</strong>In your browser menu, choose “Install app” or “Add to Home screen”.</li><li><strong>Desktop</strong>Use the install icon in Chrome or Edge’s address bar. In Safari, choose File → Add to Dock.</li></ul>{/if}
      <p class="dialog-note">{offlineReady ? 'Your clock is cached and ready for offline use.' : 'Offline installation is available after loading the production build over HTTPS or localhost.'}</p>
    {/if}
  </div>
</dialog>
