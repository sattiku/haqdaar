import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Home from "@/app/(home)/page";
import type { Answers } from "@/lib/answers";
import { resultsFor } from "@/lib/explain/results";
import { schemesForState } from "@/lib/rules/forState";
import type { Scheme } from "@/lib/rules/types";
import type { StateCode } from "@/lib/states";

/** All made up. The app sees these in place of the real registry. */
const { central, delhi, kerala } = vi.hoisted(() => {
  const central: Scheme = {
    id: "central", name: "Central pension", authority: "central", benefit: "₹1 a month",
    benefitHeadline: "₹1 a month", documents: [], office: "Office", commonRejections: [],
    criteria: [], sources: [], stateTopUpPossible: false,
  };
  const state = (id: string, name: string, stateCode: StateCode): Scheme => ({
    ...central, id, name, authority: "state", stateCode,
  });
  return {
    central,
    delhi: state("delhi", "Pension one", "DL"),
    kerala: state("kerala", "Pension two", "KL"),
  };
});

vi.mock("@/lib/rules", () => ({ SCHEMES: [delhi, central, kerala] }));

const answers: Answers = {
  ageYears: 65, monthlyHouseholdIncomeInr: 0, landOwnedAcres: 0,
  rationCard: "none", maritalStatus: "single", hasDisability: false, disabilityPercent: null,
  alreadyReceivesGovernmentPension: false, stateCode: "DL",
};

describe("schemesForState", () => {
  it("keeps a scheme of the same state, and the original order", () => {
    expect(schemesForState([delhi, central], "DL")).toEqual([delhi, central]);
  });

  it("leaves out a scheme of a different state", () => {
    expect(schemesForState([delhi, kerala], "KL")).toEqual([kerala]);
  });

  it("keeps a central scheme for every state", () => {
    expect(schemesForState([central], "DL")).toEqual([central]);
    expect(schemesForState([central], "KL")).toEqual([central]);
  });

  it("shows a state scheme with no code to nobody", () => {
    expect(schemesForState([{ ...delhi, stateCode: undefined }], "DL")).toEqual([]);
  });
});

describe("state schemes in the app", () => {
  it.each([
    ["DL", ["delhi", "central"]],
    ["KL", ["central", "kerala"]],
    ["KA", ["central"]],
  ])("gives a person in %s the results for %j", async (stateCode, ids) => {
    const results = await resultsFor({ ...answers, stateCode: stateCode as StateCode }, "en-IN");
    expect(results.map((r) => r.schemeId)).toEqual(ids);
  });

  it("names the state beside each state scheme on the home page, and only there", () => {
    render(<Home />);
    const card = (name: string) => screen.getByText(name).closest("li")!.textContent;
    expect(card("Pension one")).toBe("₹1 a monthPension oneDelhi");
    expect(card("Pension two")).toBe("₹1 a monthPension twoKerala");
    expect(card("Central pension")).toBe("₹1 a monthCentral pension");
  });
});
