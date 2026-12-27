<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { registerSW } from 'virtual:pwa-register';
  import ClockScene from './components/ClockScene.svelte';
  import DisplaySwitch from './components/DisplaySwitch.svelte';
  import SettingsPanel from './components/SettingsPanel.svelte';
  import Icon from './components/Icon.svelte';
  import { designFor, type Display, type Panel } from './lib/designs';
  import { snapshot } from './lib/time';
  import { TickAudio } from './lib/tickAudio';
  import { createSettingsSync, loadSettings } from './lib/settings';

  type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
  // Start the demo two decimal seconds before 7:00:00 and finish four ticks later.
  const previewTickMs = 864;
  const previewOrigin = Date.UTC(2026, 11, 27) + 69_998 * previewTickMs;
  const initialSettings = loadSettings();
  const settings = $state(initialSettings);
  let model = $state.raw(snapshot(Date.now(), initialSettings.mode, initialSettings.zone));
  let visible = $state(!document.hidden);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let systemReduced = $state(reduced.matches);
  let systemDark = $state(false);
  let offlineReady = $state(false);
  let updateReady = $state(false);
  let updateDismissed = $state(false);
  let focused = $state(false);
  const wideScreen = new MediaQuery('(min-width: 1150px)');
  let activePanel = $state<Panel | null>(null);
  const drawerOpen = $derived(activePanel !== null);
  const docked = $derived(drawerOpen && wideScreen.current);
  let panelTrigger: HTMLButtonElement | undefined;
  let previewStart = $state<number | null>(null);
  let app: HTMLDivElement;
  let dialog: HTMLDialogElement;
  let installEvent = $state<InstallEvent | null>(null);
  let installed = $state(false);
  const tickAudio = new TickAudio();
  let updateWorker: ((reload?: boolean) => Promise<void>) | undefined;
  const design = $derived(designFor(settings.design));
  const smooth = $derived(settings.motion === 'smooth' && !systemReduced && visible);
  const dark = $derived(design.id === '03'
    ? settings.appearance === 'dark' || (settings.appearance === 'system' && systemDark)
    : design.dark);

  const { change, refresh: refreshSettings } = createSettingsSync(changes => {
    Object.assign(settings, changes);
    if (settings.design !== '10' || settings.display === 'dial') previewStart = null;
  });

  $effect(() => {
    void tickAudio.setActive(visible && settings.sound);
  });

  $effect(() => {
    document.documentElement.dataset.palette = settings.palette;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.title = 'D10 · ' + design.name;
    const background = getComputedStyle(app).getPropertyValue('--bg').trim();
    document.documentElement.style.backgroundColor = background;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
  });

  // Sample the current time before the dial and split-flap animations resume.
  $effect.pre(() => {
    if (!visible) return;
    const { mode, zone } = settings;
    const start = previewStart;
    let timer: ReturnType<typeof setTimeout>;
    let previousSecond: number | undefined;

    function update() {
      if (!visible) return;
      const elapsed = start === null ? 0 : Math.floor(performance.now() - start);
      if (elapsed >= 6 * previewTickMs) {
        previewStart = null;
        return;
      }
      const current = start === null
        ? snapshot(Date.now(), mode, zone)
        : snapshot(previewOrigin + elapsed, 'classic', 'Europe/London');
      if (previousSecond !== undefined && previousSecond !== current.decimalSecond && settings.sound) {
        tickAudio.tick();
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
    if (!drawerOpen) return;
    // Only the compact overlay should make the rest of the page inert.
    if (docked) dialog.show();
    else dialog.showModal();
    return () => dialog.close();
  });

  function togglePanel(panel: Panel, trigger: HTMLButtonElement) {
    previewStart = null;
    if (activePanel === panel) {
      closePanel();
      return;
    }
    panelTrigger = trigger;
    void showPanel(panel);
  }

  async function showPanel(panel: Panel) {
    activePanel = panel;
    await tick();
    dialog.querySelector<HTMLButtonElement>('#close')?.focus({ preventScroll: true });
  }

  async function closePanel() {
    const trigger = panelTrigger;
    activePanel = null;
    // Wait for the modal to release the rest of the page before restoring focus.
    await tick();
    if (!drawerOpen) trigger?.focus({ preventScroll: true });
  }

  function dismissOutside(event: MouseEvent) {
    const target = event.target;
    if (!docked || !(target instanceof Element) || dialog.contains(target)) return;
    if (!target.closest('[aria-controls="drawer"]')) activePanel = null;
  }

  function changeDisplay(display: Display) {
    previewStart = null;
    change({ display });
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
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.isComposing) return;
    unlockSound();
    if (drawerOpen) {
      if (docked && event.key === 'Escape') closePanel();
      return;
    }
    if (event.key === 'Escape' && previewStart !== null) previewStart = null;
    else if ((event.key === 'Escape' && focused) || (settings.focusShortcut && event.key.toLowerCase() === 'f')) {
      void toggleFocus();
    }
  }

  function pauseClock() {
    visible = false;
    previewStart = null;
  }

  function syncVisibility() {
    if (document.hidden) pauseClock();
    else {
      if (!visible) refreshSettings();
      visible = true;
    }
  }

  function unlockSound(feedback = false) {
    if (!visible || !settings.sound) return;
    void tickAudio.unlock(feedback).catch(() => {
      if (visible) change({ sound: false });
    });
  }

  function toggleSound() {
    change({ sound: !settings.sound });
    if (settings.sound) unlockSound(true);
  }

  async function install() {
    if (!installEvent) return showPanel('install');
    const prompt = installEvent;
    installEvent = null;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'accepted') installed = true;
    } catch {
      await showPanel('install');
    }
  }

  function applyUpdate() {
    void updateWorker?.(true);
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
    const didInstall = () => { installed = true; installEvent = null; activePanel = null; };
    window.addEventListener('beforeinstallprompt', beforeInstall);
    window.addEventListener('appinstalled', didInstall);
    document.addEventListener('freeze', pauseClock);
    document.addEventListener('resume', syncVisibility);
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
      document.removeEventListener('freeze', pauseClock);
      document.removeEventListener('resume', syncVisibility);
      reduced.removeEventListener('change', preferences);
      color.removeEventListener('change', preferences);
      standalone.removeEventListener('change', updateInstalled);
      tickAudio.close();
    };
  });
</script>

<svelte:window onpagehide={pauseClock} onpageshow={syncVisibility}
  onstorage={event => { if (visible) refreshSettings(event); }} />
<svelte:document onvisibilitychange={syncVisibility} onkeydown={handleKey}
  onclickcapture={dismissOutside} onpointerup={() => unlockSound()} />

<div class="clock-app" bind:this={app} data-design={design.id} data-layout={settings.layout}
  data-display={settings.display} class:no-cat={!settings.mascot} class:quiet={focused}
  class:docked class:playing={previewStart !== null}
  class:demoable={design.id === '10' && settings.display !== 'dial' && !focused}>
  <div id="shell">
    <a class="skip-link" href="#scene">Skip to clock</a>
    <div id="scenery" aria-hidden="true"></div>
    <header id="tools">
      <h1 class="sr-only">D10 decimal clock · {design.name}</h1>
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
        <button class="control" id="design" aria-haspopup="dialog" aria-label="{design.name}, choose a design"
          aria-controls="drawer" aria-expanded={activePanel === 'design'} title="Choose a design"
          onclick={event => togglePanel('design', event.currentTarget)}>
          <span id="design-name">{design.name}</span>
        </button>
      </div>
      <DisplaySwitch display={settings.display} onChange={changeDisplay} />
      <div class="group actions">
        <button class="control" id="layout" aria-haspopup="dialog" aria-label="Layout" title="Layout"
          aria-controls="drawer" aria-expanded={activePanel === 'layout'}
          onclick={event => togglePanel('layout', event.currentTarget)}>
          <Icon name="layout" size={18} /><span>Layout</span>
        </button>
        <button class="control" id="settings" aria-haspopup="dialog" aria-label="Clock settings"
          aria-controls="drawer" aria-expanded={activePanel === 'settings' || activePanel === 'install'}
          title="Clock settings" onclick={event => togglePanel('settings', event.currentTarget)}><Icon name="settings" /></button>
        <button class="control" id="focus" aria-label="Enter focus mode" title={settings.focusShortcut ? 'Focus mode (F)' : 'Focus mode'}
          aria-keyshortcuts={settings.focusShortcut ? 'F' : undefined}
          onclick={toggleFocus}><Icon name="expand" /></button>
      </div>
    </header>

    {#if updateReady && !updateDismissed && !focused}
      <div class="update-banner" role="status">
        <span>Update available</span>
        <button onclick={applyUpdate}>Update app<Icon name="arrow" size={15} /></button>
        <button aria-label="Dismiss update notification" title="Later"
          onclick={() => { updateDismissed = true; document.getElementById('settings')?.focus(); }}>
          <Icon name="close" size={17} />
        </button>
      </div>
    {/if}

    <ClockScene {model} {settings} {smooth} {focused} previewing={previewStart !== null}
      openZone={trigger => togglePanel('timezone', trigger)} {togglePreview} />

    {#if focused}
      <button class="control" id="unfocus" aria-label="Exit focus mode" onclick={toggleFocus}>
        <Icon name="exit" size={18} />Exit focus
      </button>
    {/if}
    <div class="sr-only" role="status">
      {previewStart !== null ? 'Hour change preview, starting at 6:99:98.' : 'Live time'}
    </div>
  </div>

  <dialog id="drawer" bind:this={dialog} aria-labelledby="dialog-title"
    oncancel={event => { event.preventDefault(); void closePanel(); }}
    onclick={event => { if (event.target === dialog && event.clientX < dialog.getBoundingClientRect().left) activePanel = null; }}>
    {#if activePanel}
      {#key activePanel}
        <SettingsPanel {settings} {change} panel={activePanel} {docked} {systemReduced} {installed} {offlineReady}
          onUpdate={updateReady ? applyUpdate : undefined} onSound={toggleSound} onInstall={install} close={closePanel} />
      {/key}
    {/if}
  </dialog>
</div>
