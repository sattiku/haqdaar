import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { AnswersSchema, type Answers } from "@/lib/answers";
import { evaluate } from "@/lib/engine/evaluate";
import { SCHEMES } from "@/lib/rules";
import appPackage from "../../../package.json";
import rulesPackage from "../package.json";

/** Packs the package, installs it in an empty project and compares it with the app. */

const packageDir = path.resolve(import.meta.dirname, "..");
let project: string;
let packedFiles: string[];
let installed: typeof import("../index");

const run = (command: string, args: string[], cwd = project, env = process.env) =>
  execFileSync(command, args, { cwd, encoding: "utf8", env });

const npm = (args: string[], cwd = project) => {
  // npm exports ~/.npmrc settings as env vars (uppercased on Windows), and npm 11 rejects
  // npm_config_allow_scripts in project-scoped installs.
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.toLowerCase() === "npm_config_allow_scripts") delete env[key];
  }
  return run(process.execPath, [process.env.npm_execpath!, ...args], cwd, env);
};

beforeAll(async () => {
  project = fs.mkdtempSync(path.join(os.tmpdir(), "haqdaar-rules-"));
  npm(["pack", "--silent", "--pack-destination", project], packageDir);
  const tarball = `haqdaar-rules-${rulesPackage.version}.tgz`;
  packedFiles = run("tar", ["-tzf", tarball])
    .trim()
    .split(/\r?\n/)
    .map((f) => f.replace(/^package\//, ""));

  fs.writeFileSync(path.join(project, "package.json"), '{ "private": true, "type": "module" }');
  npm(["install", "--silent", "--no-audit", "--no-fund", `./${tarball}`]);
  const entry = path.join(project, "node_modules/haqdaar-rules/dist/index.js");
  installed = await import(/* @vite-ignore */ pathToFileURL(entry).href);
}, 120_000);

afterAll(() => {
  if (project) fs.rmSync(project, { recursive: true, force: true });
});

const base: Answers = {
  ageYears: 65,
  monthlyHouseholdIncomeInr: 4000,
  landOwnedAcres: 0,
  householdSize: 2,
  rationCard: "priority",
  maritalStatus: "widowed",
  hasDisability: false,
  disabilityPercent: null,
  alreadyReceivesGovernmentPension: false,
  stateCode: "KA",
};

/** All made up. */
const people: Record<string, Answers> = {
  "a 65-year-old widow": base,
  "a widow with no ration card": { ...base, rationCard: "none" },
  "a young farmer with a small holding": {
    ...base, ageYears: 30, maritalStatus: "married", landOwnedAcres: 2, householdSize: 5,
  },
  "a farmer with a large holding and a pension": {
    ...base, ageYears: 62, maritalStatus: "married", landOwnedAcres: 12, rationCard: "other",
    monthlyHouseholdIncomeInr: 30000, alreadyReceivesGovernmentPension: true,
  },
  "a disabled person": {
    ...base, ageYears: 25, maritalStatus: "single", hasDisability: true, disabilityPercent: 60,
    rationCard: "antyodaya",
  },
  "a single worker on a higher income": {
    ...base, ageYears: 35, maritalStatus: "single", rationCard: "none",
    monthlyHouseholdIncomeInr: 40000,
  },
};

/** A project that uses the package. Compiled to check the published types, never run. */
const consumer = `
import { AnswersSchema, SCHEMES, evaluate, schemesForState } from "haqdaar-rules";
import type { Answers, Criterion, Determination, Outcome, Scheme, Source } from "haqdaar-rules";

const answers: Answers = AnswersSchema.parse({});
const results: Determination[] = evaluate(answers, schemesForState(SCHEMES, answers.stateCode));
export const outcome: Outcome = results[0].outcome;
export const blocking: Criterion | null = results[0].blocking;
export const scheme: Scheme = SCHEMES[0];
export const source: Source = scheme.sources[0];

// These fail to compile if a type has quietly become "any".
// @ts-expect-error: age is a number
export const badAge: Answers["ageYears"] = "65";
// @ts-expect-error: not an outcome
export const badOutcome: Outcome = "approved";
// @ts-expect-error: not a field of a scheme
export const badField = scheme.notAField;
`;

// The rules contain functions, which are never equal across two copies, so compare as JSON.
const plain = (value: unknown) => JSON.parse(JSON.stringify(value));

describe("the installed haqdaar-rules package", () => {
  it("exports exactly what the README describes", () => {
    expect(Object.keys(installed).sort()).toEqual([
      "AnswersSchema", "SCHEMES", "evaluate", "schemesForState",
    ]);
  });

  it("carries the app's schemes, sources and dates unchanged", () => {
    expect(installed.SCHEMES).not.toBe(SCHEMES); // really the installed copy
    expect(plain(installed.SCHEMES)).toEqual(plain(SCHEMES));
  });

  it.each(Object.entries(people))("agrees with the app at every age for %s", (_name, person) => {
    for (let ageYears = 0; ageYears <= 120; ageYears++) {
      const answers = installed.AnswersSchema.parse({ ...person, ageYears });
      expect(plain(installed.evaluate(answers, installed.SCHEMES))).toEqual(
        plain(evaluate(AnswersSchema.parse({ ...person, ageYears }), SCHEMES)),
      );
    }
  });

  it("tells a 65-year-old widow about the old-age and widow pensions", () => {
    const results = installed.evaluate(people["a 65-year-old widow"], installed.SCHEMES);
    const outcome = (id: string) => results.find((r) => r.schemeId === id)?.outcome;
    expect(outcome("ignoaps")).toBe("qualifies");
    expect(outcome("ignwps")).toBe("qualifies");
    expect(outcome("igndps")).toBe("not_eligible");
  });

  it("rejects answers that are out of range or incomplete", () => {
    const { AnswersSchema: schema } = installed;
    expect(schema.safeParse({ ...base, ageYears: 121 }).success).toBe(false);
    expect(schema.safeParse({ ...base, hasDisability: true }).success).toBe(false);
  });

  it("runs the README example as written", () => {
    const readme = fs.readFileSync(path.join(packageDir, "README.md"), "utf8");
    const example = readme.match(/```js\r?\n([\s\S]*?)```/)?.[1];
    fs.writeFileSync(path.join(project, "example.js"), example ?? "");
    const output = run(process.execPath, ["example.js"]);
    expect(output).toContain("qualifies: Indira Gandhi National Widow Pension Scheme (IGNWPS)");
    expect(output).toMatch(/Source: https:\/\/\S+ \(checked \d{4}-\d{2}-\d{2}\)/);
  });

  it.each(["nodenext", "bundler"])("has types that compile with %s resolution", (resolution) => {
    const options = {
      strict: true, noEmit: true, target: "es2022", types: [],
      module: resolution === "nodenext" ? "nodenext" : "esnext", moduleResolution: resolution,
    };
    fs.writeFileSync(path.join(project, "consumer.ts"), consumer);
    fs.writeFileSync(
      path.join(project, "tsconfig.json"),
      JSON.stringify({ compilerOptions: options, files: ["consumer.ts"] }),
    );
    const tsc = createRequire(import.meta.url).resolve("typescript/bin/tsc");
    expect(spawnSync(process.execPath, [tsc], { cwd: project, encoding: "utf8" }).stdout).toBe("");
  });

  it("contains only compiled files, the README and the license", () => {
    const other = packedFiles.filter((f) => !/^dist\/[\w/]+\.(js|d\.ts)$/.test(f));
    expect(other.sort()).toEqual(["LICENSE", "README.md", "package.json"]);
  });

  it("asks for the same zod version as the app", () => {
    expect(rulesPackage.dependencies).toEqual({ zod: appPackage.dependencies.zod });
  });
});
