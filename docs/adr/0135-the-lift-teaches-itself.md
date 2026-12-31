# 0135. On a phone the large lift teaches itself, and there is no How to button

- Status: proposed, a draft until the owner has tried the order (Dec 31, 2026)
- Date: 2026-12-31

## Context
On the lift screen of a phone (ADR 0123) "How to ›" opened a page of its own. The words were not a button, and with that mended it still was a second place with its own Close and Back ("it says close
button, but it's not a modal"). We tried a button, steps, a two-word switch and right and wrong always side by side. Then: "an animation looping through technique would be better received ... no need for
the how to button; ideal", and on the first loop: "showing good form followed by showing bad form where relevant feels better".

## Decision
- `<lift-lesson>` (`src/lift-lesson.js`) is the large lift: one rep done well, the same man turns into the mistake in the same frame, the way in where a lift has one, done well again. It is drawn from
  the film that exists (`lift-pair.js`), at the second where both men are alike, so nothing is cut and no new film is needed for any of the 48 lifts.
- One line under him, about what he does at that moment: what is right, then the mistake in the same few words (`src/strength/right-words.js`).
- After two rounds he only does it well. Whoever knows the lift isn't nagged; a swipe brings the mistake back, a tap holds him still.
- The lift's name, sets and bench stand on top, the way back says the day's name, the weight stands in the middle under him.
- The how-to page stays for laptops, TVs and links (`#how-<id>`); a phone's lift screen no longer leads to it.

## Consequences
- Two levels instead of three: the day, and the lift. Back always means the day.
- Right and wrong are no longer in view at the same time on this screen; the good range stays drawn, pale, on the wrong rep. The rests keep them side by side.
- The mistake shows about 4 seconds in. A new lift needs one line in `right-words.js`; a test holds that.
- With less motion asked for, his still stands there doing it well, and a tap plays the lesson.
