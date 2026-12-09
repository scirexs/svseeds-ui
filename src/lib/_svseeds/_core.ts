export {
  type SVSClass,
  type SVSVariant,
  type SVSPart,
  type SVSFieldValidation,
  type SVSFieldConstraint,
  type SVSContext,
  type CollectionEvents,
  type Position,
  type Align,
  type Vector,
  BASE,
  SR_ONLY,
  _DEFAULT_DURATION,
  _SVG_ATTR,
  VARIANT,
  PARTS,
  _createContext,
  _isVariantMap,
  _prepRule,
  _ruleClass,
  _resolveDuration,
  _cssVar,
  _cssVarStyle,
  _fieldAria,
  _fieldIds,
  _fieldMessage,
  _fnClass,
  _isNeutral,
  _isUnsignedInteger,
  _verify,
  _commitSubset,
  _detectOverflow,
  _showModal,
  _nextEnabledIndex,
  _edgeEnabledIndex,
  shouldReduceMotion,
  canHover,
  _omit,
  _debounce,
  _throttle,
};

import { getContext, setContext, tick } from "svelte";

type ClassDictionary = Record<string, unknown>;
type ClassArray = (ClassArray | ClassDictionary | string | number | bigint | null | boolean | undefined)[];
type ClassPartialValue = string | ClassArray;
type ClassValue = ClassPartialValue | ClassDictionary;
// A part value is either a class value applied to every variant (string / array / clsx condition object)
// or a variant map (Record<variant, ClassValue>). Including ClassDictionary lets a bare clsx object be
// written directly without the historical array-wrap workaround; see _isVariantMap for runtime disambiguation.
type ClassRule = ClassPartialValue | ClassDictionary | Record<string, ClassValue>;
type ClassRuleSet = Record<string, Record<string, ClassValue>>;
type SVSClass = Record<string, ClassRule> | string;
type ClassFn = (part: string, variant: string) => ClassValue | undefined;
type SVSFieldValidation<V, E extends HTMLElement = HTMLInputElement> = (ctx: {
  value: V;
  validity: ValidityState;
  element: E;
}) => string | undefined | null;
type SVSFieldConstraint<E extends HTMLElement = HTMLInputElement> = (ctx: {
  value: string;
  values: string[];
  validity: ValidityState;
  element: E;
}) => string | undefined | null;
type SVSContext = {
  get variant(): SVSVariant;
  get styling(): SVSClass | undefined;
};
interface CollectionEvents<T> {
  // Return the subset to commit: undefined => all, [] => none.
  onadd?: (detail: { values: T[]; added: T[] }) => T[] | void;
  onremove?: (detail: { values: T[]; removed: T[] }) => T[] | void;
}
type Position = "top" | "right" | "bottom" | "left";
type Align = "start" | "center" | "end";
type Vector = { x: number; y: number };

const BASE = "base";
const SR_ONLY =
  "position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0;";
const _DEFAULT_DURATION = 200;
const _SVG_ATTR = {
  style: "width:100%;height:100%;",
  xmlns: "http://www.w3.org/2000/svg",
  viewBox: "0 0 16 16",
  fill: "currentColor",
  stroke: "currentColor",
  "aria-hidden": true,
  focusable: "false",
};
const VARIANT = Object.freeze({ NEUTRAL: "neutral", ACTIVE: "active", INACTIVE: "inactive" } as const);
const PARTS = Object.freeze({
  WHOLE: "whole",
  MIDDLE: "middle",
  MAIN: "main",
  TOP: "top",
  LEFT: "left",
  RIGHT: "right",
  BOTTOM: "bottom",
  LABEL: "label",
  AUX: "aux",
  EXTRA: "extra",
} as const);
type SVSVariant = (typeof VARIANT)[keyof typeof VARIANT] | (string & {});
type SVSPart = (typeof PARTS)[keyof typeof PARTS] | (string & {});
/**
 * Creates a function that dynamically generates CSS classes based on component parts and variant.
 *
 * Compatible with ClassValue type available in Svelte 5.16+ class attributes,
 * this function generates a ClassFn that returns appropriate CSS classes
 * based on the combination of component parts and their variants.
 *
 * @param preset - Preset style definition. Can be a string or style rule object
 * @param style - Optional style definition. Takes precedence over preset when provided
 *
 * @returns Function that takes part and variant parameters and returns ClassValue
 *
 * @example
 * // String preset case
 * const classFn = _fnClass("my-preset");
 * classFn("whole", "active"); // "my-preset whole active"
 *
 * @example
 * // Rule-based case
 * const rules = {
 *   whole: {
 *     base: "container",
 *     active: "container-active"
 *   },
 *   main: {
 *     base: "main-content"
 *   }
 * };
 * const classFn = _fnClass(rules);
 * classFn("whole", "neutral"); // "container"
 * classFn("whole", "active");  // ["container", "container-active"]
 * classFn("main", "neutral");  // "main-content"
 * classFn("unknown", "active"); // undefined
 *
 * @example
 * // Overriding preset with style
 * const preset = "default-style";
 * const customStyle = {
 *   button: {
 *     base: "btn",
 *     active: "btn-active"
 *   }
 * };
 * const classFn = _fnClass(preset, customStyle);
 * classFn("button", "active"); // ["btn", "btn-active"]
 */
function _fnClass(preset: SVSClass, style?: SVSClass): ClassFn {
  const rule = _prepRule(style) ?? _prepRule(preset);
  if (rule == null) return (_, __) => undefined;
  if (typeof rule === "string") return (part, variant) => `${rule} ${part} ${variant}`;
  return (part, variant) => _ruleClass(rule, part, variant);
}
function _prepRule(rule?: SVSClass): ClassRuleSet | string | undefined {
  if (rule == null) return;
  if (typeof rule === "string") return rule.trim() ? rule : undefined;
  const entries = Object.entries(rule);
  if (!entries.length) return;
  return Object.fromEntries(entries.map(([k, v]) => (_isVariantMap(v) ? [k, v] : [k, { base: v }])));
}
function _isVariantMap(v: ClassRule): v is Record<string, ClassValue> {
  if (v === null || typeof v !== "object" || Array.isArray(v)) return false;
  // A clsx condition object (e.g. { foo, bar: !foo }) has boolean values; a variant map's values are ClassValue (never boolean).
  return !Object.values(v).some((x) => typeof x === "boolean");
}
function _ruleClass(rule: ClassRuleSet, part: string, variant: string): ClassValue | undefined {
  const base = rule[part]?.[BASE] ?? "";
  const dyn = rule[part]?.[variant] ?? rule[part]?.[VARIANT.NEUTRAL] ?? "";
  if (!base && !dyn) return;
  if (base && dyn) return [base, dyn];
  return base ? base : dyn;
}
/**
 * Determines whether a variant is in a neutral variant (neither ACTIVE nor INACTIVE).
 *
 * @param variant - The variant string to check
 * @returns false if the variant is ACTIVE or INACTIVE, true otherwise
 *
 * @example
 * ```typescript
 * _isNeutral(VARIANT.NEUTRAL); // true
 * _isNeutral("custom variant"); // true
 * _isNeutral(VARIANT.ACTIVE); // false
 * _isNeutral(VARIANT.INACTIVE); // false
 * ```
 */
function _isNeutral(variant: string): boolean {
  return variant !== VARIANT.ACTIVE && variant !== VARIANT.INACTIVE;
}
/**
 * Checks if a given number is an unsigned integer (non-negative integer).
 *
 * @param num - The number to check
 * @returns True if the number is an integer and greater than or equal to zero, false otherwise
 *
 * @example
 * ```typescript
 * _isUnsignedInteger(5);        // true
 * _isUnsignedInteger(0);        // true
 * _isUnsignedInteger(-1);       // false
 * _isUnsignedInteger(3.14);     // false
 * _isUnsignedInteger(NaN);      // false
 * _isUnsignedInteger(Infinity); // false
 * ```
 */
function _isUnsignedInteger(num: number): boolean {
  return Number.isInteger(num) && num >= 0;
}
/**
 * Checks whether the user prefers reduced motion via the `prefers-reduced-motion` media query.
 *
 * Returns `false` in non-browser environments (e.g. SSR) where `window` is unavailable,
 * so that motion is treated as allowed by default during server-side rendering.
 *
 * @returns True if the user has requested reduced motion, false otherwise (including SSR)
 *
 * @example
 * ```typescript
 * shouldReduceMotion(); // true when OS/browser setting is "reduce"
 * ```
 */
function shouldReduceMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
/**
 * Whether the primary pointer can hover (mouse/trackpad) via the `(hover: hover)` media query.
 *
 * Returns `true` in non-browser environments (e.g. SSR) where `window` is unavailable, so that
 * hover-based behavior is treated as available by default during server-side rendering.
 *
 * @returns True if the primary pointer can hover, false otherwise (e.g. touch); true under SSR
 */
function canHover(): boolean {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(hover: hover)").matches;
}
function _resolveDuration(duration?: number, fallback: number = _DEFAULT_DURATION): number {
  if (shouldReduceMotion()) return 0;
  return _isUnsignedInteger(duration as number) ? (duration as number) : fallback;
}
function _cssVar(map: Partial<Record<string, string>> | undefined, key: string, fallback: string): string {
  return map?.[key] ?? fallback;
}
function _cssVarStyle(entries: { name?: string; value?: string }[]): string | undefined {
  const css = entries
    .filter((e) => e.name && e.value != null)
    .map((e) => `${e.name}: ${e.value}`)
    .join("; ");
  return css || undefined;
}
function _fieldIds(uid: string, label?: string, bottom?: string): { idLabel?: string; idDesc?: string; idErr: string } {
  const idLabel = label?.trim() ? `${uid}-label` : undefined;
  const idDesc = bottom?.trim() ? `${uid}-desc` : undefined;
  return { idLabel, idDesc, idErr: idDesc ?? `${uid}-err` };
}
function _fieldMessage(variant: string, errmsg: string, bottom?: string): string | undefined {
  return variant === VARIANT.INACTIVE ? errmsg || bottom : bottom;
}
function _fieldAria(variant: string, message: string | undefined, idErr: string): { idMsg?: string; live?: string } {
  const active = variant === VARIANT.INACTIVE;
  return { idMsg: active && message?.trim() ? idErr : undefined, live: active ? "alert" : undefined };
}
function _verify<V, E extends HTMLElement>(el: E | undefined, validations: SVSFieldValidation<V, E>[], value: V): void {
  if (!el) return;
  const target = el as E & { validity: ValidityState; setCustomValidity(message: string): void };
  for (const v of validations) {
    const msg = v({ value, validity: target.validity, element: el });
    if (msg) return target.setCustomValidity(msg);
  }
  target.setCustomValidity("");
}
/**
 * Runs collection commit handlers in order, narrowing candidates by each returned subset.
 */
function _commitSubset<T, D>(candidates: T[], detail: D, ...handlers: (((detail: D) => T[] | void) | undefined)[]): T[] {
  let keep = candidates;
  for (const handler of handlers) {
    const result = handler?.(detail);
    if (Array.isArray(result)) keep = keep.filter((x) => result.includes(x));
  }
  return keep;
}
/**
 * Detects whether an element overflows the viewport's right or bottom edge.
 */
function _detectOverflow(el: HTMLElement): { x: boolean; y: boolean } {
  const rect = el.getBoundingClientRect();
  return { x: window.innerWidth < rect.right, y: window.innerHeight < rect.bottom };
}
const FOCUSABLE =
  'a[href], area[href], button, input:not([type="hidden"]), select, textarea, summary, iframe, [contenteditable], [tabindex]';
const AUTO = `:is(${FOCUSABLE})[autofocus]`;
/**
 * Opens a modal dialog and corrects its native initial focus after the opening update,
 * unless explicit focus or a later opening supersedes it.
 */
function _showModal(dialog: HTMLDialogElement, live: () => boolean): void {
  let pick: Element | null = null;
  const hfocus = (ev: FocusEvent) => void (pick ??= ev.target as Element);
  let changed = false;
  // Observer delivery can precede tick(), so remember records already delivered too.
  const mo = new MutationObserver(() => (changed = true));
  mo.observe(dialog, { attributeFilter: ["open"] });
  dialog.addEventListener("focus", hfocus, true);
  try {
    dialog.showModal();
  } catch (e) {
    mo.disconnect();
    throw e;
  } finally {
    dialog.removeEventListener("focus", hfocus, true);
  }
  // The opening itself adds `open` once; more records mean a reentrant close/reopen.
  changed = mo.takeRecords().length > 1;
  tick().then(() => {
    changed = mo.takeRecords().length > 0 || changed;
    mo.disconnect();
    if (!changed && live() && dialog.open) refocus(dialog, pick);
  });
}
function refocus(dialog: HTMLDialogElement, pick: Element | null): void {
  if (dialog.hasAttribute("autofocus")) return;
  const active = document.activeElement;
  const bound = active && active !== dialog && dialog.contains(active) ? active : null;
  if (bound && bound !== pick) return;
  const inner = new Set(dialog.querySelectorAll(":scope dialog *"));
  const autos = new Set(dialog.querySelectorAll(AUTO));
  for (const x of inner) autos.delete(x);
  const closest = Element.prototype.closest;
  let deep = bound;
  let inert = !!bound && dialog.contains(closest.call(bound, "[inert]"));
  while (deep?.shadowRoot?.activeElement) {
    deep = deep.shadowRoot.activeElement;
    inert ||= !!closest.call(deep, "[inert]");
  }
  const stale = inert || (!!deep && Element.prototype.matches.call(deep, ":disabled"));
  const rank = stale ? null : bound;
  const bauto =
    !!bound &&
    !inner.has(bound) &&
    (Element.prototype.hasAttribute.call(bound, "autofocus") || (!!deep && Element.prototype.hasAttribute.call(deep, "autofocus")));
  const auto = (x: Element) => (x === bound ? bauto : autos.has(x));
  const pos = Node.prototype.compareDocumentPosition;
  const above = (a: Element, b: Element) => (auto(a) === auto(b) ? !!(pos.call(a, b) & Node.DOCUMENT_POSITION_FOLLOWING) : auto(a));
  const all = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)];
  for (const el of [...all.filter((x) => autos.has(x)), ...all.filter((x) => !autos.has(x))]) {
    if (rank && !above(el, rank)) return;
    if (stale && el === bound) continue;
    (typeof el.focus === "function" ? el.focus : HTMLElement.prototype.focus).call(el);
    if (document.activeElement === el) return;
  }
}
/**
 * Finds the next non-disabled index from a start index, wrapping around the list.
 */
function _nextEnabledIndex(length: number, start: number, step: 1 | -1, isDisabled: (index: number) => boolean): number {
  for (let offset = 1; offset <= length; offset += 1) {
    const index = (start + step * offset + length) % length;
    if (!isDisabled(index)) return index;
  }
  return -1;
}
/**
 * Finds the first or last non-disabled index.
 */
function _edgeEnabledIndex(length: number, edge: "first" | "last", isDisabled: (index: number) => boolean): number {
  if (edge === "first") {
    for (let i = 0; i < length; i += 1) if (!isDisabled(i)) return i;
  } else {
    for (let i = length - 1; i >= 0; i -= 1) if (!isDisabled(i)) return i;
  }
  return -1;
}
/**
 * Creates a new object with specified keys omitted from the original object.
 * Returns an empty object if the input object is undefined or null.
 *
 * @param obj - The source object to _omit keys from
 * @param keys - The keys to _omit from the object
 * @returns A new object with the specified keys removed, or an empty object if input is falsy
 *
 * @example
 * ```typescript
 * const user = { id: 1, name: "John", email: "john@example.com" };
 * const publicUser = _omit(user, "email"); // { id: 1, name: "John" }
 * const empty = _omit(undefined, "key"); // {}
 * ```
 */
function _omit<T extends object, K extends keyof T>(obj?: T, ...keys: K[]): Omit<T, K> | Record<string, never> {
  if (!obj) return {};
  const ret = { ...obj };
  keys.forEach((key) => delete ret[key]);
  return ret;
}
/**
 * Creates a scoped Svelte context backed by a fresh unique key.
 * @internal
 *
 * @returns A tuple of `[getContext, setContext]` bound to a private Symbol key
 *
 * @example
 * ```typescript
 * const [getCtx, setCtx] = _createContext<MyContext>();
 * setCtx(value);
 * const ctx = getCtx();
 * ```
 */
function _createContext<T>(): [() => T | undefined, (context: T) => T] {
  const key = Symbol();
  return [() => getContext<T | undefined>(key), (context: T) => setContext(key, context)];
}
/**
 * Creates a debounced function that delays invoking the provided function until after
 * the specified delay has elapsed since the last time it was invoked.
 *
 * @param delay - The number of milliseconds to delay
 * @param fn - The function to _debounce
 * @returns A debounced version of the function with a cancel method
 *
 * @example
 * ```typescript
 * const debouncedSearch = _debounce(300, (query: string) => {
 *   console.log("Searching for:", query);
 * });
 *
 * debouncedSearch("hello"); // Will only execute after 300ms of no further calls
 * debouncedSearch("hello world"); // Cancels previous call, waits another 300ms
 * ```
 */
function _debounce<Args extends unknown[], R>(delay: number, fn: (...args: Args) => R): { (...args: Args): void; cancel(): void } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const debounced = (...args: Args) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      fn.call(null, ...args);
    }, delay);
  };
  debounced.cancel = () => {
    if (timer) clearTimeout(timer);
    timer = undefined;
  };
  return debounced;
}
/**
 * Creates a throttled function that only invokes the provided function at most once
 * per specified interval. Subsequent calls within the interval are queued and executed
 * at the next available interval boundary.
 *
 * @param interval - The number of milliseconds to _throttle invocations to
 * @param fn - The function to _throttle
 * @returns A throttled version of the function
 *
 * @example
 * ```typescript
 * const throttledScroll = _throttle(100, (event: Event) => {
 *   console.log("Scroll event handled");
 * });
 *
 * window.addEventListener("scroll", throttledScroll);
 * // Will execute at most once every 100ms, even if scroll events fire more frequently
 * ```
 */
function _throttle<Args extends unknown[], R>(interval: number, fn: (...args: Args) => R): (...args: Args) => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last: number = 0;
  const elapsed = () => Date.now() - last;
  const run = (args: Args) => {
    fn.call(null, ...args);
    last = Date.now();
  };
  return (...args: Args) => {
    if (!last) return run(args);
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (elapsed() >= interval) run(args);
    }, interval - elapsed());
  };
}
