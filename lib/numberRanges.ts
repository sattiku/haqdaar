/**
 * The questions with a highest allowed number. The error message names both ends.
 *
 * Kept apart from `answers.ts` so that the questions page can use the limits without loading zod.
 */
export const NUMBER_RANGES = {
  ageYears: { min: 0, max: 120 },
  disabilityPercent: { min: 0, max: 100 },
} as const;
