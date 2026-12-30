# 0107 Every lifting screen has an address, and a whole workout is one of them

- Status: accepted (Eric, Dec 26, on hash routes for every screen: "move it forward, deploy it, and get it ready"), in draft
- Date: 2026-12-26
- Structural: how the lifting page keeps its state in the address (`src/strength/places.js`), and which tab counts a lift
- Extends: ADR 0052 (one open workout), 0055 (the ride page's own pages), 0077 (a page that loads again goes on by itself)

## Context
Eric, on his laptop, Dec 26: "there's no back button", "if I hit refresh, the only way to get back to the initial screen is the back
button"; he asked for hash routes that hold the state and can be linked. The week, the settings and progress had an address; the workout,
the summary, the made-up workout, the body map, gear, usual weights and a lift's how-to had none. In a real browser "Change the plan" on
Your progress led nowhere: it stepped forward and back at once. No test saw it, because none had an address bar.

## Decision
- **One hash a screen**, the ride page's way: `#workout`, `#demo`, `#done`, `#week`, `#settings`, `#usual`, `#progress`, `#measure`, `#body`,
  `#gear`, `#plan`, `#how-<lift>`, `#position-<lift>` (its position on its own, before any reps: position.js). Close and the browser's Back are the same step. An address that names nothing shows the first screen.
- **A whole workout is one address.** Sets and rests are moved by the clock and by what is done. An address for each would make Back an undo.
- **Back out of a workout leaves it on.** The first screen shows it alone, with the way back in and the way to end it; a rest runs out, a
  set stands still, as under "How to do it". Before the first set there is nothing to keep, so Back ends it.
- **Nothing of the lifter's is in an address:** no weight, set or note. A link shows its reader their own screen.
- **One tab counts a lift.** The tab that carries on takes it and the other lets go; a copied tab asks first and waits.
- **The summary comes back after a refresh** from a copy kept in that tab alone. It draws the screen and never saves.
- **Back lands where you were, not at the top** (Eric, Dec 30). The spot is kept with the step that is left, never in the address, and put back once
  the screen is up again, in one place for every screen (`spot.js`, `places.js`). Out of a workout it is the top: the first screen is another one then.
- **The way back you can see:** Close on every screen that had it, Done on the summary, and an arrow at the left of the workout's top line. The
  browser's own isn't enough there: an installed app has none.

## Options weighed
- An address a set (`#set-3`): Back would have to undo or lie.
- Stop the workout on Back: a rest would lose its clock to a glance at the first screen.
- Close by going forward to the first screen: Back would then walk through every screen again.

## Consequences
- A page opened at `#workout` in another tab, or days later, shows the card and waits. With the microphone still to be allowed, too.
- Chrome still asks before a page with a lift on is loaded again; nothing is lost either way.
