import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  act,
  render,
  screen,
  createEvent,
  fireEvent,
  cleanup,
  waitFor,
  within,
} from "@testing-library/react";

const push = vi.fn();
const prefetch = vi.fn();
const { langRef } = vi.hoisted(() => ({ langRef: { current: "en-IN" } }));
vi.mock("next/navigation", () => ({
  useParams: () => ({ lang: langRef.current }),
  useRouter: () => ({ push, prefetch }),
}));

afterEach(() => {
  cleanup();
  history.replaceState(null, "");
  push.mockClear();
  prefetch.mockClear();
  vi.restoreAllMocks();
  takePendingResults();
  keepFinishedAnswers(null);
  langRef.current = "en-IN";
});

import MainContent from "@/components/MainContent";
import Questionnaire from "@/app/[lang]/questions/page";
import { AnswersSchema } from "@/lib/answers";
import { finishedAnswers, keepFinishedAnswers, takePendingResults } from "@/lib/resultsStore";
import { resultsFor } from "@/lib/explain/results";
import { SCHEME_TRANSLATIONS } from "@/content/schemes";
import { t } from "@/content/i18n";
import { INDIAN_STATES } from "@/lib/states";

/** Walks the three leading numeric steps with fixed, valid values so each test can start
 * from the ration-card step without repeating this boilerplate. */
function answerLeadingNumericSteps(rationCard = "Antyodaya (AAY)") {
  fireEvent.change(screen.getByLabelText("How old are you?"), { target: { value: "67" } });
  fireEvent.click(screen.getByText("Next"));
  fireEvent.change(screen.getByLabelText(/household earn in a month/), {
    target: { value: "1000" },
  });
  fireEvent.click(screen.getByText("Next"));
  fireEvent.change(screen.getByLabelText(/farmland do you own, in acres/), { target: { value: "0" } });
  fireEvent.click(screen.getByText("Next"));
  fireEvent.click(screen.getByText(rationCard));
  fireEvent.click(screen.getByText("Widowed"));
}

/** The browser delivers popstate asynchronously, even for the Back button on the page. */
async function goBack(click: (button: HTMLElement) => void = fireEvent.click) {
  const step = () => screen.getByRole("progressbar").getAttribute("aria-valuenow");
  const current = step();
  click(screen.getByRole("button", { name: "Back" }));
  await waitFor(() => expect(step()).not.toBe(current));
}

describe("questionnaire branching", () => {
  it("leaves scrolling to the question heading only while the form is mounted", () => {
    const previous = history.scrollRestoration;
    const { unmount } = render(<Questionnaire />);
    expect(history.scrollRestoration).toBe("manual");
    unmount();
    expect(history.scrollRestoration).toBe(previous);
  });

  it("skips the old question entries when the form opens without its answers", async () => {
    history.replaceState({ home: true }, "");
    for (let step = 1; step <= 5; step++) history.pushState({ haqdaarStep: step }, "");

    const go = vi.spyOn(history, "go");
    render(<Questionnaire />, { reactStrictMode: true });
    expect(go).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(history.state).toEqual({ haqdaarStep: 1 }));
    expect(screen.getByRole("textbox")).toHaveProperty("value", "");
    history.back();
    await waitFor(() => expect(history.state).toEqual({ home: true }));
  });

  it("keeps only the step in history and mixes browser and on-page Back", async () => {
    render(<Questionnaire />);
    const address = location.href;
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "67" } });
    fireEvent.click(screen.getByText("Next"));
    expect(history.state).toEqual({ haqdaarStep: 2 });
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "3500" } });
    fireEvent.click(screen.getByText("Next"));
    expect(history.state).toEqual({ haqdaarStep: 3 });
    expect(location.href).toBe(address);

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "12" } });
    history.back();
    await screen.findByLabelText(/household earn in a month/);
    expect(screen.getByRole("textbox")).toHaveProperty("value", "3500");
    fireEvent.click(screen.getByText("Back"));
    await screen.findByLabelText("How old are you?");
    expect(screen.getByRole("textbox")).toHaveProperty("value", "67");
    expect(history.state).toEqual({ haqdaarStep: 1 });

    history.forward();
    await screen.findByLabelText(/household earn in a month/);
    expect(screen.getByRole("textbox")).toHaveProperty("value", "3500");
  });

  it("traverses only the questions shown when the disability percentage is skipped", async () => {
    render(<Questionnaire />);
    answerLeadingNumericSteps();
    fireEvent.click(screen.getByText("No"));
    expect(history.state).toEqual({ haqdaarStep: 7 });
    history.back();
    await screen.findByText("Do you have a disability certificate?");
    history.forward();
    await screen.findByText("Do you already receive any government pension?");
    history.back();
    await screen.findByText("Do you have a disability certificate?");
    fireEvent.click(screen.getByText("Yes"));
    expect(history.state).toEqual({ haqdaarStep: 7 });
    expect(screen.getByText(/What percentage/)).toBeDefined();
  });

  it("answering hasDisability=yes shows the percentage step, worded differently from the yes/no question", () => {
    render(<Questionnaire />);
    answerLeadingNumericSteps();
    expect(screen.getByText("Do you have a disability certificate?")).toBeDefined();
    fireEvent.click(screen.getByText("Yes"));
    // The percent step must not repeat the yes/no question's own text.
    expect(screen.queryByText("Do you have a disability certificate?")).toBeNull();
    expect(screen.getByText("What percentage does your disability certificate show?")).toBeDefined();
  });

  it("answering hasDisability=no skips straight past the percentage step going forward", () => {
    render(<Questionnaire />);
    answerLeadingNumericSteps();
    fireEvent.click(screen.getByText("No"));
    expect(screen.getByText("Do you already receive any government pension?")).toBeDefined();
  });

  it("skips the percentage step going backward too, once hasDisability is no", async () => {
    render(<Questionnaire />);
    answerLeadingNumericSteps();
    fireEvent.click(screen.getByText("No")); // hasDisability = false, lands on existingPension
    await goBack();
    // Must land back on the disability yes/no question, not the (now hidden) percent step.
    expect(screen.getByText("Do you have a disability certificate?")).toBeDefined();
  });

  it("preserves a committed numeric answer when the person goes back and returns", async () => {
    render(<Questionnaire />);
    fireEvent.change(screen.getByLabelText("How old are you?"), { target: { value: "72" } });
    fireEvent.click(screen.getByText("Next"));
    fireEvent.change(screen.getByLabelText(/household earn in a month/), {
      target: { value: "3500" },
    });
    fireEvent.click(screen.getByText("Next"));

    await goBack();
    const income = screen.getByLabelText(/household earn in a month/) as HTMLInputElement;
    expect(income.value).toBe("3500");

    await goBack();
    const age = screen.getByLabelText("How old are you?") as HTMLInputElement;
    expect(age.value).toBe("72");
  });

  it("ticks the chosen answer, and no other, when the person goes back to it", async () => {
    render(<Questionnaire />);
    answerLeadingNumericSteps("Priority (PHH)");
    await goBack();
    await goBack();
    expect(screen.getAllByText("✓").map((tick) => tick.closest("button")?.textContent)).toEqual([
      "Priority (PHH)✓",
    ]);
  });

  /** Answers the rest of the form and presses the last button. */
  function finish() {
    fireEvent.click(screen.getByText("No")); // hasDisability = false, skips the percent step
    fireEvent.click(screen.getByText("No")); // alreadyReceivesGovernmentPension = false
    fireEvent.click(screen.getByText("Karnataka"));
    fireEvent.click(screen.getByText("Show what I can get"));
  }

  it("works out the results from all nine answers without sending them anywhere", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const url = window.location.href;

    render(<Questionnaire />);
    answerLeadingNumericSteps();
    finish();

    await waitFor(() => expect(push).toHaveBeenCalledWith("/en-IN/results/"));
    expect(takePendingResults()).toEqual({
      langCode: "en-IN",
      results: await resultsFor(
        {
          ageYears: 67,
          monthlyHouseholdIncomeInr: 1000,
          landOwnedAcres: 0,
          rationCard: "antyodaya",
          maritalStatus: "widowed",
          hasDisability: false,
          disabilityPercent: null,
          alreadyReceivesGovernmentPension: false,
          stateCode: "KA",
        },
        "en-IN",
      ),
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(window.location.href).toBe(url);
    vi.unstubAllGlobals();
  });

  it.each([
    ["Antyodaya (AAY)", "qualifies"],
    ["Priority (PHH)", "qualifies"],
    ["Another card", "near_miss"],
    [t("en-IN", "q.rationCard.none"), "near_miss"],
  ])("gives the right food ration result for the answer %s", async (rationCard, outcome) => {
    render(<Questionnaire />);
    answerLeadingNumericSteps(rationCard);
    finish();
    await waitFor(() => expect(push).toHaveBeenCalled());
    const nfsa = takePendingResults()?.results.find((r) => r.schemeId === "nfsa");
    expect(nfsa?.outcome).toBe(outcome);
  });

  it("says so when the results cannot be worked out, and lets the person try again", async () => {
    SCHEME_TRANSLATIONS["en-IN"] = {
      reviewed: true,
      load: () => Promise.reject(new Error("the connection dropped")),
    };
    render(<Questionnaire />);
    answerLeadingNumericSteps();
    finish();

    const message = "Something went wrong. Please try again.";
    try {
      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toBe(message);
      expect(screen.getAllByText(message)).toEqual([alert]);
      expect(alert.previousElementSibling?.id).toBe("question-example");
      expect(alert.nextElementSibling).toBe(screen.getByRole("button", { name: "Show what I can get" }));
      expect(push).not.toHaveBeenCalled();
    } finally {
      delete SCHEME_TRANSLATIONS["en-IN"];
    }
    fireEvent.click(screen.getByText("Show what I can get"));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/en-IN/results/"));
    expect(screen.queryByText(message)).toBeNull();
  });

  it("gives no results when the answers fail the last check", async () => {
    vi.spyOn(AnswersSchema, "parse").mockImplementation(() => {
      throw new Error("not valid");
    });
    render(<Questionnaire />);
    answerLeadingNumericSteps();
    finish();
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Something went wrong. Please try again.",
    );
    expect(takePendingResults()).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });
});

describe("coming back from the results", () => {
  /** Answers everything and moves to a results page, as the router does. Returns the number of steps. */
  async function goToResults(disabilityPercent?: string) {
    const { unmount } = render(<Questionnaire />);
    answerLeadingNumericSteps();
    if (disabilityPercent) {
      fireEvent.click(screen.getByText("Yes"));
      fireEvent.change(screen.getByRole("textbox"), { target: { value: disabilityPercent } });
      fireEvent.click(screen.getByText("Next"));
    } else {
      fireEvent.click(screen.getByText("No"));
    }
    fireEvent.click(screen.getByText("No"));
    fireEvent.click(screen.getByText("Karnataka"));
    fireEvent.click(screen.getByText("Show what I can get"));
    await waitFor(() => expect(push).toHaveBeenCalled());
    push.mockClear();
    const steps: number = history.state.haqdaarStep;
    unmount();
    history.pushState({ results: true }, "");
    return steps;
  }

  async function goInHistory(by: number, step: number) {
    history.go(by);
    await waitFor(() => expect(history.state).toEqual({ haqdaarStep: step }));
  }

  it.each([undefined, "40"])(
    "opens the last question with every answer still there (disability percentage: %s)",
    async (percent) => {
      const address = location.href;
      const steps = await goToResults(percent);
      await goInHistory(-1, steps);
      const go = vi.spyOn(history, "go");
      render(<Questionnaire />, { reactStrictMode: true });

      expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe(String(steps));
      expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1 }));
      expect(screen.getByRole("button", { pressed: true }).textContent).toContain("Karnataka");
      await goBack();
      expect(screen.getByRole("button", { pressed: true }).textContent).toContain("No");
      await goBack();
      if (percent) {
        expect(screen.getByRole("textbox")).toHaveProperty("value", percent);
        await goBack();
      }
      expect(screen.getByRole("button", { pressed: true }).textContent).toContain(percent ? "Yes" : "No");
      expect(go).not.toHaveBeenCalled();
      expect(location.href).toBe(address);
      expect(localStorage.length + sessionStorage.length).toBe(0);
    },
  );

  it("opens the question chosen from the browser's list of earlier pages", async () => {
    await goToResults();
    await goInHistory(-4, 5);
    render(<Questionnaire />);
    expect(screen.getByRole("button", { pressed: true }).textContent).toContain("Widowed");
  });

  it("works out new results after one answer is changed", async () => {
    const steps = await goToResults();
    takePendingResults();
    await goInHistory(-1, steps);
    render(<Questionnaire />);
    fireEvent.click(screen.getByText("Bihar"));
    fireEvent.click(screen.getByText("Show what I can get"));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/en-IN/results/"));
    expect(takePendingResults()?.results.length).toBeGreaterThan(0);
    expect(finishedAnswers()?.answers).toMatchObject({ ageYears: 67, maritalStatus: "widowed", stateCode: "BR" });
  });

  it("begins empty after Start again, and forgets the answers for a later Back too", async () => {
    const steps = await goToResults();
    history.pushState({ startAgain: true }, "");
    const { unmount } = render(<Questionnaire />);
    expect(screen.getByLabelText("How old are you?")).toHaveProperty("value", "");
    expect(finishedAnswers()).toBeNull();
    unmount();

    await goInHistory(-2, steps);
    render(<Questionnaire />);
    await waitFor(() => expect(history.state).toEqual({ haqdaarStep: 1 }));
    expect(screen.getByLabelText("How old are you?")).toHaveProperty("value", "");
  });

  it("opens the list of states at the chosen one", async () => {
    const steps = await goToResults();
    await goInHistory(-1, steps);
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const chosen = this.getAttribute("aria-pressed") === "true";
      return (chosen ? { top: 1500, height: 60 } : { top: 200, height: 400 }) as DOMRect;
    });
    render(<Questionnaire />);
    const list = screen.getByText("Karnataka").closest("[role=group]")?.parentElement;
    expect(list?.scrollTop).toBe(1130); // The chosen state is in the middle of the box.
  });
});

describe("accessible choice answers", () => {
  it("ties the hint text to the answer group on every button question", () => {
    render(<Questionnaire />);
    for (const value of ["67", "1000", "0"]) {
      fireEvent.change(screen.getByRole("textbox"), { target: { value } });
      fireEvent.click(screen.getByText("Next"));
    }

    const questions: { name: string; hint: string; answer: string }[] = [
      {
        name: t("en-IN", "q.rationCard.label"),
        hint: t("en-IN", "q.rationCard.example"),
        answer: t("en-IN", "q.rationCard.antyodaya"),
      },
      {
        name: t("en-IN", "q.marital.label"),
        hint: t("en-IN", "q.marital.example"),
        answer: t("en-IN", "q.marital.widowed"),
      },
      {
        name: t("en-IN", "q.disability.label"),
        hint: t("en-IN", "q.disability.example"),
        answer: t("en-IN", "nav.no"),
      },
      {
        name: t("en-IN", "q.existingPension.label"),
        hint: t("en-IN", "q.existingPension.example"),
        answer: t("en-IN", "nav.no"),
      },
      {
        name: t("en-IN", "q.state.label"),
        hint: t("en-IN", "q.state.example"),
        answer: "Karnataka",
      },
    ];

    for (const { name, hint, answer } of questions) {
      const group = screen.getByRole("group", { name });
      expect(group.getAttribute("aria-describedby")).toBe("question-example");
      expect(document.getElementById("question-example")?.textContent).toBe(hint);
      fireEvent.click(within(group).getByRole("button", { name: answer }));
    }
  });

  it("exposes only the selected answer as pressed after revisiting choice questions", async () => {
    render(<Questionnaire />);
    answerLeadingNumericSteps();
    fireEvent.click(screen.getByText("No")); // disability -> pension
    await goBack();

    const disability = within(screen.getByRole("group", { name: "Do you have a disability certificate?" }));
    expect(disability.getByRole("button", { name: "No", pressed: true })).toBeDefined();
    expect(disability.getByRole("button", { name: "Yes", pressed: false })).toBeDefined();
    expect(disability.getAllByRole("button", { pressed: true })).toHaveLength(1);

    await goBack();
    const marital = within(screen.getByRole("group", { name: "Are you married, widowed, or single?" }));
    expect(marital.getByRole("button", { name: "Widowed", pressed: true })).toBeDefined();
    expect(marital.getAllByRole("button", { pressed: true })).toHaveLength(1);

    await goBack();
    const ration = within(screen.getByRole("group", { name: "Do you have a ration card?" }));
    expect(ration.getByRole("button", { name: "Antyodaya (AAY)", pressed: true })).toBeDefined();
    expect(ration.getAllByRole("button", { pressed: true })).toHaveLength(1);
  });

  it("scrolls a state into view for keyboard focus but leaves pointer focus alone", () => {
    render(
      <MainContent>
        <Questionnaire />
      </MainContent>
    );
    answerLeadingNumericSteps();
    fireEvent.click(screen.getByText("No"));
    fireEvent.click(screen.getByText("No"));

    const state = screen.getByRole("button", { name: "Kerala" });
    state.scrollIntoView = vi.fn();
    fireEvent.mouseDown(state);
    act(() => state.focus());
    expect(state.scrollIntoView).not.toHaveBeenCalled();
    state.blur();

    fireEvent.keyDown(document, { key: "Tab" });
    act(() => state.focus());
    expect(state.scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: "nearest" }));
    expect(state.getAttribute("aria-pressed")).toBe("false");
  });

  it("marks the state names as English, but not the translated answers", () => {
    langRef.current = "ta-IN";
    render(<Questionnaire />);
    const next = () => fireEvent.click(screen.getByRole("button", { name: t("ta-IN", "nav.next") }));
    for (const value of ["67", "1000", "0"]) {
      fireEvent.change(screen.getByRole("textbox"), { target: { value } });
      next();
    }
    const priority = screen.getByText(t("ta-IN", "q.rationCard.priority"));
    expect(priority.closest("[lang]")).toBeNull();
    fireEvent.click(priority);
    fireEvent.click(screen.getByText(t("ta-IN", "q.marital.married")));
    fireEvent.click(screen.getByText(t("ta-IN", "nav.no")));
    fireEvent.click(screen.getByText(t("ta-IN", "nav.no")));
    for (const { name } of INDIAN_STATES) expect(screen.getByText(name).lang, name).toBe("en-IN");
  });

  it("reveals the results button on each state choice without submitting or moving focus", () => {
    render(<Questionnaire />);
    answerLeadingNumericSteps();
    fireEvent.click(screen.getByText("No"));
    fireEvent.click(screen.getByText("No"));

    const submit = screen.getByRole("button", { name: t("en-IN", "nav.submit") });
    const scroll = vi.fn();
    submit.scrollIntoView = scroll;
    const bounds = vi.spyOn(submit, "getBoundingClientRect");
    bounds.mockReturnValue(new DOMRect(0, window.innerHeight - 2, 300, 56));
    for (const name of ["Karnataka", "Kerala"]) {
      const state = screen.getByRole("button", { name });
      act(() => state.focus());
      fireEvent.click(state);
      expect(scroll).toHaveBeenCalledWith({ block: "nearest", behavior: "instant" });
      expect(document.activeElement).toBe(state);
      expect(state.getAttribute("aria-pressed")).toBe("true");
      expect(push).not.toHaveBeenCalled();
      scroll.mockClear();
    }

    // Even just inside the viewport, the button is already usable.
    bounds.mockReturnValue(new DOMRect(0, window.innerHeight - 58, 300, 56));
    fireEvent.click(screen.getByRole("button", { name: "Karnataka" }));
    expect(scroll).not.toHaveBeenCalled();
  });

  it("exposes new and changed state selections without changing the visible labels", () => {
    render(<Questionnaire />);
    answerLeadingNumericSteps();
    fireEvent.click(screen.getByText("No"));
    fireEvent.click(screen.getByText("No"));

    const state = within(screen.getByRole("group", { name: "Which state do you live in?" }));
    expect(state.queryByRole("button", { pressed: true })).toBeNull();
    fireEvent.click(state.getByRole("button", { name: "Karnataka", pressed: false }));
    expect(state.getByRole("button", { name: "Karnataka", pressed: true })).toBeDefined();
    fireEvent.click(state.getByRole("button", { name: "Kerala", pressed: false }));
    expect(state.getByRole("button", { name: "Karnataka", pressed: false })).toBeDefined();
    expect(state.getByRole("button", { name: "Kerala", pressed: true })).toBeDefined();
    expect(state.getAllByRole("button", { pressed: true })).toHaveLength(1);
  });

  it("keeps the state list to one tab stop and moves with arrows, Home, End, and letters", () => {
    render(<Questionnaire />);
    answerLeadingNumericSteps();
    fireEvent.click(screen.getByText("No"));
    fireEvent.click(screen.getByText("No"));

    const group = screen.getByRole("group", { name: "Which state do you live in?" });
    const buttons = within(group).getAllByRole("button");
    expect(buttons).toHaveLength(INDIAN_STATES.length);
    expect(buttons.filter((b) => b.tabIndex === 0)).toEqual([buttons[0]]);
    expect(buttons.filter((b) => b.tabIndex === -1)).toHaveLength(INDIAN_STATES.length - 1);

    // Arrow navigation moves focus and the roving tab stop without selecting.
    act(() => buttons[0].focus());
    fireEvent.keyDown(group, { key: "ArrowDown" });
    expect(document.activeElement).toBe(buttons[1]);
    expect(buttons[1].tabIndex).toBe(0);
    expect(buttons[0].tabIndex).toBe(-1);
    expect(buttons[1].getAttribute("aria-pressed")).toBe("false");

    fireEvent.keyDown(group, { key: "ArrowUp" });
    expect(document.activeElement).toBe(buttons[0]);
    fireEvent.keyDown(group, { key: "ArrowUp" });
    expect(document.activeElement).toBe(buttons[buttons.length - 1]);
    fireEvent.keyDown(group, { key: "ArrowDown" });
    expect(document.activeElement).toBe(buttons[0]);

    // Home and End jump to the edges.
    fireEvent.keyDown(group, { key: "End" });
    expect(document.activeElement).toBe(buttons[buttons.length - 1]);
    fireEvent.keyDown(group, { key: "Home" });
    expect(document.activeElement).toBe(buttons[0]);

    // Letters jump to the next matching state and wrap around.
    const karnataka = within(group).getByRole("button", { name: "Karnataka" });
    const kerala = within(group).getByRole("button", { name: "Kerala" });
    fireEvent.keyDown(group, { key: "k" });
    expect(document.activeElement).toBe(karnataka);
    fireEvent.keyDown(group, { key: "K" });
    expect(document.activeElement).toBe(kerala);
    fireEvent.keyDown(group, { key: "k" });
    expect(document.activeElement).toBe(karnataka);
    expect(karnataka.tabIndex).toBe(0);
    expect(within(group).queryByRole("button", { pressed: true })).toBeNull();

    // Browser shortcuts with Ctrl, Alt, or Meta are left alone.
    for (const modifier of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }]) {
      const event = createEvent.keyDown(group, { key: "a", ...modifier });
      fireEvent(group, event);
      expect(event.defaultPrevented).toBe(false);
      expect(document.activeElement).toBe(karnataka);
    }

    // Space is left alone so it can still activate the focused button.
    const space = createEvent.keyDown(group, { key: " " });
    fireEvent(group, space);
    expect(space.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(karnataka);

    // Selecting a state keeps that state as the single tab stop.
    fireEvent.click(kerala);
    expect(kerala.getAttribute("aria-pressed")).toBe("true");
    expect(buttons.filter((b) => b.tabIndex === 0)).toEqual([kerala]);
  });

  it("leaves non-state choice groups as ordinary tab stops", () => {
    render(<Questionnaire />);
    for (const value of ["67", "1000", "0"]) {
      fireEvent.change(screen.getByRole("textbox"), { target: { value } });
      fireEvent.click(screen.getByText("Next"));
    }
    const ration = screen.getByRole("group", { name: "Do you have a ration card?" });
    for (const button of within(ration).getAllByRole("button")) {
      expect(button.getAttribute("tabindex")).toBeNull();
    }
  });
});

describe("numeric entry", () => {
  it("lets a person clear the box without the previous answer springing back", async () => {
    render(<Questionnaire />);
    const age = () => screen.getByLabelText("How old are you?") as HTMLInputElement;

    fireEvent.change(age(), { target: { value: "67" } });
    fireEvent.click(screen.getByText("Next"));
    await goBack();
    expect(age().value).toBe("67");

    // Backspacing to empty must leave the field empty and the step un-confirmable, not
    // silently re-display the committed answer under the person's cursor.
    fireEvent.change(age(), { target: { value: "" } });
    expect(age().value).toBe("");
    expect((screen.getByText("Next") as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(age(), { target: { value: "72" } });
    expect(age().value).toBe("72");
    expect((screen.getByText("Next") as HTMLButtonElement).disabled).toBe(false);
  });

  it("shows the number message for text such as '-' or '60-' and clears it when fixed or cleared", async () => {
    render(<Questionnaire />);
    const age = screen.getByLabelText("How old are you?") as HTMLInputElement;
    const next = () => screen.getByRole("button", { name: "Next" }) as HTMLButtonElement;

    // Empty box shows no message.
    expect(screen.queryByRole("status")).toBeNull();

    for (const text of ["-", "60-", "abc"]) {
      fireEvent.change(age, { target: { value: text } });
      expect(age.value).toBe(text);
      expect(screen.getByRole("status").textContent).toBe("Write a whole number from 0 to 120.");
      expect(next().disabled).toBe(true);

      fireEvent.change(age, { target: { value: "" } });
      expect(screen.queryByRole("status")).toBeNull();
      expect(next().disabled).toBe(true);
    }

    fireEvent.change(age, { target: { value: "60" } });
    expect(screen.queryByRole("status")).toBeNull();
    expect(next().disabled).toBe(false);

    // Moving to the next question and going back both leave no stale message.
    fireEvent.click(next());
    const income = screen.getByLabelText(/household earn in a month/);
    expect(screen.queryByRole("status")).toBeNull();
    fireEvent.change(income, { target: { value: "-" } });
    expect(screen.getByRole("status").textContent).toBe("Write 0 or a larger number.");
    await goBack();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it.each(["৬৭", "୬୭", "६७"])("reads %s as 67, and keeps the cursor in its place", (typed) => {
    render(<Questionnaire />);
    const age = screen.getByLabelText("How old are you?") as HTMLInputElement;
    fireEvent.change(age, { target: { value: typed } });
    expect(age.value).toBe("67");
    expect((screen.getByText("Next") as HTMLButtonElement).disabled).toBe(false);

    // A digit put between the two.
    fireEvent.change(age, { target: { value: `6${typed[1]}7`, selectionEnd: 2 } });
    expect(age.value).toBe("677");
    expect(age.selectionEnd).toBe(2);
  });

  it("reads 10,000 as 10000", () => {
    render(<Questionnaire />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "67" } });
    fireEvent.click(screen.getByText("Next"));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "10,000" } });
    expect(screen.getByRole("textbox")).toHaveProperty("value", "10000");
    expect((screen.getByText("Next") as HTMLButtonElement).disabled).toBe(false);
  });

  it.each(["₹2000", "₹ 2,000", "2000/-"])("reads %s as 2000 on the income question", (typed) => {
    render(<Questionnaire />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "67" } });
    fireEvent.click(screen.getByText("Next"));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: typed } });
    expect((screen.getByRole("textbox") as HTMLInputElement).value.trim()).toBe("2000");
    expect((screen.getByText("Next") as HTMLButtonElement).disabled).toBe(false);
  });

  it("keeps the cursor in its place when a sign is typed before a number", () => {
    render(<Questionnaire />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "67" } });
    fireEvent.click(screen.getByText("Next"));
    const income = screen.getByRole("textbox") as HTMLInputElement;
    fireEvent.change(income, { target: { value: "2000" } });

    // The ₹ is put in front of the number, so the cursor is just after it.
    fireEvent.change(income, { target: { value: "₹2000", selectionEnd: 1 } });
    expect(income.value).toBe("2000");
    expect(income.selectionEnd).toBe(0);
  });

  it("reads 60% as 60 on the disability percentage question", () => {
    render(<Questionnaire />);
    answerLeadingNumericSteps();
    fireEvent.click(screen.getByText("Yes"));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "60%" } });
    expect(screen.getByRole("textbox")).toHaveProperty("value", "60");
    expect((screen.getByText("Next") as HTMLButtonElement).disabled).toBe(false);
  });
});

describe("unreviewed-language label", () => {
  it("tells a Hindi speaker the translation has not been checked by a person", () => {
    langRef.current = "hi-IN";
    render(<Questionnaire />);
    expect(screen.getByText(/कंप्यूटर से अनुवाद/)).toBeDefined();
  });

  it("does not show the label in English, the reviewed source-of-truth language", () => {
    render(<Questionnaire />);
    expect(screen.queryByText(/translated by a computer/i)).toBeNull();
  });
});

/**
 * Land is the one quantity on this form whose unit is genuinely ambiguous: rural India
 * counts land in bighas, gunthas, kanals and cents depending on where you are, and the
 * schema stores acres. A bare number box invites a person to enter three bighas as "3".
 * The unit therefore has to be visible while the number is being typed, not only implied
 * by the field name in the code.
 */
describe("the land question states its unit", () => {
  it("names acres in the question and beside the field", () => {
    render(<Questionnaire />);
    fireEvent.change(screen.getByLabelText("How old are you?"), { target: { value: "67" } });
    fireEvent.click(screen.getByText("Next"));
    fireEvent.change(screen.getByLabelText(/household earn in a month/), {
      target: { value: "1000" },
    });
    fireEvent.click(screen.getByText("Next"));

    expect(screen.getByLabelText(/farmland do you own, in acres/)).toBeDefined();
    expect(screen.getByText("acres")).toBeDefined();
  });
});

describe("§11 question flow affordances", () => {
  it("keeps the next number field ready for typing on Next and Back", async () => {
    render(<Questionnaire />);
    const age = screen.getByLabelText("How old are you?");
    expect(document.activeElement).toBe(age);
    fireEvent.change(age, { target: { value: "67" } });
    const next = screen.getByRole("button", { name: "Next" });
    next.focus();
    fireEvent.click(next);
    const income = screen.getByLabelText(/household earn in a month/);
    expect(document.activeElement).toBe(income);
    await goBack();
    expect(document.activeElement).toBe(screen.getByLabelText("How old are you?"));
  });

  it("leaves initial focus alone and starts at the heading on a short screen", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    try {
      render(<Questionnaire />);
      const age = screen.getByLabelText("How old are you?");
      expect(document.activeElement).toBe(age);
      fireEvent.change(age, { target: { value: "67" } });
      fireEvent.keyDown(age, { key: "Enter" });
      expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1 }));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("focuses the new heading after a choice and on Back across a skipped question", async () => {
    render(<Questionnaire />);
    answerLeadingNumericSteps();
    expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1 }));
    fireEvent.click(screen.getByText("No"));
    expect(document.activeElement).toBe(screen.getByText("Do you already receive any government pension?"));
    const back = screen.getByRole("button", { name: "Back" });
    back.focus();
    await goBack();
    expect(document.activeElement).toBe(screen.getByText("Do you have a disability certificate?"));
  });

  it("announces progress to a screen reader, not only as a bar", () => {
    render(<Questionnaire />);
    const bar = screen.getByRole("progressbar");
    expect(bar.getAttribute("aria-valuenow")).toBe("1");
    expect(bar.getAttribute("aria-valuemax")).toBe("8");
    // The fraction is live, so each advance is spoken.
    const live = document.querySelector('[aria-live="polite"]');
    expect(live?.textContent).toMatch(/1\s*\/\s*8/);
  });

  it("keeps the Urdu progress counter left-to-right in the RTL page", () => {
    langRef.current = "ur-IN";
    render(<Questionnaire />);
    const live = document.querySelector('[aria-live="polite"]');
    const counter = live?.querySelector("bdi");
    expect(counter?.getAttribute("dir")).toBe("ltr");
    expect(counter?.textContent).toMatch(/1\s*\/\s*8/);
  });

  it("offers a way out to the home page from the first step", () => {
    render(<Questionnaire />);
    expect(screen.getByRole("link", { name: /Start again/i })).toBeDefined();
  });

  it("ties the example text to the input instead of using a placeholder", () => {
    render(<Questionnaire />);
    const input = screen.getByLabelText("How old are you?");
    expect(input.getAttribute("placeholder")).toBeNull();
    expect(input.getAttribute("aria-describedby")).toBe("question-example");
    expect(document.getElementById("question-example")?.textContent).toMatch(/For example/);
  });

  it("describes a number with its error only while the message is visible", () => {
    render(<Questionnaire />);
    const age = screen.getByLabelText("How old are you?");
    expect(age.hasAttribute("aria-invalid")).toBe(false);
    expect(age.getAttribute("aria-describedby")).toBe("question-example");

    fireEvent.change(age, { target: { value: "150" } });
    expect(age.getAttribute("aria-invalid")).toBe("true");
    expect(age.getAttribute("aria-describedby")).toBe("question-example question-problem");
    expect(screen.getByRole("status").id).toBe("question-problem");

    fireEvent.change(age, { target: { value: "67" } });
    expect(age.hasAttribute("aria-invalid")).toBe(false);
    expect(age.getAttribute("aria-describedby")).toBe("question-example");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("explains an unusable answer in words, not only by disabling the button", () => {
    render(<Questionnaire />);
    fireEvent.change(screen.getByLabelText("How old are you?"), { target: { value: "999" } });
    expect(screen.getByRole("status").textContent).toBe("Write a whole number from 0 to 120.");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("opens the number keypad on a phone", () => {
    render(<Questionnaire />);
    expect((screen.getByLabelText("How old are you?") as HTMLInputElement).inputMode).toBe("decimal");
  });

  it("advances on Enter, so the keypad's Go key works", () => {
    render(<Questionnaire />);
    const input = screen.getByLabelText("How old are you?");
    fireEvent.change(input, { target: { value: "67" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByLabelText(/household earn in a month/)).toBeDefined();
  });
});

/**
 * Choosing an answer moves on at once, so the second tap of a double tap used to answer the next
 * question unseen. Taps here carry a time and a `detail` of 1, as real ones do; `fireEvent.click`
 * on its own has a `detail` of 0, like a click made with the keyboard.
 */
describe("a double tap", () => {
  // Never goes back between tests: a guard started by one test may still be listening in the next.
  let now = 1_000_000;
  beforeEach(() => {
    now += 1000;
    vi.spyOn(performance, "now").mockImplementation(() => now);
  });

  /** Taps an element. False if the tap was dropped. */
  function tap(element: Element) {
    const event = createEvent.click(element, { detail: 1 });
    Object.defineProperty(event, "timeStamp", { value: now });
    return fireEvent(element, event);
  }
  const heading = () => screen.getByRole("heading", { level: 1 }).textContent;
  const choices = () => within(screen.getByRole("group")).getAllByRole("button");
  const selected = () => choices().filter((b) => b.getAttribute("aria-pressed") === "true");

  function toRationCard() {
    render(<Questionnaire />);
    for (const value of ["67", "1000", "0"]) {
      fireEvent.change(screen.getByRole("textbox"), { target: { value } });
      fireEvent.click(screen.getByText("Next"));
    }
    now += 1000;
  }

  it("moves on one step at every choice question, and a later tap still answers", () => {
    toRationCard();
    // The answer to each question, and the question it must stop at.
    const steps: [string, RegExp][] = [
      ["Priority (PHH)", /married, widowed/],
      ["Widowed", /have a disability certificate/],
      ["No", /already receive any government pension/],
      ["No", /Which state/],
    ];
    for (const [answer, next] of steps) {
      tap(screen.getByText(answer));
      expect(heading()).toMatch(next);
      now += 250;
      for (const choice of choices()) tap(choice);
      expect(heading()).toMatch(next);
      expect(selected()).toEqual([]);
      now += 250;
    }
    tap(screen.getByText("Karnataka"));
    expect(selected().map((b) => b.textContent)).toEqual([expect.stringContaining("Karnataka")]);
  });

  it("on a choice does not press Next on a number question that already has an answer", async () => {
    toRationCard();
    for (const answer of ["Priority (PHH)", "Widowed", "Yes"]) fireEvent.click(screen.getByText(answer));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "80" } });
    fireEvent.click(screen.getByText("Next"));
    await goBack();
    await goBack();
    now += 1000;

    tap(screen.getByText("Yes"));
    now += 250;
    tap(screen.getByText("Next"));
    expect(heading()).toMatch(/What percentage/);
  });

  it("on Next or Back moves one step only", async () => {
    toRationCard();
    await goBack(tap);
    now += 250;
    tap(screen.getByText("Back"));
    expect(heading()).toMatch(/farmland do you own/);

    now += 500;
    tap(screen.getByText("Next"));
    now += 250;
    tap(choices()[2]);
    expect(heading()).toMatch(/ration card/);
  });

  it("on the last button does not press anything on the results page", async () => {
    toRationCard();
    for (const answer of ["Priority (PHH)", "Widowed", "No", "No", "Karnataka"]) {
      fireEvent.click(screen.getByText(answer));
    }
    now += 1000;
    tap(screen.getByText("Show what I can get"));
    await waitFor(() => expect(push).toHaveBeenCalledTimes(1));
    cleanup(); // the questions are gone, and the results are in their place
    const link = document.body.appendChild(document.createElement("a"));
    now += 250;
    expect(tap(link)).toBe(false);
    now += 250;
    expect(tap(link)).toBe(true);
    link.remove();
  });

  it("does not hold up answers given with the keyboard", () => {
    toRationCard();
    fireEvent.click(screen.getByText("Priority (PHH)"));
    fireEvent.click(screen.getByText("Widowed"));
    expect(heading()).toMatch(/have a disability certificate/);
  });
});

describe("the message for a number that is not allowed", () => {
  const type = (value: string) =>
    fireEvent.change(screen.getByRole("textbox"), { target: { value } });
  const next = (value: string) => {
    type(value);
    fireEvent.click(screen.getByText("Next"));
  };

  it("says which numbers the question takes", () => {
    render(<Questionnaire />);
    for (const age of ["121", "-1", "67.5"]) {
      type(age);
      expect(screen.getByRole("status").textContent).toBe("Write a whole number from 0 to 120.");
    }
    next("67");
    type("-5");
    expect(screen.getByRole("status").textContent).toBe("Write 0 or a larger number.");
    next("1000");
    type("-1");
    expect(screen.getByRole("status").textContent).toBe("Write 0 or a larger number.");
    next("0");
    fireEvent.click(screen.getByText("Antyodaya (AAY)"));
    fireEvent.click(screen.getByText("Widowed"));
    fireEvent.click(screen.getByText("Yes"));
    type("101");
    expect(screen.getByRole("status").textContent).toBe("Write a number from 0 to 100.");
    // A certificate can say 40.5%, so this message must not ask for a whole number.
    type("40.5");
    expect(screen.queryByRole("status")).toBeNull();
    expect((screen.getByText("Next") as HTMLButtonElement).disabled).toBe(false);
  });

  it("takes the lowest and the highest number of each question", () => {
    const accepts = (value: string) => {
      type(value);
      expect(screen.queryByRole("status"), value).toBeNull();
      expect((screen.getByText("Next") as HTMLButtonElement).disabled, value).toBe(false);
    };
    render(<Questionnaire />);
    accepts("120");
    accepts("0");
    next("67");
    accepts("99999999");
    accepts("0");
    next("1000");
    accepts("2.5");
    accepts("0");
    next("0");
    fireEvent.click(screen.getByText("Antyodaya (AAY)"));
    fireEvent.click(screen.getByText("Widowed"));
    fireEvent.click(screen.getByText("Yes"));
    accepts("100");
    accepts("0");
  });
});

describe("without a connection on the last question", () => {
  const goToLastQuestion = () => {
    render(<Questionnaire />);
    answerLeadingNumericSteps();
    fireEvent.click(screen.getByText("No"));
    fireEvent.click(screen.getByText("No"));
    fireEvent.click(screen.getByText("Bihar"));
  };
  const submit = () => fireEvent.click(screen.getByText("Show what I can get"));

  it("opens the results from the copy fetched while answering", async () => {
    goToLastQuestion();
    expect(prefetch).toHaveBeenCalledExactlyOnceWith("/en-IN/results/");
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    submit();
    await waitFor(() => expect(push).toHaveBeenCalledWith("/en-IN/results/"));
  });

  it("keeps the answers and says so when that copy is too old", async () => {
    goToLastQuestion();
    const later = Date.now() + 6 * 60_000;
    vi.spyOn(Date, "now").mockReturnValue(later);
    const onLine = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    submit();
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Something went wrong. Please try again.",
    );
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /Bihar/ }).getAttribute("aria-pressed")).toBe("true");

    onLine.mockReturnValue(true);
    fireEvent(window, new Event("online"));
    expect(prefetch).toHaveBeenCalledTimes(2);
    submit();
    await waitFor(() => expect(push).toHaveBeenCalledWith("/en-IN/results/"));
  });
});
