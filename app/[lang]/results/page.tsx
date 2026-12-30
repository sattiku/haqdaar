"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import SchemeCard from "@/components/SchemeCard";
import PrintButton from "@/components/PrintButton";
import { t } from "@/content/i18n";
import { getLanguage } from "@/lib/languages";
import { SITE_URL } from "@/lib/config";
import { takePendingResults, type PendingResults } from "@/lib/resultsStore";
import type { Outcome } from "@/lib/rules/types";
import type { MessageKey } from "@/content/i18n";

/**
 * The rail colour beside each group heading. Colour is never the only signal — the heading
 * states the outcome in words directly beside it, and each card repeats it — but a rail
 * lets someone scanning find the group that matters to them without reading three headings.
 * Negative results are never buried: they get a heading and a rail like the others.
 */
const GROUP_RAIL: Record<Outcome, string> = {
  qualifies: "border-granted-rail",
  near_miss: "border-pending-rail",
  not_eligible: "border-border-strong",
};

/** The count badge beside a group heading, tinted to match that group's rail. */
const GROUP_BADGE: Record<Outcome, string> = {
  qualifies: "bg-granted-soft text-granted",
  near_miss: "bg-pending-soft text-pending",
  not_eligible: "bg-neutral-soft text-text-muted",
};

const GROUPS: { outcome: Outcome; headingKey: MessageKey }[] = [
  { outcome: "qualifies", headingKey: "results.qualifies.heading" },
  { outcome: "near_miss", headingKey: "results.nearMiss.heading" },
  { outcome: "not_eligible", headingKey: "results.notEligible.heading" },
];

export default function ResultsPage() {
  const params = useParams<{ lang: string }>();
  const router = useRouter();
  const language = getLanguage(params?.lang ?? null);
  const langCode = language.code;
  const dir: "ltr" | "rtl" = language.rtl ? "rtl" : "ltr";

  // `takePendingResults()` clears the in-memory slot on read, so it must run exactly once
  // per mount. A ref guard (rather than a bare useState lazy initializer) keeps that true
  // even if this component's render is invoked more than once for the same mount.
  const consumed = useRef(false);
  const [pending, setPending] = useState<PendingResults | null | undefined>(undefined);

  useEffect(() => {
    if (consumed.current) return;
    consumed.current = true;
    setPending(takePendingResults());
  }, []);

  // The button that had focus disappears with the last question. Focus the heading, as each
  // question does, so a screen reader reads it out and carries on from there.
  // Then scroll to the top: the browser can bring back the position of the last question when
  // the results replace the short loading screen.
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (!pending) return;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pending]);

  // Nothing has been read yet (first paint, effect not yet run). Render nothing rather
  // than flash the empty-state screen.
  if (pending === undefined) {
    // Not an empty div: a person on a slow phone sees a blank screen and assumes the app
    // broke. This is announced too, so it is not a purely visual reassurance.
    return (
      <div
        dir={dir}
        role="status"
        aria-live="polite"
        className="measure flex min-h-[50vh] flex-col items-center justify-center gap-4 px-5"
      >
        <span
          aria-hidden="true"
          className="size-10 animate-spin rounded-full border-4 border-border border-t-accent motion-reduce:animate-none"
        />
        <p className="text-lg text-text-muted">{t(langCode, "status.loading")}</p>
      </div>
    );
  }

  // A hard refresh, a direct visit, or a second read: there is nothing to show. This must
  // never render as a bare/empty results page — that would read as "you qualify for
  // nothing", which may be false and is cruel. Send the person back to answer again.
  if (pending === null) {
    return (
      <div
        dir={dir}
        className="measure flex flex-1 flex-col items-center justify-center gap-6 wrap-anywhere px-2 py-20 text-center sm:px-5"
      >
        <h1 className="font-display text-3xl font-extrabold leading-tight text-text">
          {t(langCode, "results.title")}
        </h1>
        <p className="max-w-[32rem] text-xl leading-relaxed text-text-muted">
          {t(langCode, "results.empty.message")}
        </p>
        <button
          type="button"
          onClick={() => router.push(`/${langCode}/questions/`)}
          className="btn-primary sheen pop"
        >
          {t(langCode, "results.empty.action")}
          <ArrowRight aria-hidden="true" className="size-[1.25rem] rtl:rotate-180" strokeWidth={2.5} />
        </button>
      </div>
    );
  }

  // `wrap-anywhere`: some Tamil words are wider than a small phone, and would be cut off.
  return (
    <div dir={dir} className="frame wrap-anywhere px-2 py-10 sm:px-8">
      {/*
        Two columns from `lg` up. The title and the action buttons stay in view in a
        sticky rail; the standing disclaimer, unreviewed notice and cards sit in the
        column beside it, so the sticky rail stays shorter than a small laptop screen.
        Below `lg` it is one column in the same source order, so a phone reader meets the
        title, then the buttons, then the notes, then the results.
      */}
      <div className="grid gap-8 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-12">
        <div className="lg:sticky lg:top-28 lg:self-start">
          {/*
            The page's one h1. Without it the outline started at h2 and a screen-reader user
            landing here had no statement of what the page is before its first group.
          */}
          <h1
            ref={heading}
            tabIndex={-1}
            className="font-display text-3xl font-extrabold leading-tight text-text sm:text-4xl"
          >
            {t(langCode, "results.title")}
          </h1>

          <div className="mt-6 flex flex-col gap-3 print:hidden">
            <PrintButton label={t(langCode, "results.print")} />
            <Link href={`/${langCode}/questions/`} className="btn-secondary pop w-full text-lg">
              {t(langCode, "nav.exit")}
            </Link>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-12">
          <div className="border-t border-border pt-6 lg:border-t-0 lg:pt-0">
            <p className="text-base leading-relaxed text-text-muted">
              {t(langCode, "results.disclaimer")}{" "}
              <span dir="ltr" className="hidden print:inline">{SITE_URL}</span>
            </p>

            {!language.nativeSpeakerReviewed && (
              <p className="mt-4 text-base leading-relaxed text-text-faint">
                {t(langCode, "language.unreviewed")}
              </p>
            )}
          </div>

          {GROUPS.map((group) => {
            const items = pending.results.filter((r) => r.outcome === group.outcome);
            if (items.length === 0) return null;

            return (
              <section key={group.outcome} aria-labelledby={`heading-${group.outcome}`}>
                <div className={`mb-6 flex items-baseline gap-3 border-l-4 pl-4 rtl:border-l-0 rtl:border-r-4 rtl:pl-0 rtl:pr-4 ${GROUP_RAIL[group.outcome]}`}>
                  <h2
                    id={`heading-${group.outcome}`}
                    className="font-display text-2xl font-bold text-text"
                  >
                    {t(langCode, group.headingKey)}
                  </h2>
                  <span className={`rounded-full px-3 py-0.5 text-base font-bold tabular-nums ${GROUP_BADGE[group.outcome]}`}>
                    {items.length}
                  </span>
                </div>
                <div className="flex flex-col gap-5">
                  {items.map((r) => (
                    <SchemeCard key={r.id} result={r} langCode={langCode} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
