# 0152 What happened is said from one part, and of several notes one shows

- Status: accepted
- Date: 2026-12-31

## Context
Say something is the next behavior of our own library (after Hold, Press and Open and close, ADR 0143, 0145, 0146). A message told a screen reader of itself in 52 places, each written by hand, in 39 looks or homes. A browser hands over
only what changes in a live region that was there, and to be seen, before its words came. Some of ours were hidden until then, came new with their screen, or stood in a sheet and had no mark: seen, and by that rule not heard. Of ten answers the walk brings about, one was silent on the version before (the sheet for two phones); the others were found by reading.
On a ride, the phone's own notes (no room, sensors, voice, screen) stood one above the other: five took 342 of a phone's 915 px. After a ride the word that answers Discard stood third, and the order among them was whatever the page's HTML and two style rules made it.

## Decision
- **`src/kit/say/said.ts`: the answer to a press, in its place.** `say()` changes the words of a line, `saidLine()` and `saidNode()` write one, `drawn()` hands over what is new after a screen is drawn anew. The line on the page is plain
  words. One unseen live region per page, and one in a sheet that holds the page back, hands them over once: when they can be seen, when they are new, and again when somebody presses again. As React Aria's announcer does; patterns only.
- **`src/kit/say/notes.ts`: a note that comes by itself.** `ORDER` is the one list of what matters more than what, and of what has a place in a ride. One note shows. The others are counted on a button beside it, which brings up the next.
  None goes away by a clock. What matters more waits until the one showing has stood five seconds, and a press that lands just as a note changes by itself does nothing.
- **Both sensors are one note with a button each**, so that neither has to be dealt with before the other.
- **A message written any other way stops the release** (`test/lessons/kit/say.ts`): a live region, a thing named a toast, an answer put on the screen that nobody hears, something that goes away by a clock. What only looks like a message is named there, with why.
- **The release makes them come up**: `tools/e2e/says.mts` brings answers about by the press that brings them, listens as the page's marks tell a screen reader to, and compares; and it makes notes of several features come together, in a
  ride, in a pause and after one. `says-plants.mts` puts faults in.

## Options weighed
- A live region on each line, always there and empty until needed: right in the textbook, and every one of ours that was hidden or drawn anew shows how it ends.
- All notes at once, as before: in a ride each takes a piece of the numbers' height.
- Notes that take turns by themselves: a button would change under his finger.
- The browser's own `ariaNotify`: not in every browser yet. It would replace the unseen line, and nothing else.

## Consequences
- A note behind "1 more" takes one press more than before. The gravest is always the one in sight.
- Not this part: what the coach says (its strip), readings, questions with their answers, and a button that says of itself that it copied. The page that shows how a word was said waits for work under way there.
- No real screen reader has read it. The walk listens by the rules, and a note that only a Bluetooth sensor brings is not met.
- Still passes: an answer whose words come from a value and are put on the page by hand, and a second banner drawn without any mark outside the notes' own box.
