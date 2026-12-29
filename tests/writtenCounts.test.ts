import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { SCHEMES } from "@/lib/rules";
import { LANGUAGES } from "@/lib/languages";
import { FOOTER_NOTE } from "@/content/landing";

// The counts are written by hand in a few places people read. If a scheme or a
// language is added and one of those places is left behind, this names the file.
const WORDS = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight",
  "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen",
  "sixteen", "seventeen", "eighteen", "nineteen", "twenty",
];
const word = (n: number) => WORDS[n];
const capitalised = (n: number) => word(n)[0].toUpperCase() + word(n).slice(1);

// Hindi number words, for the footer note on the home page.
const HINDI = [
  "शून्य", "एक", "दो", "तीन", "चार", "पाँच", "छह", "सात", "आठ", "नौ", "दस",
  "ग्यारह", "बारह", "तेरह", "चौदह", "पंद्रह", "सोलह", "सत्रह", "अठारह", "उन्नीस", "बीस",
];

const read = (file: string) => readFileSync(file, "utf8");
const unreviewed = LANGUAGES.filter((l) => !l.nativeSpeakerReviewed).length;

describe("written counts", () => {
  it("says how many schemes there are, everywhere it is written", () => {
    expect(read("README.md"), "README.md").toContain(
      `${word(SCHEMES.length)} central government schemes`,
    );
    expect(read("packages/rules/README.md"), "packages/rules/README.md").toContain(
      `${SCHEMES.length} Indian central government schemes`,
    );
    expect(read("packages/rules/package.json"), "packages/rules/package.json").toContain(
      `${SCHEMES.length} Indian central government schemes`,
    );
  });

  it("says how many languages are unreviewed, everywhere it is written", () => {
    const phrase = `${capitalised(unreviewed)} of the ${word(LANGUAGES.length)} languages`;
    expect(read("README.md"), "README.md").toContain(phrase);
    expect(FOOTER_NOTE.en, "content/landing.ts FOOTER_NOTE.en").toContain(phrase);
    expect(FOOTER_NOTE.hi, "content/landing.ts FOOTER_NOTE.hi").toContain(
      `${HINDI[LANGUAGES.length]} में से ${HINDI[unreviewed]}`,
    );
  });
});
