<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';
  import { registerSW } from 'virtual:pwa-register';
  import ClockScene from './components/ClockScene.svelte';
  import DisplaySwitch from './components/DisplaySwitch.svelte';
  import SettingsPanel from './components/SettingsPanel.svelte';
  import Icon from './components/Icon.svelte';
  import { designFor, type Display, type Panel } from './lib/designs';
  import { snapshot } from './lib/time';
  import { loadSettings, saveSettings } from './lib/settings';

  type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
  // Start the demo two decimal seconds before 7:00:00 and finish four ticks later.
  const previewTickMs = 864;
  const previewOrigin = Date.UTC(2026, 11, 27) + 69_998 * previewTickMs;
  const initialSettings = loadSettings();
  let settings = $state(initialSettings);
  let model = $state.raw(snapshot(Date.now(), initialSettings.mode, initialSettings.zone));
  let visible = $state(!document.hidden);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let systemReduced = $state(reduced.matches);
  let systemDark = $state(false);
  let offlineReady = $state(false);
  let updateReady = $state(false);
  let focused = $state(false);
  let modal = $state<Panel | null>(null);
  let previewStart = $state<number | null>(null);
  let app: HTMLDivElement;
  let dialog: HTMLDialogElement;
  let installEvent = $state<InstallEvent | null>(null);
  let installed = $state(false);
  let audioContext: AudioContext | undefined;
  let updateWorker: ((reload?: boolean) => Promise<void>) | undefined;
  const design = $derived(designFor(settings.design));
  const smooth = $derived(settings.motion === 'smooth' && !systemReduced && visible);
  const dark = $derived(design.id === '03'
    ? settings.appearance === 'dark' || (settings.appearance === 'system' && systemDark)
    : design.dark);

  $effect(() => {
    saveSettings(settings);
  });

  $effect(() => {
    document.documentElement.dataset.palette = settings.palette;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.title = 'D10 · ' + design.name;
    const background = getComputedStyle(app).getPropertyValue('--bg').trim();
    document.documentElement.style.backgroundColor = background;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
  });

  $effect(() => {
    if (!visible) return;
    const { mode, zone } = settings;
    const start = previewStart;
    let timer: ReturnType<typeof setTimeout>;
    let previousSecond: number | undefined;

    function update() {
      const elapsed = start === null ? 0 : Math.floor(performance.now() - start);
      if (elapsed >= 6 * previewTickMs) {
        previewStart = null;
        return;
      }
      const current = start === null
        ? snapshot(Date.now(), mode, zone)
        : snapshot(previewOrigin + elapsed, 'classic', 'Europe/London');
      if (previousSecond !== undefined && previousSecond !== current.decimalSecond && settings.sound) {
        tickSound();
      }
      previousSecond = current.decimalSecond;
      model = current;
      timer = setTimeout(update, Math.ceil(current.nextUpdateMs));
    }

    function refresh() {
      clearTimeout(timer);
      previousSecond = undefined;
      update();
    }

    untrack(update);
    window.addEventListener('focus', refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', refresh);
    };
  });

  $effect(() => {
    if (modal && !dialog.open) dialog.showModal();
    else if (!modal && dialog.open) dialog.close();
  });

  function openPanel(panel: Panel) {
    previewStart = null;
    modal = panel;
  }

  function changeDisplay(display: Display) {
    previewStart = null;
    settings.display = display;
  }

  function togglePreview() {
    previewStart = previewStart === null ? performance.now() : null;
  }

  async function toggleFocus() {
    previewStart = null;
    focused = !focused;
    await tick();
    document.getElementById(focused ? 'unfocus' : 'focus')?.focus({ preventScroll: true });
  }

  function handleKey(event: KeyboardEvent) {
    if (dialog.open || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if (event.key === 'Escape' && previewStart !== null) previewStart = null;
    else if ((event.key === 'Escape' && focused) || event.key.toLowerCase() === 'f') void toggleFocus();
  }

  function visibilityChanged() {
    visible = !document.hidden;
    if (!visible) previewStart = null;
  }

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

  onMount(() => {
    const color = matchMedia('(prefers-color-scheme: dark)');
    const standalone = matchMedia('(display-mode: standalone)');
    const preferences = () => {
      systemReduced = reduced.matches;
      systemDark = color.matches;
    };
    const updateInstalled = () => {
      installed = standalone.matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    };
    preferences();
    updateInstalled();

    const beforeInstall = (event: Event) => { event.preventDefault(); installEvent = event as InstallEvent; };
    const didInstall = () => { installed = true; installEvent = null; modal = null; };
    window.addEventListener('beforeinstallprompt', beforeInstall);
    window.addEventListener('appinstalled', didInstall);
    reduced.addEventListener('change', preferences);
    color.addEventListener('change', preferences);
    standalone.addEventListener('change', updateInstalled);
    updateWorker = registerSW({
      onOfflineReady() { offlineReady = true; },
      onNeedRefresh() { updateReady = true; }
    });
    // A returning controlled page already has a cached application shell.
    if (navigator.serviceWorker?.controller) offlineReady = true;
    return () => {
      window.removeEventListener('beforeinstallprompt', beforeInstall);
      window.removeEventListener('appinstalled', didInstall);
      reduced.removeEventListener('change', preferences);
      color.removeEventListener('change', preferences);
      standalone.removeEventListener('change', updateInstalled);
      void audioContext?.close();
    };
  });
</script>

<svelte:document onvisibilitychange={visibilityChanged} onkeydown={handleKey} />

<div class="clock-app" bind:this={app} data-design={design.id} data-layout={settings.layout}
  data-display={settings.display} class:no-cat={!settings.mascot} class:quiet={focused}
  class:open={modal !== null} class:playing={previewStart !== null}
  class:demoable={design.id === '10' && settings.display !== 'dial' && !focused}>
  <div id="shell">
    <a class="skip-link" href="#scene">Skip to clock</a>
    <h1 class="sr-only">D10 decimal clock · {design.name}</h1>
    <div id="scenery" aria-hidden="true"></div>
    <header id="tools">
      <div class="group namegroup">
        <a href="#scene" class="wordmark" aria-label="D10 home">
          {#if design.id === '03'}
            <span>d10<b>.</b></span>
          {:else}
            {#if design.id === '10'}
              <span class="sun-mark" aria-hidden="true"></span>
            {:else if design.id === '13'}
              <span class="geo-mark" aria-hidden="true"><i></i><i></i><i></i></span>
            {:else if design.id === '02'}
              <Icon name="terminal" size={32} />
            {:else if design.id === '14'}
              <span class="dots-mark" aria-hidden="true"></span>
            {/if}
            D10
          {/if}
        </a>
        <button class="control" id="design" aria-haspopup="dialog" aria-label="Choose a design" aria-describedby="design-name"
          title={'Choose a design · ' + design.name} onclick={() => openPanel('design')}>
          <Icon name="palette" size={18} /><span id="design-name">{design.name}</span><Icon name="down" size={15} />
        </button>
      </div>
      <DisplaySwitch display={settings.display} onChange={changeDisplay} />
      <div class="group actions">
        <button class="control" id="layout" aria-haspopup="dialog" aria-label="Layout" title="Layout"
          onclick={() => openPanel('layout')}>
          <Icon name="layout" size={18} /><span>Layout</span>
        </button>
        <button class="control" id="settings" aria-haspopup="dialog" aria-label="Clock settings"
          title="Clock settings" onclick={() => openPanel('settings')}><Icon name="settings" /></button>
        <button class="control" id="focus" aria-label="Enter focus mode" title="Focus mode (F)"
          onclick={toggleFocus}><Icon name="expand" /></button>
      </div>
    </header>

    <ClockScene {model} {settings} {smooth} {focused} previewing={previewStart !== null}
      openZone={() => openPanel('timezone')} {togglePreview} />

    {#if focused}
      <button class="control" id="unfocus" aria-label="Exit focus mode" onclick={toggleFocus}>
        <Icon name="exit" size={18} />Exit focus
      </button>
    {/if}
    <div class="sr-only" role="status">
      {previewStart !== null ? 'Hour change preview, starting at 6:99:98.' : 'Live time'}
    </div>
    {#if updateReady}
      <div class="update-toast" role="status">
        A fresh version is ready.
        <button onclick={() => updateWorker?.(true)}>Update app<Icon name="arrow" size={14} /></button>
      </div>
    {/if}
  </div>

  <dialog id="drawer" bind:this={dialog} aria-labelledby="dialog-title" onclose={() => modal = null}
    onclick={event => { if (event.target === dialog && event.clientX < dialog.getBoundingClientRect().left) modal = null; }}>
    {#if modal}
      {#key modal}
        <SettingsPanel bind:settings panel={modal} {systemReduced} {installed} {offlineReady}
          onSound={toggleSound} onInstall={install} close={() => modal = null} />
      {/key}
    {/if}
  </dialog>
</div>
