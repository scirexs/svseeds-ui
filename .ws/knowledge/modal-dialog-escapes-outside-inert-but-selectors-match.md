# A modal dialog escapes outside inertness, but `[inert] *` still matches its descendants

**Applies to:** Observed in this repo with Chromium 149 (Vitest browser mode), Svelte ^5.56.4.

## Finding
An element inside a `showModal()` dialog is not inert from ancestors outside the dialog (top layer), yet a document-wide selector such as `[inert] *` / `closest("[inert]")` still matches it.

## Why it matters / how to apply
Inert eligibility checks for focus correction must stop at the dialog boundary (inclusive): honor inert containers inside the dialog, ignore ones outside. Test both cases.
