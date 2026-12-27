<script lang="ts">
  import type { DesignId } from '../lib/designs';
  import terminal from '../assets/cats/terminal.svg';
  import paper from '../assets/cats/paper-dial.svg';
  import orbit from '../assets/cats/orbit.svg';
  import sunroom from '../assets/cats/sunroom.webp';
  import blueprint from '../assets/cats/blueprint.svg';
  import tabby from '../assets/cats/split-flap.webp';
  import bauhaus from '../assets/cats/bauhaus.svg';
  import dots from '../assets/cats/hundred-dots.svg';
  import rays from '../assets/cats/rays.svg';
  import deco from '../assets/cats/deco.webp';
  import blossom from '../assets/cats/plum-blossom.webp';

  let { design }: { design: DesignId } = $props();

  const companions = {
    '02': terminal, '03': paper, '06': orbit, '07': sunroom, '09': blueprint,
    '10': tabby, '13': bauhaus, '14': dots, '18': deco, '19': blossom
  } satisfies Record<DesignId, string>;
</script>

<div class="pet" aria-hidden="true">
  {#if design === '07'}
    <span class="sun"></span>
  {:else if design === '18'}
    <img class="rays" src={rays} alt="" />
  {/if}
  {#if design === '10'}
    <svg class="napping-tabby" viewBox="98 68 1580 776" preserveAspectRatio="xMidYMax meet">
      <image href={tabby} width="1774" height="887" />
    </svg>
  {:else}
    <img
      src={companions[design]}
      class:moon={design === '06'}
      class:brass={design === '18'}
      alt=""
    />
  {/if}
</div>
