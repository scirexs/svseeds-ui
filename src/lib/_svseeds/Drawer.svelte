<!--
  @component
  ### Usage
  Use standalone.
  ```svelte
  <Drawer {...props}>Content</Drawer>
  ```
  ### Types
  default value: *`(value)`*
  ```ts
  interface DrawerProps extends Omit<HTMLDialogAttributes, "children" | "style" | "aria-label"> {
    children: Snippet<[string]>; // Snippet<[variant]>
    open?: boolean; // bindable (false)
    position?: Position; // ("left")
    size?: string; // ("auto")
    duration?: number; // (200)
    cssvar?: Partial<Record<DrawerCssVar, string>>;
    closable?: boolean; // (true)
    ariaLabel?: string;
    element?: HTMLDialogElement; // bindable
    styling?: SVSClass;
    variant?: SVSVariant; // (VARIANT.NEUTRAL)
    // other HTMLDialogAttributes are passed to <dialog> via ...rest; `class` is merged onto root
    // style is component-owned (omitted)
  }
  type Position = "top" | "right" | "bottom" | "left";
  type DrawerCssVar = "duration";
  ```
  ### Anatomy
  ```svelte
  <dialog class="whole" {...rest} closedby {style}>
    {children}
  </dialog>
  ```
  ### Behavior
  Drawer is modal: focus is trapped and background siblings are inert while open by native dialog behavior.
  `closable=false` makes a forced-action modal: backdrop clicks do not close it, Escape `keydown` inside the dialog is prevented, the native `cancel` event is prevented (a consumer `oncancel` still runs first), and `closedby="none"` overrides any consumer `closedby`, disabling native close requests (Escape, Android back) in supporting browsers.
  Close it with `open = false` (or a `<form method="dialog">` submit); `requestClose()` is treated as a close request and blocked.
  Platform limit: where `closedby` is unsupported, a close request the browser makes non-cancelable (e.g. repeated requests without user activation) can still close it, and `open` then syncs to `false`. With `closable=true`, a consumer `closedby` passes through unchanged.
  Initial focus follows native dialog focusing applied to the DOM after the opening update: `showModal()` runs before that update renders, so once it settles (a microtask, before paint) the component re-checks the target — the first focusable `autofocus` descendant, else the first focusable descendant (links, buttons, form controls, `summary`, `iframe`, `contenteditable`, `[tabindex]`). Focus moves only if it was lost or is still on the browser's original pick and a higher-ranked target became focusable in that update; focus moved by anything else during the opening update is kept, and `<dialog autofocus>` is left to the browser.
  Open/close animation timing is published as `--svs-duration` for caller CSS; `cssvar.duration` renames it (caller then owns reduced-motion for that token).
-->
<script module lang="ts">
  export interface DrawerProps extends Omit<HTMLDialogAttributes, "children" | "style" | "aria-label"> {
    children: Snippet<[string]>; // Snippet<[variant]>
    open?: boolean; // bindable (false)
    position?: Position; // ("left")
    size?: string; // ("auto")
    duration?: number; // (200)
    cssvar?: Partial<Record<DrawerCssVar, string>>;
    closable?: boolean; // (true)
    ariaLabel?: string;
    element?: HTMLDialogElement; // bindable
    styling?: SVSClass;
    variant?: SVSVariant; // (VARIANT.NEUTRAL)
  }
  export type DrawerCssVar = "duration";
  export type DrawerReqdProps = "children";
  export type DrawerBindProps = "open" | "element";

  export const _DRAWER_PRESET = "svs-drawer";

  function getPositionProp(position: Position): string {
    switch (position) {
      case "top":
      case "left":
        return "--top:0;--left:0;--bottom:auto;--right:auto;";
      case "bottom":
        return "--top:auto;--left:0;--bottom:0;--right:auto;";
      case "right":
        return "--top:0;--left:auto;--bottom:auto;--right:0;";
    }
  }
  function getSizeProp(position: Position, size: string): string {
    const interpolate = ["auto", "min-content", "max-content", "fit-content"].includes(size) ? "interpolate-size:allow-keywords;" : "";
    return ["top", "bottom"].includes(position)
      ? `--width-from:100%;--width-to:100%;--height-from:0;--height-to:${size};${interpolate}`
      : `--width-from:0;--width-to:${size};--height-from:100%;--height-to:100%;${interpolate}`;
  }

  import { untrack, onMount } from "svelte";
  import { VARIANT, PARTS, _fnClass, _resolveDuration, _showModal } from "./_core";
  import type { Snippet } from "svelte";
  import type { HTMLDialogAttributes, MouseEventHandler, KeyboardEventHandler, EventHandler, ToggleEventHandler } from "svelte/elements";
  import type { SVSClass, SVSVariant, Position } from "./_core";
</script>

<script lang="ts">
  // prettier-ignore
  let { children, open = $bindable(false), position = "left", size = "auto", duration = -1, cssvar, closable = true, ariaLabel, onclick, onkeydown, oncancel, ontoggle, closedby, element = $bindable(), styling, variant = VARIANT.NEUTRAL, class: c, ...rest }: DrawerProps = $props();

  // *** Initialize *** //
  const cls = $derived(_fnClass(_DRAWER_PRESET, styling));
  const dur = $derived(_resolveDuration(duration));
  const durValue = $derived(cssvar?.duration ? `var(${cssvar.duration}, ${dur}ms)` : `${dur}ms`);
  const baseStyle = $derived(`${getPositionProp(position)}${getSizeProp(position, size)}--svs-duration:${durValue};`);
  let style = $derived(baseStyle);
  let ofTimer: ReturnType<typeof setTimeout> | undefined;

  let seq = 0;

  // *** Reactive Handlers *** //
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
  $effect.pre(() => {
    open;
    untrack(() => toggle());
  });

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
    style = baseStyle + "overflow:hidden;";
    clearTimeout(ofTimer);
    ofTimer = setTimeout(() => (style = baseStyle), dur);
  };
  onMount(() => {
    if (open) toggle();
    return () => clearTimeout(ofTimer);
  });
</script>

<!---------------------------------------->

<dialog
  bind:this={element}
  class={[cls(PARTS.WHOLE, variant), c]}
  aria-label={ariaLabel}
  {...rest}
  closedby={closable ? closedby : "none"}
  {style}
  onclick={hclick}
  onkeydown={hkeydown}
  oncancel={hcancel}
  ontoggle={htoggle}
>
  {@render children(variant)}
</dialog>

<style>
  :root:has(dialog[open]) {
    overflow: clip;
  }
  dialog {
    margin: 0;
    padding: 0;
    border: 0;
    max-width: none;
    max-height: none;
    position: fixed;
    top: var(--top);
    left: var(--left);
    bottom: var(--bottom);
    right: var(--right);
    width: var(--width-from);
    height: var(--height-from);
    transition-property: display, overlay, width, height;
    transition-behavior: allow-discrete;
    transition-duration: var(--svs-duration);
  }
  dialog[open] {
    width: var(--width-to);
    height: var(--height-to);
    @starting-style {
      width: var(--width-from);
      height: var(--height-from);
    }
  }
</style>
