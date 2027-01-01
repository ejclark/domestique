# 0145 A plain button comes from the kit, also in a page's own HTML

- Status: accepted
- Date: 2026-12-31

## Context
Press is the second behavior of our own library (after Hold, ADR 0143). The scripts already drew their plain buttons with one function; the pages' own HTML held 47 more, and ten were made by code, each written by hand. None of those said what
its press does, and a new one could be added past the library without a word.

## Decision
- **`src/kit/press/button.js`**: `action()` writes the button as text, `actionNode()` as an element, both from the same values. What it does (`does`) has no default. Its name holds its words (`about`, `named`), or it is refused.
- **A page's HTML carries exactly the text that `action()` writes.** `test/kit/press.test.js` reads each plain button's values back, writes it again and compares letter for letter; a wrong or new one stops the release, and the message
  names the part, holds the text to put there, and says where to write down why a new piece is needed when no part fits. Nothing runs on the page for it, so nothing is drawn later than before.
- **A button made by code outside the kit stops the release** too, unless it is another part and named there.
- **The release presses them**: `tools/e2e/presses.mjs` presses each plain button it meets on nine screens, before a ride, once and compares what is kept, sent and shown with what it says. `presses-plants.mjs` puts lies in.
- **No look moves.** The classes stay as they are; how many looks there are is a question of taste, for later.

## Options weighed
- Drawing the page's buttons by script when it opens: the first picture would wait for it, and the HTML would stop being readable by itself.
- A build step that writes the HTML: the site has none for its pages, and the test does the same work without one.
- An element of our own (`<press-button>`): the sheets style `button` by its place, so looks would move.
- A script that moves buttons, kept here: the move is done once. The test prints the right text, which is all that the next one needs.

## Consequences
- Lifting moved over the same evening: 44 in its page and 17 made by code. What it has beside them is named in the test with why (`IN_PAGES`, `MADE`): that list is what the kit doesn't have yet. A walk of its own presses them on seven screens (`LIFTING` in presses.mjs). Left: 25 in its page with no words until a script fills them.
- Buttons that hold a picture, a row or a card, stay pressed or pick one of several aren't this part. The ones with no words until a script fills them aren't seen.
- Still passes, written down because each is rare: a tag name held in a value, words wrapped in a tag of their own (`<button><span>Copy</span></button>`), an `<input type="button">`, a condition with `<` in a script's text.
- A wrong word between `open` and `run` passes, and so does a lie on a button that no walked screen shows: about 20 of some 75 are pressed. The others stand in a ride, on its summary or further into dinner.
- Delete the page check when pages are drawn from the kit.
