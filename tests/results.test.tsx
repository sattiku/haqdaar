import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, waitFor, within } from "@testing-library/react";
import SchemeCard from "@/components/SchemeCard";
import { formatCheckedOn } from "@/lib/formatDate";

const push = vi.fn();
const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
const { langRef } = vi.hoisted(() => ({ langRef: { current: "en-IN" } }));
vi.mock("next/navigation", () => ({
  useParams: () => ({ lang: langRef.current }),
  useRouter: () => ({ push }),
}));

afterEach(() => {
  cleanup();
  push.mockClear();
  scrollTo.mockClear();
  langRef.current = "en-IN";
});

import ResultsPage from "@/app/[lang]/results/page";
import { setPendingResults, takePendingResults } from "@/lib/resultsStore";

const result = {
  schemeId: "fixture",
  outcome: "qualifies" as const,
  explanation: {
    headline: "Fixture Pension",
    whatYouGet: "₹1,000 a month",
    documents: ["Aadhaar card", "Bank passbook"],
    whereToGo: "Block Development Office",
    whyRejected: ["Name mismatch"],
    nextStep: "Take your papers to the office.",
  },
  sources: [{ url: "https://example.gov.in/f", checkedOn: "2026-08-19" }],
  stateTopUpPossible: true,
  failedCriteria: [],
};

const nearMissResult = {
  schemeId: "pmjay-fixture",
  outcome: "near_miss" as const,
  explanation: {
    headline: "Fixture Health Cover",
    whatYouGet: "₹5,00,000 a year",
    documents: ["Aadhaar card"],
    whereToGo: "Common Service Centre",
    whyRejected: ["Check your name in the 2011 deprivation census list at the CSC."],
    nextStep: "Ask the CSC to look up your name.",
  },
  sources: [{ url: "https://example.gov.in/pmjay", checkedOn: "2026-08-19" }],
  stateTopUpPossible: false,
  failedCriteria: [
    "You are 70 years old or above",
    "Your household is on the BPL (Below Poverty Line) list",
  ],
};

describe("SchemeCard", () => {
  it("shows the benefit, every document, and where to go", () => {
    render(<SchemeCard result={result} langCode="en-IN" />);
    expect(screen.getByText(/₹1,000/)).toBeDefined();
    expect(screen.getByText("Aadhaar card")).toBeDefined();
    expect(screen.getByText("Bank passbook")).toBeDefined();
    expect(screen.getByText(/Block Development Office/)).toBeDefined();
  });

  it("always shows the source link and its check date", () => {
    render(<SchemeCard result={result} langCode="en-IN" />);
    const link = screen.getByRole("link", { name: /government page/i });
    expect(link.getAttribute("href")).toBe("https://example.gov.in/f");
    // The date is shown in the reader's own language, not as the raw ISO string the rule
    // file stores. Assert on the rendered form, and that the ISO string is NOT on screen.
    expect(screen.getByText(new RegExp(formatCheckedOn("2026-08-19", "en-IN")))).toBeDefined();
    expect(screen.queryByText(/2026-08-19/)).toBeNull();
  });

  it.each([
    ["kn-IN", "en-IN"], // no scheme translation, so the text is still English
    ["ta-IN", undefined],
  ])("marks the scheme's own text as English on a card in %s: %s", (langCode, expected) => {
    render(<SchemeCard result={nearMissResult} langCode={langCode} />);
    const { explanation, failedCriteria } = nearMissResult;
    for (const text of [
      explanation.headline,
      explanation.whatYouGet,
      explanation.whereToGo,
      explanation.nextStep,
      ...explanation.documents,
      ...explanation.whyRejected,
      ...failedCriteria,
    ]) {
      expect(screen.getByText(text).closest<HTMLElement>("[lang]")?.lang, text).toBe(expected);
    }
    for (const heading of screen.getAllByRole("heading", { level: 4 })) {
      expect(heading.closest("[lang]"), heading.textContent ?? "").toBeNull();
    }
  });

  it("says a state top-up may exist without naming an amount", () => {
    render(<SchemeCard result={result} langCode="en-IN" />);
    const note = screen.getByText(/state may add more money/i);
    expect(note.textContent).not.toMatch(/₹\s?\d/);
  });

  it("renders whyRejected for a near-miss result, not only for not_eligible", () => {
    // This is the requirement the whole task exists for: PM-JAY qualifies people 70+ on
    // age alone, and everyone under 70 is a near_miss whose only guidance to "go check
    // your own name" lives in whyRejected. If the card gates whyRejected on outcome, this
    // guidance silently disappears for the exact people who need it.
    render(<SchemeCard result={nearMissResult} langCode="en-IN" />);
    expect(
      screen.getByText(/Check your name in the 2011 deprivation census list/),
    ).toBeDefined();
  });

  it("renders the next step, which is the plain restatement of what to actually do", () => {
    render(<SchemeCard result={result} langCode="en-IN" />);
    expect(screen.getByText("What to do next")).toBeDefined();
    expect(screen.getByText("Take your papers to the office.")).toBeDefined();
  });

  it("renders EVERY failed criterion on a near miss, not just the blocking one", () => {
    // `Determination.blocking` is only failedCriteria[0]: for a 58-year-old with no ration
    // card it names the BPL list and silently omits that he is two years short. The card
    // must show the whole set, or the near-miss reason is a half-truth.
    render(<SchemeCard result={nearMissResult} langCode="en-IN" />);
    expect(screen.getByText("Rules you do not meet")).toBeDefined();
    expect(screen.getByText("You are 70 years old or above")).toBeDefined();
    expect(
      screen.getByText("Your household is on the BPL (Below Poverty Line) list"),
    ).toBeDefined();
  });

  it("does not print the same sentence twice when nextStep only repeats the rule", () => {
    // The offline stub builds nextStep out of the failed criteria themselves, so without
    // this the card shows one sentence under two different headings.
    const echoed = {
      ...nearMissResult,
      explanation: { ...nearMissResult.explanation, nextStep: "You are 70 years old or above" },
    };
    render(<SchemeCard result={echoed} langCode="en-IN" />);
    expect(screen.queryByText("What to do next")).toBeNull();
    expect(screen.getAllByText("You are 70 years old or above")).toHaveLength(1);
  });

  it("does not tell a qualifying person about rules they do not meet", () => {
    render(<SchemeCard result={result} langCode="en-IN" />);
    expect(screen.queryByText("Rules you do not meet")).toBeNull();
  });
});

describe("ResultsPage empty state", () => {
  it("sends the person back to answer again instead of showing an empty results page", async () => {
    // Drain any leftover pending value so this test is independent of what earlier tests
    // in this file may have left behind, then render as a direct/refreshed visit would.
    takePendingResults();
    render(<ResultsPage />);

    await waitFor(() =>
      expect(screen.getByText(/could not find your answers/i)).toBeDefined(),
    );
    // Must not render an empty "you qualify for nothing" results page.
    expect(screen.queryByText("You appear to meet the rules for these")).toBeNull();
    expect(screen.queryByText("These do not apply to you now")).toBeNull();
  });
});

describe("ResultsPage with pending results", () => {
  it("groups a near-miss scheme under its heading and still shows whyRejected", async () => {
    setPendingResults({ results: [nearMissResult], langCode: "en-IN" });
    render(<ResultsPage />);

    await waitFor(() => expect(screen.getByText("You are close to these")).toBeDefined());
    expect(
      screen.getByText(/Check your name in the 2011 deprivation census list/),
    ).toBeDefined();
  });
});

describe("ResultsPage groups", () => {
  const notEligibleResult = {
    ...nearMissResult,
    schemeId: "not-eligible-fixture",
    outcome: "not_eligible" as const,
    explanation: { ...nearMissResult.explanation, headline: "Fixture Widow Pension" },
  };

  it("shows each scheme under the heading for its own outcome", async () => {
    setPendingResults({ results: [notEligibleResult, nearMissResult, result], langCode: "en-IN" });
    render(<ResultsPage />);
    await screen.findByText("Fixture Pension");

    const groups = screen.getAllByRole("heading", { level: 2 }).map((heading) => [
      heading.textContent,
      within(heading.closest("section")!)
        .getAllByRole("heading", { level: 3 })
        .map((card) => card.textContent),
    ]);
    expect(groups).toEqual([
      ["You appear to meet the rules for these", ["Fixture Pension"]],
      ["You are close to these", ["Fixture Health Cover"]],
      ["These do not apply to you now", ["Fixture Widow Pension"]],
    ]);
  });

  it("says that this is not a decision", async () => {
    setPendingResults({ results: [result], langCode: "en-IN" });
    render(<ResultsPage />);
    expect(await screen.findByText(/This is not a decision/)).toBeDefined();
  });
});

describe("ResultsPage focus", () => {
  // The button that had focus goes away with the last question. Without this a
  // screen-reader user is left on <body> and is not told that the results are there.
  it.each(["en-IN", "ur-IN"])("moves focus to the heading when the results open in %s", async (langCode) => {
    langRef.current = langCode;
    setPendingResults({ results: [result], langCode });
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    try {
      const { rerender } = render(<ResultsPage />);
      const heading = await screen.findByRole("heading", { level: 1 });
      expect(document.activeElement).toBe(heading);
      // The page opens at the top, so moving focus must not scroll it.
      expect(focus).toHaveBeenCalledWith({ preventScroll: true });

      // Only once: a later render must not pull focus away from what someone is reading.
      screen.getAllByRole("button")[0].focus();
      rerender(<ResultsPage />);
      expect(document.activeElement).not.toBe(heading);
    } finally {
      focus.mockRestore();
    }
  });

  it("leaves focus alone when there are no answers to show", async () => {
    takePendingResults();
    render(<ResultsPage />);
    await waitFor(() => expect(screen.getByText(/could not find your answers/i)).toBeDefined());
    expect(document.activeElement).toBe(document.body);
  });
});

describe("ResultsPage scroll position", () => {
  it.each(["en-IN", "ta-IN"])("opens at the top, once, in %s", async (langCode) => {
    langRef.current = langCode;
    setPendingResults({ results: [result], langCode });
    const { rerender } = render(<ResultsPage />);
    await screen.findByText("Fixture Pension");
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0, behavior: "instant" });

    // A later render must not take someone away from what they are reading.
    rerender(<ResultsPage />);
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it("does not scroll when there are no answers to show", async () => {
    takePendingResults();
    render(<ResultsPage />);
    await screen.findByText(/could not find your answers/i);
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

describe("ResultsPage unreviewed-language label", () => {
  it("labels an unreviewed language on the results screen too, not only the questionnaire", async () => {
    langRef.current = "ta-IN";
    setPendingResults({ results: [result], langCode: "ta-IN" });
    render(<ResultsPage />);
    await waitFor(() => expect(screen.getByText(/கணினியால் மொழிபெயர்/)).toBeDefined());
  });

  it("shows no such label in English", async () => {
    setPendingResults({ results: [result], langCode: "en-IN" });
    render(<ResultsPage />);
    await waitFor(() => expect(screen.getByText("Fixture Pension")).toBeDefined());
    expect(screen.queryByText(/translated by a computer/i)).toBeNull();
  });
});

describe("§13 accessibility of the results page", () => {
  it("has exactly one h1, so the heading outline does not start at h2", () => {
    setPendingResults({ results: [result], langCode: "en-IN" });
    render(<ResultsPage />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("gives the source link a 44px target rather than a bare inline link", () => {
    render(<SchemeCard result={result} langCode="en-IN" />);
    const link = screen.getByRole("link", { name: /government page/i });
    expect(link.className).toMatch(/min-h-11/);
  });
});

describe("helpline links", () => {
  it.each([
    ["en-IN", "Helpline: 14555.", "14555", "tel:14555", null],
    ["en-IN", "Helpline: 1800 2676 888.", "1800 2676 888", "tel:18002676888", null],
    ["hi-IN", "हेल्पलाइन: 14555।", "14555", "tel:14555", null],
    ["ur-IN", "ہیلپ لائن: 1800 2676 888۔", "1800 2676 888", "tel:18002676888", "ltr"],
  ])("links the helpline in %s (%s)", (langCode, whereToGo, text, href, dir) => {
    const withPhone = {
      ...result,
      explanation: {
        ...result.explanation,
        whereToGo,
        nextStep: `Call ${text} if needed.`,
      },
    };
    render(<SchemeCard result={withPhone} langCode={langCode} />);
    const links = screen.getAllByRole("link", { name: text });
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link.getAttribute("href")).toBe(href);
      expect(link.getAttribute("dir")).toBe(dir);
      expect(link.className).toMatch(/min-h-11/);
    }
  });

  it("does not turn amounts, ages, years or longer numbers into phone links", () => {
    const noPhone = {
      ...nearMissResult,
      explanation: {
        ...nearMissResult.explanation,
        whereToGo: "Office opened in 2011. Ref 114555, fee ₹14555, age 70.",
        nextStep: "Bring ₹5,00,000 paper or code 145550.",
      },
    };
    render(<SchemeCard result={noPhone} langCode="en-IN" />);
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute("href")).toBe("https://example.gov.in/pmjay");
  });
});
