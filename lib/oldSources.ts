import type { Scheme } from "@/lib/rules/types";

export const STALE_AFTER_MONTHS = 6;

export interface OldSource {
  schemeId: string;
  url: string;
  checkedOn: string;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function assertRealIsoDate(value: string): [number, number, number] {
  if (!ISO_DATE.test(value)) {
    throw new Error(`Expected a valid ISO date (YYYY-MM-DD), got "${value}".`);
  }
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new Error(`Expected a valid ISO date (YYYY-MM-DD), got "${value}".`);
  }
  return [year, month, day];
}

/**
 * Returns the YYYY-MM-DD date `months` calendar months before `today`, clamping
 * month-end days (for example, 31 August minus 6 months is 28 or 29 February).
 */
export function cutoffDate(today: string, months: number = STALE_AFTER_MONTHS): string {
  const [year, month, day] = assertRealIsoDate(today);
  if (!Number.isInteger(months) || months <= 0) {
    throw new Error(`Expected a positive whole number of months, got "${months}".`);
  }
  const totalMonths = year * 12 + (month - 1) - months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = totalMonths - targetYear * 12;
  const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const targetDay = Math.min(day, daysInTargetMonth);
  return `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}-${String(targetDay).padStart(2, "0")}`;
}

/**
 * Lists every official source whose `checkedOn` date is strictly older than `maxMonths`
 * calendar months before `today`, sorted oldest first.
 */
export function findOldSources(
  schemes: readonly Pick<Scheme, "id" | "sources">[],
  today: string,
  maxMonths: number = STALE_AFTER_MONTHS,
): OldSource[] {
  const cutoff = cutoffDate(today, maxMonths);
  const old: OldSource[] = [];

  for (const scheme of schemes) {
    for (const source of scheme.sources) {
      if (source.checkedOn < cutoff) {
        old.push({
          schemeId: scheme.id,
          url: source.url,
          checkedOn: source.checkedOn,
        });
      }
    }
  }

  return old.sort(
    (a, b) =>
      a.checkedOn.localeCompare(b.checkedOn) ||
      a.schemeId.localeCompare(b.schemeId) ||
      a.url.localeCompare(b.url),
  );
}

/** Formats a warning-only summary of old official sources for maintainers. */
export function formatOldSourcesReport(
  oldSources: readonly OldSource[],
  today: string,
  maxMonths: number = STALE_AFTER_MONTHS,
): string {
  const cutoff = cutoffDate(today, maxMonths);
  const unit = maxMonths === 1 ? "month" : "months";
  if (oldSources.length === 0) {
    return `All official sources were checked within the last ${maxMonths} ${unit} (since ${cutoff}).`;
  }
  const header = `${oldSources.length} official source(s) checked before ${cutoff} (older than ${maxMonths} ${unit}):`;
  const lines = oldSources.map((s) => `${s.checkedOn}  ${s.schemeId}  ${s.url}`);
  return [header, ...lines].join("\n");
}
