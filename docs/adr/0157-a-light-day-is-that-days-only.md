# 0157 A light day is that day's only, and their say wins on the spot

- Status: accepted (the owner, Jan 1: "Build it", on a demo of it; "we want to enable the user to do what they want when they want, but want to maintain an elegant design, managing complexity")
- Date: 2027-01-01
- Changes 0086: of its rules, "their call stands" now holds for the day, and for good only when they say so or do it again

## Context
What was lifted last is where next time starts. So one day at less, for a bad night or for trying a movement slowly, became the weight, and getting back was up to the
lifter's memory. On the real rules one such day lowered seven of seven upper-body lifts.

## Decision
- Lighter than their own weight is that day's only: next time starts at the weight they had (`ownWeight`, `onlyToday`, `progression.ts`). Their own is one they have lifted: after a
  raise it is the weight before it, and a number only set by hand so far is none (`last: 'set'`).
- The first set at the lighter weight has to have its reps. A last set that falls short is what a tired day looks like.
- They overrule it at once. The next time, lighter again is theirs, by voice, by tap or with the minus on the list. "Stay at 30" or "30 from now on" does it on the first day
  too, and "no, stay there" after the coach has said what comes back.
- The coach says each of these once: "35 again next time" when it is lowered, why it is back before the first set of the next time, "your weight from now on" when they stay.
- No setting, no question, no button. What was pressed or said can't tell a bad day from a change of mind, so the first time it is taken for a bad day, and said.
- Set lighter on the list before Start: `day` beside the saved weight, which stays what it was. A page that doesn't know `day` still has the right weight.
- **When in doubt whether something hurts, the lower weight stays**, and nothing is said of next time. A list of the words for it never ends (the release of Jan 1 was held for "my shoulder is
  acting up, make it 30"), so it goes the other way round (`maybe-hurt.ts`, `buddy-doubt.ts`):
  - A light day is a weight taken down by a tap or by a plain order: every word of the line is one that orders are made of, or says it's heavy or that they're tired.
  - Anything else in the line, a line only half heard, or what Claude made of a remark or of a "yes": that lift stays where it is.
  - So does one with any line within three minutes of it, before or after, that isn't surely about something else (`saysNothing`): each word of it is one that orders, sets and the talk
    around them are made of (`SAFE`), or it asks about form. "My lat is cranky", "done, it twinged" and "why does it do that" are on no list, and needn't be. What was said and when a
    weight went down outlive a reload.
  - A word of pain or illness, or a part of the body in anything but a question of form ("where do my elbows go"), at any time of the day: no weight comes back, whichever lift it was (`session.sore`). Told before the first
    set, after the last, by tap, or a set stopped for it is the same. A lighter weight from earlier that day stays as well, in a workout already saved too (`settled`, `earlier`).
  - Told on the finish page, or anything there that isn't surely about something else: what was to come back is taken back in what is saved already (`saveHurt`).

## Measured
- 60 made-up lifters, nine weeks each, with one workout in ten a step lighter all through, on the rules before and after: of ~700 lifts taken lighter, the next time began
  under the old weight in 42%, now 19% (what is left: raises turned down, and lighter twice). Sets short of the plan 13.1%, now 13.4%. No fault of `tools/season` became more common.
- With no light day in it, a season comes out the same as before in every number.
- Lines by two writers who knew nothing of the rule (`test/fixtures/hurt-lines.json`, run by `lift-light-lines.test.ts`). Of the first 100 that tell a hurt one got through ("when I push up
  it really her"): a question word, or a known word anywhere in a line, had been enough to let it pass. Since every word has to be safe, none of those and none of 50 new ones. Of 50 new
  ordinary ones, chatty on purpose, 26 were a light day as written; with their commonest words taken in, 71 of all 100.

## Options weighed
- More words for pain on the list: each reader found some more, and each miss would send a sore shoulder back up.
- A question at the finish ("Was that for today?"): one more thing to answer after every light day.
- A reason asked for (tired, hurt, learning): they'd have to tell the app about their body to get their weight back.
- A light week that ends by itself: left out. A date in the app nobody asked for, and one light day at a time does the same.

## Consequences
- A wrong doubt costs them a weight to put back by hand: "my shirt is stuck" a minute after "make it 30" is one. Of 2,147 made-up lines to a coach (`test/fixtures/to-whom.json`) 4% hold the day, most of them about a body.
- No mark of it goes online, but the weights do: a lift that stayed down after one lighter day can mean that it hurt, or that they said "stay at 30".
- Someone who really got weaker meets the old weight once before it comes down.
- How often the weight that came back is turned down can be counted from the saved lifts, with nothing logged for it: `tools/strength/light-days.mts`.
- **To take it back:** let `ownWeight` return null.
