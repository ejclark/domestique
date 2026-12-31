# 0134 The report of a workout goes by itself

- Status: accepted (the owner, Dec 31, 2026: he pressed Done and expected the report to be uploaded, and asked why he has to copy it by hand)
- Date: 2026-12-31
- Structural: more than what is said leaves the device by itself, and the home online takes a second kind of note
- Extends: 0120 (what you say goes to your account as you say it), 0116 (the table it lies in), 0038 (the report)

## Context
What a lifter says has gone to their account since Dec 29. The report has more: when the microphone opened and closed, how late each line came, what the coach took it for, and the sets. That is what
finding a fault takes, and it left only by Copy report, by hand, after a workout, by somebody who thought it had gone.

## Decision
- **Pressing Done is enough.** The report goes as the summary comes up, and again on Done if more was said since; when the page hides, when signal is back, and when the page opens. Never while a workout is on: one that
  no page has ended may still be open in another tab, so it goes once nothing was added to it for ten minutes.
- **The record on the device is what waits** (`src/strength/report-out.js`). It is marked only when the account says it has it. A failed try is followed by another after 1 minute, then 2, 4, up to 30. Up to
  12 workouts that wait are kept whole beside the last three, or fewer where they are long: 1.5 million letters together, the newest first.
- **One row a workout**, however often the page was closed in it: a row of `notes`, id `<person>:report-lift-<when it began>`, `by: "report"`, the text readable by a plain query. No migration. A report
  with as many lines or more takes the last one's place; an older, shorter copy doesn't.
- **To the lifter's own account and nowhere else**, by the sign-in and the one switch of 0120. Signed out where they were signed in before, it waits for that account. Where nobody was ever signed in it
  stays: whoever signs in next may be somebody else. The laptop's own copy of the app is the exception, as in 0120: it says before a workout that it waits for the sign-in.
- **What stays on the device**: all that 0120 keeps there, whatever is asked and answered about what hurts, what Claude answered (it can say any of it again; the question itself is something they said,
  and goes), the coach's answer to a remark about somebody's body, its lines that a lift "stays light today", what ended a set, every line from while the switch was off, a code said in two breaths, and
  the words of an echo or a noise. One count in the head for the lines, and no times: a gap says less. A bare order ("I'm ready") goes, though 0120 holds it as a line about oneself; with a word more it doesn't.
- **Copy report stays, whole**, but no longer beside Done once the report has gone or is on its first way. "Delete report" is now "Delete from this device": the copy in the account goes with the account.
- **Each line says the weight and what was open on the screen** beside the lift, the set and the moment.
- **The server's limits**: 600 KB and 12 new ones a day for a report; a remark keeps its 60 KB, and no remark can take a report's id.

## Options weighed
- A table or a kind of row of its own: a migration, and nothing it would do better.
- Squeezed, as rides are: it would fit what a closing page may still send, but then no plain query reads it. A report over 40 KB that is cut off by the closing tab goes when the page opens again.
- Everything Copy gives, with the lines about a body crossed out where they stood: a fresh critic showed that Claude's question repeats them and that the crossing out shows when.
- Deleting the copy online with the one on the device: a second way out of the account, and one to be tried again without signal. Not until somebody asks.

## Consequences
- Which lines are about a body is still a guess from words (0116): 22 of 26 written to get past the list do, as words did before this.
- What follows a remark that stayed is there: a lift skipped, a lighter weight. So it is in the saved workout.
- Other people's words and songs are in it where the microphone took them down, as in 0120.
- **Rides are not in this**: their report is another one (`talk-log.js`). The same way out would take it.

## Check
`test/acceptance/report-out.test.js`, `test/home-private-notes.test.js`, `tools/home/trial.mjs` in Cloudflare's own runtime, and in the release check two real browsers and two whole workouts, one with
the signal cut before the end and the tab closed after Done (`tools/e2e/report-sent.mjs`): what the account holds is held against what Copy report gives.
