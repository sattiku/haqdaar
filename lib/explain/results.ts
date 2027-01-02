import { loadSchemeText, localizeScheme, translationNote } from "@/content/schemes";
import type { Answers } from "@/lib/answers";
import { evaluate } from "@/lib/engine/evaluate";
import { explanationFor } from "@/lib/explain/explanation";
import type { SchemeResult } from "@/lib/resultsStore";
import { SCHEMES } from "@/lib/rules";
import { schemesForState } from "@/lib/rules/forState";

/** The questions page gets it from here, so that zod arrives with the rules. */
export { AnswersSchema } from "@/lib/answers";

const ORDER = { qualifies: 0, near_miss: 1, not_eligible: 2 } as const;

/**
 * One result for each central scheme and each scheme of the person's own state, the ones they
 * appear to qualify for first.
 *
 * This runs on the person's own device. The only thing it may fetch is the translation file for
 * `langCode`, so no answer is ever sent anywhere.
 */
export async function resultsFor(answers: Answers, langCode: string): Promise<SchemeResult[]> {
  const text = await loadSchemeText(langCode);

  const schemes = schemesForState(SCHEMES, answers.stateCode);

  const results = evaluate(answers, schemes).map((determination): SchemeResult => {
    const scheme = schemes.find((s) => s.id === determination.schemeId)!;
    return {
      schemeId: scheme.id,
      outcome: determination.outcome,
      explanation: explanationFor({ scheme, determination, text }),
      sources: scheme.sources,
      stateTopUpPossible: scheme.stateTopUpPossible,
      translationNote: translationNote(langCode, text),
      // Every failed criterion's own words, not just `determination.blocking` (which is only
      // the first of them). This is what lets the card tell a near-miss person the whole
      // reason they are a near miss instead of one arbitrary part of it. Rules that the app
      // cannot judge are left out: for a near miss, `nextStep` says what to check.
      failedCriteria: localizeScheme(scheme, text)
        .criteria.filter((c) => determination.failed.includes(c.id) && !c.cannotTell)
        .map((c) => c.describe),
    };
  });

  return results.sort((a, b) => ORDER[a.outcome] - ORDER[b.outcome]);
}
