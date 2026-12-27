<script lang="ts">
  import Cat from './Cat.svelte';
  import type { ClockSnapshot, TimeMode } from '../lib/time';

  let { model, smooth, mascot, reference, mode }: {
    model: ClockSnapshot;
    smooth: boolean;
    mascot: boolean;
    reference: boolean;
    mode: TimeMode;
  } = $props();

  const secondMs = $derived(model.decimalSecondMs);
  const steppedSecond = $derived(model.decimalSecond);
  const maxDriftMs = 32;

  function hand(node: SVGGElement, secondsPerTurn: number) {
    $effect(() => {
      if (!smooth) {
        const turns = (steppedSecond % secondsPerTurn) / secondsPerTurn;
        node.style.transform = `rotate(${turns}turn)`;
        return;
      }

      const animation = node.animate(
        [{ transform: 'rotate(0turn)' }, { transform: 'rotate(1turn)' }],
        { duration: secondMs * secondsPerTurn, iterations: Infinity }
      );
      // Let the browser interpolate. Correct clock jumps without restarting on every tick.
      $effect(() => {
        const elapsed = model.elapsedMs;
        if (animation.currentTime === null || Math.abs(Number(animation.currentTime) - elapsed) > maxDriftMs) {
          animation.currentTime = elapsed;
        }
      });
      return () => animation.cancel();
    });
  }

  const ticks = Array.from({ length: 100 }, (_, i) => i);
  const hours = Array.from({ length: 10 }, (_, i) => i);
  const conventional = Array.from({ length: 24 }, (_, i) => i);
  const point = (angle: number, radius: number) => ({
    x: 300 + Math.sin(angle * Math.PI / 180) * radius,
    y: 300 - Math.cos(angle * Math.PI / 180) * radius
  });
</script>

<div class="dial-object">
  <svg class="decimal-dial" viewBox="0 0 600 600" role="img" aria-label="Analog decimal clock. Exact time appears below.">
    <defs>
      <radialGradient id="paper" cx="42%" cy="35%" r="70%">
        <stop offset="0%" stop-color="var(--dial-center)" />
        <stop offset="100%" stop-color="var(--dial-edge)" />
      </radialGradient>
      <path id="inscription-top" d="M 48 300 A 252 252 0 0 1 552 300" />
      <path id="inscription-bottom" d="M 48 300 A 252 252 0 0 0 552 300" />
    </defs>
    <circle cx="300" cy="300" r="287" fill="var(--dial-rim)" stroke="var(--dial-line)" stroke-width="1" />
    <circle cx="300" cy="300" r="280" fill="url(#paper)" stroke="var(--dial-line)" stroke-width=".6" />
    <circle cx="300" cy="300" r="271" fill="none" stroke="var(--dial-line)" stroke-width=".7" />
    <text class="inscription" letter-spacing="4.6" text-anchor="middle"><textPath href="#inscription-top" startOffset="50%">D I A L   D É C I M A L</textPath></text>
    <text class="inscription bottom-inscription" letter-spacing="3.7" text-anchor="middle"><textPath href="#inscription-bottom" startOffset="50%">A DIFFERENT MEASURE OF TIME</textPath></text>
    <path d="m47 296 4 4-4 4-4-4Zm506 0 4 4-4 4-4-4Z" fill="var(--accent)" />
    <circle cx="300" cy="300" r="218" fill="none" stroke="var(--dial-line)" stroke-width=".8" />
    <circle cx="300" cy="300" r="211" fill="none" stroke="var(--dial-line)" stroke-width=".6" />
    {#each ticks as i}
      {@const a = point(i * 3.6, 211)}
      {@const b = point(i * 3.6, i % 10 === 0 ? 192 : i % 5 === 0 ? 198 : 203)}
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={i % 10 === 0 ? 'var(--ink)' : 'var(--dial-tick)'} stroke-width={i % 10 === 0 ? 1.6 : .85} />
      {#if i % 5 === 0}
        {@const label = point(i * 3.6, 230)}
        <text class="scale-number" x={label.x} y={label.y} text-anchor="middle" dominant-baseline="central">{String(i).padStart(2, '0')}</text>
      {/if}
    {/each}
    {#each hours as h}
      {@const p = point(h * 36, 167)}
      <text class="hour-number" x={p.x} y={p.y} text-anchor="middle" dominant-baseline="central">{h}</text>
    {/each}
    {#if reference}
      <circle cx="300" cy="300" r="128" fill="none" stroke="var(--dial-line)" stroke-width=".7" />
      <circle cx="300" cy="300" r="104" fill="none" stroke="var(--dial-line)" stroke-width=".5" />
      {#each conventional as h}
        {@const p = point(h * 15, 116)}
        <text class="reference-number" x={p.x} y={p.y} text-anchor="middle" dominant-baseline="central">{String(h).padStart(2, '0')}</text>
      {/each}
    {/if}
    <text class="dial-signature" x="300" y="252" text-anchor="middle" letter-spacing="5">D10</text>
    <text class="dial-subtitle" x="300" y="266" text-anchor="middle" letter-spacing="2">{mode === 'civil' ? 'CIVIL DAY' : 'LOCAL TIME'}</text>
    {#if mascot}
      <g transform="translate(280 337)" style="color: var(--dial-tick)"><Cat size={40} /></g>
    {:else}
      <path d="M284 354h32m-23 6h14" stroke="var(--dial-line)" stroke-width="1" />
    {/if}
    <g class="hand" use:hand={100_000}>
      <path d="M296.5 317 295 211 300 181 305 211 303.5 317Z" fill="var(--hand)" />
    </g>
    <g class="hand" use:hand={10_000}>
      <path d="M298 326 297.5 151 300 132 302.5 151 302 326Z" fill="var(--hand)" />
    </g>
    <g class="hand" use:hand={100}>
      <line x1="300" y1="339" x2="300" y2="102" stroke="var(--accent)" stroke-width="1.3" />
      <circle cx="300" cy="330" r="6" fill="url(#paper)" stroke="var(--accent)" stroke-width="1.2" />
    </g>
    <circle cx="300" cy="300" r="8" fill="var(--hand)" />
    <circle cx="300" cy="300" r="3" fill="var(--accent)" />
  </svg>
</div>

<style>
  .hand { transform-origin: center; }
  .dial-object { width: min(100%, 570px); margin: 0 auto; filter: drop-shadow(0 13px 15px var(--dial-shadow)); }
  .decimal-dial { display: block; width: 100%; height: auto; }
  .inscription { font: 11px Georgia, serif; fill: var(--ink); }
  .bottom-inscription { font-size: 9px; }
  .scale-number { font: 11px var(--mono); fill: var(--muted); }
  .hour-number { font: 38px Georgia, serif; fill: var(--ink); }
  .reference-number { font: 10px var(--mono); fill: var(--dial-tick); }
  .dial-signature { font: 20px Georgia, serif; fill: var(--ink); }
  .dial-subtitle { font: 8px var(--sans); fill: var(--muted); }
</style>
