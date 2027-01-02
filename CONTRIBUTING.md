# Contributing to Haqdaar

Thank you for helping. A mistake here can cost someone a day's wage and a bus fare, so we check things carefully. Small, well-checked changes are the best kind.

Pick your path:

- [Review a translation](#review-a-translation): no coding needed
- [Add or fix a scheme](#add-or-fix-a-scheme)
- [Improve the code](#improve-the-code)

Please follow the [Code of Conduct](CODE_OF_CONDUCT.md). By contributing, you agree that your work is released under the [MIT License](LICENSE).

**Never put a real person's details in an issue, a pull request or a screenshot.** Use made-up answers.

## Your first contribution

For a translation you only need GitHub's website, so go straight to [Review a translation](#review-a-translation). For everything else:

1. **Pick an issue.** A [good first issue](https://github.com/sattiku/haqdaar/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) says what is wrong, which file to change and when it is done. Read the comments first, in case someone is already working on it.
2. **Claim it.** Write a comment saying that you would like to take it and what you plan to do. For a small fix you can start right away. If you are new here, take one issue at a time.
3. **Fork and clone.** Press **Fork** on [the repository page](https://github.com/sattiku/haqdaar), then:

   ```bash
   git clone https://github.com/<your-username>/haqdaar.git
   cd haqdaar
   git switch -c short-name-for-your-change
   ```

4. **Make the change** and [run the checks](#improve-the-code).
5. **Commit and push.** Say what changes for the people who use Haqdaar, for example "Let people tap helpline numbers to call them".

   ```bash
   git add .
   git commit -m "What your change does"
   git push -u origin short-name-for-your-change
   ```

6. **Open a pull request** to `main`. Write `Fixes #` and the issue number, so that the issue closes when your change is merged. See [what happens next](#pull-requests).

No issue for your idea? For anything bigger than a small fix, please [open one](https://github.com/sattiku/haqdaar/issues/new/choose) before you start.

**You may use AI tools**, as long as you understand the change and have checked the result yourself. Two limits: an AI answer is never a source for a rule, so open the official pages yourself, and an AI translation is never a review.

## Review a translation

You need to be fluent in the language. You can do everything on GitHub's website.

All twelve languages except English were translated by a computer. The app tells users this until a fluent speaker has reviewed the whole file.

| Language | File | Language | File |
|---|---|---|---|
| Assamese | [as-IN.ts](content/i18n/as-IN.ts) | Marathi | [mr-IN.ts](content/i18n/mr-IN.ts) |
| Bengali | [bn-IN.ts](content/i18n/bn-IN.ts) | Odia | [or-IN.ts](content/i18n/or-IN.ts) |
| Gujarati | [gu-IN.ts](content/i18n/gu-IN.ts) | Punjabi | [pa-IN.ts](content/i18n/pa-IN.ts) |
| Hindi | [hi-IN.ts](content/i18n/hi-IN.ts) | Tamil | [ta-IN.ts](content/i18n/ta-IN.ts) |
| Kannada | [kn-IN.ts](content/i18n/kn-IN.ts) | Telugu | [te-IN.ts](content/i18n/te-IN.ts) |
| Malayalam | [ml-IN.ts](content/i18n/ml-IN.ts) | Urdu | [ur-IN.ts](content/i18n/ur-IN.ts) |

**Six languages have a second file**, with the details of each scheme: what you get, the papers to carry, where to go and why people are turned away. These matter most, because people act on them.

| Language | Scheme details |
|---|---|
| Bengali | [content/schemes/bn-IN.ts](content/schemes/bn-IN.ts) |
| Hindi | [content/schemes/hi-IN.ts](content/schemes/hi-IN.ts) |
| Marathi | [content/schemes/mr-IN.ts](content/schemes/mr-IN.ts) |
| Tamil | [content/schemes/ta-IN.ts](content/schemes/ta-IN.ts) |
| Telugu | [content/schemes/te-IN.ts](content/schemes/te-IN.ts) |
| Urdu | [content/schemes/ur-IN.ts](content/schemes/ur-IN.ts) |

In the other six languages the scheme details still appear in English. See [Translate the scheme details](#translate-the-scheme-details) to add one.

### Steps

1. Open the [English file](content/i18n/en-IN.ts) in one browser tab. It is the original.
2. Open your language's file in another tab and click the pencil icon, "Edit this file". GitHub makes your own copy (a "fork") for you.
3. Each line looks like this. Change only the text inside the quotes on the right:

   ```ts
   "q.age.label": "How old are you?",
   ```

   Keep the name on the left, both pairs of quotes and the comma. To use a `"` inside the text, write `\"`.
4. Click **Commit changes**, then **Propose changes**, then **Create pull request**.
5. In the pull request, say whether you checked the **whole file** or only some lines, and that you are fluent. You don't need to run anything: a maintainer starts the checks. If one fails, we will help.

For the **scheme details** file, the steps are the same but easier: the English is right there, with the translation on the line below it. Change only the translation:

```ts
  "Aadhaar card":
    "आधार कार्ड",
```

Never change the English line. It has to match the rule exactly, or the app shows English instead. Keep `{scheme}` where you see it: the scheme's name goes there.

You don't have to finish the file. Fixing one bad line is useful.

### What to check

- **Meaning.** Does it say the same thing as the English? Watch "appear to" and "may": we never promise that someone will get a benefit.
- **Everyday words.** Would an older person with little schooling understand it when it is read aloud? Prefer the word people say to the formal one.
- **Respect.** Use the polite form of "you" everywhere.
- **Official names.** Ration card types and certificates should match the words on the real papers in your state. If people use the English word, keep it.
- **Numbers and units.** The examples, "acres" and "%" must match the English.
- **Rules people don't meet.** In the scheme details, a line like "You are between 18 and 50 years old" is shown under "Rules you do not meet", so it is translated as "your age must be between 18 and 50".
- **Buttons.** Short, and clear about what happens next.
- **Nothing missing.** No line left in English by accident, or cut short.

If a word differs by region, choose the most widely understood one and mention the other in the pull request.

### When a language counts as reviewed

`nativeSpeakerReviewed` changes to `true` only after a fluent speaker has reviewed **the whole file**. Fixing some lines is not enough. A translation by another tool or AI model never counts.

A maintainer makes this change, in one commit: the `Native-speaker reviewed:` line at the top of the language file, the flag in [`lib/languages.ts`](lib/languages.ts), and the "twelve languages" notice in the README and [`content/landing.ts`](content/landing.ts). A test fails if the line and the flag disagree.

The scheme details are reviewed separately. Their flag is `reviewed` in [`content/schemes/index.ts`](content/schemes/index.ts), next to the same kind of line at the top of the file. Until it changes, every translated card says that a computer translated it.

## Add or fix a scheme

**Every number, document and exclusion needs an official source.** That means a `.gov.in` or `.nic.in` page, or the site of the body that officially runs the scheme (for example PFRDA for Atal Pension Yojana). News sites, blogs, exam-preparation sites, Wikipedia and AI answers can help you find the official page, but they are never the source.

If you can't write code, open a ["New scheme"](https://github.com/sattiku/haqdaar/issues/new/choose) or ["Wrong or outdated rule"](https://github.com/sattiku/haqdaar/issues/new/choose) issue with the official links. That research is most of the work.

1. **Research.** Open the official pages yourself. Add `docs/research/<scheme>.md` in the same format as [pmjjby.md](docs/research/pmjjby.md): what you opened, each value with its link, conflicts between sources, and what you could *not* verify.
2. **Look hard at the edges.** "18 to 40" can mean "until the 40th birthday" or "including age 40". [apy.md](docs/research/apy.md) shows how this changes the answer.
3. **Write the rule file.** Add `lib/rules/<scheme>.ts`, following [pmjjby.ts](lib/rules/pmjjby.ts) (simple) or [ignoaps.ts](lib/rules/ignoaps.ts) (with "you are close" bands). The fields are described in [types.ts](lib/rules/types.ts).
   - `test` decides if a rule is met. `withinReach` marks a failed rule as "you are close", for example age 58 when the limit is 60. Leave it out if the person can never meet the rule.
   - If the questionnaire doesn't ask about something, don't guess. Put it in `commonRejections` and explain it in the comment at the top.
   - Set `checkedOn` to the day you opened the page.
4. **Test both sides of every limit.** In `tests/rules/`, check the last value that passes, the first that fails, and the edges of any "you are close" band. See [ignoaps.test.ts](tests/rules/ignoaps.test.ts).
5. **Register it** in [`lib/rules/index.ts`](lib/rules/index.ts), then run the checks below. Also update the written number of schemes in [`README.md`](README.md) ("eleven", and the table below it), [`packages/rules/README.md`](packages/rules/README.md) and [`packages/rules/package.json`](packages/rules/package.json) ("11").
6. **Update the translations.** If you add or change any English text, the tests ask for the matching line in each file in [`content/schemes/`](content/schemes/). If you don't speak the language, say so in the pull request and a maintainer will help. Until a line matches, the app shows the English.

If a value can't be verified, leave the scheme unregistered and say so in the pull request.

**State schemes:** set `authority: "state"` and `stateCode` to the state's code from [`lib/states.ts`](lib/states.ts). Only people who choose that state get a result for it, and the home page shows the state's name beside it. A central scheme has no `stateCode`. No state scheme is registered yet, so please open an issue before you start.

## Improve the code

You need Node.js 24 (see [`.nvmrc`](.nvmrc)). No API key or server is needed.

```bash
npm ci
npm run dev        # http://localhost:3000
```

Before you open a pull request, run what CI runs:

| Command | What it checks | Internet |
|---|---|---|
| `npm test` | The rules, the translations and the screens | No |
| `npm run test:rules` | Installs the [rules package](packages/rules/) in an empty project and compares its answers with the app's | Yes |
| `npm run typecheck` | TypeScript types | No |
| `npm run lint` | Code style and common mistakes | No |
| `npm run build` | The site builds. It writes the files to `out/` and downloads fonts from Google | Yes |

While you work, run only the tests you need:

```bash
npm test -- tests/engine.test.ts      # one file
npm test -- -t "written counts"       # tests with these words in their name
npm run test:watch                    # again after each change
```

To look at the built site, run `python3 -m http.server -d out`.

CI does not run `npm run sources:old`. Run it when reviewing sources to list official sources checked more than 6 months ago, oldest first (warning only; pass `-- --months <1-9999>` to change the threshold).

On Windows the npm commands are the same. All five checks [have passed on Windows 11](https://github.com/sattiku/haqdaar/pull/97), but CI runs only on Linux.

Read [docs/architecture.md](docs/architecture.md) first. A few rules don't bend:

- **Only the rules decide eligibility.** The wording of a card comes from the rule file or its translation, and may not affect an outcome.
- **Answers never leave the device.** No analytics, no cookies, no answers in URLs or requests, nothing stored.
- **It must work as plain files.** The site has no server, so no API routes, middleware or request headers. Tests must not use the network.
- **Every visible word goes through `content/i18n`**, in all thirteen languages. Mark new machine translations in the pull request.
- **It must work for its users:** cheap phones, slow connections, screen readers, large text, and right-to-left Urdu. Use `ms-`/`me-`/`text-start`, not `ml-`/`mr-`/`text-left`.

**Code style**

- ESLint uses the Next.js rules for Core Web Vitals and TypeScript ([`eslint.config.mjs`](eslint.config.mjs)). There is no automatic formatter, so match the code around your change.
- TypeScript is in `strict` mode. Import with `@/`, such as `@/lib/rules`, not with long `../../` paths.
- Comments explain *why* the code is the way it is, in plain English. The code already says what it does.
- A bug fix comes with a test that fails without it.

This project uses a recent Next.js. If something looks unfamiliar, the matching docs are in `node_modules/next/dist/docs/`.

### Translate the scheme details

1. Copy [`content/schemes/te-IN.ts`](content/schemes/te-IN.ts) to `content/schemes/<code>.ts` and translate the line under each English line. Keep the "Native-speaker reviewed: NO" line at the top.
2. Register it in [`content/schemes/index.ts`](content/schemes/index.ts) with `reviewed: false`.
3. Add the language's month names, its word for "lakh", its script and its digit zero to [`tests/schemeTranslations.test.ts`](tests/schemeTranslations.test.ts). The tests then compare every amount, age, percentage, date and web address with the English.

### Adding a language

1. Add a row to `LANGUAGES` in [`lib/languages.ts`](lib/languages.ts) with `nativeSpeakerReviewed: false`.
2. Create `content/i18n/<code>.ts` with every key from [`keys.ts`](content/i18n/keys.ts), starting with the same "Native-speaker reviewed: NO" comment as the others. Register it in [`content/i18n/index.ts`](content/i18n/index.ts).
3. If the script is new, add its Noto Sans font in [`app/SiteLayout.tsx`](app/SiteLayout.tsx) and to `--font-script-stack` in [`app/globals.css`](app/globals.css).
4. Update the counts in [`tests/languages.test.ts`](tests/languages.test.ts).
5. Update the written counts (`tests/writtenCounts.test.ts` checks them):
   - "Twelve of the thirteen languages" in [`README.md`](README.md), and in English and Hindi in [`content/landing.ts`](content/landing.ts), which people see on the home page
   - the counts and the table of languages in this guide

## Pull requests

**Want to keep your email address private?** Turn on "Keep my email addresses private" in [your GitHub email settings](https://github.com/settings/emails) before your pull request is merged. When GitHub merges it as one commit, it can add the email address of your account to the public history, even if your own commits hide it. It can't easily be removed later.

Keep each one to a single change. After you open it:

1. **A maintainer starts the checks.** GitHub shows "awaiting approval" until then. This is normal, also when you push again.
2. **A maintainer tests and reads it.** Scheme changes are checked against the official source again. If something needs to change, push to the same branch and the pull request updates itself.
3. **It is merged as one commit**, so there is no need to tidy up yours. The live site is updated by hand, so your change can appear there later.
4. **You are named in the [changelog](CHANGELOG.md).** A maintainer adds the line.

This is a volunteer project, so replies can take a few days.

### Releases (for maintainers)

Add each merged change to "Unreleased" in [`CHANGELOG.md`](CHANGELOG.md), with its pull request and the author's username without an `@`.
To release, move those lines under the new version and its date, set the version in [`package.json`](package.json), then publish a GitHub release tagged `vX.Y.Z` with the same text.
