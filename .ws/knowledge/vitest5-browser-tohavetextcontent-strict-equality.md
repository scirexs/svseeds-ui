# Vitest 5 browser `toHaveTextContent` is strict full-text equality

**Applies to:** Vitest 5 browser mode (`@vitest/browser-playwright`); observed in
this repo with `vitest ^5.1.2` and `@testing-library/jest-dom ^8`.

## Finding
In browser specs, `toHaveTextContent()` (both `expect.element(...)` and
`expect(el)`) requires the full text to match and does not accept a `RegExp`. The
former substring/RegExp behaviour is `toMatchTextContent()`. The jsdom
`simulation` project uses jest-dom, whose `toHaveTextContent` still matches
substrings.

## Why it matters / how to apply
The same matcher name means different things in the two test projects. Use
`toMatchTextContent` for partial or pattern matches in browser specs, and do not
copy matcher calls between browser and sim specs unchecked.
