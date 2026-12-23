# Eyes-off: can the voice alone answer it?

Mid-ride the rider is sweaty and glancing; the principle is "prefer voice
mid-ride". This measure asks, for each live task in the frozen bank
(`test/ux/tasks.json`, the `live` screen): can a rider answer it from what
the coach **said** in the last 30 s, with the screen hidden? Idea P3, #9.

- **Voice enough** (eyes-off pass, screen pass): the screen may get simpler there.
- **Voice gap** (eyes-off fail, screen pass): a concrete gap for the voice stream (W4).

## How
1. `node tools/eyes-off/render.mjs --out <dir> --batch 7` writes `batch-N.md`.
   Each prompt has the persona, one plain line on what the rider is doing
   (workout kind and coaching mode from the task's state; no screen numbers,
   no plan counts), the voice lines from the last 30 s with rough timing, and
   the question. A quiet coach reads `(the coach said nothing in the last 30 s)`.
   The batch head quotes the app's own promise about when it talks
   (`src/why.js`), which a rider reads before the first ride.
2. Voice lines are never written by hand: they are what the app's Coach,
   Workout and Director speak on the same virtual ride the screen prompt is
   built from (`tools/ux-eval/screens.mjs`, seed 7). The zone facts
   aren't run here, and new bests are off, as in the default app.
3. Give each batch to one fresh blind rider (`.claude/agents/blind-rider.md`;
   only the session with the Agent tool can start one). Join replies.
4. `node tools/eyes-off/score.mjs answers.json` grades with the bank's own keys
   (`tools/ux-eval/score.mjs`, unchanged), appends `method eyes-off` rows to
   `docs/eyes-off-scores.csv`, and prints each task's verdict against its
   latest blind screen row in `docs/ux-scores.csv`.

Limits: 30 s is a working guess at what a working rider holds in mind; a
line just outside it (live-12's "Back in your band" at 40 s, live-14's plan
raise at about 2 min) counts as not heard. live-09's question quotes screen
text ("creeping up 7%"), so it can't be fully eyes-off. Text, not speech:
tone, speed and talking over traffic are not tested here.

## Prediction (written Dec 19, before any rider ran)

| task | voice alone? | why |
| --- | --- | --- |
| live-01 | partly | Silent 30 s; with the "speaks only when it counts" promise a rider can infer "on target, keep going", but nothing confirms it. |
| live-02 | no | No target said in the window; "Go. 212 to 240 watts" was about 100 s earlier. |
| live-03 | no | Time left in the interval is never spoken. |
| live-04 | yes | "Rest in 10 seconds, then ease under 110 watts." |
| live-05 | yes | "Go. 212 to 240 watts." after "then build to 212 to 240 watts." |
| live-06 | yes | "Push above 190 watts. Spin about 99 rpm, or add resistance." |
| live-07 | no | Coach silent while the rest runs over its band (last line "Back in your band" ~55 s ago); silence plus the promise reads as "resting right", the wrong answer. |
| live-08 | yes | "Heart rate over 160. Ease off." |
| live-09 | no | Heart-rate drift is never spoken. |
| live-10 | no | The zone (Z5) is never spoken. |
| live-11 | partly | "The workout's on hold until you roll" answers half; that the ride clock keeps running is never said, and the key needs both. |
| live-12 | yes | "That one averaged 188 watts, just under target." |
| live-13 | no | Intervals left is not in the rest line; "Interval 1 of 5" was minutes earlier. |
| live-14 | no | The 1% raise was spoken at the rest's start, about 2 min before; outside the window. |

Counts: yes 5, partly 2, no 7. Expected eyes-off success about 5-6 of 14
(~40%), against the screen's 30/30. Candidate voice gaps if this holds:
silence during an over-band rest (live-07), time left / intervals left
on request or at a rest's start (live-03, live-13), target restated in a
long interval (live-02), drift said once when it crosses its mark (live-09).
