# 025. SvelteKit 3 template-aligned toolchain config

**Status:** Accepted
**Supersedes:** none
**Date:** 2026-12-04
**Affects:** build / type-check / test toolchain (`vite.config.ts`, `tsconfig.json`, `package.json` devDependencies); no public API change

## Context
SvelteKit 3 dropped `svelte.config.js` support, moved project options into the
`sveltekit()` Vite plugin, and expects `tsconfig.json` to extend `$app/tsconfig`.
This library does not use the SvelteKit runtime (no routes); Kit serves only as a
dev toolchain (`svelte-kit sync` type generation, and the config source that
`@sveltejs/package` and `svelte-check` read). The project previously configured Vite
with the bare `svelte()` plugin plus a `svelte.config.js`. TypeScript 7 is released,
but SvelteKit 3, `@sveltejs/package` 3 and `svelte-check` 4 cap their peer range at
TypeScript 6.

## Decision
Keep SvelteKit as the dev toolchain and follow the official `sv create --template
library` layout: Svelte/Kit options (including `adapter: adapter()` from
`@sveltejs/adapter-auto`) are passed to `sveltekit()` in `vite.config.ts`, which
replaces the bare `svelte()` plugin; `svelte.config.js` is deleted; `tsconfig.json`
extends `$app/tsconfig` with an explicit `include`. No preprocessor is configured
(Svelte 5 compiles `lang="ts"` natively). TypeScript is held at `^6` until those
peers accept 7.

## Consequences
- Config is single-sourced in `vite.config.ts`; future `sv migrate` steps and
  template diffs apply directly.
- Adding a preprocessor later means passing `preprocess` to `sveltekit()`, not
  recreating `svelte.config.js`.
- `bun run update:full` (`bun update --latest`) will pull TypeScript 7 and break
  `check` / `build`; pin `typescript` back to `^6` after running it until the peers move.

## Rejected alternatives
- **Keep `svelte()` + `svelte.config.js`** — still works through
  `@sveltejs/load-config`'s fallback, but SvelteKit 3 declares it unsupported and it
  drifts from the official template.
- **Drop SvelteKit entirely (vite-plugin-svelte only, standalone tsconfig)** — a
  smaller dependency surface, but departs from the official library template, loses
  `svelte-kit sync` type generation and template-driven migrations, and is a larger
  restructure for no functional gain.
- **Upgrade to TypeScript 7** — peer-incompatible with SvelteKit 3, `@sveltejs/package`
  3 and `svelte-check` 4.
