import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync("app/globals.css", "utf8");

/** The colour of a variable in the first block that opens with `selector`, or in `:root`. */
function colour(selector: string, name: string): string {
  const block = css.slice(css.indexOf(`${selector} {`)).split("}")[0];
  const value = block.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1] ?? "";
  const reference = value.match(/^var\((--[\w-]+)\)$/)?.[1];
  return reference ? colour(":root", reference) : value;
}

function luminance(hex: string): number {
  expect(hex).toMatch(/^#[0-9a-f]{6}$/);
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

// WCAG 1.4.11: people with weak eyesight have to see where to tap or type.
it.each([":root", ':root:not([data-theme="light"])', ':root[data-theme="dark"]'])(
  "keeps control borders and keyboard focus rings at 3:1 or more in %s",
  (theme) => {
    for (const indicator of ["--border-control", "--ring"]) {
      for (const background of ["--surface", "--bg"]) {
        expect(
          contrast(colour(theme, indicator), colour(theme, background)),
          `${indicator} on ${background}`,
        ).toBeGreaterThanOrEqual(3);
      }
    }
  },
);

/** The body of the first CSS rule opening with `selector` inside `source`. */
function rule(source: string, selector: string): string {
  const start = source.indexOf(`${selector} {`);
  expect(start, `no "${selector}" rule`).toBeGreaterThan(-1);
  return source.slice(start, source.indexOf("}", start));
}

function borderColour(theme: string, declaration: string | undefined): string {
  expect(declaration, "border colour").toBeTruthy();
  const reference = declaration!.match(/^var\((--[\w-]+)\)$/)?.[1];
  return reference ? colour(theme, reference) : declaration!;
}

const hoverBlocks = [...css.matchAll(/@media\s*\(hover:\s*hover\)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g)]
  .map((match) => match[1])
  .join("\n");

// .pop:hover swaps to a decorative border, so .btn-secondary needs an accessible one in both states.
it.each([":root", ':root:not([data-theme="light"])', ':root[data-theme="dark"]'])(
  "keeps secondary button outlines at 3:1 or more, including on hover, in %s",
  (theme) => {
    const base = rule(css, ".btn-secondary").match(
      /\bborder:\s*[^;]*\s(var\(--[\w-]+\)|#[0-9a-f]{3,8})\s*;/i,
    )?.[1];
    const hover = rule(hoverBlocks, ".btn-secondary.pop:hover")
      .match(/\bborder-color:\s*([^;]+);/)?.[1]
      ?.trim();

    for (const [state, declaration] of [
      [".btn-secondary", base],
      [".btn-secondary.pop:hover", hover],
    ]) {
      const outline = borderColour(theme, declaration);
      for (const background of ["--surface", "--bg"]) {
        expect(
          contrast(outline, colour(theme, background)),
          `${state} border (${declaration}) on ${background}`,
        ).toBeGreaterThanOrEqual(3);
      }
    }
  },
);
