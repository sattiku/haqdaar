import { describe, it, expect } from "vitest";
import scheme from "@/lib/rules/nfsa";
import { evaluate } from "@/lib/engine/evaluate";
import type { Answers } from "@/lib/answers";

const base: Answers = {
  ageYears: 70,
  monthlyHouseholdIncomeInr: 1000,
  landOwnedAcres: 0,
  rationCard: "antyodaya",
  maritalStatus: "widowed",
  hasDisability: false,
  disabilityPercent: null,
  alreadyReceivesGovernmentPension: false,
  stateCode: "KA",
};

describe("nfsa", () => {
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

  it("qualifies someone who holds an Antyodaya card", () => {
    const [d] = evaluate(base, [scheme]);
    expect(d.outcome).toBe("qualifies");
  });

  it("also qualifies someone who holds a Priority Household card", () => {
    const [d] = evaluate({ ...base, rationCard: "priority" }, [scheme]);
    expect(d.outcome).toBe("qualifies");
  });

  it("is a near miss, never not-eligible, for someone with no ration card", () => {
    const [d] = evaluate({ ...base, rationCard: "none" }, [scheme]);
    expect(d.failed).toContain("hasNfsaCard");
    expect(d.outcome).toBe("near_miss");
  });

  it("is a near miss, never a match, for someone with another kind of ration card", () => {
    const [d] = evaluate({ ...base, rationCard: "other" }, [scheme]);
    expect(d.failed).toEqual(["hasNfsaCard"]);
    expect(d.outcome).toBe("near_miss");
  });

  it("does not name Maharashtra in the card text and cites the central PIB source", () => {
    expect(scheme.benefit).not.toContain("Maharashtra");
    expect(scheme.benefit).toContain("35 kg");
    expect(scheme.benefit).toContain("5 kg");
    expect(scheme.benefit).toContain("January 2024 through December 2028");
    expect(
      scheme.sources.some(
        (s) => s.url === "https://www.pib.gov.in/PressReleasePage.aspx?PRID=1980686",
      ),
    ).toBe(true);
  });
});
