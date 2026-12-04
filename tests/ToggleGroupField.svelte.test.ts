import axe from "axe-core";
import { describe, expect, test, vi } from "vitest";
import { render as svRender } from "vitest-browser-svelte";
import { userEvent } from "vitest/browser";
import { createRawSnippet, tick } from "svelte";
import { SvelteMap } from "svelte/reactivity";
import ToggleGroupField, { type ToggleGroupFieldProps, type ToggleOption } from "#svs/ToggleGroupField.svelte";
import { PARTS, VARIANT, _fnClass } from "#svs/core";
import ToggleGroupFieldEmbedded from "./fixtures/ToggleGroupFieldEmbedded.svelte";
import type { AxeMatchers } from "vitest-axe/matchers";

declare module "vitest" {
  interface Assertion<R, T> extends AxeMatchers {}
}

const label = "label_text";
const extra = "(optional)";
const bottom = "bottom_text";
const auxid = "test-aux";
const leftid = "test-left";
const rightid = "test-right";
const auxfn = createRawSnippet((values: () => string[], variant: () => string, element: () => HTMLInputElement | undefined) => {
  return { render: () => `<span data-testid="${auxid}">${variant()},${values().length},${element() ? "element" : "pending"}</span>` };
});
const leftfn = createRawSnippet((values: () => string[], variant: () => string, element: () => HTMLInputElement | undefined) => {
  return { render: () => `<span data-testid="${leftid}">${variant()},${values().length},${element() ? "element" : "pending"}</span>` };
});
const rightfn = createRawSnippet((values: () => string[], variant: () => string, element: () => HTMLInputElement | undefined) => {
  return { render: () => `<span data-testid="${rightid}">${variant()},${values().length},${element() ? "element" : "pending"}</span>` };
});

const byRole = (container: HTMLElement, role: string) => Array.from(container.querySelectorAll(`[role="${role}"]`)) as HTMLElement[];
const byTestId = (container: ParentNode, id: string) => Array.from(container.querySelectorAll(`[data-testid="${id}"]`)) as HTMLElement[];
const byText = (container: ParentNode, text: string) => {
  const nodes = Array.from(container.querySelectorAll("*")) as HTMLElement[];
  const node = [...nodes].reverse().find((element) => {
    const direct = Array.from(element.childNodes)
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent)
      .join("")
      .trim();
    return direct === text || element.textContent?.trim() === text;
  });
  if (!node) throw new Error(`No element with text ${text}`);
  return node;
};
const within = (container: HTMLElement) => ({
  getAllByRole: (role: string) => byRole(container, role),
  getByText: (text: string) => byText(container, text),
  getByTestId: (id: string) => byTestId(container, id)[0],
});
const render = async (component: any, props?: any) => {
  const result = await svRender(component, props);
  const { container } = result;
  return {
    ...result,
    getAllByRole: (role: string) => byRole(container, role),
    getByRole: (role: string) => {
      const node = byRole(container, role)[0];
      if (!node) throw new Error(`No element with role ${role}`);
      return node;
    },
    getByText: (text: string) => byText(container, text),
    getByTestId: (id: string) => byTestId(container, id)[0],
    queryByRole: (role: string) => byRole(container, role)[0] ?? null,
  };
};
const invalid = async (element: Element) => {
  element.dispatchEvent(new Event("invalid", { cancelable: true }));
  await tick();
};
const change = async (element: Element) => {
  element.dispatchEvent(new Event("change", { bubbles: true }));
  await tick();
};

describe("Switching existence of elements", () => {
  const seed = "svs-toggle-group-field";
  const options = new SvelteMap([
    ["opt1", "Option 1"],
    ["opt2", "Option 2"],
    ["opt3", "Option 3"],
  ]);

  test("no options", async () => {
    const emptyOptions = new SvelteMap<string, string>();
    const { container } = await render(ToggleGroupField, { options: emptyOptions });
    expect(container.querySelector('[role="group"]')).toBeNull();
  });

  test("basic render with options", async () => {
    const { getAllByRole } = await render(ToggleGroupField, { options });
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    expect(whole.children).toHaveLength(1); // middle only
    expect(whole.firstElementChild?.tagName).toBe("DIV");
  });

  test("w/ label", async () => {
    const props = { options, label };
    const { getAllByRole, getByText } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const lbl = getByText(label);
    const top = lbl.parentElement as HTMLDivElement;
    expect(whole).toHaveAttribute("aria-labelledby");
    expect(whole.children).toHaveLength(2);
    expect(top).toHaveClass(seed, PARTS.TOP);
    expect(whole.firstElementChild).toBe(top);
    expect(whole.lastElementChild?.tagName).toBe("DIV"); // middle
  });

  test("w/ extra, w/o label", async () => {
    const props = { options, extra };
    const { getAllByRole } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    expect(whole.children).toHaveLength(1); // middle only
  });

  test("w/ label, extra", async () => {
    const props = { options, label, extra };
    const { getAllByRole, getByText } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const lbl = getByText(label);
    const ext = within(lbl).getByText(extra);
    const top = lbl.parentElement as HTMLDivElement;
    expect(whole.children).toHaveLength(2);
    expect(top).toHaveClass(seed, PARTS.TOP);
    expect(whole.firstElementChild).toBe(top);
    expect(lbl.firstElementChild).toBe(ext);
    expect(whole.lastElementChild?.tagName).toBe("DIV"); // middle
  });

  test("w/ label, extra, aux", async () => {
    const aux = vi.fn().mockImplementation(auxfn);
    const props = { options, label, extra, aux };
    const { getAllByRole, getByTestId, getByText } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const lbl = getByText(label);
    const auxsp = getByTestId(auxid);
    expect(whole.children).toHaveLength(2);
    expect(whole.firstElementChild).toBe(lbl.parentElement); // top div
    expect(whole.firstElementChild).toBe(auxsp.parentElement?.parentElement);
    expect(whole.lastElementChild?.tagName).toBe("DIV"); // middle
    expect(aux).toHaveBeenCalled();
    expect(aux.mock.calls[0]?.slice(1)).toEqual([expect.any(Function), expect.any(Function), expect.any(Function)]);
  });

  test("w/ left", async () => {
    const left = vi.fn().mockImplementation(leftfn);
    const props = { options, left };
    const { getAllByRole, getByTestId } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const leftsp = getByTestId(leftid);
    expect(whole.children).toHaveLength(1); // middle only
    expect(whole.firstElementChild).toBe(leftsp.parentElement?.parentElement); // middle
    expect(left).toHaveBeenCalled();
    expect(left.mock.calls[0]?.slice(1)).toEqual([expect.any(Function), expect.any(Function), expect.any(Function)]);
  });

  test("w/ right", async () => {
    const right = vi.fn().mockImplementation(rightfn);
    const props = { options, right };
    const { getAllByRole, getByTestId } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const rightsp = getByTestId(rightid);
    expect(whole.children).toHaveLength(1); // middle only
    expect(whole.firstElementChild).toBe(rightsp.parentElement?.parentElement); // middle
    expect(right).toHaveBeenCalled();
    expect(right.mock.calls[0]?.slice(1)).toEqual([expect.any(Function), expect.any(Function), expect.any(Function)]);
  });

  test("w/ bottom", async () => {
    const props = { options, bottom };
    const { getAllByRole } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const btm = whole.lastElementChild as HTMLDivElement;
    expect(btm).toMatchTextContent(bottom);
    expect(btm).not.toHaveAttribute("role");
    expect(whole.children).toHaveLength(2);
    expect(whole.firstElementChild?.tagName).toBe("DIV"); // middle
    expect(whole.lastElementChild).toBe(btm);
  });
  test("w/ reserved bottom", async () => {
    const props = { options, reserve: true };
    const { getAllByRole } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const btm = whole.lastElementChild as HTMLDivElement;
    const inner = whole.querySelector('[role="group"], [role="radiogroup"]') as HTMLElement;
    expect(btm).toHaveClass(seed, PARTS.BOTTOM);
    expect(btm).toMatchTextContent("");
    expect(whole.children).toHaveLength(2);
    expect(whole.lastElementChild).toBe(btm);
    expect(inner).not.toHaveAttribute("aria-describedby");
  });

  test("w/ blank string", async () => {
    const props = { options, label: " ", bottom: " " };
    const { getAllByRole } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    expect(whole.children).toHaveLength(1); // middle only
  });

  test("single selection mode", async () => {
    const props = { options, multiple: false };
    const { getAllByRole } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    expect(whole.children).toHaveLength(1); // middle only
  });

  test("with Map options", async () => {
    const mapOptions = new Map([
      ["key1", "Value 1"],
      ["key2", "Value 2"],
    ]);
    const props = { options: mapOptions };
    const { getAllByRole } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    expect(whole.children).toHaveLength(1); // middle only
  });
});

describe("Specify state transition & event handlers", () => {
  const seed = "svs-toggle-group-field";
  const options = new SvelteMap([
    ["opt1", "Option 1"],
    ["opt2", "Option 2"],
    ["opt3", "Option 3"],
  ]);
  const errmsg = "At least one option must be selected";
  const validationFn = ({ value }: { value: string[] }) => (value.length === 0 ? errmsg : "");
  const validations = [validationFn];
  const proxyInput = (whole: HTMLElement) => whole.querySelector('input[style*="display: none"]') as HTMLInputElement;
  const middleOf = (whole: HTMLElement) => whole.querySelector(`.${PARTS.MIDDLE}`) as HTMLDivElement;
  const innerToggleGroupOf = (whole: HTMLElement) => middleOf(whole).querySelector('[role="group"], [role="radiogroup"]') as HTMLElement;

  test("reserved bottom stays mounted across error transition", async () => {
    const props = $state({ options, reserve: true, variant: VARIANT.NEUTRAL, validations, values: [] as string[] });
    const { getAllByRole, getByRole } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const btm = whole.lastElementChild as HTMLDivElement;
    expect(btm).toHaveClass(seed, PARTS.BOTTOM);
    expect(btm).toMatchTextContent("");
    expect(innerToggleGroupOf(whole)).not.toHaveAttribute("aria-describedby");

    await invalid(proxyInput(whole));
    expect(getByRole("alert")).toBe(btm);
    expect(btm).toMatchTextContent(errmsg);

    props.values = ["opt1"];
    await tick();
    expect(whole.lastElementChild).toBe(btm);
    expect(btm).not.toHaveAttribute("role");
    expect(btm).toMatchTextContent("");
  });

  test("w/ default values", async () => {
    const values = ["opt1", "opt2"];
    const props = { options, values };
    const { getAllByRole } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    // ToggleGroupの実装によってselectedな要素を確認する必要があります
    expect(whole).toBeInTheDocument();
  });

  test("major state transition with validation", async () => {
    const mockValidation = vi.fn().mockImplementation(validationFn);
    const props = $state({
      options,
      variant: VARIANT.NEUTRAL,
      validations: [mockValidation],
      values: [] as string[],
    });
    const { getAllByRole, getByRole } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const hiddenInput = whole.querySelector('input[style*="display: none"]') as HTMLInputElement;

    // Initial state
    expect(props.variant).toBe(VARIANT.NEUTRAL);

    // Trigger validation by simulating invalid event
    await invalid(hiddenInput);
    expect(mockValidation).toHaveBeenCalled();
    expect(mockValidation).toHaveBeenLastCalledWith(
      expect.objectContaining({ value: [], validity: expect.anything(), element: hiddenInput }),
    );
    expect(props.variant).toBe(VARIANT.INACTIVE);

    // Check error state
    const alert = getByRole("alert") as HTMLDivElement;
    expect(alert).toBeInTheDocument();
    expect(alert).toMatchTextContent(errmsg);

    // Add selection to make it valid
    props.values = ["opt1"];
    await change(hiddenInput); // Simulate validation trigger
    expect(props.variant).toBe(VARIANT.ACTIVE);

    // Clear selection
    props.values = [];
    await change(hiddenInput);
    expect(props.variant).toBe(VARIANT.NEUTRAL);
  });

  test("required validation shows alert and inactive variant", async () => {
    const props = $state({
      options,
      variant: VARIANT.NEUTRAL,
      values: [] as string[],
      validations: [({ value }: { value: string[] }) => (value.length ? "" : "This field is required")],
    });
    const { getAllByRole, getByRole } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const hiddenInput = whole.querySelector('input[style*="display: none"]') as HTMLInputElement;

    await invalid(hiddenInput);
    const alert = getByRole("alert") as HTMLDivElement;
    expect(alert).toBeInTheDocument();
    expect(props.variant).toBe(VARIANT.INACTIVE);
  });

  test("multiple validation functions", async () => {
    const validation1 = vi.fn().mockReturnValue("");
    const validation2 = vi.fn().mockImplementation(({ value }: { value: string[] }) => (value.length > 2 ? "Too many selections" : ""));
    const props = $state({
      options,
      variant: VARIANT.NEUTRAL,
      validations: [validation1, validation2],
      values: ["opt1", "opt2", "opt3"] as string[],
    });
    const { getAllByRole, getByRole } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const hiddenInput = whole.querySelector('input[style*="display: none"]') as HTMLInputElement;

    await invalid(hiddenInput);
    expect(validation1).toHaveBeenCalled();
    expect(validation2).toHaveBeenCalled();
    expect(props.variant).toBe(VARIANT.INACTIVE);
    const alert = getByRole("alert") as HTMLDivElement;
    expect(alert).toMatchTextContent("Too many selections");
  });

  test("constraints block adding a second multiple value but allow removing", async () => {
    const user = userEvent;
    const props = $state({
      options,
      constraints: [({ values }: { values: string[] }) => (values.length >= 1 ? "max" : null)],
      values: [] as string[],
      variant: VARIANT.NEUTRAL,
    });
    const { getAllByRole, getByRole } = await render(ToggleGroupField, props);
    const buttons = getAllByRole("checkbox") as HTMLButtonElement[];

    await user.click(buttons[0]);
    await tick();
    expect(props.values).toEqual(["opt1"]);

    await user.click(buttons[1]);
    expect(props.values).toEqual(["opt1"]);
    expect(buttons[1]).toHaveAttribute("aria-checked", "false");
    expect(props.variant).toBe(VARIANT.INACTIVE);
    expect(getByRole("alert")).toMatchTextContent("max");

    await user.click(buttons[0]);
    await tick();
    expect(props.values).toEqual([]);
  });

  test("constraints gate single-select clicks", async () => {
    const user = userEvent;
    const props = $state({
      options,
      multiple: false,
      constraints: [({ value }: { value: string }) => (value === "opt2" ? "no opt2" : null)],
      values: [] as string[],
      variant: VARIANT.NEUTRAL,
    });
    const { getAllByRole, getByRole } = await render(ToggleGroupField, props);
    const buttons = getAllByRole("radio") as HTMLButtonElement[];

    await user.click(buttons[1]);
    expect(props.values).toEqual([]);
    expect(buttons[1]).toHaveAttribute("aria-checked", "false");
    expect(getByRole("alert")).toMatchTextContent("no opt2");

    await user.click(buttons[0]);
    await tick();
    expect(props.values).toEqual(["opt1"]);

    buttons[0].focus();
    await user.keyboard("[ArrowRight]");
    expect(props.values).toEqual(["opt2"]);
  });

  test("null validation result is valid", async () => {
    const user = userEvent;
    const props = $state({
      options,
      validations: [() => null],
      values: [] as string[],
      variant: VARIANT.NEUTRAL,
    });
    const { getAllByRole, queryByRole } = await render(ToggleGroupField, props);
    const buttons = getAllByRole("checkbox") as HTMLButtonElement[];

    await user.click(buttons[0]);
    await tick();
    expect(props.values).toEqual(["opt1"]);

    expect(props.variant).toBe(VARIANT.ACTIVE);
    expect(queryByRole("alert")).toBeNull();
  });

  test("default class of each variant", async () => {
    const props = $state({
      options,
      label,
      extra,
      aux: auxfn,
      left: leftfn,
      right: rightfn,
      bottom,
      variant: VARIANT.NEUTRAL,
      validations,
      values: [] as string[],
    });
    const { getAllByRole, getByTestId, getByText } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const lbl = getByText(label);
    const ext = within(lbl).getByText(extra);
    const auxdv = getByTestId(auxid).parentElement;
    const top = lbl.parentElement;
    const leftdv = getByTestId(leftid).parentElement;
    const rightdv = getByTestId(rightid).parentElement;
    const middle = leftdv?.parentElement;
    const btm = whole.lastElementChild as HTMLDivElement;

    expect(props.variant).toBe(VARIANT.NEUTRAL);
    expect(btm).not.toHaveAttribute("role");
    expect(whole).toHaveClass(seed, PARTS.WHOLE);
    expect(top).toHaveClass(seed, PARTS.TOP);
    expect(lbl).toHaveClass(seed, PARTS.LABEL);
    expect(ext).toHaveClass(seed, PARTS.EXTRA);
    expect(auxdv).toHaveClass(seed, PARTS.AUX);
    expect(middle).toHaveClass(seed, PARTS.MIDDLE);
    expect(leftdv).toHaveClass(seed, PARTS.LEFT);
    expect(rightdv).toHaveClass(seed, PARTS.RIGHT);
    expect(btm).toHaveClass(seed, PARTS.BOTTOM);

    // Trigger invalid state
    const hiddenInput = whole.querySelector('input[style*="display: none"]') as HTMLInputElement;
    await invalid(hiddenInput);
    expect(props.variant).toBe(VARIANT.INACTIVE);
    expect(btm).toHaveAttribute("role", "alert");
    expect(whole).toHaveClass(seed, PARTS.WHOLE, VARIANT.INACTIVE);
    expect(top).toHaveClass(seed, PARTS.TOP, VARIANT.INACTIVE);
    expect(lbl).toHaveClass(seed, PARTS.LABEL, VARIANT.INACTIVE);
    expect(ext).toHaveClass(seed, PARTS.EXTRA, VARIANT.INACTIVE);
    expect(auxdv).toHaveClass(seed, PARTS.AUX, VARIANT.INACTIVE);
    expect(middle).toHaveClass(seed, PARTS.MIDDLE, VARIANT.INACTIVE);
    expect(leftdv).toHaveClass(seed, PARTS.LEFT, VARIANT.INACTIVE);
    expect(rightdv).toHaveClass(seed, PARTS.RIGHT, VARIANT.INACTIVE);
    expect(btm).toHaveClass(seed, PARTS.BOTTOM, VARIANT.INACTIVE);

    // Make valid
    props.values = ["opt1"];
    await change(hiddenInput);
    expect(props.variant).toBe(VARIANT.ACTIVE);
    expect(btm).not.toHaveAttribute("role");
    expect(whole).toHaveClass(seed, PARTS.WHOLE, VARIANT.ACTIVE);
    expect(top).toHaveClass(seed, PARTS.TOP, VARIANT.ACTIVE);
    expect(lbl).toHaveClass(seed, PARTS.LABEL, VARIANT.ACTIVE);
    expect(ext).toHaveClass(seed, PARTS.EXTRA, VARIANT.ACTIVE);
    expect(auxdv).toHaveClass(seed, PARTS.AUX, VARIANT.ACTIVE);
    expect(middle).toHaveClass(seed, PARTS.MIDDLE, VARIANT.ACTIVE);
    expect(leftdv).toHaveClass(seed, PARTS.LEFT, VARIANT.ACTIVE);
    expect(rightdv).toHaveClass(seed, PARTS.RIGHT, VARIANT.ACTIVE);
    expect(btm).toHaveClass(seed, PARTS.BOTTOM, VARIANT.ACTIVE);
  });

  test("w/ string styling class of each variant", async () => {
    const clsid = "style_id";
    const props = $state({
      options,
      label,
      extra,
      aux: auxfn,
      left: leftfn,
      right: rightfn,
      bottom,
      variant: VARIANT.NEUTRAL,
      validations,
      values: [] as string[],
      styling: clsid,
    });
    const { getAllByRole, getByTestId, getByText } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const lbl = getByText(label);
    const ext = within(lbl).getByText(extra);
    const auxdv = getByTestId(auxid).parentElement;
    const top = lbl.parentElement;
    const leftdv = getByTestId(leftid).parentElement;
    const rightdv = getByTestId(rightid).parentElement;
    const middle = leftdv?.parentElement;
    const btm = whole.lastElementChild as HTMLDivElement;

    expect(props.variant).toBe(VARIANT.NEUTRAL);
    expect(btm).not.toHaveAttribute("role");
    expect(whole).toHaveClass(clsid, PARTS.WHOLE);
    expect(top).toHaveClass(clsid, PARTS.TOP);
    expect(lbl).toHaveClass(clsid, PARTS.LABEL);
    expect(ext).toHaveClass(clsid, PARTS.EXTRA);
    expect(auxdv).toHaveClass(clsid, PARTS.AUX);
    expect(middle).toHaveClass(clsid, PARTS.MIDDLE);
    expect(leftdv).toHaveClass(clsid, PARTS.LEFT);
    expect(rightdv).toHaveClass(clsid, PARTS.RIGHT);
    expect(btm).toHaveClass(clsid, PARTS.BOTTOM);

    // Trigger invalid state
    const hiddenInput = whole.querySelector('input[style*="display: none"]') as HTMLInputElement;
    await invalid(hiddenInput);
    expect(props.variant).toBe(VARIANT.INACTIVE);
    expect(btm).toHaveAttribute("role", "alert");
    expect(whole).toHaveClass(clsid, PARTS.WHOLE, VARIANT.INACTIVE);
    expect(top).toHaveClass(clsid, PARTS.TOP, VARIANT.INACTIVE);
    expect(lbl).toHaveClass(clsid, PARTS.LABEL, VARIANT.INACTIVE);
    expect(ext).toHaveClass(clsid, PARTS.EXTRA, VARIANT.INACTIVE);
    expect(auxdv).toHaveClass(clsid, PARTS.AUX, VARIANT.INACTIVE);
    expect(middle).toHaveClass(clsid, PARTS.MIDDLE, VARIANT.INACTIVE);
    expect(leftdv).toHaveClass(clsid, PARTS.LEFT, VARIANT.INACTIVE);
    expect(rightdv).toHaveClass(clsid, PARTS.RIGHT, VARIANT.INACTIVE);
    expect(btm).toHaveClass(clsid, PARTS.BOTTOM, VARIANT.INACTIVE);

    // Make valid
    props.values = ["opt1"];
    await change(hiddenInput);
    expect(props.variant).toBe(VARIANT.ACTIVE);
    expect(btm).not.toHaveAttribute("role");
    expect(whole).toHaveClass(clsid, PARTS.WHOLE, VARIANT.ACTIVE);
    expect(top).toHaveClass(clsid, PARTS.TOP, VARIANT.ACTIVE);
    expect(lbl).toHaveClass(clsid, PARTS.LABEL, VARIANT.ACTIVE);
    expect(ext).toHaveClass(clsid, PARTS.EXTRA, VARIANT.ACTIVE);
    expect(auxdv).toHaveClass(clsid, PARTS.AUX, VARIANT.ACTIVE);
    expect(middle).toHaveClass(clsid, PARTS.MIDDLE, VARIANT.ACTIVE);
    expect(leftdv).toHaveClass(clsid, PARTS.LEFT, VARIANT.ACTIVE);
    expect(rightdv).toHaveClass(clsid, PARTS.RIGHT, VARIANT.ACTIVE);
    expect(btm).toHaveClass(clsid, PARTS.BOTTOM, VARIANT.ACTIVE);
  });

  test("w/ obj styling of each variant", async () => {
    const dynObj = {
      base: "base",
      neutral: "dyn_neutral",
      active: "dyn_active",
      inactive: "dyn_inactive",
    };
    const styling = {
      whole: dynObj,
      middle: dynObj,
      top: dynObj,
      left: dynObj,
      right: dynObj,
      bottom: dynObj,
      label: dynObj,
      aux: dynObj,
      extra: dynObj,
    };
    const props = $state({
      options,
      label,
      extra,
      aux: auxfn,
      left: leftfn,
      right: rightfn,
      bottom,
      variant: VARIANT.NEUTRAL,
      validations,
      values: [] as string[],
      styling,
    });
    const { getAllByRole, getByTestId, getByText } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const lbl = getByText(label);
    const ext = within(lbl).getByText(extra);
    const auxdv = getByTestId(auxid).parentElement;
    const top = lbl.parentElement;
    const leftdv = getByTestId(leftid).parentElement;
    const rightdv = getByTestId(rightid).parentElement;
    const middle = leftdv?.parentElement;
    const btm = whole.lastElementChild as HTMLDivElement;

    expect(props.variant).toBe(VARIANT.NEUTRAL);
    expect(btm).not.toHaveAttribute("role");
    expect(whole).toHaveClass(dynObj.base, dynObj.neutral);
    expect(top).toHaveClass(dynObj.base, dynObj.neutral);
    expect(lbl).toHaveClass(dynObj.base, dynObj.neutral);
    expect(ext).toHaveClass(dynObj.base, dynObj.neutral);
    expect(auxdv).toHaveClass(dynObj.base, dynObj.neutral);
    expect(middle).toHaveClass(dynObj.base, dynObj.neutral);
    expect(leftdv).toHaveClass(dynObj.base, dynObj.neutral);
    expect(rightdv).toHaveClass(dynObj.base, dynObj.neutral);
    expect(btm).toHaveClass(dynObj.base, dynObj.neutral);

    // Trigger invalid state
    const hiddenInput = whole.querySelector('input[style*="display: none"]') as HTMLInputElement;
    await invalid(hiddenInput);
    expect(props.variant).toBe(VARIANT.INACTIVE);
    expect(btm).toHaveAttribute("role", "alert");
    expect(whole).toHaveClass(dynObj.base, dynObj.inactive);
    expect(top).toHaveClass(dynObj.base, dynObj.inactive);
    expect(lbl).toHaveClass(dynObj.base, dynObj.inactive);
    expect(ext).toHaveClass(dynObj.base, dynObj.inactive);
    expect(auxdv).toHaveClass(dynObj.base, dynObj.inactive);
    expect(middle).toHaveClass(dynObj.base, dynObj.inactive);
    expect(leftdv).toHaveClass(dynObj.base, dynObj.inactive);
    expect(rightdv).toHaveClass(dynObj.base, dynObj.inactive);
    expect(btm).toHaveClass(dynObj.base, dynObj.inactive);

    // Make valid
    props.values = ["opt1"];
    await change(hiddenInput);
    expect(props.variant).toBe(VARIANT.ACTIVE);
    expect(btm).not.toHaveAttribute("role");
    expect(whole).toHaveClass(dynObj.base, dynObj.active);
    expect(top).toHaveClass(dynObj.base, dynObj.active);
    expect(lbl).toHaveClass(dynObj.base, dynObj.active);
    expect(ext).toHaveClass(dynObj.base, dynObj.active);
    expect(auxdv).toHaveClass(dynObj.base, dynObj.active);
    expect(middle).toHaveClass(dynObj.base, dynObj.active);
    expect(leftdv).toHaveClass(dynObj.base, dynObj.active);
    expect(rightdv).toHaveClass(dynObj.base, dynObj.active);
    expect(btm).toHaveClass(dynObj.base, dynObj.active);
  });

  test("toggleGroup configuration", async () => {
    const svsToggleGroupStyle = "custom-toggle-group";
    const toggleGroup = {
      styling: svsToggleGroupStyle,
    };
    const props = { options, toggleGroup };
    const { getAllByRole } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const innerGroup = innerToggleGroupOf(whole);

    expect(whole).toBeInTheDocument();
    expect(innerGroup).toHaveClass(svsToggleGroupStyle, PARTS.WHOLE);
    expect(innerGroup).not.toHaveClass("svs-toggle-group");
  });

  test("default inner ToggleGroup styling keeps field and ToggleGroup presets", async () => {
    const { getAllByRole } = await render(ToggleGroupField, { options });
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const innerGroup = innerToggleGroupOf(whole);

    expect(innerGroup).toHaveClass(seed, "svs-toggle-group", PARTS.WHOLE);
  });

  test("clicking a toggle updates bound values and variant", async () => {
    const user = userEvent;
    const props = $state({
      options,
      validations: [validationFn],
      values: [] as string[],
      variant: VARIANT.NEUTRAL,
    });
    const { getAllByRole } = await render(ToggleGroupField, props);
    const buttons = getAllByRole("checkbox") as HTMLButtonElement[];

    await user.click(buttons[0]);
    await tick();
    expect(props.values).toEqual(["opt1"]);
    await expect.element(buttons[0]).toHaveAttribute("aria-checked", "true");
    expect(props.variant).toBe(VARIANT.ACTIVE);

    await user.click(buttons[0]);
    await tick();
    expect(props.values).toEqual([]);
    await expect.element(buttons[0]).toHaveAttribute("aria-checked", "false");
    expect(props.variant).toBe(VARIANT.NEUTRAL);
  });

  test("name creates hidden inputs without assigning name to toggle buttons", async () => {
    const props = { options, name: "grp", values: ["opt1", "opt2"] };
    const { container, getAllByRole } = await render(ToggleGroupField, props);
    const hidden = [...container.querySelectorAll('input[type="hidden"]')] as HTMLInputElement[];

    expect(hidden).toHaveLength(2);
    expect(hidden.map((input) => input.value)).toEqual(["opt1", "opt2"]);
    hidden.forEach((input) => expect(input).toHaveAttribute("name", "grp"));
    getAllByRole("checkbox").forEach((button) => expect(button).not.toHaveAttribute("name"));
  });

  test("name creates no hidden inputs when values are empty", async () => {
    const { container } = await render(ToggleGroupField, { options, name: "grp", values: [] });
    expect(container.querySelectorAll('input[type="hidden"]')).toHaveLength(0);
  });

  test("toggleGroup children override toggle content", async () => {
    const childid = "custom-child";
    const children = createRawSnippet((value: () => string, text: () => string, variant: () => string) => {
      return { render: () => `<span data-testid="${childid}-${value()}">${text()}:${variant()}</span>` };
    });
    const toggleGroup = { children };
    const { getAllByRole, getByTestId } = await render(ToggleGroupField, { options, toggleGroup, values: ["opt2"] });
    const buttons = getAllByRole("checkbox") as HTMLButtonElement[];

    expect(buttons[0]).toContainElement(getByTestId(`${childid}-opt1`));
    expect(buttons[1]).toContainElement(getByTestId(`${childid}-opt2`));
    expect(getByTestId(`${childid}-opt2`)).toMatchTextContent(`Option 2:${VARIANT.ACTIVE}`);
  });

  test("toggleGroup cannot lose field-controlled error props", async () => {
    const props = $state({
      options,
      toggleGroup: { styling: "custom-toggle-group" },
      validations: [validationFn],
      values: [] as string[],
      variant: VARIANT.NEUTRAL,
    });
    const { getAllByRole, getByRole } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const innerGroup = innerToggleGroupOf(whole);

    await invalid(proxyInput(whole));
    const alert = getByRole("alert");
    expect(innerGroup).toHaveClass("custom-toggle-group");
    expect(innerGroup).toHaveAttribute("aria-invalid", "true");
    expect(innerGroup).toHaveAttribute("aria-errormessage", alert.id);
  });

  test("multiple mode wires error aria through the inner group", async () => {
    const props = $state({
      options,
      label,
      validations: [({ value }: { value: string[] }) => (value.length ? "" : "required")],
      values: [] as string[],
      variant: VARIANT.NEUTRAL,
    });
    const { getAllByRole, getByRole, getByText } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const innerGroup = innerToggleGroupOf(whole);

    await invalid(proxyInput(whole));
    const alert = getByRole("alert");
    expect(props.variant).toBe(VARIANT.INACTIVE);
    expect(alert).toMatchTextContent("required");
    expect(innerGroup).toHaveAttribute("aria-invalid", "true");
    expect(innerGroup).toHaveAttribute("aria-errormessage", alert.id);
    getAllByRole("checkbox").forEach((button) => {
      expect(button).not.toHaveAttribute("aria-invalid");
      expect(button).not.toHaveAttribute("aria-errormessage");
    });
    expect(whole).toHaveAttribute("aria-labelledby", getByText(label).id);
    expect(innerGroup).toHaveAttribute("aria-labelledby", getByText(label).id);
  });

  test("single-select mode replaces values and places error aria on the radiogroup", async () => {
    const user = userEvent;
    const props = $state({
      options,
      multiple: false,
      validations: [({ value }: { value: string[] }) => (value.length ? "" : "required")],
      values: [] as string[],
      variant: VARIANT.NEUTRAL,
    });
    const { getAllByRole, getByRole } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const radios = getAllByRole("radio") as HTMLButtonElement[];

    await user.click(radios[0]);
    await tick();
    expect(props.values).toEqual(["opt1"]);
    await user.click(radios[1]);
    await tick();
    expect(props.values).toEqual(["opt2"]);

    props.values = [];
    await tick();
    await invalid(proxyInput(whole));
    const radiogroup = getByRole("radiogroup");
    const alert = getByRole("alert");
    expect(radiogroup).toHaveAttribute("aria-invalid", "true");
    expect(radiogroup).toHaveAttribute("aria-errormessage", alert.id);
    radios.forEach((radio) => {
      expect(radio).not.toHaveAttribute("aria-invalid");
      expect(radio).not.toHaveAttribute("aria-errormessage");
    });
  });

  test("disabled ToggleOption passes through and is not selectable", async () => {
    const toggleOptions = new SvelteMap<string, string | ToggleOption>([
      ["opt1", "Option 1"],
      ["opt2", { text: "Option 2", disabled: true }],
    ]);
    const props = $state({ options: toggleOptions, values: [] as string[] });
    const { getAllByRole } = await render(ToggleGroupField, props);
    const buttons = getAllByRole("checkbox") as HTMLButtonElement[];

    expect(buttons[1]).toBeDisabled();
    // A real user-event click waits for an enabled target; native .click() verifies the
    // browser's disabled-button default action without that retry timeout.
    buttons[1].click();
    await tick();
    expect(props.values).toEqual([]);
    expect(buttons[1]).toHaveAttribute("aria-checked", "false");
  });

  test("top renders for a label-only field and is omitted without label or aux", async () => {
    const labeled = await render(ToggleGroupField, { options, label });
    const whole = labeled.getAllByRole("group")[0] as HTMLDivElement;
    const top = labeled.container.querySelector(`.${PARTS.TOP}`) as HTMLDivElement;
    const lbl = labeled.getByText(label);

    expect(top).toContainElement(lbl);
    expect(lbl).toHaveClass(PARTS.LABEL);
    expect(whole).toHaveAttribute("aria-labelledby", lbl.id);
    expect(innerToggleGroupOf(whole)).toHaveAttribute("aria-labelledby", lbl.id);
    labeled.unmount();

    const plain = await render(ToggleGroupField, { options });
    expect(plain.container.querySelector(`.${PARTS.TOP}`)).toBeNull();
    expect(plain.getAllByRole("group")[0]).not.toHaveAttribute("aria-labelledby");
    expect(innerToggleGroupOf(plain.getAllByRole("group")[0])).not.toHaveAttribute("aria-labelledby");
  });

  test("bottom role and message transition with variant", async () => {
    const props = $state({
      options,
      bottom,
      validations: [({ value }: { value: string[] }) => (value.length ? "" : "required")],
      values: [] as string[],
      variant: VARIANT.NEUTRAL,
    });
    const { getAllByRole } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const btm = whole.lastElementChild as HTMLDivElement;

    expect(btm).toMatchTextContent(bottom);
    expect(btm).not.toHaveAttribute("role");

    await invalid(proxyInput(whole));
    expect(btm).toHaveAttribute("role", "alert");
    expect(btm).toMatchTextContent("required");

    props.values = ["opt1"];
    await tick();
    expect(props.variant).toBe(VARIANT.ACTIVE);
    expect(btm).toMatchTextContent(bottom);
    expect(btm).not.toHaveAttribute("role");
  });

  test("label and bottom ids react to prop changes", async () => {
    const props = $state({
      options,
      label: undefined as string | undefined,
      bottom: undefined as string | undefined,
    });
    const { container, getAllByRole, getByText } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;

    expect(container.querySelector(`.${PARTS.TOP}`)).toBeNull();
    expect(container.querySelector(`.${PARTS.BOTTOM}`)).toBeNull();
    expect(whole).not.toHaveAttribute("aria-labelledby");

    props.label = "Now labeled";
    await tick();
    const lbl = getByText("Now labeled");
    expect(container.querySelector(`.${PARTS.TOP}`)).toContainElement(lbl);
    expect(whole).toHaveAttribute("aria-labelledby", lbl.id);

    props.bottom = "help-2";
    await tick();
    await expect.element(container.querySelector(`.${PARTS.BOTTOM}`) as HTMLElement).toMatchTextContent("help-2");
    props.bottom = "help-3";
    await tick();
    await expect.element(container.querySelector(`.${PARTS.BOTTOM}`) as HTMLElement).toMatchTextContent("help-3");
  });

  test("binds button elements", async () => {
    const props = $state({ options, elements: [] as HTMLButtonElement[] });
    const { getAllByRole } = await render(ToggleGroupField, props);
    const buttons = getAllByRole("checkbox") as HTMLButtonElement[];

    await tick();
    expect(props.elements).toHaveLength(options.size);
    expect(props.elements[0]).toBe(buttons[0]);
    expect(props.elements[1]).toBe(buttons[1]);
    expect(props.elements[2]).toBe(buttons[2]);
  });
});

describe("Compound / children", () => {
  const seed = "svs-toggle-group-field";
  const options = new SvelteMap([
    ["opt1", "Option 1"],
    ["opt2", "Option 2"],
    ["opt3", "Option 3"],
  ]);
  const middleOf = (whole: HTMLElement) => whole.querySelector(`.${PARTS.MIDDLE}`) as HTMLDivElement;
  const innerToggleGroupOf = (whole: HTMLElement) => middleOf(whole).querySelector('[role="group"], [role="radiogroup"]') as HTMLElement;
  const proxyInput = (whole: HTMLElement) => whole.querySelector('input[aria-hidden="true"]') as HTMLInputElement;

  test("default child renders without children", async () => {
    const { getAllByRole } = await render(ToggleGroupField, { options });
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const middle = middleOf(whole);
    const innerGroup = innerToggleGroupOf(whole);

    expect(whole.firstElementChild).toBe(middle);
    expect(innerGroup).toBeInTheDocument();
    expect(within(innerGroup).getAllByRole("checkbox")).toHaveLength(options.size);
  });

  test("explicit child wires click to field values", async () => {
    const field = $state<ToggleGroupFieldProps>({});
    const user = userEvent;
    const { getAllByRole } = await render(ToggleGroupFieldEmbedded, { field, input: { options } });

    await user.click(getAllByRole("checkbox")[0]);
    await tick();
    expect(field.values).toEqual(["opt1"]);
  });

  test("explicit child reflects field values checked state", async () => {
    const field = $state({ values: ["opt2"] });
    const { getAllByRole } = await render(ToggleGroupFieldEmbedded, { field, input: { options } });
    const buttons = getAllByRole("checkbox") as HTMLButtonElement[];

    expect(buttons[1]).toHaveAttribute("aria-checked", "true");
  });

  test("explicit child receives validation message aria from field", async () => {
    const field = $state({
      validations: [() => "too few"],
      bottom: "help text",
      values: [] as string[],
      variant: VARIANT.NEUTRAL,
    });
    const { getAllByRole, getByRole } = await render(ToggleGroupFieldEmbedded, { field, input: { options } });
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const innerGroup = innerToggleGroupOf(whole);

    await invalid(proxyInput(whole));
    const alert = getByRole("alert");
    expect(field.variant).toBe(VARIANT.INACTIVE);
    expect(alert).toMatchTextContent("too few");
    expect(innerGroup).toHaveAttribute("aria-errormessage", alert.id);
    expect(innerGroup).toHaveAttribute("aria-invalid", "true");
  });

  test("explicit child gets aria-describedby from field", async () => {
    const field = $state({ bottom: "help text" });
    const { getAllByRole } = await render(ToggleGroupFieldEmbedded, { field, input: { options } });
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const desc = whole.querySelector(`.${PARTS.BOTTOM}`) as HTMLDivElement;

    expect(innerToggleGroupOf(whole)).toHaveAttribute("aria-describedby", desc.id);
  });

  test("explicit child gets aria-labelledby from field label", async () => {
    const field = $state({ label: "Field label" });
    const { getAllByRole, getByText } = await render(ToggleGroupFieldEmbedded, {
      field,
      input: { options, "aria-labelledby": "own-label" },
    });
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const lbl = getByText("Field label");

    expect(whole).toHaveAttribute("aria-labelledby", lbl.id);
    expect(innerToggleGroupOf(whole)).toHaveAttribute("aria-labelledby", lbl.id);
  });

  test("explicit child honours its own styling over context default", async () => {
    const field = $state({});
    const { getAllByRole } = await render(ToggleGroupFieldEmbedded, { field, input: { options, styling: "own-group" } });
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const innerGroup = innerToggleGroupOf(whole);

    expect(innerGroup).toHaveClass(...`${_fnClass("svs-toggle-group", "own-group")(PARTS.WHOLE, VARIANT.NEUTRAL)}`.split(" "));
    expect(innerGroup).not.toHaveClass(seed);
  });

  test("elements binding flows to field with explicit child", async () => {
    const field = $state({ elements: [] as HTMLButtonElement[] });
    const { getAllByRole } = await render(ToggleGroupFieldEmbedded, { field, input: { options } });
    const buttons = getAllByRole("checkbox") as HTMLButtonElement[];

    await tick();
    expect(field.elements).toHaveLength(options.size);
    expect(field.elements?.[0]).toBe(buttons[0]);
  });

  test("constraint onadd cancels through field", async () => {
    const field = $state({
      constraints: [() => "nope"],
      values: [] as string[],
      variant: VARIANT.NEUTRAL,
    });
    const user = userEvent;
    const { getAllByRole, getByRole } = await render(ToggleGroupFieldEmbedded, { field, input: { options } });

    await user.click(getAllByRole("checkbox")[0]);
    await tick();
    expect(field.values).toEqual([]);
    expect(field.variant).toBe(VARIANT.INACTIVE);
    expect(getByRole("alert")).toMatchTextContent("nope");
  });

  test("single-select declarative child", async () => {
    const field = $state({ values: ["opt1"] });
    const user = userEvent;
    const { getAllByRole } = await render(ToggleGroupFieldEmbedded, { field, input: { options, multiple: false } });

    await user.click(getAllByRole("radio")[1]);
    await tick();
    expect(field.values).toEqual(["opt2"]);
  });

  test("field multiple is ignored when child supplied", async () => {
    const field = $state({ multiple: false, values: [] as string[] });
    const user = userEvent;
    const { getAllByRole } = await render(ToggleGroupFieldEmbedded, { field, input: { options, multiple: true } });
    const buttons = getAllByRole("checkbox") as HTMLButtonElement[];

    await user.click(buttons[0]);
    await user.click(buttons[1]);
    await tick();
    expect(field.values).toEqual(["opt1", "opt2"]);
  });

  test("children win over field options", async () => {
    const otherOptions = new SvelteMap([["child", "Child Option"]]);
    const field = $state({ options });
    const { getAllByRole } = await render(ToggleGroupFieldEmbedded, { field, input: { options: otherOptions } });
    const buttons = getAllByRole("checkbox") as HTMLButtonElement[];

    expect(buttons).toHaveLength(1);
    expect(buttons[0]).toMatchTextContent("Child Option");
  });

  test("field still hidden when no options and no children", async () => {
    const { queryByRole } = await render(ToggleGroupField, {});

    expect(queryByRole("group")).toBeNull();
  });

  test("whole renders in declarative form with no field options", async () => {
    const field = $state({ name: "grp", values: ["opt1"] });
    const { container, getAllByRole } = await render(ToggleGroupFieldEmbedded, { field, input: { options } });
    const whole = getAllByRole("group")[0] as HTMLDivElement;

    expect(whole).toBeInTheDocument();
    expect(innerToggleGroupOf(whole)).toBeInTheDocument();
    expect(proxyInput(whole)).toBeInTheDocument();
    expect(container.querySelector('input[type="hidden"][name="grp"][value="opt1"]')).toBeInTheDocument();
  });
});

describe("accessibility (axe)", () => {
  const auditOptions = new SvelteMap([
    ["opt1", "Option 1"],
    ["opt2", "Option 2"],
    ["opt3", "Option 3"],
  ]);

  test("default render has no violations", async () => {
    const { container } = await render(ToggleGroupField, { options: auditOptions, label });

    expect(await axe.run(container)).toHaveNoViolations();
  });

  test("invalid state has no violations", async () => {
    const msg = "At least one option must be selected";
    const props = $state({
      options: auditOptions,
      label,
      variant: VARIANT.NEUTRAL,
      validations: [({ value }: { value: string[] }) => (value.length === 0 ? msg : "")],
      values: [] as string[],
    });
    const { container, getAllByRole, getByRole } = await render(ToggleGroupField, props);
    const whole = getAllByRole("group")[0] as HTMLDivElement;
    const hidden = whole.querySelector('input[style*="display: none"]') as HTMLInputElement;
    const inner = whole.querySelector('[role="group"], [role="radiogroup"]') as HTMLElement;

    await invalid(hidden);
    expect(getByRole("alert")).toMatchTextContent(msg);
    expect(inner).toHaveAttribute("aria-invalid", "true");
    expect(await axe.run(container)).toHaveNoViolations();
  });
});
