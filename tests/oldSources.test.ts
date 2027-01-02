import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, it, expect } from "vitest";
import type { Scheme } from "@/lib/rules/types";
import {
  STALE_AFTER_MONTHS,
  cutoffDate,
  findOldSources,
  formatOldSourcesReport,
} from "@/lib/oldSources";

function makeScheme(id: string, sources: { url: string; checkedOn: string }[]): Scheme {
  return {
    id,
    name: id.toUpperCase(),
    authority: "central",
    benefit: "Test benefit",
    benefitHeadline: "Test",
    documents: [],
    office: "Test office",
    commonRejections: [],
    criteria: [],
    sources,
    stateTopUpPossible: false,
  };
}

describe("old source detection", () => {
  it("defaults to six months", () => {
    expect(STALE_AFTER_MONTHS).toBe(6);
  });

  it("clamps month-end dates when computing the cutoff", () => {
    expect(cutoffDate("2027-02-20", 6)).toBe("2026-08-20");
    expect(cutoffDate("2027-08-31", 6)).toBe("2027-02-28");
    expect(cutoffDate("2028-08-31", 6)).toBe("2028-02-29");
    expect(cutoffDate("2026-12-31", 6)).toBe("2026-06-30");
  });

  it("returns no entries when every source is checked on or after the cutoff", () => {
    const schemes = [
      makeScheme("a", [
        { url: "https://a.gov.in/exact", checkedOn: "2026-08-20" },
        { url: "https://a.gov.in/new", checkedOn: "2026-12-01" },
      ]),
    ];
    expect(findOldSources(schemes, "2027-02-20")).toEqual([]);
  });

  it("returns only sources older than the cutoff, oldest first", () => {
    const schemes = [
      makeScheme("pmjay", [
        { url: "https://pmjay.gov.in/recent", checkedOn: "2026-08-20" },
        { url: "https://pmjay.gov.in/old", checkedOn: "2026-08-19" },
      ]),
      makeScheme("ignoaps", [
        { url: "https://ignoaps.gov.in/b", checkedOn: "2026-08-01" },
        { url: "https://ignoaps.gov.in/a", checkedOn: "2026-08-01" },
      ]),
      makeScheme("apy", [{ url: "https://pfrda.org.in/oldest", checkedOn: "2026-01-15" }]),
    ];

    expect(findOldSources(schemes, "2027-02-20")).toEqual([
      { schemeId: "apy", url: "https://pfrda.org.in/oldest", checkedOn: "2026-01-15" },
      { schemeId: "ignoaps", url: "https://ignoaps.gov.in/a", checkedOn: "2026-08-01" },
      { schemeId: "ignoaps", url: "https://ignoaps.gov.in/b", checkedOn: "2026-08-01" },
      { schemeId: "pmjay", url: "https://pmjay.gov.in/old", checkedOn: "2026-08-19" },
    ]);
  });

  it("respects a custom month threshold", () => {
    const schemes = [
      makeScheme("s", [
        { url: "https://s.gov.in/4m", checkedOn: "2026-08-19" },
        { url: "https://s.gov.in/2m", checkedOn: "2026-10-19" },
      ]),
    ];

    expect(findOldSources(schemes, "2026-12-20", 3)).toEqual([
      { schemeId: "s", url: "https://s.gov.in/4m", checkedOn: "2026-08-19" },
    ]);
  });

  it("rejects invalid dates and month thresholds", () => {
    expect(() => cutoffDate("2026-02-30", 6)).toThrow(/valid ISO date/);
    expect(() => cutoffDate("2026-12-31", 0)).toThrow(/positive whole number/);
    expect(() => cutoffDate("2026-12-31", 1.5)).toThrow(/positive whole number/);
  });

  it("formats a clear message whether old sources exist or not", () => {
    expect(formatOldSourcesReport([], "2026-12-31", 6)).toBe(
      "All official sources were checked within the last 6 months (since 2026-06-30).",
    );

    const report = formatOldSourcesReport(
      [
        { schemeId: "apy", url: "https://pfrda.org.in/apy", checkedOn: "2026-01-15" },
        { schemeId: "pmjay", url: "https://pmjay.gov.in/", checkedOn: "2026-06-01" },
      ],
      "2026-12-31",
      6,
    );
    expect(formatOldSourcesReport([], "2026-12-31", 1)).toBe(
      "All official sources were checked within the last 1 month (since 2026-11-30).",
    );
    expect(report).toContain("2 official source(s) checked before 2026-06-30");
    expect(report).toContain("2026-01-15  apy  https://pfrda.org.in/apy");
    expect(report).toContain("2026-06-01  pmjay  https://pmjay.gov.in/");
  });
});

describe("old-sources CLI", () => {
  const scriptPath = path.resolve(import.meta.dirname, "..", "scripts/old-sources.mjs");

  it.each([
    [["--months=3"]],
    [["--month", "1"]],
    [["3"]],
    [["--months"]],
    [["--months", "0"]],
    [["--months", "0000"]],
    [["--months", "1.5"]],
    [["--months", "-3"]],
    [["--months", "12400"]],
    [["--months", "3", "extra"]],
  ])("exits 2 with usage for invalid arguments %j", (args) => {
    const result = spawnSync(process.execPath, [scriptPath, ...args], {
      encoding: "utf8",
    });
    expect(result.status).toBe(2);
    expect(result.stderr.trim()).toBe(
      "Usage: npm run sources:old -- [--months <1-9999>]",
    );
  });
});
