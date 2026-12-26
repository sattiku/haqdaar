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
import { headers } from "next/headers";
import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";
import SiteFooter from "@/components/SiteFooter";
import { t } from "@/content/i18n";
import { APP_NAME } from "@/lib/config";
import { LANG_HEADER, getLanguage } from "@/lib/languages";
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
 * (Latin) keeps `next/font`'s default preload, since it is the base UI font on every route. The picker itself still fetches all
 * eleven scripts, because it is the one page that genuinely renders all thirteen native
 * labels at once — see the page-weight measurements in `docs/architecture.md`.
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
 * Title and description are generated per request from the locale the middleware
 * resolved, so a Tamil visitor's browser tab, bookmark and shared link are all in Tamil
 * rather than in English. `app.tagline` already exists in all thirteen languages.
 */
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

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const langCode = requestHeaders.get(LANG_HEADER) ?? "en-IN";
  return {
    title: APP_NAME,
    description: t(langCode, "app.tagline"),
    applicationName: APP_NAME,
    icons: { icon: "/favicon.ico" },
  };
}

/**
 * `children` is typed explicitly rather than via Next's generated `LayoutProps<"/">`: that
 * type only exists once `.next/types` has been generated, so a contributor's first
 * `tsc --noEmit` on a fresh checkout failed with "Cannot find name 'LayoutProps'".
 *
 * `lang` comes from the request header `middleware.ts` sets, because a root layout sits
 * above every dynamic segment and so cannot read the `[lang]` param itself. `dir` stays on
 * the inner wrappers, which already have it.
 */
export default async function RootLayout({ children }: { children: ReactNode }) {
  const requestHeaders = await headers();
  const langCode = requestHeaders.get(LANG_HEADER) ?? "en-IN";

  return (
    <html
      lang={getLanguage(langCode).code}
      className={`${SCRIPT_FONT_VARIABLES} h-full antialiased`}
      // The pre-paint script below adds `js` and `data-theme` to this element before
      // React hydrates. Expected, and scoped to this element's own attributes only.
      suppressHydrationWarning
    >
      <head>
        {/*
          Applies the stored theme before first paint. Without it the page renders in the
          system theme and then snaps to the chosen one — a white flash for a dark-mode
          reader, which is exactly the person most bothered by it.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "document.documentElement.classList.add('js');" +
              "try{var t=localStorage.getItem('haqdaar-theme');" +
              "if(t==='light'||t==='dark'){document.documentElement.dataset.theme=t}}catch(e){}",
          }}
        />
      </head>
      <body className="flex min-h-full flex-col bg-bg text-text">
        <a href="#main" className="skip-link">
          Skip to content
        </a>

        <header className="sticky top-0 z-20 border-b border-border bg-bg/85 backdrop-blur-md">
          <div className="frame flex items-center justify-between gap-4 px-5 py-3 sm:px-8">
            <Link
              href="/"
              className="group flex items-center gap-3 no-underline"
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
            </Link>
            <ThemeToggle langCode={langCode} />
          </div>
        </header>
        <main id="main" className="flex flex-1 flex-col">
          {children}
        </main>
        <SiteFooter langCode={langCode} />
      </body>
    </html>
  );
}
