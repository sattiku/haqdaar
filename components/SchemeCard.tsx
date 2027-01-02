import {
  Square,
  MapPin,
  AlertTriangle,
  ListChecks,
  ArrowRightCircle,
  Plus,
  ExternalLink,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { t } from "@/content/i18n";
import { SCHEME_TRANSLATIONS } from "@/content/schemes";
import { formatCheckedOn } from "@/lib/formatDate";
import { isolateNumbers } from "@/lib/isolateNumbers";
import { getLanguage } from "@/lib/languages";
import type { SchemeResult } from "@/lib/resultsStore";

type SchemeCardProps = {
  result: SchemeResult;
  langCode: string;
};

/**
 * The tint on a card's header band. Colour never carries the meaning on its own — every
 * card sits directly beneath a heading stating the outcome in words, in the person's
 * language. This is reinforcement for someone scanning, not the signal itself.
 */
const OUTCOME_STYLE: Record<string, { band: string; rail: string }> = {
  qualifies: { band: "bg-granted-soft", rail: "bg-granted-rail" },
  near_miss: { band: "bg-pending-soft", rail: "bg-pending-rail" },
  not_eligible: { band: "bg-neutral-soft", rail: "bg-border-strong" },
};

/**
 * One section of a card: an icon, a label, and its content.
 *
 * Before this the card was six headings and six paragraphs at the same size and weight,
 * which on a phone reads as one undifferentiated column — a person looking only for "which
 * office" had to read the whole card to find it. The icon and the hairline give each
 * section an edge to scan to, without shrinking any of the text: the content stays at the
 * large size this audience needs.
 */
function Section({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
}) {
  return (
    <section className="border-t border-border pt-5">
      <h4 className="mb-3 flex items-center gap-2.5 text-lg font-bold text-text-muted">
        <Icon aria-hidden="true" className="size-[1.25rem] shrink-0 text-text-faint" strokeWidth={2} />
        {label}
      </h4>
      {children}
    </section>
  );
}

/**
 * Known toll-free/helpline numbers from the rule files (`pmjay`, `pmsym`). Matching an
 * explicit list avoids turning amounts, ages, years or longer numbers into phone links.
 */
const HELPLINE_PATTERN = /(?<![\d₹])(14555|1800 2676 888)(?!\d)/g;

const HELPLINE_LINK_CLASS =
  "inline-flex min-h-11 items-center whitespace-nowrap font-semibold text-accent underline underline-offset-4 hover:text-accent-hover";

function linkHelplines(text: string, rtl: boolean): ReactNode {
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  for (const match of text.matchAll(HELPLINE_PATTERN)) {
    const start = match.index;
    const number = match[0];
    if (start > lastIndex) {
      parts.push(isolateNumbers(text.slice(lastIndex, start), rtl));
    }
    parts.push(
      <a
        key={`${start}-${number}`}
        href={`tel:${number.replaceAll(" ", "")}`}
        dir={rtl ? "ltr" : undefined}
        className={HELPLINE_LINK_CLASS}
      >
        {number}
      </a>,
    );
    lastIndex = start + number.length;
  }
  if (lastIndex === 0) return isolateNumbers(text, rtl);
  if (lastIndex < text.length) parts.push(isolateNumbers(text.slice(lastIndex), rtl));
  return parts;
}

/** The website a source link leads to, e.g. "pib.gov.in" — so links can be told apart. */
function sourceHostname(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\./, "") || null;
  } catch {
    return null;
  }
}

/**
 * Renders one scheme's explanation, in the fixed order the task requires: headline,
 * benefit, documents checklist, where to go, why people are rejected, the state top-up
 * note, then the source link(s) with their check date.
 *
 * `whyRejected` renders for every outcome that has it, not only `not_eligible` — for
 * near-miss schemes (PM-JAY on age, for instance) it is the only place carrying the
 * "go check for yourself" guidance a person actually needs.
 *
 * `nextStep` and the failed criteria are the spec's "The rule" row: a plain-language
 * restatement of what produced this answer, and for a near miss the fact that disqualified
 * them. Without them a near-miss card is visually identical to a qualifying one apart from
 * the section heading it sits under, which is precisely the distinction this tool exists to
 * make. They are translated where `content/schemes` has the language, and are the rule
 * file's English everywhere else — still better than the person not being told why.
 */
export default function SchemeCard({ result, langCode }: SchemeCardProps) {
  const { explanation, sources, stateTopUpPossible, outcome } = result;
  const failedCriteria = outcome === "qualifies" ? [] : (result.failedCriteria ?? []);
  const { rtl } = getLanguage(langCode);
  const show = (text: string) => isolateNumbers(text, rtl);
  // The headings are translated into every language, but the scheme's own text is not: where it
  // is still English, a screen reader has to know.
  const textLang = langCode in SCHEME_TRANSLATIONS ? undefined : "en-IN";
  const style = OUTCOME_STYLE[outcome] ?? OUTCOME_STYLE.not_eligible;

  // `nextStep` for a non-qualifying scheme is built out of the very same criterion
  // descriptions, so rendering both sections verbatim prints one sentence twice under two
  // headings. Show `nextStep` only where it adds something the rule restatement did not.
  const nextStep = explanation.nextStep?.trim() ?? "";
  const nextStepAddsSomething =
    nextStep.length > 0 &&
    nextStep !== failedCriteria.join(" ").trim() &&
    !failedCriteria.includes(nextStep);

  return (
    <article className="card card-feature overflow-hidden">
      <div className={`flex gap-2 sm:gap-4 ${style.band}`}>
        <div className={`w-2 shrink-0 ${style.rail}`} aria-hidden="true" />
        <div className="min-w-0 flex-1 py-6 pe-2 sm:pe-6">
          <h3 lang={textLang} className="font-display text-2xl font-bold leading-tight text-text sm:text-3xl">
            {show(explanation.headline)}
          </h3>
          <p lang={textLang} className="mt-3 border-t border-text/10 pt-3 text-xl leading-relaxed text-text">
            {show(explanation.whatYouGet)}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-5 px-2 py-5 sm:p-7">
        {explanation.documents.length > 0 && (
          <section>
            <h4 className="mb-3 flex items-center gap-2.5 text-lg font-bold text-text-muted">
              <ListChecks
                aria-hidden="true"
                className="size-[1.25rem] shrink-0 text-text-faint"
                strokeWidth={2}
              />
              {t(langCode, "results.documents")}
            </h4>
            {/*
              Drawn as an unticked checklist rather than a bulleted list: this is the one
              part of the card a person is meant to work through with a pen before leaving
              the house, and on a printout the empty boxes are the whole point.
            */}
            <ul lang={textLang} className="flex flex-col">
              {explanation.documents.map((doc) => (
                <li
                  key={doc}
                  className="flex min-h-12 items-start gap-3 border-b border-border py-3 text-xl leading-relaxed last:border-b-0"
                >
                  <Square
                    aria-hidden="true"
                    className="mt-1 size-[1.5rem] shrink-0 text-border-strong"
                    strokeWidth={2}
                  />
                  <span>{show(doc)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <Section icon={MapPin} label={t(langCode, "results.office")}>
          <p lang={textLang} className="text-xl leading-relaxed">
            {linkHelplines(explanation.whereToGo, rtl)}
          </p>
        </Section>

        {explanation.whyRejected.length > 0 && (
          <Section icon={AlertTriangle} label={t(langCode, "results.rejections")}>
            <ul lang={textLang} className="flex list-disc flex-col gap-2 ps-5">
              {explanation.whyRejected.map((reason) => (
                <li key={reason} className="text-xl leading-relaxed">
                  {show(reason)}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {failedCriteria.length > 0 && (
          <Section icon={AlertTriangle} label={t(langCode, "results.rulesNotMet")}>
            <ul lang={textLang} className="flex list-disc flex-col gap-2 ps-5">
              {failedCriteria.map((rule) => (
                <li key={rule} className="text-xl leading-relaxed">
                  {show(rule)}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {nextStepAddsSomething && (
          <Section icon={ArrowRightCircle} label={t(langCode, "results.nextStep")}>
            <p lang={textLang} className="text-xl leading-relaxed">
              {linkHelplines(nextStep, rtl)}
            </p>
          </Section>
        )}

        {stateTopUpPossible && (
          <p className="flex gap-3 rounded-[var(--radius-lg)] bg-neutral-soft px-2 py-4 text-xl leading-relaxed text-text-muted sm:px-4">
            <Plus aria-hidden="true" className="mt-1 size-[1.25rem] shrink-0 text-text-faint" />
            <span>{t(langCode, "results.stateTopUp")}</span>
          </p>
        )}

        {result.translationNote && (
          <p className="border-t border-border pt-5 text-lg leading-relaxed text-text-muted">
            {result.translationNote}
          </p>
        )}
      </div>

      {/*
        The provenance strip. It sits on its own ground at the foot of the card because it
        is the card's warrant, not one more paragraph of advice: every line above traces
        back to this page, checked on this date. The print stylesheet spells the URL out
        beside the link, since a printed link cannot be tapped.
      */}
      <div className="flex flex-col gap-2 border-t border-border bg-bg-elevated px-2 py-4 sm:px-7">
        {sources.map((source, index) => (
          <p key={source.url} className="text-lg leading-relaxed text-text-muted">
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 max-w-full flex-wrap items-center font-semibold text-accent underline underline-offset-4 hover:text-accent-hover"
            >
              <ExternalLink aria-hidden="true" className="me-1.5 inline size-[1.25rem] shrink-0 align-[-4px]" />
              <span>
                {t(langCode, "results.source")}
                {sources.length > 1 ? ` ${index + 1}` : ""}
                {sourceHostname(source.url) && (
                  <>
                    {" "}
                    {/* The hostname is left-to-right even on an RTL page, wraps on a
                        narrow phone instead of scrolling sideways, and is hidden in
                        print, where the stylesheet already spells out the full URL. */}
                    <bdi dir="ltr" className="break-all print:hidden">
                      ({sourceHostname(source.url)})
                    </bdi>
                  </>
                )}
              </span>
            </a>
            {" — "}
            {t(langCode, "results.checkedOn")}: {formatCheckedOn(source.checkedOn, langCode)}
          </p>
        ))}
      </div>
    </article>
  );
}
