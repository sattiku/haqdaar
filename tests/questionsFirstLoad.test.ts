import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, it, expect } from "vitest";

/** What the browser must have before this file can run. Types and `import()` are left out. */
function importsOf(file: string): string[] {
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.Preserve },
  });
  return ts
    .createSourceFile(file, outputText, ts.ScriptTarget.Latest, false, ts.ScriptKind.JSX)
    .statements.filter((s) => ts.isImportDeclaration(s) || ts.isExportDeclaration(s))
    .flatMap(({ moduleSpecifier: from }) => (from && ts.isStringLiteral(from) ? from.text : []));
}

/** Every file of ours, and every package, that `entry` loads at the start. */
function firstLoadOf(entry: string): Set<string> {
  const found = new Set([entry]);
  for (const file of found) {
    if (!existsSync(file)) continue; // A package.
    for (const name of importsOf(file)) {
      if (!/^[@.]\.?\//.test(name)) {
        found.add(name);
        continue;
      }
      const target = name.startsWith("@/") ? name.slice(2) : path.join(path.dirname(file), name);
      const endings = [".ts", ".tsx", "/index.ts", "/index.tsx", ""];
      const ours = endings.map((e) => target + e).find((f) => path.extname(f) && existsSync(f));
      if (!ours) throw new Error(`${file} imports ${name}, which this test cannot find.`);
      found.add(ours);
    }
  }
  return found;
}

/** zod is 30 KB. On a slow phone the first question would wait for it. */
describe("the JavaScript the first question waits for", () => {
  const files = firstLoadOf("app/[lang]/questions/page.tsx");

  it("has neither zod nor the rules", () => {
    expect(files).not.toContain("zod");
    expect(files).not.toContain("lib/rules/index.ts");
    // The search did follow the imports.
    expect(files).toContain("react");
    expect(files).toContain("lib/numberRanges.ts");
  });

  it("leaves zod to the file that the page fetches in the background", () => {
    expect(firstLoadOf("lib/explain/results.ts")).toContain("zod");
  });
});
