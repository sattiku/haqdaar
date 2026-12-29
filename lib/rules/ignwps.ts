import type { Scheme } from "@/lib/rules/types";

/**
 * Source of every value in this file: see `sources` below and docs/research/ignwps.md.
 *
 * Age and amount: the Press Information Bureau backgrounder on the National Social
 * Assistance Programme (November 2025, PRID 2187327) gives ₹300 a month to widows aged
 * 40 to 79 and ₹500 a month from 80, for families below the poverty line. The support rises
 * at 80 rather than stopping, so there is a lower age limit and no upper one. The
 * Maharashtra page cited below gives the same 40–79 band.
 *
 * Correction, 2026-12-26: this file used to encode 40–59, taken from the text of the
 * nsap.dord.gov.in home page in August 2026. That turned away every widow aged 60 or over,
 * against the PIB text above. A 2009 West Bengal order giving 40–64 is also superseded; it
 * is still cited for the documents and the remarriage procedure.
 *
 * On 14 October 2026 the Cabinet renamed the scheme "Pradhan Mantri Vidhawa Pension Yojana"
 * and kept its rules unchanged (DD News, cited below).
 *
 * At 80 — the amount is settled, the scheme it is paid under is not. The October 2014 NSAP
 * guidelines say only that the beneficiary "will get Rs.500/- per month" after 80. MyGov's
 * NSAP page and a CAG audit report say people are shifted to IGNOAPS at 80. So nobody is
 * turned away here for being over 80, and `commonRejections` tells them to ask.
 *
 * On `commonRejections`: no government page publishes a list of why IGNWPS applications are
 * turned away. The reasons below are DERIVED from rows that were verified — the required
 * documents, the BPL condition and the remarriage clause. They are written as things to
 * check and ask about, and must not be read, or presented, as an official enumeration.
 *
 * Women only: the sources speak of widows and of the husband's death certificate. The
 * questionnaire does not ask whether someone is a man or a woman, so a man whose wife has died
 * also passes the `widowed` rule. That is why `benefit` says who the pension is for first.
 *
 * Criteria omitted for lack of an official source:
 * - No "already receives another pension" exclusion — claimed on aggregator
 *   sites only, not traceable to a government page.
 * - No numeric income ceiling — the condition is BPL-list membership, not a
 *   rupee figure.
 */
const scheme: Scheme = {
  id: "ignwps",
  name: "Indira Gandhi National Widow Pension Scheme (IGNWPS)",
  authority: "central",
  benefitHeadline: "₹300–₹500 a month",
  benefit:
    "This pension is only for women whose husband has died. " +
    "₹300 a month from age 40 up to 79, rising to ₹500 a month from age 80. " +
    "Many states add a top-up on top of this amount — ask your local office what your state pays.",
  documents: [
    "Husband's death registration certificate",
    "BPL certificate or proof that your household is on the BPL list",
    "Bank or post office account passbook",
    "If your age is in question: birth certificate, school-leaving certificate, or a certificate from your Gram Panchayat",
  ],
  office:
    "Apply through your local self-government body — Gram Panchayat, Municipality, or Corporation office. The exact front-line office (e.g. Collector's Office, Tehsildar's Office) varies by state.",
  commonRejections: [
    "Missing the husband's death registration certificate.",
    "Your household is not on the BPL list — this is checked against the official list, not against your ration card alone.",
    "Remarriage ends the pension; the Gram Panchayat looks into a reported remarriage and gives you a hearing before deciding.",
    "If you are 60 or older you may also meet the rules for the old-age pension (IGNOAPS), and some states, such as Tamil Nadu, tell you to apply for that one instead — ask the office which one to apply for.",
    "The office may use the new name, Pradhan Mantri Vidhawa Pension Yojana. It is the same pension.",
    "If you are 80 or older, ask the office which pension applies to you — this one or the old-age pension (IGNOAPS). Some official pages say people move to the old-age pension at 80.",
  ],
  stateTopUpPossible: true,
  sources: [
    {
      url: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2187327",
      checkedOn: "2026-12-26",
    },
    {
      url: "https://ddnews.gov.in/en/cabinet-approves-rs-53428-crore-social-assistance-programme-expands-disability-pension-eligibility/",
      checkedOn: "2026-12-26",
    },
    {
      url: "https://prd.wb.gov.in/services/resources/Notification/05100010.pdf",
      checkedOn: "2026-08-19",
    },
    {
      url: "https://khargone.nic.in/en/scheme/indira-gandhi-national-widow-pension-scheme/",
      checkedOn: "2026-12-29",
    },
    {
      url: "https://sjsa.maharashtra.gov.in/en/scheme/indira-gandhi-national-widow-pension-scheme/",
      checkedOn: "2026-08-19",
    },
    { url: "https://lsgkerala.gov.in/en/welfarepension/wp", checkedOn: "2026-08-19" },
    { url: "https://chennai.nic.in/oap-eligibility/", checkedOn: "2026-12-26" },
    {
      url: "https://cag.gov.in/uploads/download_audit_report/2023/9-Chapter-5-065841f5b984d23.19476782.pdf",
      checkedOn: "2026-12-26",
    },
  ],
  criteria: [
    {
      id: "bpl",
      describe: "Your household is on the BPL (Below Poverty Line) list",
      test: (a) => a.rationCard === "antyodaya" || a.rationCard === "priority",
      withinReach: () => true,
    },
    {
      id: "widowed",
      describe: "You are widowed",
      test: (a) => a.maritalStatus === "widowed",
    },
    {
      id: "age40",
      describe: "You are 40 years old or above",
      test: (a) => a.ageYears >= 40,
      withinReach: (a) => a.ageYears >= 37,
    },
  ],
};

export default scheme;
