import { describe, it, expect } from "vitest";
import scheme from "@/lib/rules/ignwps";
import { evaluate } from "@/lib/engine/evaluate";
import type { Answers } from "@/lib/answers";

const base: Answers = {
  ageYears: 45,
  monthlyHouseholdIncomeInr: 1000,
  landOwnedAcres: 0,
  rationCard: "antyodaya",
  maritalStatus: "widowed",
  hasDisability: false,
  disabilityPercent: null,
  alreadyReceivesGovernmentPension: false,
  stateCode: "KA",
};

describe("ignwps", () => {
  it("cites at least one official source with a check date", () => {
    expect(scheme.sources.length).toBeGreaterThan(0);
    for (const s of scheme.sources) {
      expect(s.url).toMatch(/^https:\/\/[^ ]+\.(gov|nic)\.in/);
      expect(s.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("lists documents, an office, and at least one known rejection reason", () => {
    expect(scheme.documents.length).toBeGreaterThan(0);
    expect(scheme.office.length).toBeGreaterThan(0);
    expect(scheme.commonRejections.length).toBeGreaterThan(0);
  });

  it("lists the BPL paper in the documents checklist", () => {
    expect(scheme.documents).toContain(
      "BPL certificate or proof that your household is on the BPL list",
    );
  });

  it("qualifies someone who clearly meets every criterion", () => {
    const [d] = evaluate(base, [scheme]);
    expect(d.outcome).toBe("qualifies");
  });

  it("fails at the lower age boundary (39 is below 40)", () => {
    const [d] = evaluate({ ...base, ageYears: 39 }, [scheme]);
    expect(d.failed).toContain("age40");
  });

  it("passes exactly at the lower age threshold (40)", () => {
    const [d] = evaluate({ ...base, ageYears: 40 }, [scheme]);
    expect(d.failed).not.toContain("age40");
  });

  it.each([59, 60, 67, 79, 80, 95])("has no upper age limit — a widow aged %i qualifies", (ageYears) => {
    const [d] = evaluate({ ...base, ageYears }, [scheme]);
    expect(d.outcome).toBe("qualifies");
  });

  it("tells people aged 80 or over to ask which pension applies", () => {
    expect(scheme.commonRejections.some((r) => /80 or older.*ask.*which pension applies/.test(r))).toBe(true);
  });

  it("states both amounts, since the pension rises at 80", () => {
    expect(scheme.benefit).toMatch(/₹300 .*79.*₹500 .*80/);
  });

  it("says first that it is only for women, since the questions do not ask", () => {
    expect(scheme.benefit).toMatch(/^This pension is only for women whose husband has died\. /);
  });

  it("is a near miss at the bottom of the within-reach band (37)", () => {
    const [d] = evaluate({ ...base, ageYears: 37 }, [scheme]);
    expect(d.outcome).toBe("near_miss");
  });

  it("is not eligible just below the within-reach band (36)", () => {
    const [d] = evaluate({ ...base, ageYears: 36 }, [scheme]);
    expect(d.outcome).toBe("not_eligible");
  });

  it("is a near miss, never not-eligible, for someone with no ration card", () => {
    const [d] = evaluate({ ...base, rationCard: "none" }, [scheme]);
    expect(d.failed).toContain("bpl");
    expect(d.outcome).toBe("near_miss");
  });

  it("is a near miss, never a match, for someone with another kind of ration card", () => {
    const [d] = evaluate({ ...base, rationCard: "other" }, [scheme]);
    expect(d.failed).toEqual(["bpl"]);
    expect(d.outcome).toBe("near_miss");
  });

  it.each(["single", "married"] as const)("is not eligible for someone who is %s", (maritalStatus) => {
    const [d] = evaluate({ ...base, maritalStatus }, [scheme]);
    expect(d.failed).toEqual(["widowed"]);
    expect(d.outcome).toBe("not_eligible");
  });
});
