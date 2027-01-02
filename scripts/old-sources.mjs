/**
 * Warning-only check that lists official scheme sources older than N months (default: 6).
 * Compiles lib/oldSources.ts and lib/rules/index.ts to a temp folder using TypeScript
 * (matching packages/rules/build.mjs) so it works without extra dependencies or writing to dist/.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";

const repo = path.resolve(import.meta.dirname, "..");

function parseMonths(args) {
  if (args.length === 0) return undefined;
  const [flag, raw] = args;
  const value = Number(raw);
  if (args.length !== 2 || flag !== "--months" || !/^\d{1,4}$/.test(raw) || value === 0) {
    console.error("Usage: npm run sources:old -- [--months <1-9999>]");
    process.exit(2);
  }
  return value;
}

function stopOn(diagnostics) {
  if (diagnostics.length === 0) return;
  console.error(
    ts.formatDiagnostics(diagnostics, {
      getCanonicalFileName: (f) => f,
      getCurrentDirectory: () => repo,
      getNewLine: () => "\n",
    }),
  );
  throw new Error("Type check failed.");
}

function compileEntries(outDir) {
  const options = {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    strict: true,
    skipLibCheck: true,
    esModuleInterop: true,
    outDir,
    rootDir: repo,
    paths: { "@/*": [path.join(repo, "*")] },
  };
  const entries = [
    path.join(repo, "lib/oldSources.ts"),
    path.join(repo, "lib/rules/index.ts"),
  ];
  const program = ts.createProgram(entries, options);
  stopOn(ts.getPreEmitDiagnostics(program));

  const output = new Map();
  program.emit(undefined, (file, text) => {
    const relative = path.relative(outDir, file).split(path.sep).join("/");
    output.set(relative, text);
  });

  function resolveImport(from, specifier) {
    if (specifier.startsWith("@/")) {
      const target = specifier.slice(2);
      for (const candidate of [`${target}.js`, `${target}/index.js`]) {
        if (!output.has(candidate)) continue;
        const rel = path.posix.relative(path.posix.dirname(from), candidate);
        return rel.startsWith(".") ? rel : `./${rel}`;
      }
    }
    return specifier;
  }

  fs.writeFileSync(path.join(outDir, "package.json"), JSON.stringify({ type: "module" }));
  for (const [name, text] of output) {
    const imports = ts.preProcessFile(text).importedFiles.reverse();
    const rewritten = imports.reduce(
      (code, { fileName, pos }) =>
        code.slice(0, pos + 1) + resolveImport(name, fileName) + code.slice(pos + 1 + fileName.length),
      text,
    );
    const file = path.join(outDir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, rewritten);
  }
}

const requestedMonths = parseMonths(process.argv.slice(2));
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "haqdaar-old-sources-"));

try {
  compileEntries(tmpDir);
  const { STALE_AFTER_MONTHS, findOldSources, formatOldSourcesReport } = await import(
    pathToFileURL(path.join(tmpDir, "lib/oldSources.js")).href
  );
  const { SCHEMES } = await import(pathToFileURL(path.join(tmpDir, "lib/rules/index.js")).href);
  const today = new Date().toISOString().slice(0, 10);
  const maxMonths = requestedMonths ?? STALE_AFTER_MONTHS;
  const oldSources = findOldSources(SCHEMES, today, maxMonths);
  console.log(formatOldSourcesReport(oldSources, today, maxMonths));
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
