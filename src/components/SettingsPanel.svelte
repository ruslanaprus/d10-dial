<script lang="ts">
  import { version } from '../../package.json';
  import DisplaySwitch from './DisplaySwitch.svelte';
  import Icon from './Icon.svelte';
  import { designs, layouts, type DesignId, type Layout, type Panel } from '../lib/designs';
  import { defaults, designChanges, type Settings } from '../lib/settings';
  import { displayZone, resolveZone } from '../lib/time';

  let {
    panel, docked, settings, change, systemReduced, installed, offlineReady, onUpdate, onSound, onInstall, close
  }: {
    panel: Panel;
    docked: boolean;
    settings: Settings;
    change: (changes: Partial<Settings>) => void;
    systemReduced: boolean;
    installed: boolean;
    offlineReady: boolean;
    onUpdate?: () => void;
    onSound: () => void;
    onInstall: () => void;
    close: () => void;
  } = $props();

  const titles = {
    design: 'Design', layout: 'Layout', settings: 'Clock settings',
    timezone: 'Time zone', install: 'Install D10'
  };
  const images = import.meta.glob<string>('../assets/designs/*.webp', { eager: true, import: 'default' });
  const palettes = [
    { id: 'terracotta', name: 'Terracotta', color: '#a4482e' },
    { id: 'forest', name: 'Botanical', color: '#506b55' },
    { id: 'blue', name: 'Blueprint', color: '#516e93' }
  ] as const;
  const appearances = [
    { id: 'light', icon: 'sun', label: 'Light' },
    { id: 'dark', icon: 'moon', label: 'Dark' },
    { id: 'system', icon: 'monitor', label: 'Auto' }
  ] as const;

  const zones = $derived([...new Set(['local', 'UTC', ...Intl.supportedValuesOf('timeZone'), settings.zone])]);
  let zoneDraft = $derived(settings.zone);

  function chooseDesign(id: DesignId) {
    change(designChanges(id, settings.keepLayout));
    if (!docked) close();
  }

  function resetDesign() {
    change({ ...designChanges(settings.design), mascot: true, reference: true });
  }
</script>

{#snippet toggle(label: string, checked: boolean, change: () => void, note = '', disabled = false)}
  {@const helpId = 'help-' + label.toLowerCase().replaceAll(' ', '-')}
  <button class="toggle" role="switch" aria-label={label} aria-describedby={note ? helpId : undefined}
    aria-checked={checked} {disabled} onclick={change}>
    <span>{label}{#if note}<small id={helpId}>{note}</small>{/if}</span>
    <b aria-hidden="true"></b>
  </button>
{/snippet}

{#snippet sketch(id: Layout)}
  <div class={'sketch ' + id} aria-hidden="true">
    {#if id !== 'grid'}<b></b>{/if}
    <div><i></i><i></i><i></i></div>
    {#if id === 'grid'}<em>{#each Array(16) as _}<i></i>{/each}</em>{/if}
  </div>
{/snippet}

<header role="presentation">
  <h2 id="dialog-title">{titles[panel]}</h2>
  <button id="close" aria-label="Close dialog" onclick={close}><Icon name="close" /></button>
</header>

<div id="contents">
  {#if panel === 'design'}
    {@render toggle('Keep layout and view', settings.keepLayout,
      () => change({ keepLayout: !settings.keepLayout }), 'Keep the current arrangement and clock display when changing designs.')}
    <h3>{designs.length} designs</h3>
    <div class="looks">
      {#each designs as design (design.id)}
        <button class="tile" aria-pressed={settings.design === design.id} onclick={() => chooseDesign(design.id)}>
          <img alt="" src={images['../assets/designs/' + design.id + '.webp']} width="348" height="232" />
          <span>{design.name}</span>
          <i><Icon name="check" size={17} /></i>
        </button>
      {/each}
    </div>
  {:else if panel === 'layout'}
    <h3>Arrangement</h3>
    <div class="layouts">
      {#each layouts as layout}
        <button aria-pressed={settings.layout === layout.id} onclick={() => change({ layout: layout.id })}>
          {@render sketch(layout.id)}
          {#if 'stacked' in layout}
            <span class="wide-label">{layout.name}</span>
            <span class="stacked-label">{layout.stacked}</span>
          {:else}
            <span>{layout.name}</span>
          {/if}
        </button>
      {/each}
    </div>
    <h3>Clock display</h3>
    <DisplaySwitch compact display={settings.display} onChange={value => change({ display: value })} />
    <h3>Details</h3>
    {@render toggle('24-hour ring', settings.reference, () => change({ reference: !settings.reference }),
      'Show conventional hours inside the dial on 24-hour days.', settings.display === 'digital')}
    {@render toggle('Cat companion', settings.mascot, () => change({ mascot: !settings.mascot }))}
    <div class="explain">
      <strong>Reading the dial</strong>
      A day has 10 decimal hours. Each hour has 100 minutes and each minute has 100 seconds.
      The short hand shows the hour. Read minutes and seconds on the outer scale.
    </div>
  {:else if panel === 'settings'}
    <h3>Timekeeping</h3>
    <div class="choices" role="group" aria-label="Timekeeping mode">
      <button aria-pressed={settings.mode === 'classic'} onclick={() => change({ mode: 'classic' })}>Classic 24h</button>
      <button aria-pressed={settings.mode === 'civil'} onclick={() => change({ mode: 'civil' })}>Civil day</button>
    </div>
    <p class="hint">
      {settings.mode === 'classic'
        ? 'Follows the local clock, including daylight saving changes.'
        : 'Measures the time between local midnights. The 24-hour ring hides on shorter and longer days.'}
    </p>
    {@render toggle('Smooth motion', settings.motion === 'smooth' && !systemReduced,
      () => change({ motion: settings.motion === 'smooth' ? 'stepped' : 'smooth' }),
      systemReduced ? 'Your device has reduced motion turned on.' : 'Animate the hands and split-flap cards.', systemReduced)}
    {@render toggle('Sound ticks', settings.sound, onSound)}
    {@render toggle('Cat companion', settings.mascot, () => change({ mascot: !settings.mascot }))}
    {@render toggle('24-hour reference', settings.conventional, () => change({ conventional: !settings.conventional }))}
    {@render toggle('Metric readout', settings.metric, () => change({ metric: !settings.metric }), 'Kiloseconds since local midnight.')}
    {@render toggle('Focus shortcut', settings.focusShortcut, () => change({ focusShortcut: !settings.focusShortcut }), 'Press F to enter or leave focus mode.')}
    {#if settings.design === '03'}
      <h3>Paper Dial appearance</h3>
      <div class="choices" role="group" aria-label="Appearance">
        {#each appearances as option}
          <button aria-pressed={settings.appearance === option.id} onclick={() => change({ appearance: option.id })}>
            <Icon name={option.icon} size={15} />{option.label}
          </button>
        {/each}
      </div>
      <h3>Colour palette</h3>
      <div class="choices palettes" role="group" aria-label="Colour palette">
        {#each palettes as palette}
          <button aria-pressed={settings.palette === palette.id} onclick={() => change({ palette: palette.id })}>
            <i style:background={palette.color}></i>{palette.name}
          </button>
        {/each}
      </div>
    {/if}
    <button class="install-button" onclick={onInstall}>
      <Icon name={installed ? 'check' : 'download'} size={18} />{installed ? 'App installed' : 'Install app'}
    </button>
    <div class="app-version">
      <span>D10 · {version}</span>
      {#if onUpdate}<button onclick={onUpdate}>Update app<Icon name="arrow" size={15} /></button>{/if}
    </div>
  {:else if panel === 'timezone'}
    <label for="timezone">Timezone</label>
    <select id="timezone" bind:value={zoneDraft}>
      {#each zones as tz}
        <option value={tz}>{tz === 'local' ? 'Automatic · ' + displayZone(resolveZone()) : displayZone(tz)}</option>
      {/each}
    </select>
    <p class="hint">The dial, date and all readouts follow this time zone.</p>
  {:else if panel === 'install'}
    {#if installed}
      <p>D10 is installed. Open it from your home screen or applications.</p>
    {:else}
      <p>Keep D10 in its own window, ready even when you’re offline.</p>
      <ul class="install-instructions">
        <li><strong>iPhone &amp; iPad</strong>In Safari, tap Share, then “Add to Home Screen”.</li>
        <li><strong>Android</strong>In your browser menu, choose “Install app” or “Add to Home screen”.</li>
        <li><strong>Desktop</strong>Use the install icon in Chrome or Edge’s address bar. In Safari, choose File → Add to Dock.</li>
      </ul>
    {/if}
    <p class="explain">{offlineReady ? 'Your clock is cached and ready for offline use.' :
      'Offline use is available after loading the production build over HTTPS or localhost.'}</p>
  {/if}
</div>

<footer role="presentation">
  {#if panel === 'design' || panel === 'layout'}
    <button onclick={resetDesign}><Icon name="reset" size={17} />Reset design</button>
  {:else if panel === 'settings'}
    <button onclick={() => change(defaults)}><Icon name="reset" size={17} />Reset preferences</button>
  {/if}
  {#if panel === 'timezone'}
    <button id="done" onclick={() => { change({ zone: zoneDraft }); close(); }}>Use this timezone</button>
  {:else}
    <button id="done" onclick={close}>Done</button>
  {/if}
</footer>
