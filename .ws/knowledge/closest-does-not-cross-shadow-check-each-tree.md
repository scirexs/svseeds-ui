# `closest()` does not cross shadow boundaries; check each tree of the active chain

**Applies to:** Observed in this repo with Chromium 149 (Vitest browser mode), Svelte ^5.56.4.

## Finding
`Element.closest()` stops at the shadow root, so inert/disabled ancestry of a deep-focused element is invisible from the light-DOM host. `document.activeElement` is only the retargeted host.

## Why it matters / how to apply
Walk the active shadow chain: check the host within the dialog, then each inner active element within its own tree. Use `Element.prototype.closest.call` for candidates that may be forms (named access can shadow `closest`/`focus`).
