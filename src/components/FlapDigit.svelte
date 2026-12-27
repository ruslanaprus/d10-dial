<script lang="ts">
  let { digit, animated }: { digit: string; animated: boolean } = $props();

  let previous: string | undefined;
  let outgoing = $state<string | undefined>();

  // Only the changing slot needs a temporary pair of hinged faces.
  $effect.pre(() => {
    outgoing = animated && previous !== digit ? previous : undefined;
    previous = animated ? digit : undefined;
  });
</script>

<span class="tile-digit" aria-hidden="true">
  <i class="value">{digit}</i>
  <span class="hinge"></span>
  {#if outgoing !== undefined}
    {#key digit}
      <span class="turning">
        <span class="half lower"><i>{outgoing}</i></span>
        <span class="half upper fold"><i>{outgoing}</i></span>
        <span class="half lower fall" onanimationend={() => outgoing = undefined}><i>{digit}</i></span>
      </span>
    {/key}
  {/if}
</span>
