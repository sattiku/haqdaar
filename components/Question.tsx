"use client";

import { ArrowLeft, ArrowRight, Home } from "lucide-react";
import { useLayoutEffect, useRef, useSyncExternalStore, type ReactNode, type Ref } from "react";
import { pageHref } from "@/lib/config";
import { t } from "@/content/i18n";

type PrimaryAction = {
  label: string;
  onClick: () => void;
  disabled: boolean;
};

type QuestionProps = {
  dir: "ltr" | "rtl";
  langCode: string;
  label: string;
  example: string;
  children: ReactNode;
  backLabel: string;
  exitLabel: string;
  onBack?: () => void;
  primary?: PrimaryAction;
  primaryRef?: Ref<HTMLButtonElement>;
  notice?: string;
  /** Shown under the control when the answer is not yet usable. Never a bare red border. */
  validationMessage?: string;
  /** Use an alert for an error that appears after a deliberate submit. */
  validationRole?: "status" | "alert";
  step: number;
  stepTotal: number;
  progressLabel: string;
};

const noChanges = () => () => {};

/** Only in the page's HTML: `SiteLayout` shows it when React has not started and removed it. */
function NotLoadedMessage({ langCode }: { langCode: string }) {
  const started = useSyncExternalStore(noChanges, () => true, () => false);
  if (started) return null;
  return (
    <p
      id="not-loaded"
      role="alert"
      hidden
      // On a slow phone it can be on the screen already when React starts.
      suppressHydrationWarning
      className="mt-4 rounded-[var(--radius-md)] border border-pending-rail bg-pending-soft px-4 py-3 text-lg leading-relaxed text-pending"
    >
      {t(langCode, "error.generic")}{" "}
      {/* Not a button: without React it could not do anything. */}
      <a href={pageHref(`/${langCode}/questions/`)} className="inline-flex min-h-11 items-center font-bold underline">
        {t(langCode, "nav.exit")}
      </a>
    </p>
  );
}

/**
 * One question per screen, and the chrome around it.
 *
 * Three things here are for this audience specifically. The progress bar carries an
 * `aria-live` fraction, so a screen-reader user hears "Question 3 of 9" on every advance
 * rather than only seeing a bar move. The example text sits *below* the control and is
 * wired to it with `aria-describedby`, so it is read out with the field and cannot vanish
 * the way a placeholder does the moment someone starts typing. And validation is a
 * sentence in their own language, not a red outline — a colour change alone tells a person
 * with weak eyesight nothing about what to do next.
 *
 * The whole flow sits in a reading column on the `--wide` page frame, so it lines up with
 * the header above it while the question itself stays at a comfortable width. There is
 * deliberately nothing else on the screen: no scheme list, no sidebar, no progress detail
 * beyond the bar and the fraction.
 */
export default function Question({
  dir,
  label,
  example,
  children,
  backLabel,
  exitLabel,
  onBack,
  primary,
  primaryRef,
  notice,
  validationMessage,
  validationRole = "status",
  step,
  stepTotal,
  progressLabel,
  langCode,
}: QuestionProps) {
  const pct = Math.round((step / stepTotal) * 100);
  const previousStep = useRef(step);
  const heading = useRef<HTMLHeadingElement>(null);
  const controls = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;

    // The number field is labelled by the heading. On short screens, focusing it
    // can scroll a long question behind the sticky header when the keypad opens.
    const shortScreen = window.matchMedia?.("(height < 30rem)").matches;
    const input = shortScreen ? null : controls.current?.querySelector("input");
    (input ?? heading.current)?.focus({ preventScroll: true });
    heading.current?.scrollIntoView?.({ block: "start", behavior: "instant" });
  }, [step]);

  return (
    // `wrap-anywhere`, and little side padding on phones: some Tamil and Malayalam words are
    // wider than a small phone.
    <div dir={dir} className="frame flex flex-1 flex-col wrap-anywhere px-2 py-6 sm:px-8">
      <div className="measure flex w-full flex-1 flex-col">
        <div className="mb-6">
          <div className="mb-2 flex items-center justify-between gap-4">
            {/* Announced on every advance, not just drawn. */}
            <p
              aria-live="polite"
              className="shrink-0 font-display text-base font-bold tabular-nums text-text-muted"
            >
              <bdi dir="ltr">
                {step} / {stepTotal}
              </bdi>
            </p>
            <a
              href={pageHref("/")}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-md)] px-2 text-base font-medium text-text-faint no-underline hover:text-accent"
            >
              <Home aria-hidden="true" className="size-[1.25rem]" strokeWidth={2} />
              {exitLabel}
            </a>
          </div>
          <div
            role="progressbar"
            aria-label={progressLabel}
            aria-valuenow={step}
            aria-valuemin={1}
            aria-valuemax={stepTotal}
            className="h-2.5 w-full overflow-hidden rounded-full bg-neutral-soft"
          >
            <div
              className="h-full rounded-full bg-accent-fill transition-[width] duration-500 ease-out"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="mb-4 inline-flex min-h-11 w-fit items-center gap-2 rounded-[var(--radius-md)] px-3 py-2 text-lg font-medium text-text-muted transition-colors hover:bg-neutral-soft hover:text-text active:scale-95"
          >
            <ArrowLeft aria-hidden="true" className="size-[1.25rem] rtl:rotate-180" strokeWidth={2} />
            {backLabel}
          </button>
        )}

        <div className="card card-feature step-enter flex flex-1 flex-col px-2 py-6 sm:p-9">
          <h1
            ref={heading}
            id="question-label"
            tabIndex={-1}
            className="-mx-1 font-display text-center text-[1.875rem] font-bold leading-tight text-text sm:mx-0 sm:[@media(min-height:30rem)]:text-4xl"
          >
            {label}
          </h1>

          <div ref={controls} className="mt-8 flex-1">{children}</div>

          {/* Below the control and tied to it, so it is announced with the field. */}
          <p
            id="question-example"
            className="mt-4 text-center text-lg leading-relaxed text-text-muted"
          >
            {example}
          </p>

          <NotLoadedMessage langCode={langCode} />

          {validationMessage && (
            <p
              id="question-problem"
              role={validationRole}
              className="mt-4 rounded-[var(--radius-md)] border border-pending-rail bg-pending-soft px-4 py-3 text-lg leading-relaxed text-pending"
            >
              {validationMessage}
            </p>
          )}

          {primary && (
            <button
              ref={primaryRef}
              type="button"
              onClick={primary.onClick}
              disabled={primary.disabled}
              className="btn-primary sheen pop mt-8 w-full text-xl"
            >
              {primary.label}
              <ArrowRight aria-hidden="true" className="size-[1.5rem] rtl:rotate-180" strokeWidth={2.5} />
            </button>
          )}
        </div>

        {notice && (
          <p className="mt-8 border-t border-border pt-5 text-base leading-relaxed text-text-muted">
            {notice}
          </p>
        )}
        <span hidden>{langCode}</span>
      </div>
    </div>
  );
}
