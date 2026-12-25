# 0049 The end-to-end check runs in the gate, and the check after a deploy opens every page

- Status: accepted
- Date: 2026-12-22
- Structural: a workflow change (`deploy.yml`) and what the gate and the smoke check cover

## Context
"Coach strip keeps every view clear" failed now and then on main. It was right each time: three ride views slid Pause and
Stop under the coach's strip for part of a second when Chrome's address bar appeared (F-87). Changes went live over it,
because it ran only in the nightly, whose failure on Dec 22 nobody saw, and by hand, where lesson 104 asked builders to
remember it. One did run it, and pushed over the failure. It was kept out of the gate to protect a 40 s push-to-live, from
when the tests took 10 s; they take 55 to 95 s now. The check after a deploy opened only the ride page.

## Decision
- `npm run e2e -- --require` runs beside `npm test`, on every pull request and in the ship job before the deploy, on the
  owner's Pixel 6 size. Red or skipped, nothing goes live. The laptop size and the live site stay nightly.
- A check in the gate looks at a moment it sets up, never one it happens to hit: wait for the ride clock, not a fixed time.
  One that fails now and then is a bug report. Find what differs between runs first; never loosen, retry or skip it.
- After a deploy, `tools/smoke/pages.mjs` opens every page the build ships and expects each to draw itself without an
  error; a failure puts the last green build back, as for the ride. A new page without a ready sign fails `npm test`.

- Dec 25: the two run on a machine each, the same two jobs for a pull request and a push, and the ship job waits for both.
  One run on main at a time, tests included, so an older push whose tests ran longer never goes live over a newer one. A
  rollback still runs neither.

## Options weighed
- Keep it nightly and alert on failure: up to a day late, on what a rider's thumb needs.
- Have the push tool run it: cloud sessions often have no Chrome, so it would skip in silence.
- A separate job the ship waits for: no shared processor, but it adds its whole length to every ship. (True on Dec 22 beside
  a 40 s ship; chosen on Dec 25, when sharing had come to cost more than the wait: see below.)
- Only the strip check: the other twelve paths take no longer, since they run side by side.

## Consequences
- Dec 25, why two machines: about 3,100 tests and 38 paths on four shared cores took the tests 283, 310 and 328 s on three branches,
  and the ship stopped them at 300, so a release could fail with nothing wrong. On a machine of its own the same set took 127, 171, 178
  and 178 s, and the paths 172 to 221 s of their 330.
  The build now starts after the tests, not beside them: about 20 s more. The limits and the test floor are as they were.
- Dec 25, the live site at night: GitHub Pages turned the run away (429, too many requests) from Dec 23 on, eleven paths a night with nothing wrong.
  It asks one page at a time now, in a job of its own, leaves out what a stand-in answers, and asks a path again only after a 429: the one second try
  there is, since a 429 is about our own hurry and not about the app.
- Rejected on Dec 25: a longer limit (hides the next slowdown, and the paths starve all the same); the ship job asking GitHub
  how the other job is doing (keeps the build beside the tests, but adds a loop that can hang where `needs` can't).
- Measured on its own pull request: the job took 100 s with the end-to-end check beside the tests, 100 s before without it.
- Six pages open at a time, not all sixteen: beside the tests on a slow runner two timed out before their page had opened. On one
  core, sixteen at once failed 15 of 16 and six at a time passes all; on a free machine six is also faster (29 s against 37 s).
- An end-to-end check that fails by chance now blocks everyone, so the second rule matters more than before.
- The page check opens a page again for up to a minute while Pages' edges catch up, so a broken page is live that long; the gate's checks never get a second try.
- Reversal: drop the e2e lines from the workflow and the test that asks for them.
