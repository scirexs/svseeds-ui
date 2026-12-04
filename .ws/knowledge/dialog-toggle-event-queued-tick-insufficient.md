# Native dialog `toggle` is queued; `tick()` alone does not guarantee state sync

**Applies to:** Observed in this repo with Svelte ^5.56.4, Vitest ^4.1.10 browser mode, Chromium 149.

## Finding
The native `toggle` event of a `<dialog>` is queued asynchronously, so after `requestClose()` a Svelte `tick()` does not guarantee that a binding synced from `ontoggle` (e.g. `open`) has updated.

## Why it matters / how to apply
In tests, assert the DOM `.open` immediately after the request, and wait for the bound prop separately (`await tick()` followed by `vi.waitFor`).
