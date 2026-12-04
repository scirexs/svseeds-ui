# `dep.json` component key order depends on directory enumeration

**Applies to:** `src/script/prep.ts` (`findDependFiles` uses unsorted
`readdirSync`), as observed in this repo with SvelteKit 3 toolchain versions.

## Finding
The order of component keys in the generated `dep.json` follows filesystem
enumeration order, so builds from different checkout layouts can differ in bytes
while describing the same dependency graph.

## Why it matters / how to apply
When comparing build outputs, build both from the same checkout layout, or
canonicalize object keys before comparing.
