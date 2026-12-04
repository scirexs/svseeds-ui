# `dialog.requestClose()` fires a cancelable `cancel` even with `closedby="none"`

**Applies to:** Observed in Chromium 149 (the test browser, Playwright ^1.61.1). Other engines not verified.

## Finding
On an open modal dialog with `closedby="none"`, `requestClose()` still fires a cancelable `cancel` event; without `preventDefault()` the dialog closes.

## Why it matters / how to apply
`closedby="none"` alone does not block programmatic close requests; guard `cancel` too. In real-browser tests, `requestClose()` exercises the JavaScript guard independently of the attribute.

## References
- `.ws/decision/024-dialog-closable-layered-close-guard.md`
