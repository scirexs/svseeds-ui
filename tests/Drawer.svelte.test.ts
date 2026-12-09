import axe from "axe-core";
import { afterEach, describe, expect, test, vi } from "vitest";
import { render as browserRender } from "vitest-browser-svelte";
import { createRawSnippet, flushSync, tick } from "svelte";
import Drawer from "#svs/Drawer.svelte";
import { PARTS, VARIANT } from "#svs/core";
import DialogInitialFocus from "./fixtures/DialogInitialFocus.svelte";

import type { AxeMatchers } from "vitest-axe/matchers";

declare module "vitest" {
  interface Assertion<R, T> extends AxeMatchers {}
}

afterEach(() => {
  document.querySelectorAll("dialog[open]").forEach((dialog) => {
    (dialog as HTMLDialogElement).remove();
  });
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const childrenText = "Drawer content";
const preset = "svs-drawer";

const childrenSnippet = createRawSnippet(() => {
  return { render: () => `<p>${childrenText}</p>` };
});

const buttonChildren = createRawSnippet(() => {
  return { render: () => `<button type="button">inner</button>` };
});

const waitFor = vi.waitFor;
const has = (el: Element, ...names: string[]) => expect([...el.classList]).toEqual(expect.arrayContaining(names));
const byText = (container: HTMLElement, text: string) =>
  Array.from(container.querySelectorAll("*")).find((el) => el.textContent?.trim() === text) as HTMLElement;
const render = async (component: Parameters<typeof browserRender>[0], props?: Parameters<typeof browserRender>[1]) => {
  const screen = await browserRender(component, props);
  return {
    ...screen,
    getByText: (text: string) => byText(screen.container, text),
  };
};

describe("Drawer basic functionality", () => {
  test("drawer is closed by default", async () => {
    const { container } = await render(Drawer, { children: childrenSnippet });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    expect(drawer.hasAttribute("open")).toBe(false);
    expect(drawer.open).toBe(false);
  });

  test("drawer opens when open prop is true", async () => {
    const { container } = await render(Drawer, {
      children: childrenSnippet,
      open: true,
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    await tick();
    await expect.element(drawer).toHaveAttribute("open");
    expect(drawer.open).toBe(true);
  });

  test("drawer renders children content", async () => {
    const { getByText } = await render(Drawer, {
      children: childrenSnippet,
      open: true,
    });
    const content = getByText(childrenText);
    expect(content?.isConnected).toBe(true);
  });

  test("drawer element binding works", async () => {
    const props = $state({
      children: childrenSnippet,
      element: undefined as HTMLDialogElement | undefined,
    });
    await render(Drawer, props);
    expect(props.element).toBeInstanceOf(HTMLDialogElement);
  });
});

describe("Drawer position and size", () => {
  test("default position is left", async () => {
    const { container } = await render(Drawer, {
      children: childrenSnippet,
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    expect(drawer.style.cssText).toContain("--top: 0");
    expect(drawer.style.cssText).toContain("--left: 0");
    expect(drawer.style.cssText).toContain("--bottom: auto");
    expect(drawer.style.cssText).toContain("--right: auto");
  });

  test("position top sets correct CSS variables", async () => {
    const { container } = await render(Drawer, {
      children: childrenSnippet,
      position: "top",
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    expect(drawer.style.cssText).toContain("--top: 0");
    expect(drawer.style.cssText).toContain("--left: 0");
    expect(drawer.style.cssText).toContain("--width-from: 100%");
    expect(drawer.style.cssText).toContain("--width-to: 100%");
  });

  test("position right sets correct CSS variables", async () => {
    const { container } = await render(Drawer, {
      children: childrenSnippet,
      position: "right",
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    expect(drawer.style.cssText).toContain("--top: 0");
    expect(drawer.style.cssText).toContain("--right: 0");
    expect(drawer.style.cssText).toContain("--left: auto");
    expect(drawer.style.cssText).toContain("--bottom: auto");
  });

  test("position bottom sets correct CSS variables", async () => {
    const { container } = await render(Drawer, {
      children: childrenSnippet,
      position: "bottom",
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    expect(drawer.style.cssText).toContain("--bottom: 0");
    expect(drawer.style.cssText).toContain("--top: auto");
    expect(drawer.style.cssText).toContain("--width-from: 100%");
    expect(drawer.style.cssText).toContain("--width-to: 100%");
  });

  test("custom size is applied", async () => {
    const customSize = "300px";
    const { container } = await render(Drawer, {
      children: childrenSnippet,
      size: customSize,
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    expect(drawer.style.cssText).toContain(`--width-to: ${customSize}`);
  });

  test("auto size includes interpolate-size for keywords", async () => {
    const { container } = await render(Drawer, {
      children: childrenSnippet,
      size: "auto",
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    expect(drawer.getAttribute("style")).toContain("interpolate-size: allow-keywords");
  });

  test("default duration is applied", async () => {
    const { container } = await render(Drawer, {
      children: childrenSnippet,
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    expect(drawer.style.cssText).toContain("--svs-duration: 200ms;");
  });

  test.each([-5, 3.14, NaN])("invalid duration %s falls back to default", async (duration) => {
    const { container } = await render(Drawer, {
      children: childrenSnippet,
      duration,
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    expect(drawer.style.cssText).toContain("--svs-duration: 200ms;");
  });

  test("zero duration is applied", async () => {
    const { container } = await render(Drawer, {
      children: childrenSnippet,
      duration: 0,
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    expect(drawer.style.cssText).toContain("--svs-duration: 0ms;");
  });

  test("custom duration is applied", async () => {
    const customDuration = 500;
    const { container } = await render(Drawer, {
      children: childrenSnippet,
      duration: customDuration,
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    expect(drawer.style.cssText).toContain(`--svs-duration: ${customDuration}ms;`);
  });

  test("reduced motion emits zero duration fallback", async () => {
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
    const { container } = await render(Drawer, {
      children: childrenSnippet,
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    expect(drawer.style.getPropertyValue("--svs-duration")).toBe("0ms");
  });

  test("cssvar duration renames the fallback token", async () => {
    const { container } = await render(Drawer, {
      children: childrenSnippet,
      cssvar: { duration: "--x" },
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    expect(drawer.style.getPropertyValue("--svs-duration")).toBe("var(--x, 200ms)");
  });

  test("changing position updates the position custom props", async () => {
    const props = $state({
      children: childrenSnippet,
      position: "left" as "left" | "right",
    });
    const { container } = await render(Drawer, props);
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    expect(drawer.style.cssText).toContain("--left: 0");

    props.position = "right";
    await tick();

    expect(drawer.style.cssText).toContain("--right: 0");
    expect(drawer.style.cssText).toContain("--left: auto");
  });

  test("changing duration updates the duration custom prop", async () => {
    const props = $state({
      children: childrenSnippet,
      duration: 200,
    });
    const { container } = await render(Drawer, props);
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    expect(drawer.style.cssText).toContain("--svs-duration: 200ms;");

    props.duration = 350;
    await tick();

    expect(drawer.style.cssText).toContain("--svs-duration: 350ms;");
  });
});

describe("Drawer open/close behavior", () => {
  test("programmatically opening and closing drawer", async () => {
    const props = $state({
      children: childrenSnippet,
      open: false,
    });
    const { container } = await render(Drawer, props);
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    const showModal = vi.spyOn(drawer, "showModal");
    const close = vi.spyOn(drawer, "close");

    props.open = true;
    await tick();
    expect(drawer.open).toBe(true);
    expect(showModal).toHaveBeenCalled();

    props.open = false;
    await tick();
    expect(drawer.open).toBe(false);
    expect(close).toHaveBeenCalled();
  });

  test("drawer syncs open from toggle event", async () => {
    const props = $state({
      children: childrenSnippet,
      open: false,
    });
    const { container } = await render(Drawer, props);
    const drawer = container.querySelector("dialog") as HTMLDialogElement;

    drawer.open = true;
    drawer.dispatchEvent(new Event("toggle"));
    await tick();
    await waitFor(() => {
      expect(props.open).toBe(true);
    });

    drawer.open = false;
    drawer.dispatchEvent(new Event("toggle"));
    await tick();
    await waitFor(() => {
      expect(props.open).toBe(false);
    });
  });
});

describe("Drawer light-dismiss / forced action", () => {
  test.each([false, true])("cancel is forwarded before the guard with closable=%s", async (closable) => {
    const oncancel = vi.fn((ev: Event) => expect(ev.defaultPrevented).toBe(false));
    const props = $state({ children: childrenSnippet, open: true, closable, oncancel });
    const { container } = await render(Drawer, props);
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    await tick();
    const ev = new Event("cancel", { cancelable: true });

    drawer.dispatchEvent(ev);
    await tick();

    expect(oncancel).toHaveBeenCalledExactlyOnceWith(ev);
    expect(ev.defaultPrevented).toBe(!closable);
    expect(drawer.open).toBe(true);
    expect(props.open).toBe(true);
  });

  test.each([false, true])("native requestClose respects closable=%s and syncs open", async (closable) => {
    const oncancel = vi.fn();
    const props = $state({ children: childrenSnippet, open: true, closable, oncancel });
    const { container } = await render(Drawer, props);
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    await tick();

    drawer.requestClose();
    await tick();

    expect(oncancel).toHaveBeenCalledTimes(1);
    const ev = oncancel.mock.calls[0][0] as Event;
    expect(ev.cancelable).toBe(true);
    expect(ev.defaultPrevented).toBe(!closable);
    expect(drawer.open).toBe(!closable);
    await vi.waitFor(() => expect(props.open).toBe(!closable));
  });

  test("changing closable while open switches cancel prevention and closedby", async () => {
    const props = $state({
      children: childrenSnippet,
      open: true,
      closable: false,
      closedby: "closerequest" as const,
    });
    const { container } = await render(Drawer, props);
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    await tick();

    for (const closable of [false, true, false]) {
      props.closable = closable;
      await tick();
      const ev = new Event("cancel", { cancelable: true });
      drawer.dispatchEvent(ev);

      expect(ev.defaultPrevented).toBe(!closable);
      expect(drawer.getAttribute("closedby")).toBe(closable ? "closerequest" : "none");
      expect(drawer.open).toBe(true);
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
    const { container } = await render(Drawer, { children: childrenSnippet, open: true, closable, closedby });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    await tick();

    expect(drawer.getAttribute("closedby")).toBe(expected);
  });

  test("backdrop click closes when closable=true", async () => {
    const props = $state({
      children: childrenSnippet,
      open: true,
      closable: true,
    });
    const { container } = await render(Drawer, props);
    const drawer = container.querySelector("dialog") as HTMLDialogElement;

    drawer.click();
    await tick();

    expect(props.open).toBe(false);
  });

  test("backdrop click does not close when closable=false", async () => {
    const props = $state({
      children: childrenSnippet,
      open: true,
      closable: false,
    });
    const { container } = await render(Drawer, props);
    const drawer = container.querySelector("dialog") as HTMLDialogElement;

    drawer.click();
    await tick();

    expect(props.open).toBe(true);
  });

  test("click on content does not close when closable=true", async () => {
    const props = $state({
      children: buttonChildren,
      open: true,
      closable: true,
    });
    const { container } = await render(Drawer, props);
    const button = container.querySelector("button") as HTMLButtonElement;

    button.click();
    await tick();

    expect(props.open).toBe(true);
  });

  test("Escape is prevented when closable=false", async () => {
    const props = $state({
      children: childrenSnippet,
      open: true,
      closable: false,
    });
    const { container } = await render(Drawer, props);
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    const ev = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });

    drawer.dispatchEvent(ev);

    expect(ev.defaultPrevented).toBe(true);
  });

  test("Escape is not prevented when closable=true", async () => {
    const props = $state({
      children: childrenSnippet,
      open: true,
      closable: true,
    });
    const { container } = await render(Drawer, props);
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    const ev = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });

    drawer.dispatchEvent(ev);

    expect(ev.defaultPrevented).toBe(false);
  });
});

describe("Drawer modal semantics", () => {
  test("root is a native dialog", async () => {
    const { container } = await render(Drawer, {
      children: childrenSnippet,
      open: true,
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    expect(drawer.tagName).toBe("DIALOG");
  });

  test("consumer can override role via attributes", async () => {
    const { container } = await render(Drawer, {
      children: childrenSnippet,
      role: "alertdialog",
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    expect(drawer.getAttribute("role")).toBe("alertdialog");
  });
});

describe("Drawer variant and styling", () => {
  test("default variant is neutral", async () => {
    const { container } = await render(Drawer, {
      children: childrenSnippet,
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    has(drawer, preset, PARTS.WHOLE, VARIANT.NEUTRAL);
  });

  test("custom variant is applied", async () => {
    const customVariant = "custom-variant";
    const { container } = await render(Drawer, {
      children: childrenSnippet,
      variant: customVariant,
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    has(drawer, preset, PARTS.WHOLE, customVariant);
  });

  test("variant binding works", async () => {
    const props = $state({
      children: childrenSnippet,
      variant: VARIANT.NEUTRAL as string,
    });
    const { container, rerender } = await render(Drawer, props);

    let drawer = container.querySelector("dialog") as HTMLDialogElement;
    has(drawer, preset, PARTS.WHOLE, VARIANT.NEUTRAL);

    props.variant = VARIANT.ACTIVE;
    await rerender(props);
    drawer = container.querySelector("dialog") as HTMLDialogElement;
    has(drawer, preset, PARTS.WHOLE, VARIANT.ACTIVE);
  });

  test("custom styling string is applied", async () => {
    const customStyle = "custom-drawer";
    const { container } = await render(Drawer, {
      children: childrenSnippet,
      styling: customStyle,
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    has(drawer, customStyle, PARTS.WHOLE, VARIANT.NEUTRAL);
  });

  test("custom styling object is applied", async () => {
    const customStyle = {
      whole: { base: "drawer-base", neutral: "drawer-neutral" },
    };
    const { container } = await render(Drawer, {
      children: childrenSnippet,
      styling: customStyle,
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    has(drawer, "drawer-base", "drawer-neutral");
  });
});

describe("Drawer attributes", () => {
  test("custom id is applied", async () => {
    const customId = "my-drawer";
    const { container } = await render(Drawer, {
      children: childrenSnippet,
      id: customId,
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    expect(drawer.getAttribute("id")).toBe(customId);
  });

  test("id is forwarded to the root via rest attributes", async () => {
    const { container } = await render(Drawer, {
      children: childrenSnippet,
      id: "drawer-x",
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    expect(drawer.getAttribute("id")).toBe("drawer-x");
  });

  test("custom attributes are applied", async () => {
    const { container } = await render(Drawer, {
      children: childrenSnippet,
      "data-testid": "drawer-test",
      "aria-labelledby": "drawer-label",
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    expect(drawer.getAttribute("data-testid")).toBe("drawer-test");
    expect(drawer.getAttribute("aria-labelledby")).toBe("drawer-label");
  });

  test("class is merged onto root", async () => {
    const { container } = await render(Drawer, {
      children: childrenSnippet,
      class: "custom-class",
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    has(drawer, "custom-class");
  });

  test("internally-controlled style is not overridden", async () => {
    const { container } = await render(Drawer, {
      children: childrenSnippet,
      style: "color: red;",
      "data-test": "should-be-applied",
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;

    expect(drawer.style.cssText).not.toContain("color: red");
    expect(drawer.style.cssText).toContain("--svs-duration");
    expect(drawer.getAttribute("data-test")).toBe("should-be-applied");
  });

  test("margin and padding are not inline", async () => {
    const { container } = await render(Drawer, {
      children: childrenSnippet,
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    const rawStyle = drawer.getAttribute("style");

    expect(rawStyle).not.toContain("margin");
    expect(rawStyle).not.toContain("padding");
    expect(rawStyle).toContain("--svs-duration");
  });

  test("custom ontoggle handler is called", async () => {
    const customToggleHandler = vi.fn();
    const { container } = await render(Drawer, {
      children: childrenSnippet,
      ontoggle: customToggleHandler,
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;

    const toggleEvent = new Event("toggle");
    drawer.dispatchEvent(toggleEvent);
    await tick();

    expect(customToggleHandler).toHaveBeenCalledWith(toggleEvent);
  });
});

describe("Drawer edge cases", () => {
  test("empty variant defaults to neutral", async () => {
    const { container } = await render(Drawer, {
      children: childrenSnippet,
      variant: VARIANT.NEUTRAL,
    });
    const drawer = container.querySelector("dialog") as HTMLDialogElement;
    has(drawer, preset, PARTS.WHOLE, VARIANT.NEUTRAL);
  });

  test("drawer with complex children content", async () => {
    const complexChildren = createRawSnippet(() => {
      return {
        render: () => `
          <div>
            <h2>Drawer Title</h2>
            <p>Some content</p>
            <button>Close</button>
          </div>
        `,
      };
    });

    const { getByText } = await render(Drawer, {
      children: complexChildren,
      open: true,
    });

    expect(getByText("Drawer Title")?.isConnected).toBe(true);
    expect(getByText("Some content")?.isConnected).toBe(true);
    expect(getByText("Close")?.isConnected).toBe(true);
  });

  test("children snippet receives variant parameter", async () => {
    const childrenWithVariant = createRawSnippet((variant: () => string) => {
      return { render: () => `<p>Variant: ${variant()}</p>` };
    });

    const customVariant = "test-variant";
    const { getByText } = await render(Drawer, {
      children: childrenWithVariant,
      variant: customVariant,
    });

    expect(getByText(`Variant: ${customVariant}`)?.isConnected).toBe(true);
  });
});

describe("Drawer initial focus", () => {
  test("keeps the native initial focus when the dialog escapes an inert ancestor", async () => {
    const children = createRawSnippet(() => ({ render: () => `<div><input /><button>Next</button></div>` }));
    const props = $state({ children, open: false });
    const { container } = await render(Drawer, props);
    const el = container.querySelector("dialog") as HTMLDialogElement;
    const input = el.querySelector("input");
    container.inert = true;

    flushSync(() => (props.open = true));
    expect(el.open).toBe(true);
    expect(document.activeElement).toBe(input);
    await tick();
    await tick();

    expect(document.activeElement).toBe(input);
  });

  test("focuses the next target when the native pick becomes inert inside the dialog", async () => {
    const children = createRawSnippet(() => ({ render: () => `<div><div data-testid="box"><input /></div><button>Next</button></div>` }));
    const props = $state({ children, open: false });
    const { container } = await render(Drawer, props);
    const el = container.querySelector("dialog") as HTMLDialogElement;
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

  test("focuses the next target when the native pick is disabled during opening", async () => {
    const { container } = await browserRender(DialogInitialFocus, { kind: "drawer", scenario: "disable" });
    const el = container.querySelector("dialog") as HTMLDialogElement;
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

  test("keeps the native autofocus pick even when it is not a correction candidate", async () => {
    const children = createRawSnippet(() => ({ render: () => `<div><button>Earlier</button><video controls autofocus></video></div>` }));
    const props = $state({ children, open: false });
    const { container } = await render(Drawer, props);
    const video = container.querySelector("dialog video");

    flushSync(() => (props.open = true));
    expect(document.activeElement).toBe(video);
    await tick();
    await tick();

    expect(document.activeElement).toBe(video);
  });

  test("does not correct a native reopen from a synchronous focus handler", async () => {
    const { container } = await browserRender(DialogInitialFocus, { kind: "drawer", scenario: "disabled" });
    const el = container.querySelector("dialog") as HTMLDialogElement;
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

  test.each(["show", "showModal"] as const)("does not apply the old correction after a native close and %s", async (show) => {
    const { container } = await browserRender(DialogInitialFocus, { kind: "drawer", scenario: "disabled" });
    const el = container.querySelector("dialog") as HTMLDialogElement;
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
    const { container } = await render(Drawer, props);
    const [first, target] = container.querySelectorAll<HTMLButtonElement>("dialog button");
    first.addEventListener("focus", () => target.focus(), { once: true });

    flushSync(() => (props.open = true));
    expect(document.activeElement).toBe(target);
    await tick();
    await tick();

    expect(document.activeElement).toBe(target);
  });

  test.each([
    ["disabled", "input"],
    ["key", "input"],
    ["autofocus", "auto"],
    ["effect", "target"],
    ["unchanged", "input"],
    ["rank", "first"],
  ] as const)("focuses %s content on %s after the opening update", async (scenario, expected) => {
    const { container } = await browserRender(DialogInitialFocus, { kind: "drawer", scenario });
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
    const props = $state({ kind: "drawer" as const, scenario: "disabled" as const, open: false });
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
    const { container } = await browserRender(DialogInitialFocus, { kind: "drawer", scenario: "empty" });
    (container.querySelector('[data-testid="open"]') as HTMLButtonElement).click();
    await tick();
    await tick();

    expect((container.querySelector("dialog") as HTMLDialogElement).open).toBe(true);
  });

  test("focuses the first input when mounted open", async () => {
    const { container } = await browserRender(DialogInitialFocus, { kind: "drawer", open: true });
    await tick();

    expect((container.querySelector("dialog") as HTMLDialogElement).open).toBe(true);
    expect(document.activeElement).toBe(container.querySelector("input"));
  });

  test("leaves dialog autofocus to the browser", async () => {
    const { container } = await browserRender(DialogInitialFocus, { kind: "drawer", scenario: "disabled", autofocus: true });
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
});

describe("accessibility (axe)", () => {
  test("closed render has no violations", async () => {
    const { container } = await render(Drawer, { children: childrenSnippet });

    expect(await axe.run(container)).toHaveNoViolations();
  });

  test("open render has no violations", async () => {
    const { container } = await render(Drawer, { children: buttonChildren, open: true });
    await tick();

    expect(await axe.run(container)).toHaveNoViolations();
  });
});
