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
- **The fixed listener in real Chrome**, three other workouts of 27 minutes in a row: 97 to 99 of 100 lines heard, nine in ten on the screen within 0.3 s, 7 to 11 s the longest stretch lost. None met a slow connection; two of three one-minute plays
  did and heard 18 of 19 lines, the slow ones up to 4.5 s late.
- **Two sessions overlap.** After `stop()` the next session can start at once and hears him, while the old one goes on writing its backlog beside it to its `end`. Aborting it throws those words away.
- **On the device itself** (`processLocally`) the 60 MB pack installs in 8 to 12 s and the engine takes the sound in, but not one word came back, on Linux or on a Mac, from a microphone or a track, with any setting tried. Not understood, so not used.
- **A dead line out** ends the session with `network` and the next one catches up: no deafness.
- Music without words did no harm. A second voice counting aloud leaves Chrome no silence, so nothing ends a slow connection.

## Decision
- `tools/mic/run.mjs`: a computer voice plays into a sound card made of software, Chrome's own recogniser hears it, and `src/talk-listen.js` makes lines of it. On a Mac the sound goes in as
  a track. It runs on GitHub's machine (ADR 0103). Every word is invented; they go to Google's speech service, as they do from any Chrome that listens.
- **One fitness test**: half an hour of talk, judged by what a lifter would notice. Proposed marks (`MARKS`): 80 of 100 lines heard, nine in ten on the screen within 3 s, never deaf for more than 15 s without saying so.
- **What blocks a release is a copy** (`tools/mic/chrome.mjs`, `test/mic-fitness.test.js`): Chrome's timing on a made-up clock, eight made-up workouts in about a second, the same answer each time.
  The listener of Dec 30 fails all of them with one connection in three slow. The one that waits for a slow connection to end fails the eighth. The fixed one passes 20 of 20 (97 lines of 100 at the least, 11 s deaf at the most).
- **Real Chrome is a tool for whoever changes the listener**, no step in a release: it leans on a service that fails for reasons of its own.
  `node tools/look/ask.mjs run tools/mic/run.mjs --out "{out}" --plan workout --minutes 50 --wait 3400`. It runs on GitHub's machine only.
- A look may take up to 60 minutes (`--minutes`) and may run on a Mac (`--machine mac`).

## Consequences
- **What the copy leaves out**: a session that dies without a word, a stretch the service drops on a good connection, a network error. A pass says nothing about those.
- **Where its numbers come from**: words 0.4 s late and 14.3 s of silence, from every good run; a slow connection fine for 18 s and then a word each 1.15 s, from seven slow runs, rounded to the harsh side (it ends a minute of talk
  further behind than most did). The first number matters: were a slow connection slow from its third second, the fixed listener would fail too.
- With **every** connection slow the fixed listener still hears 95 of 100 and is deaf no longer, but misses the 3 s mark on 8 of 20 workouts (5 s at worst). Known, and not held against a release.
- The copy is only as true as its last measuring: when the real run and the copy disagree, measure again and change the copy.
- A computer voice is clearer than a tired man across a room; how well his own words are read isn't tested here.
