import type { Scheme } from "@/lib/rules/types";

/**
 * Source of every value in this file: see `sources` below.
 *
 * Criteria omitted for lack of an official source:
 * - No national inclusion/eligibility criterion. NFSA Act Section 10 leaves
 *   identification of Antyodaya (AAY) and Priority (PHH) households to each
 *   state government's own guidelines — there is no single national rule to
 *   assert. The one criterion here reflects the ration-card category the
 *   person already holds, not a prediction of who a state would enrol.
 * - No documents list specific to one state; documents genuinely vary by
 *   state, so the list below is illustrative (drawn from two state
 *   examples), not a national checklist.
 */
const scheme: Scheme = {
  id: "nfsa",
  name: "National Food Security Act (NFSA) ration entitlement",
  authority: "central",
  benefitHeadline: "5 kg a person or 35 kg a family, a month",
  benefit:
    "If you hold an Antyodaya (AAY) card, your household gets 35 kg of foodgrain a month. " +
    "If you hold a Priority Household (PHH) card, you get 5 kg of foodgrain per person a month. " +
    "Foodgrain is currently free of cost — this " +
    "runs January 2024 through December 2028 under a central government notification.",
  documents: [
    "Aadhaar card for all household members",
    "Address proof",
    "Passport-size photo of the head of family",
    "Documents required vary by state — check with your state Food, Civil Supplies and Consumer Affairs Department",
  ],
  office:
    "Your state's Food, Civil Supplies and Consumer Affairs Department — usually the district or sub-division ration office, or your state's e-District portal.",
  commonRejections: [
    "Biometric or e-KYC verification failure at the ration shop — by rule you should not be denied grain for this; ask for physical verification instead.",
    "The Aadhaar number linked to your ration card does not match your ration card details, or is not yet seeded.",
    "Your state sets who qualifies for an Antyodaya or Priority card — if you don't hold one, ask your state Food & Civil Supplies Department how their list works.",
  ],
  stateTopUpPossible: true,
  sources: [
    { url: "https://dfpd.gov.in/WriteReadData/Other/nfsa_1.pdf", checkedOn: "2026-08-19" },
    {
      url: "https://dfpd.gov.in/WriteReadData/CircularManagement/8e4e0815-9251-40b9-a72e-22ba172aaa84_100%20e-KYC%20and%20Adhaar%20Validation%20Advisory_compressed.pdf",
      checkedOn: "2026-08-19",
    },
    { url: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=1980686", checkedOn: "2026-12-29" },
    { url: "https://mahafood.gov.in/en/national-food-security-act-2013/", checkedOn: "2026-08-19" },
    {
      url: "https://fcsca.assam.gov.in/information-services/detail/how-to-apply-for-ration-cards",
      checkedOn: "2026-08-19",
    },
    { url: "https://fsd.delhi.gov.in/des/ration-card", checkedOn: "2026-08-19" },
  ],
  criteria: [
    {
      id: "hasNfsaCard",
      describe: "You hold an Antyodaya (AAY) or Priority Household (PHH) ration card",
      test: (a) => a.rationCard === "antyodaya" || a.rationCard === "priority",
      withinReach: () => true,
    },
  ],
};

export default scheme;
