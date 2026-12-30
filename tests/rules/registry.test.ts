import { describe, it, expect } from "vitest";
import { SCHEMES } from "@/lib/rules";
import { INDIAN_STATES } from "@/lib/states";
import type { Answers } from "@/lib/answers";

/** Every answer set to the most permissive value, so an age sweep isolates the age test. */
const AGE_SWEEP_BASE: Answers = {
  ageYears: 0,
  monthlyHouseholdIncomeInr: 0,
  landOwnedAcres: 1,
  rationCard: "antyodaya",
  maritalStatus: "widowed",
  hasDisability: true,
  disabilityPercent: 80,
  alreadyReceivesGovernmentPension: false,
  stateCode: "KA",
};

const AGES = Array.from({ length: 121 }, (_, i) => i);

describe("scheme registry", () => {
  it("has no duplicate scheme ids", () => {
    const ids = SCHEMES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has no duplicate criterion ids within a scheme", () => {
    for (const s of SCHEMES) {
      const ids = s.criteria.map((c) => c.id);
      expect(new Set(ids).size, `duplicate criterion in ${s.id}`).toBe(ids.length);
    }
  });

  it("gives every scheme at least one criterion and one source", () => {
    for (const s of SCHEMES) {
      expect(s.criteria.length, `${s.id} has no criteria`).toBeGreaterThan(0);
      expect(s.sources.length, `${s.id} has no source`).toBeGreaterThan(0);
    }
  });

  it("links every scheme only to official websites", () => {
    // Check the website itself, not the whole address: a link such as
    // https://pmkisan.gov.in.example.com/faq or https://example.com/?from=nsap.nic.in
    // only looks official. PFRDA is included because it officially runs Atal Pension Yojana.
    const official = /(^|\.)((gov|nic)\.in|pfrda\.org\.in)$/;
    for (const s of SCHEMES) {
      for (const { url } of s.sources) {
        let parsed: URL;
        try {
          parsed = new URL(url);
        } catch {
          expect.fail(`${s.id}: ${url} is not a valid URL`);
        }
        expect(parsed.protocol, `${s.id}: ${url} is not https`).toBe("https:");
        expect(
          official.test(parsed.hostname),
          `${s.id}: ${url} is not an official website`,
        ).toBe(true);
      }
    }
  });

  it("gives every state scheme a known state code, and no central scheme one", () => {
    const codes = INDIAN_STATES.map((s) => s.code);
    for (const s of SCHEMES) {
      if (s.authority === "state") expect(codes, s.id).toContain(s.stateCode);
      else expect(s.stateCode, s.id).toBeUndefined();
    }
  });

  it("gives every criterion a non-empty plain-language description", () => {
    for (const s of SCHEMES) {
      for (const c of s.criteria) {
        expect(c.describe.trim().length, `${s.id}/${c.id}`).toBeGreaterThan(10);
      }
    }
  });

  it("never leaves an age band open above its own upper bound in a within-reach guard", () => {
    // The class of bug this locks: a criterion bounded on BOTH sides (e.g. "40 to 59")
    // paired with a one-sided reach band (`ageYears >= 37`), which quietly tells everyone
    // past the upper bound that they are "close to" something they can never return to.
    // If a criterion's `test` is bounded above on age, its `withinReach` must be too.
    for (const s of SCHEMES) {
      for (const c of s.criteria) {
        const passes = AGES.filter((age) => c.test({ ...AGE_SWEEP_BASE, ageYears: age }));
        if (passes.length === 0) continue;
        const highestPass = passes[passes.length - 1];
        const boundedAbove = highestPass < AGES[AGES.length - 1];
        const withinReach = c.withinReach;
        if (!boundedAbove || !withinReach) continue;

        const reachAbove = AGES.filter(
          (age) => age > highestPass && withinReach({ ...AGE_SWEEP_BASE, ageYears: age }),
        );
        expect(
          reachAbove.length,
          `${s.id}/${c.id} passes up to age ${highestPass} but its reach band still ` +
            `admits ages ${reachAbove[0]}..${reachAbove[reachAbove.length - 1]}`,
        ).toBe(0);
      }
    }
  });

  it("dates every source no earlier than the project start", () => {
    for (const s of SCHEMES) {
      for (const src of s.sources) {
        expect(src.checkedOn >= "2026-08-01", `${s.id} source is stale`).toBe(true);
      }
    }
  });

  it("dates every source on a real day that is not in the future", () => {
    // One extra day: it is already tomorrow in India when it is still today elsewhere.
    const latest = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    for (const s of SCHEMES) {
      for (const { checkedOn } of s.sources) {
        // An impossible day is either no date at all or moves to the next month.
        const day = new Date(`${checkedOn}T00:00:00Z`);
        const real = !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === checkedOn;
        expect(real, `${s.id}: ${checkedOn} is not a real day`).toBe(true);
        expect(checkedOn <= latest, `${s.id}: ${checkedOn} is in the future`).toBe(true);
      }
    }
  });
});

describe("benefit headline", () => {
  it("exists for every scheme", () => {
    for (const s of SCHEMES) {
      expect(s.benefitHeadline.trim().length, `${s.id} has no headline`).toBeGreaterThan(0);
    }
  });

  it("never states a figure the benefit sentence does not contain", () => {
    // The badge is a compression of `benefit`, never a separate claim. Any number in it
    // must already appear in the sentence it summarises, so the two cannot drift.
    const numbers = (text: string) => text.match(/\d[\d,]*/g) ?? [];
    for (const s of SCHEMES) {
      for (const figure of numbers(s.benefitHeadline)) {
        expect(
          numbers(s.benefit),
          `${s.id}: headline says ${figure}, benefit text does not`,
        ).toContain(figure);
      }
    }
  });
});
