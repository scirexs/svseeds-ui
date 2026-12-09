import axe from "axe-core";
import { afterEach, describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render as browserRender } from "vitest-browser-svelte";
import { createRawSnippet, flushSync, tick } from "svelte";
import Modal from "#svs/Modal.svelte";
import { PARTS, VARIANT } from "#svs/core";
import DialogInitialFocus from "./fixtures/DialogInitialFocus.svelte";

import type { AxeMatchers } from "vitest-axe/matchers";

declare module "vitest" {
  interface Assertion<R, T> extends AxeMatchers {}
}

afterEach(() => {
  document.querySelectorAll("dialog[open]").forEach((dialog) => (dialog as HTMLDialogElement).remove());
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const childrenText = "Modal content";
const ariaLabel = "Test modal";
const preset = "svs-modal";
const childrenSnippet = createRawSnippet(() => ({ render: () => `<p>${childrenText}</p>` }));
const byText = (container: HTMLElement, text: string) =>
  Array.from(container.querySelectorAll("*")).find((el) => el.textContent?.trim() === text) as HTMLElement;
const render = async (component: Parameters<typeof browserRender>[0], props?: Parameters<typeof browserRender>[1]) => {
  const screen = await browserRender(component, props);
  return { ...screen, getByText: (text: string) => byText(screen.container, text) };
};
const dialog = (container: HTMLElement) => container.querySelector("dialog") as HTMLDialogElement;

describe("Modal basic functionality", () => {
  test("is closed by default and opens at mount", async () => {
    const closed = await render(Modal, { children: childrenSnippet });
    expect(dialog(closed.container).hasAttribute("open")).toBe(false);
    expect(dialog(closed.container).open).toBe(false);
    const opened = await render(Modal, { children: childrenSnippet, open: true });
    const el = dialog(opened.container);
    await tick();
    await expect.element(el).toHaveAttribute("open");
    expect(el.open).toBe(true);
  });

  test("renders children, aria label, and element binding", async () => {
    const props = $state({ children: childrenSnippet, element: undefined as HTMLDialogElement | undefined, ariaLabel, open: true });
    const { container, getByText } = await render(Modal, props);
    const el = dialog(container);
    await tick();
    expect(el.contains(getByText(childrenText))).toBe(true);
    await expect.element(el).toHaveAttribute("aria-label", ariaLabel);
    expect(props.element).toBeInstanceOf(HTMLDialogElement);
  });
});

describe("Modal open and close behavior", () => {
  test.each([false, true])("cancel is forwarded before the guard with closable=%s", async (closable) => {
    const oncancel = vi.fn((ev: Event) => expect(ev.defaultPrevented).toBe(false));
    const props = $state({ children: childrenSnippet, open: true, closable, oncancel });
    const { container } = await render(Modal, props);
    const el = dialog(container);
    await tick();
    const ev = new Event("cancel", { cancelable: true });

    el.dispatchEvent(ev);
    await tick();

    expect(oncancel).toHaveBeenCalledExactlyOnceWith(ev);
    expect(ev.defaultPrevented).toBe(!closable);
    expect(el.open).toBe(true);
    expect(props.open).toBe(true);
  });

  test.each([false, true])("native requestClose respects closable=%s and syncs open", async (closable) => {
    const oncancel = vi.fn();
    const props = $state({ children: childrenSnippet, open: true, closable, oncancel });
    const { container } = await render(Modal, props);
    const el = dialog(container);
    await tick();

    el.requestClose();
    await tick();

    expect(oncancel).toHaveBeenCalledTimes(1);
    const ev = oncancel.mock.calls[0][0] as Event;
    expect(ev.cancelable).toBe(true);
    expect(ev.defaultPrevented).toBe(!closable);
    expect(el.open).toBe(!closable);
    await vi.waitFor(() => expect(props.open).toBe(!closable));
  });

  test("changing closable while open switches cancel prevention and closedby", async () => {
    const props = $state({
      children: childrenSnippet,
      open: true,
      closable: false,
      closedby: "closerequest" as const,
    });
    const { container } = await render(Modal, props);
    const el = dialog(container);
    await tick();

    for (const closable of [false, true, false]) {
      props.closable = closable;
      await tick();
      const ev = new Event("cancel", { cancelable: true });
      el.dispatchEvent(ev);

      expect(ev.defaultPrevented).toBe(!closable);
      expect(el.getAttribute("closedby")).toBe(closable ? "closerequest" : "none");
      expect(el.open).toBe(true);
      expect(props.open).toBe(true);
    }
  });

  test.each([
    { closable: undefined, closedby: undefined, expected: null },
    { closable: true, closedby: undefined, expected: null },
    { closable: true, closedby: "closerequest" as const, expected: "closerequest" },
    { closable: false, closedby: undefined, expected: "none" },
    { closable: false, closedby: "any" as const, expected: "none" },
  ])("closedby is $expected with closable=$closable and consumer closedby=$closedby", async ({ closable, closedby, expected }) => {
    const { container } = await render(Modal, { children: childrenSnippet, open: true, closable, closedby });
    const el = dialog(container);
    await tick();

    expect(el.getAttribute("closedby")).toBe(expected);
  });

  test("opens and closes programmatically", async () => {
    const props = $state({ children: childrenSnippet, open: false });
    const { container } = await render(Modal, props);
    const el = dialog(container);
    expect(el.open).toBe(false);
    props.open = true;
    await tick();
    await expect.element(el).toHaveAttribute("open");
    expect(el.open).toBe(true);
    props.open = false;
    await tick();
    expect(el.hasAttribute("open")).toBe(false);
    expect(el.open).toBe(false);
  });

  test("uses target-precise backdrop and content clicks", async () => {
    const closable = $state({ children: childrenSnippet, open: true, closable: true });
    const closeRender = await render(Modal, closable);
    const backdrop = dialog(closeRender.container);
    await tick();
    backdrop.click();
    await tick();
    expect(closable.open).toBe(false);
    const fixed = $state({ children: childrenSnippet, open: true, closable: false });
    const fixedRender = await render(Modal, fixed);
    const fixedDialog = dialog(fixedRender.container);
    await tick();
    fixedDialog.click();
    await tick();
    expect(fixed.open).toBe(true);
    const content = $state({ children: childrenSnippet, open: true, closable: true });
    const contentRender = await render(Modal, content);
    await tick();
    await userEvent.click(byText(contentRender.container, childrenText));
    await tick();
    expect(content.open).toBe(true);
  });

  test("handles Escape and native toggle synchronization", async () => {
    const blocked = await render(Modal, { children: childrenSnippet, open: true, closable: false });
    const blockedDialog = dialog(blocked.container);
    await tick();
    const escape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    blockedDialog.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(true);
    expect(blockedDialog.open).toBe(true);
    const allowed = await render(Modal, { children: childrenSnippet, open: true, closable: true });
    const allowedEscape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    dialog(allowed.container).dispatchEvent(allowedEscape);
    expect(allowedEscape.defaultPrevented).toBe(false);
    const props = $state({ children: childrenSnippet, open: true });
    const synced = await render(Modal, props);
    const syncedDialog = dialog(synced.container);
    await tick();
    syncedDialog.open = false;
    syncedDialog.dispatchEvent(new Event("toggle"));
    await tick();
    expect(props.open).toBe(false);
  });
});

describe("Modal styling and duration", () => {
  test("applies variants, styling, structure, and reactive variant changes", async () => {
    const props = $state({ children: childrenSnippet, open: true, variant: VARIANT.NEUTRAL as string });
    const { container } = await render(Modal, props);
    const el = dialog(container);
    await tick();
    await expect.element(el).toHaveClass(preset, PARTS.WHOLE, VARIANT.NEUTRAL);
    expect(el.children).toHaveLength(1);
    expect(el.firstElementChild?.tagName).toBe("P");
    props.variant = VARIANT.ACTIVE;
    await tick();
    await expect.element(el).toHaveClass(preset, PARTS.WHOLE, VARIANT.ACTIVE);
    props.open = false;
    await tick();
    expect(props.variant).toBe(VARIANT.ACTIVE);
    props.open = true;
    await tick();
    await expect.element(el).toHaveClass(preset, PARTS.WHOLE, VARIANT.ACTIVE);
    const styled = await render(Modal, { children: childrenSnippet, open: true, styling: "custom-modal" });
    await tick();
    await expect.element(dialog(styled.container)).toHaveClass("custom-modal", PARTS.WHOLE, VARIANT.NEUTRAL);
    const objectStyled = await render(Modal, {
      children: childrenSnippet,
      open: true,
      styling: { whole: { base: "modal-base", neutral: "modal-neutral" } },
    });
    await tick();
    await expect.element(dialog(objectStyled.container)).toHaveClass("modal-base", "modal-neutral");
    const custom = await render(Modal, { children: childrenSnippet, open: true, variant: "custom-variant" });
    await tick();
    await expect.element(dialog(custom.container)).toHaveClass(preset, PARTS.WHOLE, "custom-variant");
  });

  test("emits normal, reduced-motion, renamed, and invalid duration values", async () => {
    const normal = await render(Modal, { children: childrenSnippet, open: true });
    await tick();
    expect(dialog(normal.container).style.getPropertyValue("--svs-duration")).toBe("200ms");
    const custom = await render(Modal, { children: childrenSnippet, open: true, duration: 500 });
    await tick();
    expect(dialog(custom.container).style.getPropertyValue("--svs-duration")).toBe("500ms");
    const renamed = await render(Modal, { children: childrenSnippet, open: true, cssvar: { duration: "--x" } });
    await tick();
    expect(dialog(renamed.container).style.getPropertyValue("--svs-duration")).toBe("var(--x, 200ms)");
    const invalid = $state({ children: childrenSnippet, open: true, duration: -1 });
    const invalidRender = await render(Modal, invalid);
    const invalidDialog = dialog(invalidRender.container);
    await tick();
    expect(invalidDialog.style.getPropertyValue("--svs-duration")).toBe("200ms");
    invalid.duration = NaN;
    await tick();
    expect(invalidDialog.style.getPropertyValue("--svs-duration")).toBe("200ms");
    invalid.duration = 1.5;
    await tick();
    expect(invalidDialog.style.getPropertyValue("--svs-duration")).toBe("200ms");
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: true,
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent: () => false,
    }));
    const reduced = await render(Modal, { children: childrenSnippet, open: true });
    await tick();
    expect(dialog(reduced.container).style.getPropertyValue("--svs-duration")).toBe("0ms");
  });
});

describe("Modal event passthrough and edge cases", () => {
  test("runs passthrough handlers before its own close, key, and toggle behavior", async () => {
    const onclick = vi.fn();
    const clickProps = $state({ children: childrenSnippet, open: true, closable: true, onclick });
    const clicked = await render(Modal, clickProps);
    const clickedDialog = dialog(clicked.container);
    await tick();
    clickedDialog.click();
    await tick();
    expect(onclick).toHaveBeenCalledTimes(1);
    expect(clickProps.open).toBe(false);
    const onkeydown = vi.fn();
    const keyed = await render(Modal, { children: childrenSnippet, open: true, closable: false, onkeydown });
    const key = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    dialog(keyed.container).dispatchEvent(key);
    expect(onkeydown).toHaveBeenCalledTimes(1);
    expect(key.defaultPrevented).toBe(true);
    const ontoggle = vi.fn();
    const toggleProps = $state({ children: childrenSnippet, open: true, ontoggle });
    const toggled = await render(Modal, toggleProps);
    const toggledDialog = dialog(toggled.container);
    await tick();
    toggledDialog.open = false;
    toggledDialog.dispatchEvent(new Event("toggle"));
    await tick();
    expect(ontoggle).toHaveBeenCalledTimes(1);
    expect(toggleProps.open).toBe(false);
    const blockedClick = vi.fn();
    const blockedProps = $state({ children: childrenSnippet, open: true, closable: false, onclick: blockedClick });
    const blocked = await render(Modal, blockedProps);
    await tick();
    dialog(blocked.container).click();
    await tick();
    expect(blockedClick).toHaveBeenCalledTimes(1);
    expect(blockedProps.open).toBe(true);
  });

  test("reopens synchronously and supports complex children", async () => {
    const props = $state({ children: childrenSnippet, open: true });
    const rendered = await render(Modal, props);
    const el = dialog(rendered.container);
    await tick();
    props.open = false;
    await tick();
    props.open = true;
    await tick();
    expect(el.open).toBe(true);
    await expect.element(el).toHaveAttribute("open");
    const complex = createRawSnippet(() => ({ render: () => "<div><h2>Modal Title</h2><p>Some content</p><button>Action</button></div>" }));
    const contents = await render(Modal, { children: complex, open: true });
    await tick();
    expect(byText(contents.container, "Modal Title")?.isConnected).toBe(true);
    expect(byText(contents.container, "Some content")?.isConnected).toBe(true);
    expect(byText(contents.container, "Action")?.isConnected).toBe(true);
  });
});

describe("Modal initial focus", () => {
  test("focuses the next target when the native pick becomes inert inside the dialog", async () => {
    const children = createRawSnippet(() => ({ render: () => `<div><div data-testid="box"><input /></div><button>Next</button></div>` }));
    const props = $state({ children, open: false });
    const { container } = await render(Modal, props);
    const el = dialog(container);
    const input = el.querySelector("input");
    const box = el.querySelector<HTMLElement>('[data-testid="box"]')!;
    const next = el.querySelector("button");

    flushSync(() => (props.open = true));
    expect(el.open).toBe(true);
    expect(document.activeElement).toBe(input);
    box.inert = true;
    await tick();
    await tick();

    expect(document.activeElement).toBe(next);
  });

  test.each([
    ["disabled", "input"],
    ["key", "input"],
    ["autofocus", "auto"],
    ["effect", "target"],
    ["unchanged", "input"],
    ["rank", "first"],
  ] as const)("focuses %s content on %s after the opening update", async (scenario, expected) => {
    const { container } = await browserRender(DialogInitialFocus, { kind: "modal", scenario });
    const el = container.querySelector("dialog") as HTMLDialogElement;
    const old = container.querySelector('[data-testid="input"]');
    (container.querySelector('[data-testid="open"]') as HTMLButtonElement).click();
    await tick();
    await tick();

    expect(el.open).toBe(true);
    expect(document.activeElement).toBe(container.querySelector(`[data-testid="${expected}"]`));
    if (scenario === "key") expect(old?.isConnected).toBe(false);
  });

  test("closing before the correction cancels it", async () => {
    const props = $state({ kind: "modal" as const, scenario: "disabled" as const, open: false });
    const { container } = await browserRender(DialogInitialFocus, props);
    const el = container.querySelector("dialog") as HTMLDialogElement;
    (container.querySelector('[data-testid="open"]') as HTMLButtonElement).click();
    flushSync();
    expect(el.open).toBe(true);
    const input = container.querySelector("input") as HTMLInputElement;
    const focus = vi.spyOn(input, "focus");
    props.open = false;
    flushSync();
    await tick();
    await tick();

    expect(el.open).toBe(false);
    expect(focus).not.toHaveBeenCalled();
    expect(el.contains(document.activeElement)).toBe(false);
    focus.mockRestore();
  });

  test("opens without focusable descendants", async () => {
    const { container } = await browserRender(DialogInitialFocus, { kind: "modal", scenario: "empty" });
    (container.querySelector('[data-testid="open"]') as HTMLButtonElement).click();
    await tick();
    await tick();

    expect((container.querySelector("dialog") as HTMLDialogElement).open).toBe(true);
  });

  test("focuses the first input when mounted open", async () => {
    const { container } = await browserRender(DialogInitialFocus, { kind: "modal", open: true });
    await tick();

    expect((container.querySelector("dialog") as HTMLDialogElement).open).toBe(true);
    expect(document.activeElement).toBe(container.querySelector("input"));
  });

  test("leaves dialog autofocus to the browser", async () => {
    const { container } = await browserRender(DialogInitialFocus, { kind: "modal", scenario: "disabled", autofocus: true });
    (container.querySelector('[data-testid="open"]') as HTMLButtonElement).click();
    flushSync();
    const initial = document.activeElement;
    const input = container.querySelector("input") as HTMLInputElement;
    const focus = vi.spyOn(input, "focus");
    await tick();
    await tick();

    expect((container.querySelector("dialog") as HTMLDialogElement).open).toBe(true);
    expect(document.activeElement).toBe(initial);
    expect(document.activeElement).not.toBe(input);
    expect(focus).not.toHaveBeenCalled();
    focus.mockRestore();
  });

  test("keeps the native initial focus when an unchanged nested dialog has its own autofocus", async () => {
    const children = createRawSnippet(() => ({
      render: () => `<div><button>Outer action</button><dialog open><input autofocus /></dialog></div>`,
    }));
    const props = $state({ children, open: false });
    const { container } = await render(Modal, props);
    const action = dialog(container).querySelector("button");

    flushSync(() => (props.open = true));
    expect(document.activeElement).toBe(action);
    await tick();
    await tick();

    expect(document.activeElement).toBe(action);
  });

  test("keeps the native initial focus in an unchanged shadow tree", async () => {
    const children = createRawSnippet(() => ({ render: () => `<div><button>Outer action</button><div id="host"></div></div>` }));
    const props = $state({ children, open: false });
    const { container } = await render(Modal, props);
    const host = container.querySelector<HTMLDivElement>("#host")!;
    const shadow = host.attachShadow({ mode: "open", delegatesFocus: true });
    shadow.innerHTML = `<input autofocus />`;

    flushSync(() => (props.open = true));
    expect(document.activeElement).toBe(host);
    await tick();
    await tick();

    expect(shadow.activeElement).toBe(shadow.querySelector("input"));
    expect(document.activeElement).toBe(host);
  });

  test.each(["show", "showModal"] as const)("does not apply the old correction after a native close and %s", async (show) => {
    const { container } = await browserRender(DialogInitialFocus, { kind: "modal", scenario: "disabled" });
    const el = dialog(container);
    const input = el.querySelector("input")!;
    const cancel = el.querySelector('[data-testid="cancel"]');
    (container.querySelector('[data-testid="open"]') as HTMLButtonElement).click();
    flushSync();
    expect(document.activeElement).toBe(cancel);

    input.disabled = true;
    el.close();
    el[show]();
    expect(document.activeElement).toBe(cancel);
    input.disabled = false;
    await tick();
    await tick();

    expect(el.open).toBe(true);
    expect(el.matches(":modal")).toBe(show === "showModal");
    expect(document.activeElement).toBe(cancel);
  });

  test("keeps explicit focus set by a synchronous focus handler during opening", async () => {
    const children = createRawSnippet(() => ({ render: () => `<div><button>First</button><button>Explicit target</button></div>` }));
    const props = $state({ children, open: false });
    const { container } = await render(Modal, props);
    const [first, target] = dialog(container).querySelectorAll("button");
    first.addEventListener("focus", () => target.focus(), { once: true });

    flushSync(() => (props.open = true));
    expect(document.activeElement).toBe(target);
    await tick();
    await tick();

    expect(document.activeElement).toBe(target);
  });

  test("focuses a newly revealed form even if a named control shadows its focus method", async () => {
    const children = createRawSnippet(() => ({
      render: () => `<div><form tabindex="-1" hidden><input name="focus" /></form><button>Cancel</button></div>`,
    }));
    const props = $state({ children, open: false });
    const { container } = await render(Modal, props);
    const el = dialog(container);
    const form = el.querySelector("form")!;

    flushSync(() => (props.open = true));
    expect(document.activeElement).toBe(el.querySelector("button"));
    form.hidden = false;
    await tick();
    await tick();

    expect(document.activeElement).toBe(form);
  });

  test("keeps the native autofocus pick even when it is not a correction candidate", async () => {
    const children = createRawSnippet(() => ({ render: () => `<div><button>Earlier</button><video controls autofocus></video></div>` }));
    const props = $state({ children, open: false });
    const { container } = await render(Modal, props);
    const video = dialog(container).querySelector("video");

    flushSync(() => (props.open = true));
    expect(document.activeElement).toBe(video);
    await tick();
    await tick();

    expect(document.activeElement).toBe(video);
  });

  test("does not correct a native reopen from a synchronous focus handler", async () => {
    const { container } = await browserRender(DialogInitialFocus, { kind: "modal", scenario: "disabled" });
    const el = dialog(container);
    const cancel = el.querySelector('[data-testid="cancel"]')!;
    const open = container.querySelector<HTMLButtonElement>('[data-testid="open"]')!;
    const reopened = vi.fn(() => {
      el.close();
      el.showModal();
    });
    cancel.addEventListener("focus", reopened, { once: true });

    open.focus();
    flushSync(() => open.click());
    expect(reopened).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(cancel);
    await tick();
    await tick();

    expect(el.open).toBe(true);
    expect(document.activeElement).toBe(cancel);
  });

  test("focuses the next target when the native pick is disabled during opening", async () => {
    const { container } = await browserRender(DialogInitialFocus, { kind: "modal", scenario: "disable" });
    const el = dialog(container);
    const input = el.querySelector("input")!;
    const cancel = el.querySelector('[data-testid="cancel"]');
    const open = container.querySelector<HTMLButtonElement>('[data-testid="open"]')!;

    expect(input.disabled).toBe(false);
    flushSync(() => open.click());
    expect(el.open).toBe(true);
    expect(input.disabled).toBe(true);
    await tick();
    await tick();

    expect(document.activeElement).toBe(cancel);
  });

  test("keeps the native initial focus when the dialog escapes an inert ancestor", async () => {
    const children = createRawSnippet(() => ({ render: () => `<div><input /><button>Next</button></div>` }));
    const props = $state({ children, open: false });
    const { container } = await render(Modal, props);
    const el = dialog(container);
    const input = el.querySelector("input");
    container.inert = true;

    flushSync(() => (props.open = true));
    expect(el.open).toBe(true);
    expect(document.activeElement).toBe(input);
    await tick();
    await tick();

    expect(document.activeElement).toBe(input);
  });

  test("keeps a non-modally opened dialog open when toggle syncs the prop", async () => {
    const props = $state({ children: childrenSnippet, open: false });
    const { container } = await render(Modal, props);
    const el = dialog(container);
    const show = vi.spyOn(el, "showModal");
    el.show();
    await vi.waitFor(() => expect(props.open).toBe(true));
    await tick();

    expect(el.open).toBe(true);
    expect(el.matches(":modal")).toBe(false);
    expect(show).not.toHaveBeenCalled();
    show.mockRestore();
  });
});

describe("accessibility (axe)", () => {
  test("closed render has no violations", async () => {
    const { container } = await render(Modal, { children: childrenSnippet });

    expect(await axe.run(container)).toHaveNoViolations();
  });

  test("open render has no violations", async () => {
    const { container } = await render(Modal, { children: childrenSnippet, open: true });
    await tick();

    expect(await axe.run(container)).toHaveNoViolations();
  });
});
