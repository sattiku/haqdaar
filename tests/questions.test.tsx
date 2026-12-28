import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  createEvent,
  fireEvent,
  cleanup,
  waitFor,
  within,
} from "@testing-library/react";

const push = vi.fn();
const { langRef } = vi.hoisted(() => ({ langRef: { current: "en-IN" } }));
vi.mock("next/navigation", () => ({
  useParams: () => ({ lang: langRef.current }),
  useRouter: () => ({ push }),
}));

afterEach(() => {
  cleanup();
  history.replaceState(null, "");
  push.mockClear();
  vi.restoreAllMocks();
  takePendingResults();
  langRef.current = "en-IN";
});

import Questionnaire from "@/app/[lang]/questions/page";
import { takePendingResults } from "@/lib/resultsStore";
import { resultsFor } from "@/lib/explain/results";
import { SCHEME_TRANSLATIONS } from "@/content/schemes";

/** Walks the four leading numeric steps with fixed, valid values so each test can start
 * from the ration-card step without repeating this boilerplate. */
function answerLeadingNumericSteps() {
  fireEvent.change(screen.getByLabelText("How old are you?"), { target: { value: "67" } });
  fireEvent.click(screen.getByText("Next"));
  fireEvent.change(screen.getByLabelText(/household earn in a month/), {
    target: { value: "1000" },
  });
  fireEvent.click(screen.getByText("Next"));
  fireEvent.change(screen.getByLabelText(/farmland do you own, in acres/), { target: { value: "0" } });
  fireEvent.click(screen.getByText("Next"));
  fireEvent.change(screen.getByLabelText(/live in your home/), { target: { value: "2" } });
  fireEvent.click(screen.getByText("Next"));
  fireEvent.click(screen.getByText("Antyodaya (AAY)"));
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
    expect(screen.getByRole("spinbutton")).toHaveProperty("value", "");
    history.back();
    await waitFor(() => expect(history.state).toEqual({ home: true }));
  });

  it("keeps only the step in history and mixes browser and on-page Back", async () => {
    render(<Questionnaire />);
    const address = location.href;
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "67" } });
    fireEvent.click(screen.getByText("Next"));
    expect(history.state).toEqual({ haqdaarStep: 2 });
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "3500" } });
    fireEvent.click(screen.getByText("Next"));
    expect(history.state).toEqual({ haqdaarStep: 3 });
    expect(location.href).toBe(address);

    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "12" } });
    history.back();
    await screen.findByLabelText(/household earn in a month/);
    expect(screen.getByRole("spinbutton")).toHaveProperty("value", "3500");
    fireEvent.click(screen.getByText("Back"));
    await screen.findByLabelText("How old are you?");
    expect(screen.getByRole("spinbutton")).toHaveProperty("value", "67");
    expect(history.state).toEqual({ haqdaarStep: 1 });

    history.forward();
    await screen.findByLabelText(/household earn in a month/);
    expect(screen.getByRole("spinbutton")).toHaveProperty("value", "3500");
  });

  it("traverses only the questions shown when the disability percentage is skipped", async () => {
    render(<Questionnaire />);
    answerLeadingNumericSteps();
    fireEvent.click(screen.getByText("No"));
    expect(history.state).toEqual({ haqdaarStep: 8 });
    history.back();
    await screen.findByText("Do you have a disability certificate?");
    history.forward();
    await screen.findByText("Do you already receive any government pension?");
    history.back();
    await screen.findByText("Do you have a disability certificate?");
    fireEvent.click(screen.getByText("Yes"));
    expect(history.state).toEqual({ haqdaarStep: 8 });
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

  /** Answers the rest of the form and presses the last button. */
  function finish() {
    fireEvent.click(screen.getByText("No")); // hasDisability = false, skips the percent step
    fireEvent.click(screen.getByText("No")); // alreadyReceivesGovernmentPension = false
    fireEvent.click(screen.getByText("Karnataka"));
    fireEvent.click(screen.getByText("Show what I can get"));
  }

  it("works out the results from all ten answers without sending them anywhere", async () => {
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
          householdSize: 2,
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
});

describe("accessible choice answers", () => {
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
    render(<Questionnaire />);
    answerLeadingNumericSteps();
    fireEvent.click(screen.getByText("No"));
    fireEvent.click(screen.getByText("No"));

    const state = screen.getByRole("button", { name: "Kerala" });
    state.scrollIntoView = vi.fn();
    fireEvent.mouseDown(state);
    state.focus();
    expect(state.scrollIntoView).not.toHaveBeenCalled();
    state.blur();

    fireEvent.keyDown(document, { key: "Tab" });
    state.focus();
    expect(state.scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: "nearest" }));
    expect(state.getAttribute("aria-pressed")).toBe("false");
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

  /** Sets `validity.badInput` the way a browser does for unparseable number text like "-" or "60-". */
  function setBadInput(input: HTMLInputElement, badInput: boolean) {
    Object.defineProperty(input, "validity", {
      value: { badInput },
      configurable: true,
    });
  }

  it("shows the number message for badInput such as '-' or '60-' and clears it when fixed or cleared", async () => {
    render(<Questionnaire />);
    const age = screen.getByLabelText("How old are you?") as HTMLInputElement;
    const next = () => screen.getByRole("button", { name: "Next" }) as HTMLButtonElement;

    // Empty box shows no message.
    expect(screen.queryByRole("status")).toBeNull();

    // Typing "-" leaves the input value "" in browsers, so React may only deliver `input`.
    setBadInput(age, true);
    fireEvent.input(age);
    expect(screen.getByRole("status").textContent).toMatch(/Write a number/i);
    expect(next().disabled).toBe(true);

    // Clearing "-" back to an empty box clears the message.
    setBadInput(age, false);
    fireEvent.input(age);
    expect(screen.queryByRole("status")).toBeNull();
    expect(next().disabled).toBe(true);

    // Typing "60-" sets badInput with value "", then fixing to "60" clears it.
    fireEvent.change(age, { target: { value: "60" } });
    expect(screen.queryByRole("status")).toBeNull();
    setBadInput(age, true);
    fireEvent.change(age, { target: { value: "" } });
    expect(screen.getByRole("status").textContent).toMatch(/Write a number/i);
    expect(next().disabled).toBe(true);

    setBadInput(age, false);
    fireEvent.change(age, { target: { value: "60" } });
    expect(screen.queryByRole("status")).toBeNull();
    expect(next().disabled).toBe(false);

    // Moving to the next question and going back from badInput both leave no stale message.
    fireEvent.click(next());
    const income = screen.getByLabelText(/household earn in a month/) as HTMLInputElement;
    expect(screen.queryByRole("status")).toBeNull();
    setBadInput(income, true);
    fireEvent.input(income);
    expect(screen.getByRole("status").textContent).toMatch(/Write a number/i);
    await goBack();
    expect(screen.queryByRole("status")).toBeNull();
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
    expect(bar.getAttribute("aria-valuemax")).toBe("9");
    // The fraction is live, so each advance is spoken.
    const live = document.querySelector('[aria-live="polite"]');
    expect(live?.textContent).toMatch(/1\s*\/\s*9/);
  });

  it("keeps the Urdu progress counter left-to-right in the RTL page", () => {
    langRef.current = "ur-IN";
    render(<Questionnaire />);
    const live = document.querySelector('[aria-live="polite"]');
    const counter = live?.querySelector("bdi");
    expect(counter?.getAttribute("dir")).toBe("ltr");
    expect(counter?.textContent).toMatch(/1\s*\/\s*9/);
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

  it("explains an unusable answer in words, not only by disabling the button", () => {
    render(<Questionnaire />);
    fireEvent.change(screen.getByLabelText("How old are you?"), { target: { value: "999" } });
    expect(screen.getByRole("status").textContent).toMatch(/Write a number/i);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("releases a focused number field on wheel without cancelling page scrolling", () => {
    render(<Questionnaire />);
    const age = screen.getByLabelText("How old are you?") as HTMLInputElement;
    fireEvent.change(age, { target: { value: "67" } });
    age.focus();
    expect(document.activeElement).toBe(age);

    expect(fireEvent.wheel(age, { deltaY: 100, cancelable: true })).toBe(true);
    expect(document.activeElement).not.toBe(age);
    expect(age.value).toBe("67");
    expect(age.inputMode).toBe("decimal");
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
    for (const value of ["67", "1000", "0", "2"]) {
      fireEvent.change(screen.getByRole("spinbutton"), { target: { value } });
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
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "80" } });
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
    expect(heading()).toMatch(/live in your home/);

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
