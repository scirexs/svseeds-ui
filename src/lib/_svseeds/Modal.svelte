<!--
  @component
  ### Usage
  Use standalone.
  ```svelte
  <Modal {...props}>Content</Modal>
  ```
  ### Types
  default value: *`(value)`*
  ```ts
  interface ModalProps extends Omit<HTMLDialogAttributes, "children" | "style" | "aria-label"> {
    children: Snippet<[string]>; // Snippet<[variant]>
    open?: boolean; // bindable (false)
    closable?: boolean; // (true)
    duration?: number; // (200)
    cssvar?: Partial<Record<ModalCssVar, string>>;
    ariaLabel?: string;
    element?: HTMLDialogElement; // bindable
    styling?: SVSClass;
    variant?: SVSVariant; // (VARIANT.NEUTRAL)
    // other HTMLDialogAttributes are passed to <dialog> via ...rest; `class` is merged onto root
    // style is component-owned (omitted)
  }
  export type ModalCssVar = "duration";
  ```
  ### Anatomy
  ```svelte
  <dialog class="whole" {...rest} closedby aria-label>
    {children}
  </dialog>
  ```
  ### Behavior
  `closable=false` makes a forced-action modal: backdrop clicks do not close it, Escape `keydown` inside the dialog is prevented, the native `cancel` event is prevented (a consumer `oncancel` still runs first), and `closedby="none"` overrides any consumer `closedby`, disabling native close requests (Escape, Android back) in supporting browsers.
  Close it with `open = false` (or a `<form method="dialog">` submit); `requestClose()` is treated as a close request and blocked.
  Platform limit: where `closedby` is unsupported, a close request the browser makes non-cancelable (e.g. repeated requests without user activation) can still close it, and `open` then syncs to `false`. With `closable=true`, a consumer `closedby` passes through unchanged.
  Initial focus follows native dialog focusing applied to the DOM after the opening update: `showModal()` runs before that update renders, so once it settles (a microtask, before paint) the component re-checks the target — the first focusable `autofocus` descendant, else the first focusable descendant (links, buttons, form controls, `summary`, `iframe`, `contenteditable`, `[tabindex]`). Focus moves only if it was lost or is still on the browser's original pick and a higher-ranked target became focusable in that update; focus moved by anything else during the opening update is kept, and `<dialog autofocus>` is left to the browser.
  Open/close animation timing is published as `--svs-duration` for caller CSS; `cssvar.duration` renames it (caller then owns reduced-motion for that token).
-->
<script module lang="ts">
  export interface ModalProps extends Omit<HTMLDialogAttributes, "children" | "style" | "aria-label"> {
    children: Snippet<[string]>; // Snippet<[variant]>
    open?: boolean; // bindable (false)
    closable?: boolean; // (true)
    duration?: number; // (200)
    cssvar?: Partial<Record<ModalCssVar, string>>;
    ariaLabel?: string;
    element?: HTMLDialogElement; // bindable
    styling?: SVSClass;
    variant?: SVSVariant; // (VARIANT.NEUTRAL)
  }
  export type ModalReqdProps = "children";
  export type ModalBindProps = "open" | "element";
  export type ModalCssVar = "duration";

  export const _MODAL_PRESET = "svs-modal";

  import { untrack, onMount } from "svelte";
  import { VARIANT, PARTS, _fnClass, _resolveDuration, _showModal } from "./_core";
  import type { Snippet } from "svelte";
  import type { HTMLDialogAttributes, MouseEventHandler, KeyboardEventHandler, EventHandler, ToggleEventHandler } from "svelte/elements";
  import type { SVSClass, SVSVariant } from "./_core";
</script>

<script lang="ts">
  // prettier-ignore
  let { children, open = $bindable(false), closable = true, duration = -1, cssvar, ariaLabel, onclick, onkeydown, oncancel, ontoggle, closedby, element = $bindable(), styling, variant = VARIANT.NEUTRAL, class: c, ...rest }: ModalProps = $props();

  // *** Initialize *** //
  const cls = $derived(_fnClass(_MODAL_PRESET, styling));
  const dur = $derived(_resolveDuration(duration));
  const durValue = $derived(cssvar?.duration ? `var(${cssvar.duration}, ${dur}ms)` : `${dur}ms`);

  let seq = 0;

  // *** Reactive Handlers *** //
  $effect.pre(() => {
    open;
    untrack(() => toggle());
  });
  function toggle() {
    open ? show() : hide();
  }
  function show() {
    if (!element || element.open) return;
    const id = ++seq;
    _showModal(element, () => id === seq && open);
  }
  function hide() {
    ++seq;
    element?.close();
  }

  // *** Event Handlers *** //
  const click: MouseEventHandler<HTMLDialogElement> = (ev) => {
    onclick?.(ev);
    if (ev.target === element) open = false;
  };
  const keydown: KeyboardEventHandler<HTMLDialogElement> = (ev) => {
    onkeydown?.(ev);
    if (ev.key === "Escape") ev.preventDefault();
  };
  const hclick = $derived(closable ? click : onclick);
  const hkeydown = $derived(closable ? onkeydown : keydown);
  const hcancel: EventHandler<Event, HTMLDialogElement> = (ev) => {
    oncancel?.(ev);
    if (!closable) ev.preventDefault();
  };
  const htoggle: ToggleEventHandler<HTMLDialogElement> = (ev) => {
    ontoggle?.(ev);
    open = element?.open ?? false;
  };
  onMount(() => {
    if (open) toggle();
  });
</script>

<!---------------------------------------->

<dialog
  bind:this={element}
  class={[cls(PARTS.WHOLE, variant), c]}
  aria-label={ariaLabel}
  {...rest}
  closedby={closable ? closedby : "none"}
  style={`--svs-duration:${durValue};`}
  onclick={hclick}
  onkeydown={hkeydown}
  oncancel={hcancel}
  ontoggle={htoggle}
>
  {@render children(variant)}
</dialog>

<style>
  :root:has(dialog[open]) {
    overflow: hidden;
  }
  @layer components {
    dialog {
      margin: auto;
    }
  }
</style>
