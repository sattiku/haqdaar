import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor, within } from "@testing-library/react";
import SchemeCard from "@/components/SchemeCard";
import { formatCheckedOn } from "@/lib/formatDate";
import { SITE_URL } from "@/lib/config";
import { t } from "@/content/i18n";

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
import { resultsFor } from "@/lib/explain/results";
import { LANGUAGES } from "@/lib/languages";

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

const answers = {
  ageYears: 30,
  monthlyHouseholdIncomeInr: 9000,
  landOwnedAcres: 1,
  rationCard: "priority",
  maritalStatus: "married",
  hasDisability: false,
  disabilityPercent: null,
  alreadyReceivesGovernmentPension: false,
  stateCode: "BR",
} as const;

describe("helpline numbers", () => {
  it.each(LANGUAGES.map(({ code }) => code))("can be tapped to call, and no other number (%s)", async (code) => {
    const results = await resultsFor(answers, code);
    const { container } = render(
      results.map((r) => <SchemeCard key={r.schemeId} result={r} langCode={code} />),
    );
    const calls = [...container.querySelectorAll('a[href^="tel:"]')];
    expect(new Set(calls.map((a) => a.getAttribute("href")))).toEqual(
      new Set(["tel:14555", "tel:18002676888"]),
    );
    for (const a of calls) {
      expect(a.textContent?.replaceAll("\u00a0", " ")).toMatch(/^(14555|1800 2676 888)$/);
    }
    // Each number on the page is a link.
    expect(container.textContent?.match(/14555|1800[ \u00a0]2676[ \u00a0]888/g)).toHaveLength(calls.length);
  });

  it.each(["en-IN", "hi-IN", "ur-IN"])("keep the text before and after them under Where to go (%s)", async (code) => {
    const results = await resultsFor(answers, code);
    // Some office has text on both sides of its number, or this test would prove nothing.
    expect(results.some((r) => /\S.*(14555|1800 2676 888).*\S/.test(r.explanation.whereToGo))).toBe(true);
    for (const r of results) {
      const { unmount } = render(<SchemeCard result={r} langCode={code} />);
      const office = screen.getByRole("heading", { name: t(code, "results.office") }).closest("section")!;
      // Urdu cards keep numbers together with marks that cannot be seen and spaces that do not break.
      const shown = office.querySelector("p")!.textContent!.replace(/[\u2066\u2069]/g, "").replaceAll("\u00a0", " ");
      expect(shown, r.schemeId).toBe(r.explanation.whereToGo);
      unmount();
    }
  });
});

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

  it("names the website in each source link, keeping same-site links apart by number", () => {
    const twoSources = {
      ...result,
      sources: [
        { url: "https://www.pib.gov.in/one", checkedOn: "2026-08-19" },
        { url: "https://pib.gov.in/two", checkedOn: "2026-08-19" },
      ],
    };
    render(<SchemeCard result={twoSources} langCode="ur-IN" />);
    const first = screen.getByRole("link", { name: /1 \(pib\.gov\.in\)/ });
    const second = screen.getByRole("link", { name: /2 \(pib\.gov\.in\)/ });
    expect(first.getAttribute("href")).toBe("https://www.pib.gov.in/one");
    expect(second.getAttribute("href")).toBe("https://pib.gov.in/two");
    // Hostnames stay left-to-right on an RTL page and do not repeat in print.
    for (const link of [first, second]) {
      const host = link.querySelector("bdi");
      expect(host?.getAttribute("dir")).toBe("ltr");
      expect(host?.className).toMatch(/print:hidden/);
      expect(host?.className).toMatch(/break-all/);
    }
  });

  it("keeps the source label and hostname in one span so the space shows", () => {
    render(<SchemeCard result={result} langCode="en-IN" />);
    const link = screen.getByRole("link", { name: /Government page for this/ });
    const span = link.querySelector("span");
    expect(span).not.toBeNull();
    expect(span?.querySelector("bdi")).not.toBeNull();
    expect(span?.textContent).toMatch(/Government page for this/);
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

  it("says on every Hindi card that a computer translated the scheme details", async () => {
    for (const r of await resultsFor(answers, "hi-IN")) {
      expect(r.translationNote, r.schemeId).toBeTruthy();
      const { unmount } = render(<SchemeCard result={r} langCode="hi-IN" />);
      expect(screen.getByText(r.translationNote!)).toBeDefined();
      unmount();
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

  it("goes to the questions when the person starts again", async () => {
    takePendingResults();
    render(<ResultsPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Start again" }));
    expect(push).toHaveBeenCalledExactlyOnceWith("/en-IN/questions/");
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

describe("Printed results", () => {
  it.each([["en-IN", "en-IN"], ["kn-IN", "en-IN"], ["ur-IN", null]])(
    "prints only the names of schemes that do not apply in %s", async (langCode, textLang) => {
      langRef.current = langCode;
      const ineligible = {
        ...result,
        schemeId: "ineligible-fixture",
        outcome: "not_eligible" as const,
        explanation: { ...result.explanation, headline: "Fixture Ineligible Pension" },
      };
      setPendingResults({ results: [result, nearMissResult, ineligible], langCode });
      const { container } = render(<ResultsPage />);
      await screen.findByText("Fixture Pension");

      const group = screen.getByRole("heading", { name: t(langCode, "results.notEligible.heading") }).closest("section")!;
      const card = within(group).getByRole("article");
      expect(within(card).getByRole("heading", { level: 3 }).textContent).toBe("Fixture Ineligible Pension");
      expect(card.parentElement?.classList.contains("print:hidden")).toBe(true);
      const list = group.querySelector("ul.hidden")!;
      expect(list.classList.contains("print:block")).toBe(true);
      expect(list.getAttribute("lang")).toBe(textLang);
      expect([...list.querySelectorAll("li")].map((item) => item.textContent)).toEqual(["Fixture Ineligible Pension"]);
      expect(container.querySelectorAll("ul.hidden")).toHaveLength(1);
      for (const headingKey of ["results.qualifies.heading", "results.nearMiss.heading"] as const) {
        const section = screen.getByRole("heading", { name: t(langCode, headingKey) }).closest("section")!;
        expect(within(section).getByRole("article").parentElement?.classList.contains("print:hidden")).toBe(false);
      }
    },
  );

  it("opens the print window from the button", async () => {
    // jsdom has no print window of its own.
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    try {
      setPendingResults({ results: [result], langCode: "en-IN" });
      render(<ResultsPage />);
      fireEvent.click(await screen.findByRole("button", { name: "Print this list" }));
      expect(print).toHaveBeenCalledTimes(1);
    } finally {
      print.mockRestore();
    }
  });

  it.each(LANGUAGES.map(({ code }) => code))("prints the site address inline and left to right in %s", async (langCode) => {
    langRef.current = langCode;
    setPendingResults({ results: [result], langCode });
    render(<ResultsPage />);
    await screen.findByText("Fixture Pension");

    const addresses = screen.getAllByText(SITE_URL);
    expect(addresses).toHaveLength(1);
    expect(addresses[0].getAttribute("dir")).toBe("ltr");
    expect(addresses[0].classList.contains("hidden")).toBe(true);
    expect(addresses[0].classList.contains("print:inline")).toBe(true);
    expect(addresses[0].tagName).toBe("SPAN");
    expect(addresses[0].parentElement?.tagName).toBe("P");
    expect(addresses[0].parentElement?.textContent).toBe(
      `${t(langCode, "results.disclaimer")} ${SITE_URL}`,
    );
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

describe("ResultsPage start again link", () => {
  it.each(["en-IN", "hi-IN"])("links back to the first question in the same language (%s)", async (langCode) => {
    langRef.current = langCode;
    setPendingResults({ results: [result], langCode });
    render(<ResultsPage />);
    await screen.findByText("Fixture Pension");
    const link = screen.getByRole("link", { name: langCode === "en-IN" ? "Start again" : /फिर/ });
    expect(link.getAttribute("href")).toMatch(new RegExp(`^/${langCode}/questions/?$`));
    // Hidden on the printed page, like the print button beside it.
    expect(link.closest(".print\\:hidden")).not.toBeNull();
  });
});
