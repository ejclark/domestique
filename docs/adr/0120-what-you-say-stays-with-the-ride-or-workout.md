# 0120 What you say stays with the ride or the workout

- Status: accepted (the owner, Dec 29, 2026: a word to say first is one more thing to remember, all of a ride is private to its rider and what they say is part of it; the plan put to him was answered with a yes)
- Date: 2026-12-29
- Structural: rides send words out by themselves for the first time, the public feedback list and everything that fed it goes, and the home online stops writing to GitHub
- Replaces: 0053 (a ride's feedback, on a public list) whole. In 0116: "note" and "feedback" as the way in, and its 13 s. In 0036: a rider's notes as lines of their own in the report

## Context
Something said about the app was kept only after "note" or "feedback". On a ride it then went to a list anybody can read; in a workout, to the lifter's own account. Two words to remember, two
ways out, two readers, for one thing: somebody talking to the coach.

## Decision
- **You talk.** No word first, nothing to end it with, nothing to tap. What is an order to the coach is still an order; everything said is in the record both coaches already keep, line by line.
- **That record is what waits** (`src/words-out.js`, for both). A line is marked as gone only when the account says it has it. No second queue: no signal, a closed page or a lost answer costs another try.
- **It goes while you ride or lift**, 20 s after the first of a stretch of talk, a stretch in one row; at once when the page hides, closes or opens.
- **To your private account and nowhere else.** The home online holds no GitHub key and answers nobody's ask to file anything.
- **On a ride, what the coach took as not for it goes too, marked "(maybe not to the coach)".** It is made to pass over plain remarks: 41 of 50 made-up ones, so leaving them out would lose most of
  what this is for.
- **What stays on the device**: what sounds like it is about their body or how they feel (`stays.js`), codes, cards and addresses (`private.js`), the coach's own voice, and answers given by tap.
- **One switch, "Keep what I say"**, on wherever somebody is signed in. Records from before this go nowhere: those words were said when they stayed.
- **"What went wrong?"** after a workout that isn't counted is still asked, and answered "Got it".

## What it costs
- **Songs and other people are in it.** The owner's call: the coach is to know his voice first, and more is added if that isn't enough. Nothing here filters for it.
- **On a laptop in a room** the coach doesn't even write down what it takes for talk to somebody else (0100): of 50 made-up remarks without "coach" in front, 23 in a rest and 29 in a set leave no words.
- **Other riders lose the feedback page and the invite.** They have no account here to send words to; Copy report is still theirs to share.
- **Nobody is woken when a ride ends.** Whoever works on the app reads the rows when the rider writes, and at the morning catch-up.

## Options weighed
- Pick out what is about the app, on the device: that is the list of words 0116 had, and it left out what nobody thought of.
- Send the whole record with the saved ride or workout: a workout whose battery dies is never saved.

## Check
`test/acceptance/words-out.test.js` (both kinds, reloads, two tabs, no signal, and that no page asks GitHub for anything), `tools/rehearse/words.mjs`, and `tools/e2e/killed.mjs`: the browser is killed after a line is said.
