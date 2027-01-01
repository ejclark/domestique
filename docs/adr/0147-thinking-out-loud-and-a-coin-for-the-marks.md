# 0147 Thinking out loud with Claude, and a coin for the marks

- Status: accepted, a trial
- Date: 2026-12-31
- Structural: a page of its own (`how-said-talk.html`), a second door on the laptop's server (`/local/talk`, `npm run talk`, port 8767), a saved name
- Extends: 0144 (what was heard, beside what was said), 0140 (a recogniser inside the page), 0036 and 0075 (who answers)

## Context
Eric, Dec 31: he wants a talk in which Claude hears how he says things, and it goes if it makes no material difference. The page of 0144
marks his words and stops there. Whether marks help a talk can't be told from made-up tests: one reader got 46 of 48 questions right with them and 44 without.

## Decision
- **His turn ends by his words or his press, never by silence.** "Over to you", "your turn", a question that only makes sense to the one he talks to ("what do you think?"), or Space.
  He pauses long in mid-thought, and the pauses are what is measured. A question to himself ("how do you even move a bed of beans?") doesn't count (`src/talk-turns.js`).
- **Too early costs nothing.** Words that come while Claude thinks give the turn back with all he had said. Words over its voice stop it, and Claude is told how much he heard.
- **Its own voice is told apart by its words**, as the coach does (`buddy-echo.js`), and what was said over it is never measured, so its sound can't become a mark.
- **Each turn is measured against all his turns so far.** Before sixty words nobody knows his usual: only silences are marked.
- **A coin for each talk; the same prompt and the same work either way**, so neither the wait nor an answer gives it away. The prompt says to use the marks as a listener would and never to mention
  them. He learns which it was after one question: did it get what you meant?
- **The rule stands in `src/talk-trial.js`, written before the first talk**: sixteen talks; the marks stay if "yes" came at least 40 points in 100 more often with them and chance alone would do that in
  fewer than 10 of 100 trials. It ends early once nothing could keep them. What such a rule finds and misses is written there.
- **Who answers is one of the two there are.** On the public page his own key, as on the ride. From `npm run talk`, Claude Code on his laptop and his plan. That server has the page marked, as in
  0075, and fetches the listeners' files from the public site, because no checkout has them.
- **Kept: a line a talk** (marks or not, got him or not, length, cost), in that browser only. Never a word.

- **Answers are spoken by a voice of the computer's own.** A browser's "Google" voices are spoken on Google's machines, and an answer holds his thoughts (a fresh reader, Jan 1).
- **His key lies where the ride keeps it**, which every page under the same github.io name could read. That is so since 0036; a name of its own for the app would end it.

## Rejected
- Answering after some seconds of silence: every length is somebody's pause.
- A balanced order instead of a coin: he sees each result, so he could work out the next.
- A speech-in model of somebody else's: an account, and his voice would leave the laptop.
- The public page asking a program on his laptop: 0075 says why not.

## Consequences
- He has to hand over each time. If that turns out to be a bother, the words that do it can grow; the clock can't.
- The two ways to Claude keep their own counts, since a browser saves by address. Sixteen talks belong on one of them.
- If the marks go, this page can stay without them or go too; that is his to say.
