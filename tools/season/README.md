# A whole season in a minute

**This can show that a rule of ours breaks. It can't show that anyone gains muscle, and it says nothing about injuries.** The
lifters are made up; the rules are the app's own, called through its own files, never copied.

```sh
node tools/season/run.mts                       # the rules here: each fault, and the share of made-up lifters it hits
node tools/season/run.mts --at <branch>         # another commit's rules
node tools/season/run.mts --try twice       # a change from tries.ts beside the rules as they are
node tools/season/run.mts --one 17              # one lifter, set by set   (--as grinder: one with a name)
node tools/season/run.mts --shake               # is a finding only as good as one guess about the body?
node tools/season/picture.mts out.svg           # a good, an average and a messy season
```

| File | Holds |
|---|---|
| `numbers.ts` | every number of the made-up body: its source, or the word guess, and how wrong it could be |
| `lifter.ts`, `people.ts` | the body (strength, tiredness, soreness, learning), the habits, and lifters with one habit each |
| `season.ts` | every day from the first Monday: open the app, read its start screen, lift or miss, save |
| `checks.ts` | what counts as a fault. `app: true` needs only what the app was told; the rest lean on the made-up body, and the output says so |
| `tries.ts` | small changes of rules to try on a whole season. A try is a question, not a decision |

Why it is built this way: ADR 0086.

After a change to `progression`, `next-load`, `limits`, `program`, `week-plan`, `build-up` or `finish-line`: run it with `--at` the commit
before and once without, and read the two lists side by side.

Trust it because: `test/season/page.test.ts` runs two weeks through the real page and through here and gets the same thing
saved; `season.test.ts` has lifters whose answer is known by hand, fatigue held against a published table, and eight rules broken
on purpose, each caught.

What it leaves out: food, form, pain, voice, the clock of a real person, and anything they change by hand on the plan. Minutes
rest on a guess of 3 seconds a rep, or on the app's own count where it has one. Where the app asks before a big raise, they take
what it suggests.
