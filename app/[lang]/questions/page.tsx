"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import Question from "@/components/Question";
import { t, type MessageKey } from "@/content/i18n";
import { getLanguage } from "@/lib/languages";
import { parseNumberText, plainNumberText } from "@/lib/numberText";
import type { Answers } from "@/lib/answers";
import { NUMBER_RANGES } from "@/lib/numberRanges";
import { INDIAN_STATES } from "@/lib/states";
import { finishedAnswers, keepFinishedAnswers, setPendingResults } from "@/lib/resultsStore";
import { loadSchemeText } from "@/content/schemes";

type PartialAnswers = Partial<Answers>;

/** Longer than the gap in a double tap, shorter than the time to read and answer a question. */
const DOUBLE_TAP_MS = 400;

/**
 * Call when the screen changes under the person's finger. The second tap of a double tap would
 * land on whatever is there now and answer a question they have not seen, so drop it.
 *
 * It listens on the window because the next screen may be the results page. Each tap is judged by
 * when it happened (`timeStamp`), not when a slow phone got round to handling it. A click made
 * with the keyboard has a `detail` of 0 and always goes through.
 *
 * The first later click removes the listener. A timer would outlive the page.
 */
function ignoreDoubleTap() {
  const changedAt = performance.now();
  const drop = (e: MouseEvent) => {
    if (e.timeStamp - changedAt >= DOUBLE_TAP_MS) {
      window.removeEventListener("click", drop, true);
    } else if (e.detail > 0) {
      e.preventDefault();
      e.stopPropagation();
    }
  };
  window.addEventListener("click", drop, true);
}

/**
 * The rules, the scheme texts and the check of the answers (with zod), kept out of the page's own
 * JavaScript so that the first question works sooner on a slow phone.
 */
const loadRules = () => import("@/lib/explain/results");

/** How long Next.js keeps a page that it fetched early. */
const PREFETCH_KEPT_MS = 5 * 60_000;

/**
 * Fetches the results page early, and again when that copy is too old. Without a copy and without
 * a connection, Next.js would load the whole page again, and the answers would be gone.
 * Returns a function that says whether there is a copy.
 */
function useResultsPage(langCode: string): () => boolean {
  const router = useRouter();
  const fetchedAt = useRef(-Infinity);
  const isHere = useCallback(() => Date.now() - fetchedAt.current < PREFETCH_KEPT_MS, []);
  useEffect(() => {
    function fetchPage() {
      if (!navigator.onLine || isHere()) return;
      fetchedAt.current = Date.now();
      router.prefetch(`/${langCode}/results/`);
    }
    fetchPage();
    const timer = window.setInterval(fetchPage, 10_000);
    window.addEventListener("online", fetchPage);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", fetchPage);
    };
  }, [router, langCode, isHere]);
  return isHere;
}

/**
 * One entry per `Answers` field, in the order the person answers them. `disabilityPercent`
 * is skipped by `isStepVisible` unless `hasDisability` is true, so nine fields still produce
 * exactly nine possible screens.
 */
const STEP_IDS = [
  "ageYears",
  "monthlyHouseholdIncomeInr",
  "landOwnedAcres",
  "rationCard",
  "maritalStatus",
  "hasDisability",
  "disabilityPercent",
  "alreadyReceivesGovernmentPension",
  "stateCode",
] as const;

type StepId = (typeof STEP_IDS)[number];

/**
 * The person's position among the steps they will actually see. `disabilityPercent` is
 * skipped unless they hold a certificate, so the total is eight or nine depending on their
 * own answers — showing a fixed nine would count a screen they never reach.
 */
function visibleProgress(index: number, answers: PartialAnswers) {
  const visible = STEP_IDS.filter((id) => isStepVisible(id, answers));
  const position = visible.indexOf(STEP_IDS[index]);
  return { step: position < 0 ? 1 : position + 1, stepTotal: visible.length };
}

function isStepVisible(id: StepId, answers: PartialAnswers): boolean {
  if (id === "disabilityPercent") return answers.hasDisability === true;
  return true;
}

function nextVisibleIndex(from: number, answers: PartialAnswers): number | null {
  for (let i = from + 1; i < STEP_IDS.length; i++) {
    if (isStepVisible(STEP_IDS[i], answers)) return i;
  }
  return null;
}

/** The answers and the question to show when someone comes back from the results, if they did. */
function answersOnReturn() {
  const finished = finishedAnswers();
  if (!finished) return null; // Always the case on the server and after a reload.
  const stepIndex = finished.visited[window.history.state?.haqdaarStep - 1];
  return stepIndex === undefined ? null : { ...finished, stepIndex };
}

/** `!` because `.pop:hover` sets a border that is too faint for an outline. */
const CHOICE_BUTTON_CLASS =
  "pop flex min-h-[3.75rem] w-full items-center justify-between gap-2 rounded-[var(--radius-lg)] border border-border-control bg-surface px-2 py-4 text-start text-xl text-text shadow-[var(--shadow-sm)] hover:border-accent! sm:gap-3 sm:px-5 data-[selected=true]:border-accent data-[selected=true]:bg-accent-soft data-[selected=true]:font-semibold data-[selected=true]:text-text data-[selected=true]:shadow-[var(--shadow-pop)]";

/**
 * Opens a list that is longer than its box at the chosen answer. Someone who comes back to the
 * question would otherwise see only the first few states and think that theirs is gone.
 */
function showChosen(list: HTMLDivElement | null) {
  const chosen = list?.querySelector("[aria-pressed=true]")?.getBoundingClientRect();
  if (!list || !chosen) return;
  const box = list.getBoundingClientRect();
  list.scrollTop += chosen.top - box.top - (box.height - chosen.height) / 2;
}

/** A radio-style group of large tap targets. Selecting an option advances immediately —
 * for a one-question-per-screen flow, the tapped option is the one big action for that
 * screen, so no separate "Next" button is shown alongside it. */
function ChoiceButtons({
  options,
  optionsLang,
  selected,
  onSelect,
  rovingTabIndex = false,
}: {
  options: { value: string; label: string }[];
  /** Set when the labels are not in the page's language, so a screen reader changes its voice. */
  optionsLang?: string;
  selected: string | undefined;
  onSelect: (value: string) => void;
  /** Keeps a long list (such as the 36 states) to one Tab stop with arrows, Home, End and letters. */
  rovingTabIndex?: boolean;
}) {
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const selectedIndex = options.findIndex((o) => o.value === selected);
  const activeIndex =
    focusedIndex !== null && focusedIndex < options.length
      ? focusedIndex
      : selectedIndex >= 0
        ? selectedIndex
        : 0;

  function moveFocus(nextIndex: number) {
    setFocusedIndex(nextIndex);
    buttonRefs.current[nextIndex]?.focus();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!rovingTabIndex || options.length === 0) return;
    if (e.ctrlKey || e.altKey || e.metaKey) return;

    const focusedNow = buttonRefs.current.indexOf(
      document.activeElement as HTMLButtonElement | null,
    );
    const current = focusedNow >= 0 ? focusedNow : activeIndex;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      moveFocus((current + 1) % options.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      moveFocus((current - 1 + options.length) % options.length);
    } else if (e.key === "Home") {
      e.preventDefault();
      moveFocus(0);
    } else if (e.key === "End") {
      e.preventDefault();
      moveFocus(options.length - 1);
    } else if (e.key.length === 1 && /\p{L}/u.test(e.key)) {
      const letter = e.key.toLowerCase();
      for (let offset = 1; offset <= options.length; offset++) {
        const idx = (current + offset) % options.length;
        if (options[idx].label.toLowerCase().startsWith(letter)) {
          e.preventDefault();
          moveFocus(idx);
          break;
        }
      }
    }
  }

  return (
    <div
      className="flex flex-col gap-3"
      role="group"
      aria-labelledby="question-label"
      aria-describedby="question-example"
      onKeyDown={rovingTabIndex ? handleKeyDown : undefined}
    >
      {options.map((opt, i) => (
        <button
          key={opt.value}
          ref={
            rovingTabIndex
              ? (el) => {
                  buttonRefs.current[i] = el;
                }
              : undefined
          }
          type="button"
          tabIndex={rovingTabIndex ? (i === activeIndex ? 0 : -1) : undefined}
          data-selected={opt.value === selected}
          aria-pressed={opt.value === selected}
          onFocus={rovingTabIndex ? () => setFocusedIndex(i) : undefined}
          onClick={() => {
            if (rovingTabIndex) setFocusedIndex(i);
            onSelect(opt.value);
          }}
          className={CHOICE_BUTTON_CLASS}
        >
          <span lang={optionsLang}>{opt.label}</span>
          {/* Selection is never signalled by colour alone. */}
          {opt.value === selected && (
            <span aria-hidden="true" className="text-2xl leading-none text-accent">
              &#10003;
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/** A large numeric field with an explicit confirm button — free typing has no natural
 * "done" signal, unlike a tap on a choice button, so this step needs one. */
function NumberField({
  autoFocus,
  value,
  invalid,
  onChange,
  dir,
  unit,
  onSubmit,
}: {
  autoFocus: boolean;
  value: string;
  invalid: boolean;
  onChange: (value: string) => void;
  dir: "ltr" | "rtl";
  /**
   * Shown beside the field, or under it on a phone. Land is the reason this exists: "3" is
   * meaningless when land is counted in bighas, gunthas, kanals or cents depending on
   * where you live, so the unit has to be visible while the number is being typed, not
   * only in the question above it.
   */
  unit?: string;
  /** Fired on Enter, so the keypad's Go key advances the step. */
  onSubmit?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const checkedForEarlyTyping = useRef(false);

  // The first question arrives as server HTML, so on a slow phone it can be typed into
  // seconds before React is running. React leaves that text in the box but fires no change
  // event for it, so the number was visible while the app believed nothing had been entered.
  useEffect(() => {
    if (checkedForEarlyTyping.current) return;
    checkedForEarlyTyping.current = true;
    const typed = inputRef.current?.value ?? "";
    if (typed !== value) onChange(plainNumberText(typed));
  }, [value, onChange]);

  const field = (
    <input
      ref={inputRef}
      // Not "number", which throws away local digits such as ৬৭ before the app can see them.
      type="text"
      inputMode="decimal"
      autoFocus={autoFocus}
      aria-invalid={invalid || undefined}
      aria-describedby={invalid ? "question-example question-problem" : "question-example"}
      onKeyDown={(e) => {
        // Enter/Go on the phone keypad submits, so a person never hunts for the button.
        if (e.key === "Enter") {
          e.preventDefault();
          onSubmit?.();
        }
      }}
      dir={dir}
      value={value}
      onChange={(e) => {
        const box = e.currentTarget;
        const text = plainNumberText(box.value);
        if (text !== box.value) {
          // Changed here, because React would move the cursor to the end.
          const cursor = (box.selectionEnd ?? 0) - (box.value.length - text.length);
          box.value = text;
          box.setSelectionRange(cursor, cursor);
        }
        onChange(text);
      }}
      className="min-h-[4.5rem] w-full scroll-mt-4 rounded-[var(--radius-lg)] border border-border-control bg-surface p-2 text-center text-4xl font-extrabold tabular-nums text-text shadow-[var(--shadow-sm)] transition-colors hover:border-text-muted focus:border-accent sm:px-5 sm:py-4"
      aria-labelledby="question-label"
    />
  );

  if (!unit) return field;

  return (
    // Under the box on a phone, where there is no room for both side by side.
    <div className="flex flex-col items-stretch gap-1 sm:flex-row sm:gap-3">
      <div className="min-w-0 sm:flex-1">{field}</div>
      <span className="flex min-h-11 shrink-0 items-center justify-center rounded-[var(--radius-lg)] border border-border bg-neutral-soft px-5 text-xl font-medium text-text-muted sm:min-h-[4.5rem]">
        {unit}
      </span>
    </div>
  );
}

export default function Questionnaire() {
  const params = useParams<{ lang: string }>();
  const router = useRouter();
  const language = getLanguage(params?.lang ?? null);
  const langCode = language.code;
  const dir: "ltr" | "rtl" = language.rtl ? "rtl" : "ltr";

  const [returned] = useState(answersOnReturn);
  const [stepIndex, setStepIndex] = useState(returned?.stepIndex ?? 0);
  const [answers, setAnswers] = useState<PartialAnswers>(returned?.answers ?? {});
  /**
   * The text currently typed into a numeric step, or `null` for "nothing typed on this
   * step yet". The null is load-bearing: with a plain `""` and a falsy check, backspacing
   * the field to empty was indistinguishable from not having touched it, so the previously
   * committed answer sprang back into the box under the person's cursor.
   */
  const [numberDraft, setNumberDraft] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitFailed, setSubmitFailed] = useState(false);
  const stateAction = useRef<HTMLButtonElement>(null);

  // History holds only the number shown in the progress bar. Keep the mapping to
  // actual questions here, since the percentage question can be skipped.
  const [visited, setVisited] = useState(returned?.visited ?? [0]);
  const rewound = useRef(false);

  useEffect(() => {
    // Question scrolls the heading into view. Restoring the old scroll position can hide it.
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";

    // Without the answers, after a reload for example, go back to question one.
    if (!returned) keepFinishedAnswers(null);
    const step = window.history.state?.haqdaarStep;
    if (!returned && !rewound.current && Number.isInteger(step) && step > 1 && step <= STEP_IDS.length) {
      // History moves asynchronously. Replaying this effect must not go back twice.
      rewound.current = true;
      window.history.go(1 - step);
    }
    return () => {
      window.history.scrollRestoration = previous;
    };
  }, [returned]);

  useEffect(() => {
    function restoreQuestion(event: PopStateEvent) {
      const step = event.state?.haqdaarStep;
      if (!Number.isInteger(step)) return;
      const index = visited[step - 1];
      if (index === undefined) return; // No answers for this step after a reload.
      // A reload can rewind to question one after the person has started typing there.
      if (index !== stepIndex) setNumberDraft(null);
      setStepIndex(index);
    }
    window.addEventListener("popstate", restoreQuestion);
    return () => window.removeEventListener("popstate", restoreQuestion);
  }, [visited, stepIndex]);

  // Fetch the rules and this language's scheme texts while the person is answering, so they are
  // already here at the end. If this fails, `submit` tries again and can report it.
  useEffect(() => {
    void Promise.all([loadRules(), loadSchemeText(langCode)]).catch(() => {});
  }, [langCode]);

  const hasResultsPage = useResultsPage(langCode);

  const stepId = STEP_IDS[stepIndex];
  const progress = visibleProgress(stepIndex, answers);
  const backLabel = t(langCode, "nav.back");
  // The spec requires unreviewed languages to be labelled as such. Twelve of the thirteen
  // i18n files are machine-translated and say so in a source comment, which nobody using
  // the app can see; this is the same fact, on the screen.
  const notice = language.nativeSpeakerReviewed
    ? undefined
    : t(langCode, "language.unreviewed");
  const onBack =
    stepIndex === 0
      ? undefined
      : () => {
          ignoreDoubleTap();
          window.history.back();
        };

  async function submit(finalAnswers: PartialAnswers) {
    setSubmitting(true);
    setSubmitFailed(false);
    try {
      if (!navigator.onLine && !hasResultsPage()) {
        throw new Error("offline, and the results page is not here");
      }
      const { AnswersSchema, resultsFor } = await loadRules();
      const checked = AnswersSchema.parse(finalAnswers);
      setPendingResults({ results: await resultsFor(checked, langCode), langCode });
      keepFinishedAnswers({ answers: finalAnswers, visited });
      router.push(`/${langCode}/results/`);
    } catch {
      setSubmitting(false);
      setSubmitFailed(true);
    }
  }

  function commitAndAdvance(patch: PartialAnswers) {
    ignoreDoubleTap();
    const updated = { ...answers, ...patch };
    setAnswers(updated);
    setNumberDraft(null);
    const next = nextVisibleIndex(stepIndex, updated);
    if (next !== null) {
      if (stepIndex === 0) window.history.replaceState({ haqdaarStep: 1 }, "");
      window.history.pushState({ haqdaarStep: progress.step + 1 }, "");
      // A new answer after Back replaces the forward path in both histories.
      setVisited([...visited.slice(0, progress.step), next]);
      setStepIndex(next);
    } else {
      void submit(updated);
    }
  }

  function numberStep(
    field: "ageYears" | "monthlyHouseholdIncomeInr" | "landOwnedAcres" | "disabilityPercent",
    labelKey: MessageKey,
    exampleKey: MessageKey,
    unitKey?: MessageKey,
  ) {
    const isInt = field === "ageYears";
    const draft = numberDraft ?? String(answers[field] ?? "");
    const parsedValue = parseNumberText(draft);
    const hasInput = draft.trim() !== "";
    const range = field in NUMBER_RANGES ? NUMBER_RANGES[field as keyof typeof NUMBER_RANGES] : null;
    const valid =
      Number.isFinite(parsedValue) &&
      (!isInt || Number.isInteger(parsedValue)) &&
      parsedValue >= (range?.min ?? 0) &&
      (!range || parsedValue <= range.max);
    const isLastVisibleStep = nextVisibleIndex(stepIndex, answers) === null;
    const problem = range
      ? t(langCode, isInt ? "validation.range" : "validation.decimalRange")
          .replace("{min}", String(range.min))
          .replace("{max}", String(range.max))
      : t(langCode, "validation.zeroOrMore");
    const validationMessage = hasInput && !valid ? problem : undefined;

    return (
      <Question
        dir={dir}
        label={t(langCode, labelKey)}
        example={t(langCode, exampleKey)}
        backLabel={backLabel}
        onBack={onBack}
        notice={notice}
        step={progress.step}
        stepTotal={progress.stepTotal}
        progressLabel={t(langCode, "nav.progress")}
        langCode={langCode}
        exitLabel={t(langCode, "nav.exit")}
        validationMessage={validationMessage}
        primary={{
          label: t(langCode, isLastVisibleStep ? "nav.submit" : "nav.next"),
          disabled: !valid || submitting,
          onClick: () => commitAndAdvance({ [field]: parsedValue } as PartialAnswers),
        }}
      >
        <NumberField
          key={field}
          autoFocus={stepIndex === 0}
          value={draft}
          invalid={Boolean(validationMessage)}
          onChange={setNumberDraft}
          dir={dir}
          unit={unitKey ? t(langCode, unitKey) : undefined}
          onSubmit={() => {
            if (valid && !submitting) {
              commitAndAdvance({ [field]: parsedValue } as PartialAnswers);
            }
          }}
        />
      </Question>
    );
  }

  function choiceStep(
    field: "rationCard" | "maritalStatus",
    labelKey: MessageKey,
    exampleKey: MessageKey,
    options: { value: string; key: MessageKey }[],
  ) {
    return (
      <Question
        dir={dir}
        label={t(langCode, labelKey)}
        example={t(langCode, exampleKey)}
        backLabel={backLabel}
        onBack={onBack}
        notice={notice}
        step={progress.step}
        stepTotal={progress.stepTotal}
        progressLabel={t(langCode, "nav.progress")}
        langCode={langCode}
        exitLabel={t(langCode, "nav.exit")}
      >
        <ChoiceButtons
          options={options.map((o) => ({ value: o.value, label: t(langCode, o.key) }))}
          selected={answers[field]}
          onSelect={(value) => commitAndAdvance({ [field]: value } as PartialAnswers)}
        />
      </Question>
    );
  }

  function booleanStep(
    field: "hasDisability" | "alreadyReceivesGovernmentPension",
    labelKey: MessageKey,
    exampleKey: MessageKey,
  ) {
    const patchForNo: PartialAnswers =
      field === "hasDisability" ? { hasDisability: false, disabilityPercent: null } : { [field]: false };
    return (
      <Question
        dir={dir}
        label={t(langCode, labelKey)}
        example={t(langCode, exampleKey)}
        backLabel={backLabel}
        onBack={onBack}
        notice={notice}
        step={progress.step}
        stepTotal={progress.stepTotal}
        progressLabel={t(langCode, "nav.progress")}
        langCode={langCode}
        exitLabel={t(langCode, "nav.exit")}
      >
        <ChoiceButtons
          options={[
            { value: "yes", label: t(langCode, "nav.yes") },
            { value: "no", label: t(langCode, "nav.no") },
          ]}
          selected={answers[field] === undefined ? undefined : answers[field] ? "yes" : "no"}
          onSelect={(value) =>
            commitAndAdvance(value === "yes" ? { [field]: true } : patchForNo)
          }
        />
      </Question>
    );
  }

  switch (stepId) {
    case "ageYears":
      return numberStep("ageYears", "q.age.label", "q.age.example");
    case "monthlyHouseholdIncomeInr":
      return numberStep("monthlyHouseholdIncomeInr", "q.income.label", "q.income.example");
    case "landOwnedAcres":
      return numberStep("landOwnedAcres", "q.land.label", "q.land.example", "q.land.unit");
    case "rationCard":
      return choiceStep("rationCard", "q.rationCard.label", "q.rationCard.example", [
        { value: "antyodaya", key: "q.rationCard.antyodaya" },
        { value: "priority", key: "q.rationCard.priority" },
        { value: "other", key: "q.rationCard.other" },
        { value: "none", key: "q.rationCard.none" },
      ]);
    case "maritalStatus":
      return choiceStep("maritalStatus", "q.marital.label", "q.marital.example", [
        { value: "married", key: "q.marital.married" },
        { value: "widowed", key: "q.marital.widowed" },
        { value: "single", key: "q.marital.single" },
      ]);
    case "hasDisability":
      return booleanStep("hasDisability", "q.disability.label", "q.disability.example");
    case "disabilityPercent":
      return numberStep(
        "disabilityPercent",
        "q.disabilityPercent.label",
        "q.disabilityPercent.example",
      );
    case "alreadyReceivesGovernmentPension":
      return booleanStep(
        "alreadyReceivesGovernmentPension",
        "q.existingPension.label",
        "q.existingPension.example",
      );
    case "stateCode": {
      const isLastVisibleStep = nextVisibleIndex(stepIndex, answers) === null;
      return (
        <Question
          dir={dir}
          label={t(langCode, "q.state.label")}
          example={t(langCode, "q.state.example")}
          backLabel={backLabel}
          onBack={onBack}
          notice={notice}
          step={progress.step}
          stepTotal={progress.stepTotal}
          progressLabel={t(langCode, "nav.progress")}
          langCode={langCode}
          exitLabel={t(langCode, "nav.exit")}
          validationMessage={
            submitFailed ? t(langCode, "error.generic") : undefined
          }
          validationRole="alert"
          primaryRef={stateAction}
          primary={{
            label: submitting
              ? t(langCode, "status.loading")
              : t(langCode, isLastVisibleStep ? "nav.submit" : "nav.next"),
            disabled: !answers.stateCode || submitting,
            onClick: () => {
              if (answers.stateCode) commitAndAdvance({});
            },
          }}
        >
          <div ref={showChosen} className="flex max-h-[55vh] scroll-p-1 flex-col gap-3 overflow-y-auto p-1">
            <ChoiceButtons
              key="stateCode"
              options={INDIAN_STATES.map((s) => ({ value: s.code, label: s.name }))}
              optionsLang="en-IN"
              rovingTabIndex
              selected={answers.stateCode}
              onSelect={(value) => {
                setAnswers((prev) => ({ ...prev, stateCode: value }));
                const button = stateAction.current;
                if (!button) return;
                // Page scroll padding can make even "nearest" move a fully visible button.
                const { top, bottom } = button.getBoundingClientRect();
                if (top < 0 || bottom > window.innerHeight) {
                  button.scrollIntoView?.({ block: "nearest", behavior: "instant" });
                }
              }}
            />
          </div>
        </Question>
      );
    }
  }
}
