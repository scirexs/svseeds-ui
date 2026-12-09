# 026. Dialog initial focus is corrected after the opening update

**Status:** Accepted
**Supersedes:** none
**Date:** 2026-12-09
**Affects:** `Modal`, `Drawer` (`toggle()` open path); `_core.ts` (`_showModal`)

## Context

`Modal` and `Drawer` call `showModal()` from `$effect.pre`, before the DOM reflects the update that set `open = true`. The browser chooses the dialog's initial focus inside `showModal()` and never re-chooses it, so when the opening update also changes the content (an input enabled in the same update, or re-created by a `{#key}` bump) the choice is made from stale DOM: focus lands on a later element or falls to `<body>`. Consumers worked around it with `await tick(); input.focus()` at each call site. `showModal()` cannot simply move later: children that focus something in their own effects during the same flush need the dialog already open, because elements inside a closed dialog cannot take focus.

## Decision

Keep `showModal()` in `$effect.pre`, but route it through `_core.ts` `_showModal`, which adds one correction step after the update (`tick()`). The browser's pick is the target of the first `focus` event captured on the dialog during `showModal()`. The step re-applies native dialog focusing against the settled DOM: `autofocus` descendants not inside a nested `<dialog>` rank above other focusable descendants, tree order within each group, and focusability is decided by the browser by attempting `focus()` on candidates in order. The browser's pick ranks by its own `autofocus` attribute (or that of its deep focused element for a shadow host), not by membership in the candidate selector. Focus moves only when it is lost, still on a browser's pick that became disabled or inert within the dialog (inertness outside the top-layer dialog does not count; all other candidates are then tried), or still on the browser's pick and a strictly higher-ranked candidate became focusable. It never moves when focus was moved by anything else during the opening update (including a synchronous redirect inside `showModal()`), when the `<dialog>` itself has `autofocus`, or when the dialog closed or reopened before the step ran, whether through the component (a per-instance sequence counter) or natively, including reentrantly from a focus handler inside `showModal()` (a `MutationObserver` on the `open` attribute installed before `showModal()`; any record beyond the opening's own). Modal also gains Drawer's "already open" guard.

## Consequences

- Consumers get correct initial focus without per-dialog workarounds; dialogs whose content does not change at open time are unaffected (the step is a no-op).
- The candidate selector approximates the browser's focusable set; the ranking bound keeps a native pick the selector does not model (scroll containers, media controls) from being overridden, at the cost of not correcting focus *toward* such elements when they become available in the opening update. Shadow-DOM descendants are not searched, and a pick inside a closed shadow root is ranked by its host alone.
- If a focus effect moves focus to the very element the browser already picked, the step cannot tell it apart from untouched native focus and may still move focus to a higher-ranked candidate that became focusable.
- The open path now carries a sequence counter that must be declared before `$effect.pre`, which runs during component initialization.

## Rejected alternatives

- **Call `showModal()` from `$effect` (post-update) instead.** Native focusing would see the settled DOM, but child focus effects run before the parent's effect, while the dialog is still closed, so their focus fails and native focusing then overrides it.
- **Close and re-open the dialog to re-run native focusing.** Fires extra `toggle` events, restarts open transitions, and disturbs `open` syncing.
- **Correct only when focus is outside the dialog.** Misses the stale-focusability case, where native focusing already put focus on a later element inside the dialog.
- **Unbounded re-pick (focus the first acceptable candidate regardless of the current pick).** Overrides correct native picks the selector does not model, changing behavior for dialogs whose content does not change.
- **An `initialFocus` prop (element or selector).** Useful as an explicit override but does not fix the default behavior; deferred until requested.
- **Duplicate the helper in each component.** Both components need identical logic; `_core.ts` is always shipped with them.
