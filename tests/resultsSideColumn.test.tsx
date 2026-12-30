import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { SITE_URL } from "@/lib/config";
import { t } from "@/content/i18n";
import { LANGUAGES } from "@/lib/languages";
import { setPendingResults } from "@/lib/resultsStore";

const push = vi.fn();
const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
const { langRef } = vi.hoisted(() => ({ langRef: { current: "en-IN" } }));
vi.mock("next/navigation", () => ({
  useParams: () => ({ lang: langRef.current }),
  useRouter: () => ({ push }),
}));

import ResultsPage from "@/app/[lang]/results/page";

afterEach(() => {
  cleanup();
  push.mockClear();
  scrollTo.mockClear();
  langRef.current = "en-IN";
});

const result = {
  schemeId: "fixture",
  outcome: "qualifies" as const,
  explanation: {
    headline: "Fixture Pension",
    whatYouGet: "₹1,000 a month",
    documents: ["Aadhaar card"],
    whereToGo: "Block Development Office",
    whyRejected: ["Name mismatch"],
    nextStep: "Take your papers to the office.",
  },
  sources: [],
  stateTopUpPossible: false,
  failedCriteria: [],
};

describe("ResultsPage sticky side column", () => {
  it.each(LANGUAGES.map(({ code }) => code))(
    "keeps only the title and buttons sticky and places notes above the first group in %s",
    async (langCode) => {
      langRef.current = langCode;
      setPendingResults({ results: [result], langCode });
      render(<ResultsPage />);

      const heading = await screen.findByRole("heading", { level: 1 });
      const stickyColumn = heading.closest(".lg\\:sticky");
      const resultsColumn = stickyColumn?.nextElementSibling ?? null;
      const printButton = screen.getByRole("button", { name: t(langCode, "results.print") });
      const startAgainLink = screen.getByRole("link", { name: t(langCode, "nav.exit") });
      const disclaimer = screen.getByText(SITE_URL).parentElement;
      const firstGroupHeading = screen.getAllByRole("heading", { level: 2 })[0];

      expect(stickyColumn?.contains(heading)).toBe(true);
      expect(stickyColumn?.contains(printButton)).toBe(true);
      expect(stickyColumn?.contains(startAgainLink)).toBe(true);

      if (!disclaimer) throw new Error("Expected disclaimer paragraph");
      expect(stickyColumn?.contains(disclaimer)).toBe(false);
      expect(resultsColumn?.contains(disclaimer)).toBe(true);
      expect(disclaimer.closest(".print\\:hidden")).toBeNull();

      // DOM order stays title -> buttons -> notes -> first group for phones and screen readers.
      expect(
        startAgainLink.compareDocumentPosition(disclaimer) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).not.toBe(0);

      const language = LANGUAGES.find((entry) => entry.code === langCode);
      if (language && !language.nativeSpeakerReviewed) {
        const unreviewed = screen.getByText(t(langCode, "language.unreviewed"));
        expect(stickyColumn?.contains(unreviewed)).toBe(false);
        expect(resultsColumn?.contains(unreviewed)).toBe(true);
        expect(unreviewed.closest(".print\\:hidden")).toBeNull();
        expect(
          disclaimer.compareDocumentPosition(unreviewed) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).not.toBe(0);
        expect(
          unreviewed.compareDocumentPosition(firstGroupHeading) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).not.toBe(0);
      } else {
        expect(
          disclaimer.compareDocumentPosition(firstGroupHeading) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).not.toBe(0);
      }
    },
  );
});
