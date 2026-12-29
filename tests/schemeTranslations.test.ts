import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import {
  ASK_ABOUT_SCHEME,
  DOES_NOT_APPLY,
  SCHEME_TRANSLATIONS,
  TRANSLATION_NOTE,
  loadSchemeText,
  localizeScheme,
  schemeText,
  translationNote,
} from "@/content/schemes";
import { evaluate } from "@/lib/engine/evaluate";
import { explanationFor } from "@/lib/explain/explanation";
import { resultsFor } from "@/lib/explain/results";
import { LANGUAGES } from "@/lib/languages";
import { SCHEMES } from "@/lib/rules";
import type { Scheme } from "@/lib/rules/types";
import type { Answers } from "@/lib/answers";

const MONTHS: Record<string, string[]> = {
  "en-IN": ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  "hi-IN": ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"],
  "bn-IN": ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"],
  "mr-IN": ["जानेवारी", "फेब्रुवारी", "मार्च", "एप्रिल", "मे", "जून", "जुलै", "ऑगस्ट", "सप्टेंबर", "ऑक्टोबर", "नोव्हेंबर", "डिसेंबर"],
  "ta-IN": ["ஜனவரி", "பிப்ரவரி", "மார்ச்", "ஏப்ரல்", "மே", "ஜூன்", "ஜூலை", "ஆகஸ்ட்", "செப்டம்பர்", "அக்டோபர்", "நவம்பர்", "டிசம்பர்"],
  "te-IN": ["జనవరి", "ఫిబ్రవరి", "మార్చి", "ఏప్రిల్", "మే", "జూన్", "జూలై", "ఆగస్టు", "సెప్టెంబర్", "అక్టోబర్", "నవంబర్", "డిసెంబర్"],
  "ur-IN": ["جنوری", "فروری", "مارچ", "اپریل", "مئی", "جون", "جولائی", "اگست", "ستمبر", "اکتوبر", "نومبر", "دسمبر"],
};
const LAKH: Record<string, string> = {
  "en-IN": "lakh", "bn-IN": "লক্ষ", "hi-IN": "लाख", "mr-IN": "लाख", "ta-IN": "லட்ச", "te-IN": "లక్ష", "ur-IN": "لاکھ",
};
const SCRIPT: Record<string, RegExp> = {
  "bn-IN": /\p{Script=Bengali}/u,
  "hi-IN": /\p{Script=Devanagari}/u,
  "mr-IN": /\p{Script=Devanagari}/u,
  "ta-IN": /\p{Script=Tamil}/u,
  "te-IN": /\p{Script=Telugu}/u,
  "ur-IN": /\p{Script=Arabic}/u,
};

/** The digit zero in each script above. Its other nine digits follow it in order. */
const ZEROS = ["०", "০", "௦", "౦", "۰", "٠"];

const asciiDigits = (s: string) =>
  s.replace(/\p{Nd}/gu, (d) => {
    const value = ZEROS.map((zero) => d.charCodeAt(0) - zero.charCodeAt(0)).find((n) => n >= 0 && n <= 9);
    return value === undefined ? d : String(value);
  });

/** Everything in a line that must survive translation: every number with its ₹, % or "lakh"
 * attached, months, web addresses and abbreviations. Sorted, since word order differs. */
function facts(text: string, lang: string): string[] {
  const s = asciiDigits(text);
  const amounts = [...s.matchAll(/₹?\d[\d,]*(?:\.\d+)?%?(?:\s+\p{L}[\p{L}\p{M}]*)?/gu)].map(([m]) => {
    const [number, word = ""] = m.split(/\s+/);
    return number.replace(/,/g, "") + (word.startsWith(LAKH[lang]) ? " lakh" : "");
  });
  // Not inside a longer word: Telugu "మే" (May) also begins ordinary words.
  const months = MONTHS[lang].flatMap((name, i) =>
    [...s.matchAll(new RegExp(`(?<![\\p{L}\\p{M}])${name}(?=\\u200c|(?![\\p{L}\\p{M}]))`, "gu"))].map(() => `month ${i + 1}`),
  );
  const sites = [...s.matchAll(/[a-z]{2,}(?:\.[a-z]{2,})+/g)].map(([m]) => m);
  const short = [...s.matchAll(/(?<![A-Za-z])[A-Z][A-Z-]*[A-Z](?![A-Za-z])/g)].map(([m]) => m);
  return [...amounts, ...months, ...sites, ...short].sort();
}

/** The ₹ amounts in the order they are written, since "₹200 from 60, ₹500 from 80" must not be
 * swapped. Ages are left out: their order does differ between languages. */
const rupees = (text: string) =>
  [...asciiDigits(text).matchAll(/₹\s*(\d[\d,]*)/g)].map(([, number]) => number.replace(/,/g, ""));

/** Additions that only help the reader: the usual short form after a translated word. */
const ADDED_SHORT_FORMS = ["KYC", "TC"];
/** Capitals that are an ordinary word: "voter ID" becomes "voter card". */
const ORDINARY_WORDS = ["ID"];

function lines(scheme: Scheme): string[] {
  return [
    scheme.name,
    scheme.benefit,
    ...scheme.documents,
    scheme.office,
    ...scheme.commonRejections,
    ...scheme.criteria.flatMap((c) => [c.describe, ...(c.cannotTell ? [c.cannotTell] : [])]),
  ];
}
const FIXED = [ASK_ABOUT_SCHEME, DOES_NOT_APPLY, TRANSLATION_NOTE];
const ENGLISH = [...new Set([...SCHEMES.flatMap(lines), ...FIXED])];

describe.each(Object.keys(SCHEME_TRANSLATIONS))("scheme translations: %s", async (lang) => {
  const { reviewed } = SCHEME_TRANSLATIONS[lang];
  const text = await loadSchemeText(lang);

  it("translates every line, and has none left over from an old rule", () => {
    expect(ENGLISH.filter((e) => !text[e]?.trim()), "missing").toEqual([]);
    expect(Object.keys(text).filter((e) => !ENGLISH.includes(e)), "no longer used").toEqual([]);
    for (const e of ENGLISH) expect(text[e], e).toMatch(SCRIPT[lang]);
  });

  it("keeps every number, amount, percentage, date, web address and abbreviation", () => {
    for (const english of ENGLISH) {
      const expected = facts(english, "en-IN").filter((f) => !ORDINARY_WORDS.includes(f));
      const actual = facts(text[english], lang).filter(
        (f) => expected.includes(f) || !ADDED_SHORT_FORMS.includes(f),
      );
      expect(actual, `${english}\n→ ${text[english]}`).toEqual(expected);
    }
  });

  it("keeps the ₹ amounts in the same order", () => {
    for (const english of ENGLISH) {
      expect(rupees(text[english]), `${english}\n→ ${text[english]}`).toEqual(rupees(english));
    }
  });

  it("keeps the same number of documents, reasons and rules, with no two alike", () => {
    for (const scheme of SCHEMES) {
      const local = localizeScheme(scheme, text);
      for (const field of ["documents", "commonRejections", "criteria"] as const) {
        expect(local[field].length, `${scheme.id} ${field}`).toBe(scheme[field].length);
      }
      expect(new Set(local.documents).size, scheme.id).toBe(scheme.documents.length);
      expect(new Set(local.commonRejections).size, scheme.id).toBe(scheme.commonRejections.length);
      expect(local.sources).toBe(scheme.sources);
    }
  });

  it("keeps the place where the scheme's name goes", () => {
    expect(text[ASK_ABOUT_SCHEME].split("{scheme}")).toHaveLength(2);
  });

  it("ends each next step with one full stop", () => {
    for (const scheme of SCHEMES) {
      const determination = { schemeId: scheme.id, outcome: "qualifies" as const, failed: [], blocking: null };
      const { nextStep } = explanationFor({ scheme, determination, text });
      expect(nextStep, scheme.id).not.toMatch(/[.।۔]\s*[.।۔]/);
    }
  });

  it("states its review status in the file and on screen", () => {
    const file = readFileSync(`content/schemes/${lang}.ts`, "utf8");
    const header = file.match(/^\/\/ Native-speaker reviewed: (YES|NO)\b/);
    expect(header?.[1]).toBe(reviewed ? "YES" : "NO");
    expect(translationNote(lang, text)).toBe(reviewed ? undefined : text[TRANSLATION_NOTE]);
  });
});

describe("the checks above catch real mistakes", () => {
  it.each([
    ["a changed amount", "₹300 a month", "₹200 महीना"],
    ["a lost rupee sign", "₹300 a month", "300 महीना"],
    ["a lost lakh", "₹2 lakh", "₹2"],
    ["a changed percentage", "40%", "80%"],
    ["a lost percent sign", "40%", "40"],
    ["a changed month", "1 June", "1 जुलाई"],
    ["an added age", "until 60", "60 से 79 तक"],
    ["a changed web address", "maandhan.in", "maandhan.com"],
  ])("%s", (_name, english, hindi) => {
    expect(facts(hindi, "hi-IN")).not.toEqual(facts(english, "en-IN"));
  });

  it("two swapped amounts", () => {
    expect(rupees("60 से ₹५०० और 80 से ₹२००")).not.toEqual(rupees("₹200 from 60 and ₹500 from 80"));
  });

  it("reads numbers written in the language's own digits", () => {
    for (const [amount, lang] of [
      ["₹१,०००", "hi-IN"], ["₹১,০০০", "bn-IN"], ["₹௧,௦௦௦", "ta-IN"], ["₹౧,౦౦౦", "te-IN"], ["₹۱,۰۰۰", "ur-IN"],
    ]) {
      expect(facts(amount, lang), lang).toEqual(facts("₹1,000", "en-IN"));
    }
  });
});

describe("falling back to English", () => {
  it("shows the English when a rule's wording is newer than its translation", async () => {
    const changed = { ...SCHEMES[0], benefit: "A brand new benefit." };
    const local = localizeScheme(changed, await loadSchemeText("te-IN"));
    expect(local.benefit).toBe("A brand new benefit.");
    expect(local.name).not.toBe(changed.name);
  });

  it("shows the English for a language without scheme translations", async () => {
    const none = await loadSchemeText("gu-IN");
    expect(none).toEqual({});
    expect(lines(localizeScheme(SCHEMES[0], none))).toEqual(lines(SCHEMES[0]));
    expect(schemeText(await loadSchemeText("xx-XX"), "Aadhaar card")).toBe("Aadhaar card");
    expect(translationNote("gu-IN", none)).toBeUndefined();
    expect(translationNote("en-IN", none)).toBeUndefined();
  });
});

const base: Answers = {
  ageYears: 65, monthlyHouseholdIncomeInr: 5000, landOwnedAcres: 1,
  rationCard: "priority", maritalStatus: "widowed", hasDisability: false, disabilityPercent: null,
  alreadyReceivesGovernmentPension: false, stateCode: "TS",
};
const PEOPLE: Answers[] = [
  base,
  { ...base, ageYears: 58, rationCard: "none" },
  { ...base, ageYears: 30, maritalStatus: "married", hasDisability: true, disabilityPercent: 80 },
  { ...base, ageYears: 17, landOwnedAcres: 0, maritalStatus: "single" },
  { ...base, ageYears: 82, alreadyReceivesGovernmentPension: true, monthlyHouseholdIncomeInr: 20000 },
];

describe("the language never changes the result", () => {
  it("gives every language the same outcomes, sources and counts", async () => {
    for (const answers of PEOPLE) {
      const shape = async (langCode: string) => {
        const results = await resultsFor(answers, langCode);
        return results.map((r) => [
          r.schemeId, r.outcome, r.sources, r.stateTopUpPossible,
          r.failedCriteria.length,
          r.explanation.documents.length, r.explanation.whyRejected.length,
        ]);
      };
      const english = await shape("en-IN");
      for (const { code } of LANGUAGES) expect(await shape(code), code).toEqual(english);
    }
  });

  it.each(Object.keys(SCHEME_TRANSLATIONS))("leaves no English sentence on a %s card", async (langCode) => {
    const text = await loadSchemeText(langCode);
    for (const answers of PEOPLE) {
      for (const determination of evaluate(answers, SCHEMES)) {
        const scheme = SCHEMES.find((s) => s.id === determination.schemeId)!;
        const e = explanationFor({ scheme, determination, text });
        for (const line of [e.headline, e.whatYouGet, e.whereToGo, e.nextStep, ...e.documents, ...e.whyRejected]) {
          expect(line).toMatch(SCRIPT[langCode]);
          expect(line, "three English words in a row").not.toMatch(/\b[a-z]{2,} [a-z]{2,} [a-z]{2,}\b/);
        }
      }
    }
  });
});
