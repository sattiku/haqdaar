import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect, vi, afterEach } from "vitest";

vi.mock("next/font/google", () => {
  const font = () => ({ variable: "font" });
  return {
    Plus_Jakarta_Sans: font,
    Geist: font,
    Noto_Sans_Devanagari: font,
    Noto_Sans_Bengali: font,
    Noto_Sans_Tamil: font,
    Noto_Sans_Telugu: font,
    Noto_Sans_Kannada: font,
    Noto_Sans_Gujarati: font,
    Noto_Sans_Malayalam: font,
    Noto_Sans_Gurmukhi: font,
    Noto_Sans_Oriya: font,
    Noto_Sans_Arabic: font,
  };
});

import HomeLayout, { metadata as homeMetadata } from "@/app/(home)/layout";
import LanguageLayout, {
  dynamicParams,
  generateMetadata,
  generateStaticParams,
} from "@/app/[lang]/layout";
import { generateMetadata as questionsMetadata } from "@/app/[lang]/questions/layout";
import { generateMetadata as resultsMetadata } from "@/app/[lang]/results/layout";
import { MESSAGES } from "@/content/i18n";
import { HERO } from "@/content/landing";
import { APP_NAME } from "@/lib/config";
import { LANGUAGES } from "@/lib/languages";

const htmlLang = (html: string) => html.match(/^<html lang="([^"]+)"/)?.[1];
const htmlDir = (html: string) => html.match(/^<html[^>]* dir="([^"]+)"/)?.[1];

/** A wrong `lang` makes a screen reader read the page with the wrong voice. */
describe("each page is announced in the language it shows", () => {
  it("builds pages for all thirteen languages and nothing else", () => {
    expect(generateStaticParams()).toEqual(LANGUAGES.map(({ code }) => ({ lang: code })));
    expect(dynamicParams).toBe(false);
  });

  it.each(LANGUAGES.map(({ code }) => code))("%s", async (code) => {
    const params = Promise.resolve({ lang: code });
    const html = renderToStaticMarkup(await LanguageLayout({ params, children: "page" }));
    expect(htmlLang(html)).toBe(code);
    expect(htmlDir(html)).toBe(code === "ur-IN" ? "rtl" : "ltr");
    expect(html).toContain(MESSAGES[code]["footer.notGovernment"]);
    // The page starts with the skip link, in the page's language.
    const skipLink = new DOMParser().parseFromString(html, "text/html").querySelector("a");
    expect(skipLink?.textContent).toBe(MESSAGES[code]["nav.skip"]);
    if (code !== "en-IN") expect(skipLink?.textContent).not.toMatch(/[a-z]/i);
    const report = html.slice(html.indexOf("<footer")).match(/<a href="([^"]*)"[^>]*>([^<]*)<\/a>/);
    expect(report?.[1]).toBe("https://github.com/sattiku/haqdaar/issues/new/choose");
    expect(report?.[2]).toBe(MESSAGES[code]["footer.report"]);
    expect(await generateMetadata({ params })).toMatchObject({
      title: "Haqdaar",
      description: MESSAGES[code]["app.tagline"],
    });
  });

  it("announces the picker as English, since it shows all thirteen scripts at once", () => {
    const html = renderToStaticMarkup(HomeLayout({ children: "page" }));
    expect(htmlLang(html)).toBe("en-IN");
    expect(htmlDir(html)).toBe("ltr");
    expect(homeMetadata.description).toBe(MESSAGES["en-IN"]["app.tagline"]);
  });

  it("applies the stored theme before the page is drawn", () => {
    const html = renderToStaticMarkup(HomeLayout({ children: "page" }));
    const script = html.indexOf("localStorage.getItem('haqdaar-theme')");
    expect(script).toBeGreaterThan(0);
    expect(script).toBeLessThan(html.indexOf("<body"));
  });
});

describe("each page has its own title", () => {
  it.each(LANGUAGES.map(({ code }) => code))("%s", async (code) => {
    const params = Promise.resolve({ lang: code });
    const { title: questions } = await questionsMetadata({ params });
    const { title: results } = await resultsMetadata({ params });
    expect(questions).toMatch(/[^.।۔] \| Haqdaar$/);
    expect(MESSAGES[code]["app.tagline"]).toContain(String(questions).replace(" | Haqdaar", ""));
    expect(results).toBe(`${MESSAGES[code]["results.title"]} | Haqdaar`);
  });
});

describe("search indexing", () => {
  it.each(LANGUAGES.map(({ code }) => code))("excludes only the results page for %s", async (code) => {
    const params = Promise.resolve({ lang: code });
    expect((await resultsMetadata({ params })).robots).toMatchObject({ index: false });
    expect((await questionsMetadata({ params })).robots).toBeUndefined();
    expect((await generateMetadata({ params })).robots).toBeUndefined();
  });

  it("does not exclude the home page", () => {
    expect(homeMetadata.robots).toBeUndefined();
  });
});

describe("language alternatives for the published questionnaire", () => {
  const expected = Object.fromEntries([
    ...LANGUAGES.map(({ code }) => [
      code,
      `https://sattiku.github.io/haqdaar/${code}/questions/`,
    ]),
    ["x-default", "https://sattiku.github.io/haqdaar/"],
  ]);

  it.each(LANGUAGES.map(({ code }) => code))("includes all alternatives for %s", async (code) => {
    const params = Promise.resolve({ lang: code });
    expect((await questionsMetadata({ params })).alternates?.languages).toEqual(expected);
    expect((await resultsMetadata({ params })).alternates).toBeUndefined();
    expect((await generateMetadata({ params })).alternates).toBeUndefined();
  });

  it("does not put questionnaire alternatives on the picker", () => {
    expect(homeMetadata.alternates).toBeUndefined();
  });
});

describe("what a shared link shows", () => {
  const picture = "https://sattiku.github.io/haqdaar/share.png";

  it.each(LANGUAGES.map(({ code }) => code))(
    "gives the questions page a title, text and picture in %s",
    async (code) => {
      const metadata = await questionsMetadata({ params: Promise.resolve({ lang: code }) });
      expect(metadata.openGraph).toMatchObject({
        title: metadata.title,
        description: MESSAGES[code]["app.tagline"],
        locale: code.replace("-", "_"),
        images: [{ url: picture }],
      });
    },
  );

  it("uses Hindi and English on the home page", () => {
    const { title, description, images } = homeMetadata.openGraph!;
    expect(title).toContain(HERO.title.hi.replace("।", ""));
    expect(description).toContain(HERO.eyebrow.hi);
    expect(description).toContain(HERO.title.en);
    expect(images).toMatchObject([{ url: picture }]);
  });

  it("has a picture of the size the tags give, small enough for a slow connection", () => {
    const png = readFileSync("public/share.png");
    expect(homeMetadata.openGraph!.images).toMatchObject([
      { width: png.readUInt32BE(16), height: png.readUInt32BE(20) },
    ]);
    expect(png.length).toBeLessThan(100_000);
  });
});

describe("links when the site is not at the root of its domain", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("puts the base path in front, and nothing when there is none", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/haqdaar");
    expect((await import("@/lib/config")).pageHref("/ur-IN/questions/")).toBe(
      "/haqdaar/ur-IN/questions/",
    );
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "");
    expect((await import("@/lib/config")).pageHref("/")).toBe("/");
  });
});

describe("the home page title", () => {
  it("says what the site does, then names it", () => {
    expect(homeMetadata.title).toBe(
      `${HERO.title.en.replace(".", "")} | ${APP_NAME}`,
    );
  });
});

describe("content security policy", () => {
  const source = readFileSync("app/SiteLayout.tsx", "utf8");
  it("is present in the production build", () => {
    expect(source).toContain('httpEquiv="Content-Security-Policy"');
    expect(source).toContain("default-src 'none'");
    expect(source).toContain("form-action 'none'");
    expect(source).toContain("base-uri 'none'");
  });
  it("is only added for the production build", () => {
    expect(source).toMatch(/process\.env\.NODE_ENV === "production"/);
  });
});
