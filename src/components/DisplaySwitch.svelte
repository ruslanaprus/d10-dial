<script lang="ts">
  import { displays, type Display } from '../lib/designs';
  import Icon from './Icon.svelte';

  let { display, onChange, compact = false }: {
    display: Display;
    onChange: (display: Display) => void;
    compact?: boolean;
  } = $props();
</script>

<div class={compact ? 'choices' : 'segments'} role="group" aria-label="Clock display">
  {#each displays as option}
    <button aria-pressed={display === option.id} onclick={() => onChange(option.id)}>
      <Icon name={option.icon} size={compact ? 16 : 18} />{option.name}
    </button>
  {/each}
</div>
