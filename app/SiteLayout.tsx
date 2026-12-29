import type { Metadata, Viewport } from "next";
import {
  Plus_Jakarta_Sans, Geist } from "next/font/google";
import {
  Noto_Sans_Devanagari,
  Noto_Sans_Bengali,
  Noto_Sans_Tamil,
  Noto_Sans_Telugu,
  Noto_Sans_Kannada,
  Noto_Sans_Gujarati,
  Noto_Sans_Malayalam,
  Noto_Sans_Gurmukhi,
  Noto_Sans_Oriya,
  Noto_Sans_Arabic,
} from "next/font/google";
import type { ReactNode } from "react";
import ThemeToggle from "@/components/ThemeToggle";
import SkipLink from "@/components/SkipLink";
import MainContent from "@/components/MainContent";
import SiteFooter from "@/components/SiteFooter";
import { t } from "@/content/i18n";
import { APP_NAME, SITE_URL, pageHref } from "@/lib/config";
import { getLanguage } from "@/lib/languages";
import "./globals.css";

const displaySans = Plus_Jakarta_Sans({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap",
});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

/**
 * One `next/font/google` family per script in the 13-language roster (see
 * `lib/languages.ts`), each restricted to its own script subset only — no `latin` or
 * `latin-ext` — and to the two weights the UI actually uses (400 body text, 700
 * headings/bold labels; Tailwind's 500/600 classes fall back to the nearest match, which
 * is a standard, harmless browser behaviour).
 *
 * These are combined into one `--font-script-stack` CSS variable in `globals.css`, in the
 * same order as the imports below, with `ui-sans-serif`/system fonts last. A single CSS
 * `font-family` list resolves per *character*, not per element: the browser picks the
 * first font in the stack that has a glyph for each character it is rendering, and
 * `next/font` emits a distinct `unicode-range` per script, so a font file is only ever
 * *requested* once a character from that script appears in the DOM.
 *
 * That per-character resolution is not enough on its own, though: `next/font/google`
 * defaults every font it loads to `preload: true`, which emits a `<link rel="preload">`
 * for that font in the document `<head>` on *every* route this layout renders — regardless
 * of whether that route's page actually contains any text in that script. Left at the
 * default, a Tamil-speaking user on the questionnaire (a single-script page) would still
 * eagerly download Odia, Malayalam, Gurmukhi, Arabic, and every other script's files. So
 * every family below sets `preload: false` — the CSS still ships,
 * and the browser still fetches that face the moment matching text is painted (fallback
 * flash is covered by `display: "swap"`), but nothing is fetched on a route that never
 * renders that script. That includes Devanagari: preloading its 120 KB held back the
 * JavaScript on every page, in every language, on a slow connection. Geist
  * (Latin) keeps `next/font`'s default preload, since it is the base UI font on every route. The
 * language picker does not fetch the script fonts for its labels either: the language names
 * use the phone's own font, so the picker downloads only Latin and Hindi — see the
 * page-weight measurements in `docs/architecture.md`.
 */
const notoDevanagari = Noto_Sans_Devanagari({
  variable: "--font-noto-devanagari",
  subsets: ["devanagari"],
  weight: ["400", "700"],
  preload: false,
  display: "swap",
});
const notoBengali = Noto_Sans_Bengali({
  variable: "--font-noto-bengali",
  subsets: ["bengali"],
  weight: ["400", "700"],
  preload: false,
  display: "swap",
});
const notoTamil = Noto_Sans_Tamil({
  variable: "--font-noto-tamil",
  subsets: ["tamil"],
  weight: ["400", "700"],
  preload: false,
  display: "swap",
});
const notoTelugu = Noto_Sans_Telugu({
  variable: "--font-noto-telugu",
  subsets: ["telugu"],
  weight: ["400", "700"],
  preload: false,
  display: "swap",
});
const notoKannada = Noto_Sans_Kannada({
  variable: "--font-noto-kannada",
  subsets: ["kannada"],
  weight: ["400", "700"],
  preload: false,
  display: "swap",
});
const notoGujarati = Noto_Sans_Gujarati({
  variable: "--font-noto-gujarati",
  subsets: ["gujarati"],
  weight: ["400", "700"],
  preload: false,
  display: "swap",
});
const notoMalayalam = Noto_Sans_Malayalam({
  variable: "--font-noto-malayalam",
  subsets: ["malayalam"],
  weight: ["400", "700"],
  preload: false,
  display: "swap",
});
const notoGurmukhi = Noto_Sans_Gurmukhi({
  variable: "--font-noto-gurmukhi",
  subsets: ["gurmukhi"],
  weight: ["400", "700"],
  preload: false,
  display: "swap",
});
const notoOriya = Noto_Sans_Oriya({
  variable: "--font-noto-oriya",
  subsets: ["oriya"],
  weight: ["400", "700"],
  preload: false,
  display: "swap",
});
// Urdu is written in the Arabic script; Noto Sans Arabic also covers the Urdu-specific
// glyph shaping (it's the same Unicode block, not a separate subset).
const notoArabic = Noto_Sans_Arabic({
  variable: "--font-noto-arabic",
  subsets: ["arabic"],
  weight: ["400", "700"],
  preload: false,
  display: "swap",
});

const SCRIPT_FONT_VARIABLES = [
  displaySans.variable,
  geistSans.variable,
  notoDevanagari.variable,
  notoBengali.variable,
  notoTamil.variable,
  notoTelugu.variable,
  notoKannada.variable,
  notoGujarati.variable,
  notoMalayalam.variable,
  notoGurmukhi.variable,
  notoOriya.variable,
  notoArabic.variable,
].join(" ");

/**
 * Theme colour matches --bg in each theme, so the browser chrome does not fight the page.
 * It lives in `viewport` rather than `metadata` — Next moved it there, and leaving it in
 * metadata emits a build warning and is ignored.
 */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf6f0" },
    { media: "(prefers-color-scheme: dark)", color: "#14121d" },
  ],
};

/**
 * Title and description in the page's own language, so a Tamil reader's browser tab, bookmark
 * and shared link are in Tamil. The icon is `app/favicon.ico`, which Next links by itself with
 * the base path included.
 */
export function siteMetadata(langCode: string, pageTitle?: string): Metadata {
  const title = pageTitle ? `${pageTitle} | ${APP_NAME}` : APP_NAME;
  const description = t(langCode, "app.tagline");
  return {
    title,
    description,
    applicationName: APP_NAME,
    // What WhatsApp and other apps show for a shared link. They need the picture's full address.
    openGraph: {
      type: "website",
      siteName: APP_NAME,
      title,
      description,
      locale: langCode.replace("-", "_"),
      images: [
        {
          url: `${SITE_URL}/share.png`,
          width: 1200,
          height: 630,
          alt: `${APP_NAME}: ${description}`,
        },
      ],
    },
  };
}

/**
 * The document around every page: `<html>`, fonts, header and footer.
 *
 * Only a root layout may render `<html>`, and one above `[lang]` could not know the language, so
 * a screen reader would read twelve languages with an English voice. The home page and `[lang]`
 * are therefore separate root layouts that both render this. `dir` is set here so the header and
 * skip link follow right-to-left Urdu too; the inner wrappers keep theirs.
 */
export default function SiteLayout({
  langCode,
  children,
}: {
  langCode: string;
  children: ReactNode;
}) {
  return (
    <html
      lang={getLanguage(langCode).code}
      dir={getLanguage(langCode).rtl ? "rtl" : "ltr"}
      // Leave room for the sticky header above and the keyboard focus ring below.
      className={`${SCRIPT_FONT_VARIABLES} h-full scroll-pt-28 scroll-pb-2 antialiased sm:scroll-pt-36`}
      // The pre-paint script below adds `data-theme` to this element before
      // React hydrates. Expected, and scoped to this element's own attributes only.
      suppressHydrationWarning
    >
      <head>
        {process.env.NODE_ENV === "production" && (
          <meta
            httpEquiv="Content-Security-Policy"
            content="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self'; manifest-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'"
          />
        )}
        {/*
          Applies the stored theme before first paint. Without it the page renders in the
          system theme and then snaps to the chosen one — a white flash for a dark-mode
          reader, which is exactly the person most bothered by it.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('haqdaar-theme');" +
              "if(t==='light'||t==='dark'){document.documentElement.dataset.theme=t}}catch(e){}",
          }}
        />
        {/*
          A script file can fail to arrive on a weak connection. Then React never starts, and the
          first question looks normal but does nothing. React removes this message when it starts.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "addEventListener('load',function(){setTimeout(function(){" +
              "var m=document.getElementById('not-loaded');if(m)m.hidden=false},5000)})",
          }}
        />
      </head>
      <body className="flex min-h-full flex-col bg-bg text-text">
        <SkipLink label={t(langCode, "nav.skip")} />

        {/* On a phone held sideways, or at 400% zoom, the header would cover a third of the page. */}
        <header className="sticky top-0 z-20 border-b [@media(height<30rem)]:static border-border bg-bg/85 backdrop-blur-md">
          <div className="frame flex items-center justify-between gap-[min(1rem,3vw)] px-[min(1rem,4vw)] py-3 sm:gap-4 sm:px-8">
            <a
              href={pageHref("/")}
              className="group flex items-center gap-[min(1rem,3vw)] no-underline sm:gap-3"
              aria-label={APP_NAME}
            >
              {/*
                A small mark rather than an icon from the set: the wordmark's own first
                letter, set in the accent fill. It reads as a logo at 32px on a cheap
                screen, where a line icon would disappear. It uses the phone's own font:
                naming the web font here would download all of Devanagari, on every page,
                for one letter.
              */}
              <span
                aria-hidden="true"
                className="bubble bubble-square bg-accent-fill font-system text-xl font-extrabold text-accent-text shadow-[var(--shadow-sm)]"
              >
                ह
              </span>
              <span className="flex flex-col leading-none">
                <span className="font-display text-2xl font-extrabold tracking-[-0.02em] text-text">
                  {APP_NAME}
                </span>
                {/*
                  The wordmark alone says nothing to someone who has not been told what
                  this is — and the header is on every page, including one reached from a
                  shared results link. The gloss is the word's own meaning.
                */}
                <span className="mt-1 hidden text-sm text-text-faint sm:block">
                  <span lang="hi-IN" className="font-system">हक़दार</span>
                  <span aria-hidden="true"> · </span>
                  <span lang="en-IN">the one entitled to it</span>
                </span>
              </span>
            </a>
            <ThemeToggle langCode={langCode} />
          </div>
        </header>
        <MainContent>{children}</MainContent>
        <SiteFooter langCode={langCode} />
      </body>
    </html>
  );
}
