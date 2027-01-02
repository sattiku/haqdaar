# Architecture

How Haqdaar is put together, and why. For setup, see the [README](../README.md). For how to
contribute, see [CONTRIBUTING.md](../CONTRIBUTING.md).

## The architectural rule: only the rules decide

This is the single most important thing to understand about how the codebase is put
together, and every other design choice follows from it.

**Eligibility is decided by deterministic code, never by a language model.**
[`lib/engine/evaluate.ts`](../lib/engine/evaluate.ts) is a pure, synchronous function — no
network call, no model, no clock — that runs a person's answers against a set of
hand-written rule files in [`lib/rules/`](../lib/rules/) and returns one of three outcomes per
scheme:

- **`qualifies`** — every criterion passed.
- **`near_miss`** — every *failed* criterion is marked `withinReach` for this person (e.g.
  they're 57 and the cutoff is 60 — plausibly true soon, or a paperwork gap rather than a
  hard fact). This is deliberately a separate bucket from a flat rejection: it's the
  difference between "you don't qualify" and "you're close, here's what would change it."
- **`not_eligible`** — at least one failed criterion is not within reach.

Each rule file (one per scheme, such as `lib/rules/ignoaps.ts`) is plain data: a list of
`criteria`, each a small `test(answers) => boolean` plus an optional `withinReach(answers) => boolean`, together with the scheme's benefit
amount, required documents, where to apply, common rejection reasons, and its official
source citations. None of that is generated — it is researched and written by a person and
reviewed like any other code change.

**State schemes go only to their own state.** `evaluate()` does not look at where a person lives.
Before it runs, [`schemesForState()`](../lib/rules/forState.ts) keeps the central schemes and those
whose `stateCode` is the state the person chose. Every scheme registered today is central.

**The wording cannot change a decision that has already been made.** Once `evaluate()` has
produced a determination, [`lib/explain/explanation.ts`](../lib/explain/explanation.ts) builds the
card's text from the scheme's own fields: headline, what you get, documents, where to go, why
people are rejected, next step. Nothing is generated, so a card can never show an amount or a
document that is not in a rule file.

An earlier version had a server that could ask Claude to reword each card when an API key was set.
Both have been removed.

## It all runs in the browser

`npm run build` writes plain files to `out/`, and any static host can serve them. There is no
server code, so there is nothing to send answers to.
[`lib/explain/results.ts`](../lib/explain/results.ts) runs the rules on the person's device when
they finish the last question.

**Loading.** The rules and the scheme translations are not in the first download. The questions
page fetches the rules, and the translation for its own language only, while the person is answering.
Together they are about 7 to 19 KB compressed. If that fails, the last button tries again and shows
an error if it still cannot.

**Language.** Only a root layout may render `<html>`, and one above `[lang]` could not know which
language to announce. The home page (`app/(home)`) and the languages (`app/[lang]`) are therefore
separate root layouts, both rendering `app/SiteLayout.tsx`. Next loads a full page when moving
between root layouts, so links between them are plain `<a>` tags using `pageHref()`. The 404 page
needs its own document too: `app/global-not-found.tsx`.

**Base path.** `NEXT_PUBLIC_BASE_PATH` is the only setting. Leave it empty at the root of a domain,
as in local development. GitHub Pages needs `/haqdaar`, which
[`pages.yml`](../.github/workflows/pages.yml) sets.

## Scheme details in other languages

The rule files are the English source of truth. [`content/schemes/`](../content/schemes/) holds
translations of their words, today for Bengali, Hindi, Marathi, Tamil, Telugu and Urdu, keyed by
the exact English line. If a rule's wording changes, its old translation no longer matches and the
card shows the new English rather than an out-of-date translation.

Translation happens after `evaluate()` has decided, and only touches words. Tests check that
every language gets the same outcomes, and that every number, amount, percentage, date, web
address and abbreviation matches the English. No test can check that the meaning is right. That
needs a fluent speaker, so each translated card says a computer translated it until one has
reviewed the file.

## No value ships without a source

Every number, every document requirement, and every office in a rule file has to trace
back to an official source in that scheme's `sources` array, and every source carries a
`checkedOn` date recording when it was actually verified. This is enforced, not just a
convention: `tests/rules/registry.test.ts` requires every scheme to have at least one
source and checks that each `checkedOn` date is a real calendar day no earlier than
`2026-08-01` and not in the future (it does not fail as time passes). Maintainers can run
`npm run sources:old` to list sources older than six months (oldest first) as a warning
without breaking pull requests. Each scheme's own test file also asserts its
source URLs are official: a `.gov.in`/`.nic.in` address, or `pfrda.org.in`, the statutory
regulator that runs APY.

**`commonRejections` is the one field where that claim has to be weaker, and it is worth
saying so plainly.** No government page publishes a list of why applications are turned
away. For `ignwps.ts`, `igndps.ts` and `pmjay.ts` the research notes recorded that row as
NOT FOUND outright; the rejection reasons those files carry are *derived* from rows that
were verified — the document list, the BPL condition, the age band, a state divergence —
and each of those three files now says so in its header comment. They are written as
things to check and ask about, and they must not be presented as an official enumeration.
`nfsa.ts` and `pmkisan.ts` are better off here: their rejection reasons (eKYC/biometric
failure, the Rs.10,000 pension rule and its Class IV/MTS exemption) do come from cited
advisories and operational guidelines.

The `checkedOn` date is not just an internal bookkeeping field — it is shown to the person
using the app, next to the source link, on every scheme card in the results screen
(`components/SchemeCard.tsx`, rendered via the `results.source` / `results.checkedOn` i18n
keys). Government scheme rules change; showing the date a rule was last checked is what
lets a person — or the next engineer — judge how current the information in front of them
actually is.

**Two traps with the NSAP pensions (IGNOAPS, IGNWPS, IGNDPS).** `nsap.nic.in`, which appears
all over search results, is dead; the portal moved to `nsap.dord.gov.in`, which is itself
often unreachable from outside India. And the widow and disability pensions were once encoded
here with an upper age of 59, taken from that portal's home page. The Press Information Bureau
gives ₹300 up to 79 and ₹500 from 80, so there is no upper limit. The research notes for both
schemes record the correction.

## The rules as a package

[`packages/rules/`](../packages/rules/) turns `evaluate()`, the rule files and the answers schema
into an npm package, `haqdaar-rules`. It holds no rules of its own: its `index.ts` re-exports
from `lib/`, and `build.mjs` compiles whatever that reaches, so a rule added to
`lib/rules/index.ts` is in both the app and the package. The build stops if that code imports
anything except zod or uses a browser or Node API.

`npm run test:rules` packs it, installs it in an empty project and checks that it gives the same
answers as the app. CI runs this on every pull request.

## Fonts and right-to-left support

`app/SiteLayout.tsx` loads one `next/font/google` Noto Sans family per script in the roster —
Devanagari, Bengali, Tamil, Telugu, Kannada, Gujarati, Malayalam, Gurmukhi (Punjabi), Odia,
and Arabic (Urdu) — each restricted to its own script subset (no `latin`/`latin-ext`) and to
the two weights the UI actually uses (400 regular, 700 bold). `app/globals.css` combines
all of them into one `--font-script-stack` CSS variable applied to `body`, Latin/Geist
first, each Noto family after it, ending in the system sans-serif stack. A CSS
`font-family` list resolves per *character* — for each glyph the browser needs, it walks
the list until it finds a font that has that glyph — so this one stack is what makes every
script render correctly no matter which language is currently on screen, without any
per-route font switching in markup.

This also keeps the network cost down, but a script's font file being fetched only once a
character from that script is rendered is **not**, by itself, enough — `next/font/google`
defaults every font it loads to `preload: true`, which emits an eager fetch hint for that
font on *every route*, whether or not that route's page contains any text in that script.
Left at the default, a Tamil-speaking user on the questionnaire — a page that only ever
renders Tamil and Latin text — would still eagerly download Odia, Malayalam, Gurmukhi,
Arabic, and every other script's files too. So `app/SiteLayout.tsx` sets `preload: false` on every
script family. Only the two Latin fonts, used on every page, are preloaded.

Devanagari was once preloaded as well, because Hindi is the default language. That sent 120 KB
ahead of the JavaScript on every page. On a slow connection the page appeared but could not be
used until both had arrived. The "ह" in the header uses the phone's own font for the same reason:
with the web font, that one letter would download all of Devanagari in every language.

Measured against a local dev server (Chrome, actual response byte counts, not estimates):
a cold, direct visit to a
single language's questionnaire page with no prior picker visit (e.g. Tamil, reached
straight from a bookmarked or shared link) dropped from **~1.02 MB before this fix to ~219
KB after it** — a ~79% reduction — because it fetched only Tamil's own file plus the
preloaded Latin and (at that time) Devanagari files, instead of eagerly fetching all thirteen scripts
regardless of what the page actually shows.

The language picker shows a name in every script, and a font file has the whole script, not
only the letters of one name. In the web fonts the thirteen names took 13 font files,
1072 KB. So the names use the phone's own font, and the picker downloads only Latin and
Hindi: 4 font files, 198 KB (Chromium, static build). A phone without a font for some script
would show empty boxes there. The English name below each one can still be read.

Urdu (`ur-IN`) is the only right-to-left language in the roster. Every screen reads
`dir` off `getLanguage(langCode).rtl` and renders the outer container with that `dir`
attribute, which mirrors headings, body text, back/primary buttons, and the results screen
(including flex-row elements like the document checklist, which reverse automatically under
`dir="rtl"`) without any Urdu-specific code path. The questionnaire's choice buttons (ration
card, marital status, the yes/no questions, and the state list) use `text-start` so the text
aligns with the reading direction. The state list has padding on all sides for the focus
ring and matching scroll padding to keep it visible as people tab through the list.

Numbers need more care. After an Urdu word, a browser lays out the parts of a number from the
right, so "₹3,000" shows as "3,000₹" and a phone number's groups change places. On the results
cards, [`lib/isolateNumbers.ts`](../lib/isolateNumbers.ts) puts invisible marks around amounts,
percentages and phone numbers so that each stays in one piece.
