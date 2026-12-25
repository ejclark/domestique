# 0088. The big screen is handed things, and holds still

Status: accepted, Dec 25, 2026

## Why
The page on the TV showed whatever was pushed last. Two things went wrong with that in one evening.
- **Slow.** From "show this" to a push took 41 s for a clip that was ready, and 5 min for a map that was checked first; the laptop picks a push up within
  about 6 s. The time went into handing over between sessions, not into the page.
- **It moved.** Pushes replaced what was being read, twice in a minute.

## What
- Whoever talks with the owner already has a hand in that tab, so the page takes things there: `window.tv` for calls, one file box for clips. The push stays as the slow road.
- Nothing that comes by itself takes the screen. It waits in line, and a strip says what is next.
- It shows only the laptop's own files and what is handed over. A card that names an address is refused; the page's Content-Security-Policy keeps the pages inside it from
  loading from elsewhere; each runs in a sandboxed frame with no access to this page. Another site can't call `tv`: it is a different origin, and messages count only from a frame that is on the screen.
- Every page inside gets a clock that can be slowed and stopped (`frame.js`), so a clip doesn't have to be built for it.
- A workout screen can be handed over running, not filmed (`tools/local/live.mjs`): the app's own modules in one file, with a made-up store and clock. What he says is changed in
  place, measured against the settled rules before it is drawn, and becomes code afterwards. A filmed clip needed minutes for every word.
- What he says is kept in his browser, then in a private log, never in this repo.

## Instead of
- **A server route that takes content.** It would need the server on his laptop restarted, and a second way in to guard. The browser tool is there already.
- **A faster push** (its own branch, followed every second). Still goes through a public repo, so nothing private could be shown, and still seconds.
- **Scoring critics by A or B picks.** A pick is one bit and mixes taste with faults. A catch in his words can be looked for in theirs.

## Limits
- The clock covers `performance.now`, `Date`, animation frames, timers, CSS animations and video. A page that keeps time another way runs on.
- Whether a critic "said it first" is a person's call. The tool only insists on both sides' words and the order of the times.
