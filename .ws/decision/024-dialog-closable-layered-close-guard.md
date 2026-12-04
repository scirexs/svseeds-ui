# 024. Dialog `closable=false` uses layered close-request guards

**Status:** Accepted
**Supersedes:** none
**Date:** 2026-12-04
**Affects:** `Modal`, `Drawer` (`closable` prop, `oncancel` forwarding, the `closedby` attribute on `<dialog>`)

## Context

`closable=false` on `Modal` and `Drawer` promises a forced-action dialog. It only blocked backdrop clicks and an Escape `keydown` dispatched on the `<dialog>`. Close requests that bypass that handler (Android back, Escape while focus is outside the dialog, `requestClose()`) fire a native `cancel` event that nothing prevented, so the dialog closed. The platform offers several partial tools: `cancel.preventDefault()` (fails when the browser fires `cancel` as non-cancelable under Chromium's close-watcher anti-abuse rule), the `closedby` attribute (not supported by every browser; unsupported browsers ignore it), and the Escape `keydown` guard (only sees keys whose target is inside the dialog).

## Decision

While `closable` is `false`, both components apply all three guards: the existing Escape `keydown` guard, a `cancel` handler that calls `preventDefault()` after forwarding to the consumer's `oncancel`, and `closedby="none"` on the `<dialog>`. `closable` is the single source of truth: `closable=false` overrides a consumer `closedby`; with `closable=true` the consumer's `closedby` passes through unchanged (absent when not given). Remaining platform limits are documented in the `@component` comments rather than compensated for.

## Consequences

- In browsers supporting `closedby`, native close requests and light dismiss are disabled outright; elsewhere the `keydown` and `cancel` guards are the fallback.
- A close request the browser makes non-cancelable can still close the dialog where `closedby` is unsupported; `open` then syncs to `false` via `ontoggle`.
- `requestClose()` is blocked while not closable; programmatic closing goes through `open = false` (`close()` fires no `cancel`) or `<form method="dialog">`.
- The guards look redundant individually; removing any one reopens a gap on some platform or focus state.

## Rejected alternatives

- **`closedby="none"` only.** Unsupported browsers ignore the attribute, leaving `cancel` unguarded.
- **`cancel` guard only (no `closedby`, or dropping the `keydown` guard).** Chromium's anti-abuse rule can make `cancel` non-cancelable, and without the `keydown` guard Escape inside the dialog would always start a close request.
- **Map `closable=true` to `closedby="any"` and drop the click-based light dismiss.** Changes existing default behavior and interacts with the target-precise backdrop click handling, for no requested benefit.
- **Re-open the dialog when it closes while not closable.** Cannot distinguish legitimate closes (`<form method="dialog">`) from platform-forced ones without extra state, and fights the platform.
