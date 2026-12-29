# haqdaar-rules

Eligibility rules for 11 Indian central government schemes, as plain TypeScript data, and a small function that checks a person's answers against them. Every scheme links to the official pages its rules came from, with the date each page was checked.

These are the same rules the [Haqdaar](https://github.com/sattiku/haqdaar) app uses. It is a pure function: no network, no AI, nothing stored.

> [!IMPORTANT]
> **This is not a government service, and its answers are not a final decision.** Please say so in your app too, and tell people to confirm with the local office before they travel or pay anything.

## Install

It is **not on npm yet**. For now, build it from the repository:

```bash
git clone https://github.com/sattiku/haqdaar.git
cd haqdaar
npm ci
npm pack ./packages/rules
```

Then, in your own project, run `npm install` with the path to the `haqdaar-rules-0.1.0.tgz` file that this makes. The package is ESM only and is tested with Node.js 24. Its one dependency is [zod](https://zod.dev).

## Example

```js
import { AnswersSchema, SCHEMES, evaluate, schemesForState } from "haqdaar-rules";

// A made-up person. parse() throws if an answer is missing or out of range.
const answers = AnswersSchema.parse({
  ageYears: 65,
  monthlyHouseholdIncomeInr: 4000,
  landOwnedAcres: 0,
  rationCard: "priority", // "antyodaya", "priority", "other" or "none"
  maritalStatus: "widowed", // "married", "widowed" or "single"
  hasDisability: false,
  disabilityPercent: null, // a number if hasDisability is true
  alreadyReceivesGovernmentPension: false,
  stateCode: "KA",
});

const schemes = schemesForState(SCHEMES, answers.stateCode);

for (const result of evaluate(answers, schemes)) {
  const scheme = schemes.find((s) => s.id === result.schemeId);
  console.log(`${result.outcome}: ${scheme.name}`);
  if (result.outcome === "qualifies") {
    console.log(`  Source: ${scheme.sources[0].url} (checked ${scheme.sources[0].checkedOn})`);
  }
}
```

`evaluate` does not check its input, so pass answers through `AnswersSchema` first.

`evaluate` does not look at the state either. `schemesForState` keeps the central schemes and those of the given state. Every scheme is central today, but use it anyway, so that a state scheme added later never reaches people in other states. The state codes are in [`lib/states.ts`](https://github.com/sattiku/haqdaar/blob/main/lib/states.ts). `AnswersSchema` refuses a code that is not one of them, and TypeScript marks a wrong code in a rule file or a test. Telangana is `TS`.

## What you get back

One result for each scheme you pass in, in the same order:

| `outcome` | Meaning |
|---|---|
| `qualifies` | The person appears to meet every rule we can check. For the schemes people pay into, it means they may join. |
| `near_miss` | They miss a rule, but it could change or needs checking, such as being 58 when the limit is 60. `blocking` is the first such rule. |
| `not_eligible` | They miss at least one rule that is not close. |

`failed` lists the ids of the rules they miss. Each scheme also has its benefit, the papers to carry, where to apply and why people are turned away, all in English. **Show `benefit` and `commonRejections` with every result**: they hold the conditions the questions don't cover.

Some rules are about something the questions do not ask. PM-SYM limits a person's *own* income, but the answers record household income; PM-KISAN excludes a government pension of ₹10,000 a month or more, but the answers record only whether there is one. A criterion like that has extra text, `cannotTell`, saying what the person should check. If its id is in `failed`, nobody knows yet whether the person meets that rule, so do not tell them they do not meet it. Show the `cannotTell` text instead. For a failed criterion without `cannotTell`, the person does not meet the rule:

```js
for (const id of result.failed) {
  const criterion = scheme.criteria.find((c) => c.id === id);
  console.log(criterion.cannotTell ?? `Does not meet: ${criterion.describe}`);
}
```

For example, a made-up person aged 30 with a household income of ₹20,000 a month gets a `near_miss` for PM-SYM with `incomeUpTo15000` in `failed`. That does not mean their own income is over ₹15,000, so show that criterion's `cannotTell` text, which asks them to check their own income.

The types `Answers`, `Scheme`, `Criterion`, `Source`, `Outcome` and `Determination` are exported too.

## Sources and dates

- Every scheme has `sources`: official pages, each with a `checkedOn` date. Show both to your users.
- The comment at the top of each rule file explains how the source was read and what was left out. The comments are included in the package.
- What we could not verify is in the [research notes](https://github.com/sattiku/haqdaar/tree/main/docs/research).

## Limits

- **Rules change.** An installed version does not update itself. `checkedOn` tells you how old a rule is, not whether it is still right.
- **Central schemes only.** States run their own schemes and often add to these amounts. `schemesForState` is ready for them, but none is included yet.
- **These answers are not a full application.** Offices check things this package doesn't ask about, such as the official BPL list, income tax and land records. A ration card stands in for the BPL list here.
- **Not legal or financial advice**, and not connected to any government body.

Found a wrong rule? [Report it](https://github.com/sattiku/haqdaar/issues/new/choose) with a link to the official page.

## License

[MIT](https://github.com/sattiku/haqdaar/blob/main/LICENSE)
