import type { Answers } from "@/lib/answers";

export type Outcome = "qualifies" | "near_miss" | "not_eligible";

export type Criterion = {
  id: string;
  /** Plain-language statement of the rule, English source of truth. */
  describe: string;
  test: (a: Answers) => boolean;
  /** True when a failing criterion could plausibly change for this person. */
  withinReach?: (a: Answers) => boolean;
  /**
   * For a rule about something the app does not ask, such as a person's own income: what to check
   * when `test` fails. The person may meet the rule, so the card must not say that they do not.
   */
  cannotTell?: string;
};

import type { StateCode } from "@/lib/states";

export type Source = { url: string; checkedOn: string };

export type Scheme = {
  id: string;
  name: string;
  authority: "central" | "state";
  /** For a state scheme, always the code of its state from `lib/states.ts`. Never set on a central one. */
  stateCode?: StateCode;
  benefit: string;
  /**
   * A short figure for a badge — "₹300 a month", "₹5 lakh a year". Display only: it is a
   * compression of `benefit`, never a separate claim, and every value in it must already
   * appear in `benefit`. A test enforces that, so the badge cannot drift from the sentence
   * it summarises.
   */
  benefitHeadline: string;
  documents: string[];
  office: string;
  commonRejections: string[];
  criteria: Criterion[];
  sources: Source[];
  /** True when states commonly add to this benefit by a varying amount. */
  stateTopUpPossible: boolean;
};

export type Determination = {
  schemeId: string;
  outcome: Outcome;
  failed: string[];
  blocking: Criterion | null;
};
