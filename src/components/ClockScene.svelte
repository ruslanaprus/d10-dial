<script lang="ts">
  import Cat from './Cat.svelte';
  import DecimalDial from './DecimalDial.svelte';
  import FlapDigit from './FlapDigit.svelte';
  import Icon from './Icon.svelte';
  import type { Settings } from '../lib/settings';
  import { dayPercent, decimalTime, displayZone, pad, type ClockSnapshot } from '../lib/time';

  let { model, settings, smooth, focused, previewing, openZone, togglePreview }: {
    model: ClockSnapshot;
    settings: Settings;
    smooth: boolean;
    focused: boolean;
    previewing: boolean;
    openZone: (trigger: HTMLButtonElement) => void;
    togglePreview: () => void;
  } = $props();

  const design = $derived(settings.design);
  const digital = $derived(settings.display === 'digital');
  const both = $derived(settings.display === 'both');
  const centred = $derived(settings.layout === 'centre');
  const grid = $derived(settings.layout === 'grid');
  const flaps = $derived(design === '10');
  const zone = $derived(displayZone(model.day.zone));
  const percent = $derived(dayPercent(model.decimalSecond));
  const completedDots = $derived(Math.floor(model.decimalSecond / 1000));
  const time = $derived(decimalTime(model));
  // The ring would imply a uniform 24-hour day during a civil clock change.
  const reference = $derived(settings.reference && (settings.mode === 'classic' || model.day.duration === 86_400_000));
  const elapsedSeconds = $derived(Math.floor((model.timestamp - model.day.start) / 1000));
</script>

{#snippet dial()}
  <DecimalDial {model} {design} {smooth} {reference} />
{/snippet}

{#snippet companion()}
  {#if settings.mascot}<Cat {design} />{/if}
{/snippet}

{#snippet numbers(label = true)}
  <div class="number-block">
    {#if label}<div class="eyebrow">Decimal time</div>{/if}
    <div class="digits digital-readout" role="img" aria-label={'Decimal time ' + time}>
      {#if flaps}
        {#each time as digit}
          {#if digit === ':'}
            <span class="separator" aria-hidden="true"></span>
          {:else}
            <FlapDigit {digit} animated={smooth} />
          {/if}
        {/each}
      {:else}
        <span>{model.hour}</span><span class="separator">:</span><span>{pad(model.minute)}</span><span class="separator">:</span><span class="decimal-seconds">{pad(model.second)}</span>
      {/if}
    </div>
  </div>
{/snippet}

{#snippet metadata()}
  <div class="stamp">
    <button class="city" aria-label="Select timezone" aria-describedby="current-zone" aria-haspopup="dialog"
      aria-controls="drawer" title={zone} onclick={event => openZone(event.currentTarget)}>
      <Icon name={design === '07' ? 'pin' : 'globe'} size={18} />
      <span id="current-zone">{zone.split('/').at(-1)}</span>
      <Icon name="down" size={14} />
    </button>
    <i></i>
    <time class="date-line" title={model.dateLabel}>
      <span aria-hidden="true">{model.day.shortDate}</span><span class="sr-only">{model.dateLabel}</span>
    </time>
  </div>
{/snippet}

{#snippet stats(withDay = false)}
  {#if settings.conventional || settings.metric || withDay}
    <div class="stats">
      {#if settings.conventional}
        <div>
          <span>24-hour time</span>
          <strong data-testid="conventional-time">{model.conventional}</strong>
        </div>
      {/if}
      {#if settings.metric}
        <div title="Kiloseconds since local midnight">
          <span>Metric time</span>
          <strong data-testid="metric-time">{(elapsedSeconds / 1000).toFixed(3)}<small>ks</small></strong>
        </div>
      {/if}
      {#if withDay}
        <div><span>Day elapsed</span><strong><span class="day-value">{percent}</span></strong></div>
      {/if}
    </div>
  {:else if !centred && !grid && (design === '07' || design === '13')}
    <div class="stats shelf" aria-hidden="true"></div>
  {/if}
{/snippet}

{#snippet meter(withCat = false, bare = false)}
  <div class="meter" class:bare>
    {#if withCat}{@render companion()}{/if}
    <div class="channel"><span style:width={model.fraction * 100 + '%'}></span></div>
    {#if !bare}<span class="fraction"><span class="day-value">{percent}</span> of day</span>{/if}
  </div>
{/snippet}

{#snippet previewButton()}
  {#if !focused}
    <button id="demo" class="control" aria-pressed={previewing} onclick={togglePreview}>
      <Icon name={previewing ? 'reset' : 'play'} size={16} />
      {previewing ? 'Return to live time' : 'Try hour change'}
    </button>
  {/if}
{/snippet}

{#snippet dayDots()}
  <div class="dot-panel">
    <div class="dots-head"><span>Day progress</span><span class="day-value">{percent}</span></div>
    <div id="hundred" aria-hidden="true" style:--part={(model.decimalSecond % 1000) / 10 + '%'}>
      {#each Array(100) as _, i}
        <i class:past={i < completedDots} class:now={i === completedDots}></i>
      {/each}
    </div>
    <p>Each dot is 1% of the day</p>
    {@render companion()}
  </div>
{/snippet}

{#snippet details()}
  {#if design === '02'}
    {@render metadata()}
    {#if both}{@render numbers()}{/if}
    {@render meter(true)}
    {@render stats()}
  {:else if design === '07' || design === '13'}
    {@render metadata()}
    {#if both}{@render numbers()}{/if}
    {@render companion()}
    {@render stats()}
  {:else if design === '19' || design === '14'}
    {#if design === '19'}{@render metadata()}{/if}
    {#if both}{@render numbers()}{/if}
    {@render stats()}
    {#if design === '14'}{@render metadata()}{/if}
    {@render companion()}
  {:else}
    {@render companion()}
    {#if both}{@render numbers()}{/if}
    {#if design === '03' || design === '06'}{@render meter()}{/if}
    {@render stats()}
    {@render metadata()}
  {/if}
{/snippet}

<main id="scene" class={centred ? 'solo' : grid ? 'grid' : 'split'} aria-label="Your clock" tabindex="-1">
  {#if grid}
    <div class="panel grid-clock">
      {#if digital}{@render metadata()}{:else}{@render dial()}{/if}
      {#if both || digital}{@render numbers()}{/if}
      {@render stats()}
      {#if !digital}{@render metadata()}{/if}
    </div>
    <div class="panel day">{@render dayDots()}</div>
  {:else if centred}
    <div class="panel central">
      {#if digital && flaps}
        <div class="flip-header">
          <div class="flip-label">
            <div class="eyebrow">Decimal time</div>
            <div id="flip-controls">{@render metadata()}{@render previewButton()}</div>
          </div>
          {@render companion()}
        </div>
        {@render numbers(false)}
        {@render meter(false, true)}
        {@render stats(true)}
      {:else if digital}
        {@render metadata()}
        {@render companion()}
        {@render numbers()}
        {@render meter()}
        {@render stats()}
      {:else}
        <div class="central-dial">{@render dial()}{@render companion()}</div>
        {#if both}{@render numbers()}{/if}
        {@render stats(true)}
        {@render metadata()}
      {/if}
    </div>
  {:else}
    <div class="panel primary-side">
      {#if digital}{@render numbers()}{:else}{@render dial()}{/if}
    </div>
    <div class="panel details">{@render details()}</div>
  {/if}
</main>
{#if flaps && (both || (digital && !centred))}
  {@render previewButton()}
{/if}
