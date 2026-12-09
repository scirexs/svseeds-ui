# Native dialog initial focus is scoped per dialog and not described by a candidate selector

**Applies to:** Observed in this repo with Chromium 149 (Vitest browser mode), Svelte ^5.56.4.

## Finding
Chromium's `showModal()` autofocus ignores an inner open dialog's autofocus descendant (though a direct `focus()` works), can pick a media element with `controls` absent from a correction-candidate selector, and can leave a newly disabled element as `activeElement` through a microtask. `showModal()` also fires focus events synchronously, so a handler may redirect focus or close/reopen the dialog before the call returns.

## Why it matters / how to apply
Do not use a candidate selector, DOM containment, or activeElement identity to judge the native pick; re-check eligibility (disabled/inert) and compare browser behavior before and after the correction. Test reentrancy inside event dispatch, not only after the call returns.
