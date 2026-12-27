import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";

const css = readFileSync("app/globals.css", "utf8");
const print = css.slice(css.indexOf("@media print {"));

const SYSTEM_DARK = ':root:not([data-theme="light"])';
const BUTTON_DARK = ':root[data-theme="dark"]';

/** Never seen on the printed results page: the hero's decoration and the focus ring. */
const NOT_PRINTED = ["--terracotta", "--terracotta-soft", "--emerald-bright", "--mint-glow", "--ring"];

/** The names of the variables set in the first block that opens with `selector`. */
function variablesIn(source: string, selector: string): string[] {
  const start = source.indexOf(`${selector} {`);
  expect(start, `no "${selector}" block`).toBeGreaterThan(-1);
  const block = source.slice(start, source.indexOf("}", start));
  return [...block.matchAll(/^\s*(--[\w-]+):/gm)].map((match) => match[1]);
}

/** People carry the printout to an office, so it has to be black on white in either theme. */
describe("print colours", () => {
  // A plain `:root` loses to the dark selectors, whichever comes last in the file.
  it("apply to dark mode, chosen by the phone or by the button", () => {
    const selectors = print.slice(print.indexOf(":root"), print.indexOf("{", print.indexOf(":root")));
    expect(selectors).toContain(SYSTEM_DARK);
    expect(selectors).toContain(BUTTON_DARK);
  });

  it.each([SYSTEM_DARK, BUTTON_DARK])("replace every colour that %s changes", (selector) => {
    const printed = variablesIn(print, BUTTON_DARK);
    const missing = variablesIn(css, selector).filter(
      (name) => !printed.includes(name) && !NOT_PRINTED.includes(name),
    );
    expect(missing).toEqual([]);
  });
});
