import { describe, it, expect } from "vitest";
import { AnswersSchema } from "@/lib/answers";
import { INDIAN_STATES } from "@/lib/states";

const valid = {
  ageYears: 67,
  monthlyHouseholdIncomeInr: 2000,
  landOwnedAcres: 0,
  rationCard: "antyodaya",
  maritalStatus: "widowed",
  hasDisability: false,
  disabilityPercent: null,
  alreadyReceivesGovernmentPension: false,
  stateCode: "KA",
};

describe("AnswersSchema", () => {
  it("accepts a complete, plausible answer set", () => {
    expect(AnswersSchema.parse(valid)).toEqual(valid);
  });

  it("rejects an impossible age", () => {
    expect(() => AnswersSchema.parse({ ...valid, ageYears: 200 })).toThrow();
    expect(() => AnswersSchema.parse({ ...valid, ageYears: -1 })).toThrow();
  });

  it("rejects negative income and negative land", () => {
    expect(() => AnswersSchema.parse({ ...valid, monthlyHouseholdIncomeInr: -5 })).toThrow();
    expect(() => AnswersSchema.parse({ ...valid, landOwnedAcres: -1 })).toThrow();
  });

  it("accepts a disability of up to 100% and no more", () => {
    const disabled = { ...valid, hasDisability: true };
    expect(AnswersSchema.safeParse({ ...disabled, disabilityPercent: 100 }).success).toBe(true);
    expect(AnswersSchema.safeParse({ ...disabled, disabilityPercent: 101 }).success).toBe(false);
  });

  it("rejects an unknown ration card category", () => {
    expect(() => AnswersSchema.parse({ ...valid, rationCard: "green" })).toThrow();
  });

  it("requires a disability percentage when disability is declared", () => {
    expect(() =>
      AnswersSchema.parse({ ...valid, hasDisability: true, disabilityPercent: null }),
    ).toThrow();
    expect(
      AnswersSchema.parse({ ...valid, hasDisability: true, disabilityPercent: 60 }).disabilityPercent,
    ).toBe(60);
  });

  it("accepts every state code and refuses unknown ones", () => {
    for (const s of INDIAN_STATES) {
      expect(AnswersSchema.shape.stateCode.safeParse(s.code).success).toBe(true);
    }
    expect(AnswersSchema.shape.stateCode.safeParse("ZZ").success).toBe(false);
    expect(AnswersSchema.shape.stateCode.safeParse("ka").success).toBe(false);
    expect(AnswersSchema.shape.stateCode.safeParse("TG").success).toBe(false);
  });
});
