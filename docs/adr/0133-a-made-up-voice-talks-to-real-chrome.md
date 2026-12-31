# 0133 A made-up voice talks to real Chrome

- Status: accepted
- Date: 2026-12-31
- Structural: a new way of testing

## Context
The microphone crawled and went deaf during a real workout of 36 minutes. Every rehearsal of ours hands the page finished words (`tools/rehearse/world.js`), so Chrome's own
listening had never been tested. Eric: "shouldn't that be something that we should be able to simulate?", "that experience is the lifeline to the user", and, on the level:
"high level tests like this", not "overly explicit tests that get too granular".

## What was measured (Chrome 159 on GitHub's machines, a computer voice, Dec 31)
- **It crawls by connection, not by line.** The same minute of talk, nine times: seven kept up, two fell 47 to 56 s behind. A good connection kept up through one line of 173 words.
  Two short plays on a Mac kept up. A line out of 32 kbit makes it crawl too, so from the page alone a slow service and a slow network look the same.
- **It goes deaf because of the crawl.** After 14.3 s of silence Chrome closes the microphone (`audioend`). On a good connection `end` comes 0.1 s later and our listener starts again.
  On a crawling one `end` waits for the backlog, 35 s and more, while the page says it listens and records nothing. All three test lines fell in there, each time.
  A new session gets a new connection, which is why turning the microphone off and on helped at once.
- **Length alone does no harm, one long line does.** 37 minutes on good connections went well. In another whole workout the service dropped 32 s of talk out of one unbroken line, on a connection that wasn't slow.
- **Two sessions overlap.** After `stop()` the next session can start at once and hears him, while the old one goes on writing its backlog beside it to its `end`. Aborting it throws those words away.
- **On the device itself** (`processLocally`) the 60 MB pack installs in 8 to 12 s and the engine takes the sound in, but not one word came back, on Linux or on a Mac, from a microphone or a track, with any setting tried. Not understood, so not used.
- **A dead line out** ends the session with `network` and the next one catches up: no deafness.
- Music without words did no harm. A second voice counting aloud leaves Chrome no silence, so nothing ends a slow connection.

## Decision
- `tools/mic/run.mjs`: a computer voice plays into a sound card made of software, Chrome's own recogniser hears it, and `src/talk-listen.js` makes lines of it. On a Mac the sound goes in as
  a track. It runs on GitHub's machine (ADR 0103). Every word is invented; they go to Google's speech service, as they do from any Chrome that listens.
- **One fitness test**: half an hour of talk, judged by what a lifter would notice. Proposed marks (`MARKS`): 80 of 100 lines heard, nine in ten on the screen within 3 s, never deaf for more than 15 s without saying so.
- **It blocks since the listener's fix is live** (PR 263): the listener of Dec 30 fails it on 20 of 20 made-up workouts with one connection in three slow, today's passes all 20, with 97 lines of 100 heard at the least and 11 s deaf at the most.
  With every connection slow, today's hears 95 of 100 and isn't deaf for longer, but a line can take 5 s: written down here, no mark.
- **What blocks a release is a copy** (`tools/mic/chrome.mjs`, `test/mic-fitness.test.js`): Chrome's timing as measured, on a made-up clock, in seconds. Real Chrome leans on a service that fails for reasons of its
  own, so it runs by hand and whenever the listener changes: `node tools/look/ask.mjs run tools/mic/run.mjs --out "{out}" --plan workout --minutes 50 --wait 3400`.
- A look may take up to 60 minutes (`--minutes`) and may run on a Mac (`--machine mac`).

## Consequences
- The copy is only as true as its last measuring: when the real run and the copy disagree, measure again and change the copy.
- A computer voice is clearer than a tired man across a room; how well his own words are read isn't tested here.
