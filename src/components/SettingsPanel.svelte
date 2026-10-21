<script lang="ts">
  import Icon from './Icon.svelte';
  import type { Settings } from '../lib/settings';
  let { settings = $bindable(), systemReduced, onSound, onReset }: {
    settings: Settings; systemReduced: boolean; onSound: () => void; onReset: () => void;
  } = $props();
  const palettes = [
    { id: 'terracotta', name: 'Terracotta', color: '#ac5b43', paper: '#eee5d5' },
    { id: 'forest', name: 'Botanical', color: '#506b55', paper: '#e5e8dc' },
    { id: 'blue', name: 'Blueprint', color: '#516e93', paper: '#e2e7ed' }
  ] as const;
  const appearances = [{ id: 'light', icon: 'sun', label: 'Light' }, { id: 'dark', icon: 'moon', label: 'Dark' }, { id: 'system', icon: 'monitor', label: 'Auto' }] as const;
</script>

<aside class="settings-panel" id="customize" aria-labelledby="settings-title">
  <div class="panel-heading"><Icon name="settings" size={17} /><span class="eyebrow">YOUR INSTRUMENT</span></div>
  <h2 id="settings-title">Make time your own.</h2>
  <p class="panel-description">A few small things, just the way you like.</p>

  <div class="setting-section">
    <div class="setting-label"><span>Color palette</span><span class="setting-value">{palettes.find(p => p.id === settings.palette)?.name}</span></div>
    <div class="palette-options" role="group" aria-label="Color palette">
      {#each palettes as p}
        <button class="palette-option" class:selected={settings.palette === p.id} aria-label={p.name} aria-pressed={settings.palette === p.id} onclick={() => settings.palette = p.id}>
          <span class="palette-preview" style:background={p.paper}><span style:background={p.color}></span>{#if settings.palette === p.id}<span class="palette-check" style:color={p.color}><Icon name="check" size={12} /></span>{/if}</span>
          <span>{p.name}</span>
        </button>
      {/each}
    </div>
  </div>

  <div class="setting-section">
    <span class="setting-label">Appearance</span>
    <div class="segmented" role="group" aria-label="Appearance">
      {#each appearances as appearance}
        <button class:active={settings.appearance === appearance.id} aria-pressed={settings.appearance === appearance.id} onclick={() => settings.appearance = appearance.id}><Icon name={appearance.icon} size={15} />{appearance.label}</button>
      {/each}
    </div>
  </div>

  <div class="setting-section mode-section">
    <div class="setting-label"><span>Timekeeping</span><span class="tiny-label">PRECISION</span></div>
    <div class="segmented" role="group" aria-label="Timekeeping mode">
      <button class:active={settings.mode === 'classic'} aria-pressed={settings.mode === 'classic'} onclick={() => settings.mode = 'classic'}>Classic 24h</button>
      <button class:active={settings.mode === 'civil'} aria-pressed={settings.mode === 'civil'} onclick={() => settings.mode = 'civil'}>Civil day</button>
    </div>
    <p class="setting-help">{settings.mode === 'classic' ? 'Follows your local 24-hour clock, including daylight saving changes.' : 'Measures the actual day between local midnights, including 23- and 25-hour days.'}</p>
  </div>

  <div class="toggle-list">
    <div class="toggle-row"><div><Icon name="motion" size={18} /><span>Smooth motion</span></div><button class="switch" class:on={settings.motion === 'smooth' && !systemReduced} role="switch" aria-label="Smooth motion" aria-checked={settings.motion === 'smooth' && !systemReduced} disabled={systemReduced} onclick={() => settings.motion = settings.motion === 'smooth' ? 'stepped' : 'smooth'}><span></span></button></div>
    {#if systemReduced}<p class="setting-help">Your device’s reduced-motion preference is active.</p>{/if}
    <div class="toggle-row"><div><Icon name="sound" size={18} /><span>Sound ticks</span></div><button class="switch" class:on={settings.sound} role="switch" aria-label="Sound ticks" aria-checked={settings.sound} onclick={onSound}><span></span></button></div>
    <div class="toggle-row"><div><Icon name="cat" size={18} /><span>A little companion</span></div><button class="switch" class:on={settings.mascot} role="switch" aria-label="Cat companion" aria-checked={settings.mascot} onclick={() => settings.mascot = !settings.mascot}><span></span></button></div>
    <div class="toggle-row"><div><Icon name="clock" size={18} /><span>24-hour reference</span></div><button class="switch" class:on={settings.conventional} role="switch" aria-label="24-hour reference" aria-checked={settings.conventional} onclick={() => settings.conventional = !settings.conventional}><span></span></button></div>
    <div class="toggle-row"><div><span class="metric-icon">ks</span><span>Metric readout</span></div><button class="switch" class:on={settings.metric} role="switch" aria-label="Metric readout" aria-checked={settings.metric} onclick={() => settings.metric = !settings.metric}><span></span></button></div>
  </div>
  <button class="reset-button" onclick={onReset}><Icon name="reset" size={13} />Reset preferences</button>
  <div class="settings-note"><Icon name="leaf" size={16} /><span>Saved on this device. Made to feel like you.</span></div>
</aside>
