<script lang="ts">
  import { untrack } from "svelte";
  import Modal from "#svs/Modal.svelte";
  import Drawer from "#svs/Drawer.svelte";

  // prettier-ignore
  let { kind, scenario = "unchanged", open = $bindable(false), autofocus = false }: { kind: "modal" | "drawer"; scenario?: "disabled" | "disable" | "key" | "autofocus" | "effect" | "unchanged" | "rank" | "empty"; open?: boolean; autofocus?: boolean } = $props();

  // *** Initialize *** //
  const Dialog = $derived(kind === "modal" ? Modal : Drawer);
  let pending = $state(true);
  let key = $state(0);
  let target = $state<HTMLButtonElement>();

  // *** Reactive Handlers *** //
  $effect(() => {
    open;
    untrack(() => focus());
  });
  function focus() {
    if (open && scenario === "effect") target?.focus();
  }

  // *** Event Handlers *** //
  const hshow = () => {
    pending = false;
    key++;
    open = true;
  };
</script>

<button data-testid="open" onclick={hshow}>Open</button>
<Dialog bind:open {autofocus} duration={0} ariaLabel="Initial focus test">
  {#if scenario === "empty"}
    <p>No focusable descendants</p>
  {:else}
    {#if scenario === "rank"}
      <button data-testid="first">First</button>
    {/if}
    {#key scenario === "key" ? key : 0}
      <input
        data-testid="input"
        aria-label="Input"
        disabled={scenario === "disable" ? !pending : pending && ["disabled", "effect", "rank"].includes(scenario)}
      />
    {/key}
    {#if scenario === "autofocus"}
      <!-- svelte-ignore a11y_autofocus -->
      <input data-testid="auto" aria-label="Autofocus input" autofocus />
    {/if}
    <button data-testid="cancel">Cancel</button>
    {#if scenario === "effect"}
      <button data-testid="target" bind:this={target}>Explicit focus</button>
    {/if}
  {/if}
</Dialog>
