# 0059 A fix that reaches the bike during the ride

- Status: proposed; the owner chose the shorter way, ADR 0061, on Dec 22 (nothing here is built or switched on; three decisions are the owner's)
- Date: 2026-12-22
- Structural: unattended building, a second copy of the site, and a page that changes during a ride
- Would extend: ADR 0053 (riders' feedback), 0051 (pages update themselves, never mid-ride)

## Context
Eric, Dec 22: give feedback on a 90-minute ride, have it fixed "within like a couple minutes or, even 10 minutes later", and see it
on the same ride. Most of the road exists. Two pieces are off on purpose: notes leaving the phone by themselves, and building unattended.

## How long each part takes today
| Part | Time | How we know |
|---|---|---|
| He says it, the coach says it back, 20 s to take it back | about 40 s | ADR 0053 |
| Note to a public issue, plain-code check, start of the build | about 1 min | guess: never run end to end |
| **Finding, fixing and testing it** | **4 to 10 min for a small change** | **guess: no build from a note has been timed** |
| Tests, browser check and publishing | 2 min 16 s to 3 min 21 s, of which the checks are about 2 min 40 s and publishing 7 s | the last 6 ships of Dec 22 |
| The phone notices | not at all today: on purpose it doesn't look during a ride. Seconds, if it looks often while a fix is on its way | ADR 0051 |
| A safe moment comes | 0 to 5 min | the next easy stretch |

So **about 10 to 20 minutes**, and the build is the longest and least known part. "A couple of minutes" is out of reach while every
check runs, and dropping checks on the version he is riding is the wrong place to save.

## Proposal
1. **Only his notes, only while he rides.** The build window opens with Start and closes with Stop. At most 3 a ride, one at a time,
   small drawing and wording files only (the list in `tools/feedback/scope.mjs`). Anything bigger waits for after the ride.
2. **A trial copy of the site**, at its own address, that only his phone picks up. All tests still run. The version others open doesn't change
   until he has seen the fix and merges it, so today's rule holds: nothing built from a note goes live unseen.
3. **Offered, never forced**: on an easy stretch, paused or in a rest with over a minute left, no question open: "Your fix is ready. Put it in?" By voice or tap.
   Then the question of ADR 0058 for it: "How did the bigger clock go?"
4. **Two ways in, by what changed:**
   - looks only (size, place, colour): the page swaps its style sheet. No reload, so sensors, mic and ride carry on. "Put it back" undoes it.
   - anything else: a reload. The ride comes back in its interval (ADR 0052), but Chrome makes him tap to connect each sensor again, unless
     the two experimental switches in `docs/auto-connect.md` work on his phone. Until then: offered only when paused.
5. **Trainer only**, like the questions.

## What the owner decides
1. May his notes leave the phone while he rides, as public issues with personal details taken out? (Settled by 0120: they go to his private account, and to no list.)
2. May builds run by themselves during a ride, on his plan, at most 3 a ride?
3. May a fix go on the trial copy without him looking first, his own yes on the bike being the look?

## First step, if he likes it
Time it once off the bike: one real note, by hand through each part. That replaces the two guesses above before anything is switched on.

## Options weighed
- Straight to the live site: shortest, but a change nobody has looked at would reach everyone who has the link.
- Load changed code piece by piece without a reload: parts of two versions running together is how a ride gets lost.
- Fix after the ride only (today): safe, and it stays the way for anything big.
