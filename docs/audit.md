# Persona audit

`npm run audit` turns rider types into measured checks with pass marks
(tools/audit/run.mjs). The marks come from published standards, so they
are hypotheses until a rider confirms them. Two checks keep them honest.

## 1. Does the screen render what the audit assumes?

Measured in a live screenshot (build 1d34add, 500 px wide, Simulate, VO2
interval) with `tools/audit/measure-shot.py`, then scaled to the Pixel 7a's
412 px for the dial-relative readings (factor 0.805).

| Reading | Audit assumes (font, cap at 0.7) | Measured cap at 500 px | Cap at 412 px | Arcmin at 75 cm |
|---|---|---|---|---|
| Big number | 80 px | 75 px | 60 px | 43′ |
| Side reading (bpm) | 32 px, cap 22.5 | 30 px | 24 px | 17′ |
| Cadence | 32 px, cap 22.5 | 29 px | 23 px | 17′ |
| Gap pill | 33 px, cap 23.1 | 24 px | 24 px | 17′ |
| Target range | 21 px, cap 14.7 | 16 px | 16 px | 11′ |
| Step name | 21 px, cap 14.7 | 16 px | 16 px | 11′ |
| Countdown on strip | 21 px, cap 14.7 | 15 px | 15 px | 11′ |
| Scale figures | 20 px, cap 14.3 | 18 px | 14.5 px | 10′ |
| Unit (WATTS) | 15 px, cap 10.5 | 11 px | 11 px | 8′ |

Result: every reading renders at or a little above what the audit assumes.
The real cap ratio is about 0.72 to 0.76, so the audit's 0.7 errs on the
safe side.

## 2. Do the pass marks match a real rider?

Not yet known. The way to find out is a glance test on the bike at the
rider's real distance: flash the screen for one second, then ask what a
reading said, with near-miss choices. A reading that scores under 2 of 2
means its pass mark is too low for that rider, and the audit's threshold
should move up to match. An early version ran in the app's Lab; it is no
longer there.

## 3. Do the readings fit together?

The first live check found the gap pill covering the heart rate number:
each reading was big enough, but they collided. The audit now has a
**fit** check: at 412 px, whatever shares a row with the side readings
must fit between them with 8 px either side. Widths come from measured
character advances (0.58 em per digit, 0.62 em uppercase). Before the
fix the pill needed 206 px with 137 px of room; it now takes 108 px.

## 4. Sweaty-hand rows (Dec 19)
The audit now carries the measurable sweaty-hand criteria
(`docs/ux-eval.md`, S1, S2, S4): every mid-ride control's guaranteed
height while riding against 48 px (`tools/audit/targets.mjs`, a small CSS
cascade over `ride.html` and its sheets; under 44 px is severity 3), the
smallest other button against WCAG 2.5.8's 24 px, one instruction at a
glance (the lines that say act must agree, severity 3), and the product-line
moods kept off the colour jobs (20 dE, severity 3; 10 dE for colour-blind
riders, severity 2). First run raised the pivot buttons (46 px) and the
Adjust sheet's Done (44 px) to 48 px while riding.
