<script module lang="ts">
  function scale(count: number, radius: number) {
    return Array.from({ length: count }, (_, index) => {
      const angle = index * Math.PI * 2 / count;
      return { index, x: Math.sin(angle) * radius, y: -Math.cos(angle) * radius };
    });
  }

  const minutes = scale(20, 279);
  const hours = scale(10, 194);
  const referenceHours = scale(24, 132.5);
  const ticks = Array.from({ length: 100 }, (_, i) => ({
    rotation: `rotate(${i * 3.6})`,
    major: i % 10 === 0,
    midpoint: i % 5 === 0
  }));
</script>

<script lang="ts">
  import type { DesignId } from '../lib/designs';
  import { decimalTime, pad, type ClockSnapshot } from '../lib/time';

  let { model, design, smooth, reference }: {
    model: ClockSnapshot;
    design: DesignId;
    smooth: boolean;
    reference: boolean;
  } = $props();

  const classic = $derived(design === '03' || design === '18' || design === '19');
  const bold = $derived(design === '07' || design === '13');
  const geometric = $derived(design === '13');
  const track = $derived(['02', '06', '09', '14'].includes(design));
  const pointed = $derived(classic || design === '09');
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
</script>

{#snippet pointer(length: number, width: number)}
  {#if pointed}
    <path d={`M0 ${-length} L${width / 2} ${28 - length} L${width * .32} 25 L0 30
      L${-width * .32} 25 L${-width / 2} ${28 - length} Z`} />
  {:else}
    <rect x={-width / 2} y={-length} {width} height={length + 21} rx={geometric ? 1 : width / 2} />
  {/if}
{/snippet}

<div class="face">
  <svg class="instrument decimal-dial" viewBox="-340 -340 680 680" fill="none"
    role="img" aria-label={'Analog decimal clock, ' + decimalTime(model)}>
    <defs>
      <linearGradient id="dusk" x2=".75" y2="1">
        <stop stop-color="#b6a2ff" /><stop offset=".55" stop-color="#ffccd1" /><stop offset="1" stop-color="#ffbf80" />
      </linearGradient>
      <radialGradient id="ivory" cx=".4" cy=".32" r=".73">
        <stop stop-color="var(--paper-centre, #fffdf5)" /><stop offset="1" stop-color="var(--paper-edge, #f1ebda)" />
      </radialGradient>
      <linearGradient id="metal" x2=".8" y2="1">
        <stop stop-color="#ddb972" /><stop offset=".5" stop-color="#ffe0aa" /><stop offset="1" stop-color="#c89955" />
      </linearGradient>
    </defs>

    {#if design === '18' || design === '09'}
      {#each [0, 90, 180, 270] as angle}
        <g transform={'rotate(' + angle + ')'}>
          {#if design === '18'}
            <path d="M-317 -155V-317H-155 M-304 -206V-304H-206 M-291 -238V-291H-238" stroke="var(--ring)" stroke-width="1.2" />
            <path d="M-280 -290l6 10-6 10-6-10Z" fill="var(--accent)" />
          {:else}
            <path d="M0 -339v22M-8 -328H8" stroke="var(--ring)" stroke-width="1.6" />
          {/if}
        </g>
      {/each}
    {:else if bold}
      <circle cx="4" cy="7" r="313" fill="var(--ink)" />
    {/if}

    <circle r="310" fill={design === '03' ? 'url(#ivory)' : 'var(--face)'}
      stroke={bold ? 'var(--ink)' : 'var(--ring)'} stroke-width={bold ? 4.5 : 1.6} />
    <circle r="301" stroke="var(--ring)" stroke-width="1.35" />
    {#if design === '03'}
      <circle r="316" stroke="var(--rim-light, #c6b897)" stroke-width="6" />
      <circle r="322" stroke="var(--rim-dark, #a2957a)" />
    {:else if design === '18'}
      <circle r="317" stroke="url(#metal)" stroke-width="1.5" />
      {#each hours as { index }}
        <g transform={'rotate(' + index * 36 + ')'}>
          <path d="M0 -328L10 -311L0 -294L-10 -311Z" fill="var(--face)" stroke="var(--accent)" stroke-width="1.8" />
          <path d="M0 -319L5 -311L0 -303L-5 -311Z" fill="var(--accent)" />
        </g>
      {/each}
    {:else if track}
      <circle id="track" r="311" pathLength="100" stroke-dasharray={model.fraction * 100 + ' 101'} transform="rotate(-90)"
        stroke={design === '06' ? 'url(#dusk)' : 'var(--accent)'} stroke-width={design === '06' ? 5 : 4} />
      <g id="dot" transform={'rotate(' + model.fraction * 360 + ')'}>
        <circle cy="-311" r="9" fill="var(--face)" stroke="var(--accent)" stroke-width="4" />
      </g>
    {/if}

    <circle r="257" stroke="var(--ring)" stroke-width="1.25" />
    <g id="outside" text-anchor="middle" font-family="var(--small)" font-size="19.5">
      {#each minutes as { index, x, y }}
        <text {x} y={y + 6.73} fill={index % 2 ? 'var(--scale)' : 'var(--ink)'}
          font-weight={index % 2 ? 500 : 600}>{pad(index * 5)}</text>
      {/each}
    </g>
    <g id="ticks">
      {#each ticks as { rotation, major, midpoint }}
        <line transform={rotation} y1="-253" y2={major ? -227 : midpoint ? -234 : -243}
          stroke={major ? 'var(--ink)' : midpoint ? 'var(--scale)' : 'var(--tick)'}
          stroke-width={major ? (geometric ? 7 : 4) : midpoint ? 2.8 : 1.65} />
      {/each}
    </g>
    <g id="hours" text-anchor="middle" font-family="var(--type)" font-size={classic ? 48 : 43}
      font-weight="var(--weight)" fill="var(--ink)">
      {#each hours as { index, x, y }}
        <text {x} y={y + (classic ? 16.56 : 14.84)}>{index}</text>
      {/each}
    </g>
    {#if reference}
      <circle r="153" stroke="var(--ring)" stroke-width="1.15" />
      <circle r="112" stroke="var(--ring)" stroke-width="1.15" />
      <g id="inner" text-anchor="middle" font-family="var(--small)" font-size="18.5" font-weight="500" fill="var(--scale)">
        {#each referenceHours as { index, x, y }}
          <text {x} y={y + 6.38}>{pad(index)}</text>
        {/each}
      </g>
    {/if}

    {#if geometric}
      <path d="M-20 -68H-5V-83H-20Z" fill="#1645b8" />
      <circle cx="5" cy="-75.5" r="8" fill="#dc3a28" />
      <path d="M16 -68L25 -83L33 -68Z" fill="#f4ba0c" />
    {:else if design === '07'}
      <path d="M-6 -91l7 12 10-12 M20 -73h12 M-20 -73h-12" stroke="#d26722" stroke-width="4.8" stroke-linecap="round" />
    {:else if design !== '14' && design !== '19'}
      <text y={reference ? -66.27 : -89.27} text-anchor="middle" font-family="var(--label)" font-size="19.5"
        font-weight="600" letter-spacing="4" fill={design === '06' || design === '09' ? 'var(--scale)' : 'var(--accent)'}>D10</text>
    {/if}

    <g class="hand" fill="var(--ink)" use:hand={100_000}>
      {@render pointer(reference ? 111 : 135, classic ? 14 : geometric ? 18 : 13)}
    </g>
    <g class="hand" fill="var(--ink)" use:hand={10_000}>
      {@render pointer(165, geometric ? 11 : 8)}
    </g>
    <g class="hand" use:hand={100}>
      <line y1={design === '19' ? 21 : 42} y2="-249" stroke="var(--needle)" stroke-width={classic ? 2.4 : 2.9} />
      {#if design !== '19'}<circle cy="42" r="6" fill="var(--needle)" />{/if}
    </g>
    <circle r="11.5" fill="var(--ink)" />
    <circle r="5.4" fill={design === '19' ? 'var(--face)' : 'var(--needle)'} />
  </svg>
</div>

<style>
  .hand {
    transform-box: view-box;
    /* The SVG coordinate system is centred on the pin. */
    transform-origin: 0 0;
  }
</style>
