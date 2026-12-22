# 0051 A page picks up a newer version when you come back to it, never during a ride or a lift

- Status: accepted
- Date: 2026-12-22
- Structural: pages reload themselves; the ride, lifting and Today pages share one watcher; every page says which build it runs

## Context
Main deploys on every push (0009), and a phone keeps a page open for days. The start screen already had a button for this
("a newer version is ready"). On Dec 22 the new Dial went live at 10:25; Eric's phone still drew the old one at 10:34 and
the button never came: "I could have sworn ... we detected when there's new updates. And so I didn't see that."

Reading the code found four ways for it to stay silent, and which one his phone met can't be proved:
- a look during a ride, practice ones too, was skipped, and nothing looked when the ride ended (most likely: he was on practice rides);
- a look that failed, as on a phone just waking, waited three minutes for the next;
- the page took "the version I run" from the site instead of from itself, so an old page could believe it was the new one;
- after a practice ride the page stands at its summary, and the button was at the top, off the screen.
The lifting and Today pages had nothing.

## Options
- **Reload on coming back, offer at any other time** (chosen).
- Only fix the button: every update stays a tap, and a page left open shows old screens until someone notices.
- Let the service worker swap versions: it is network-first (it never holds an old version back), so it isn't the cause.

## Decision
`src/update-note.js` is the one watcher, on all three pages.
- It looks on opening, on coming back, when the signal returns, when a ride or lift ends, and every three minutes; a failed
  look is tried again after 3, 12 and 30 seconds.
- **Reload by itself** only within 5 seconds of opening or coming back, before the page is touched, and with nothing to lose.
- **Offer the button** otherwise, kept in sight while the page scrolls.
- **Nothing at all** during a ride or a lift, made-up ones too. (A ride its rider has paused: ADR 0061.)
- Something to lose: a stopped ride that can still resume its workout, a deleted ride's Undo, connected sensors, an open mic,
  a lift's summary, an open card, a form being filled in. A ride left open from before is in storage and comes back.
- One reload per version (kept for the tab), so a site still handing out the old page can't put a phone in a loop.
- What a page runs is the stamp the build puts on its own style sheets. Each page shows it at its foot, with the time when it
  is the live one: "Build b763aa4 · Dec 22, 10:22 AM". A screenshot now settles which version a phone has.

## Consequences
- A new page needs `update.css`, a `data-build` line and one `setupUpdateNote` call; `test/acceptance/update.test.js` lists the pages.
- The end-to-end run builds the site twice with the deploy's own script and walks a practice ride, an open ride, a lift and Today.
- With sensors connected the page never reloads by itself (Chrome would need them paired again), so the button matters there.
- A phone still open on a version from before this one needs one last refresh by hand, or its old button.
