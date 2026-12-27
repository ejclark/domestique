# The arm in a curl: numbers
Each with where it comes from. "Ours" = measured or chosen here. Contents: clock, effort, muscles, shape, the rest, a new part.

## Clock
| | Seconds up | Seconds down | Source |
|---|---|---|---|
| Dumbbell curl, 26 people filmed | 1.9 (give or take .5) | 2.4 (.6) | [filmed reps, 2025](https://arxiv.org/pdf/2510.20012v2) |
| Alternate dumbbell curl at a 3 s beat | 1.4 (.3) | 1.7 (.5) | [2018 study](https://pmc.ncbi.nlm.nih.gov/articles/PMC6047503/) |
| Slow, own pace, 40% of a hardest hold | 3.6 | 4.1 | [2009 study](https://pmc.ncbi.nlm.nih.gov/articles/PMC3737788/) |
| Two barbell reps in a teaching film | .9 and .7 | 1.4 and .9 | ours, measured on [this clip](https://commons.wikimedia.org/wiki/File:Video_of_EZ_Bar_Curl_and_Straight_Bar_Curl.webm), Colossus Fitness, CC BY 3.0 |

From that clip (one man, two reps, so a shape and not a law): fastest at 15 to 30% of the way through the lift, a long glide after that, the forearm wandering about 4 degrees at the top, then the
lowering picks up speed until 86 to 89% of its time. Within 5% of the top for 31 and 32% of the rep. A controlled lowering brakes at the end, so ours is fastest at 58%.

In use: 1.45 up, .08 pause, 2.1 down, fastest at 34% and 58%, 29% of the rep near the top. Our first try (1.7, .45, 2.4) kept every sourced second and still spent 38% there: "frozen".
The bend runs from about 13 to 137 degrees (the lift's own file).

## Effort
- Standing dumbbell curl: the biceps rises through the lift, up to 95% of its most in the last third; lowering is clearly lower and nearly level
  ([2009](https://pmc.ncbi.nlm.nih.gov/articles/PMC3737788/)). Lifting above lowering in every condition of a
  [second study](https://www.nature.com/articles/s41598-023-35424-w). We use .55 of the lifting effort on the way down: ours.
- The weight pulls hardest with the forearm level (about 90 degrees); by the top it hangs nearly over the elbow.
- Slow lowering leans more on the brachialis, fast on the biceps ([scans after exercise](https://pubmed.ncbi.nlm.nih.gov/11224805/)).
- Palm up works the biceps more than palm down, by about 19% ([2023](https://pubmed.ncbi.nlm.nih.gov/36976950/)).
- Lead: muscles start about .1 s before the weight moves and fade over about .4 s: ours.

## Muscles: how far each end-to-end path changes, straight to 140 degrees
From MyoSuite's arm model (Apache 2.0, `myosuite` on PyPI), palm up. Minus = shorter.
| Muscle | cm | What shows |
|---|---|---|
| biceps, long / short head | -7.9 / -7.3 | the round belly; bunches up toward the shoulder |
| brachialis | -4.5 | a wedge on the outside, between biceps and triceps |
| brachioradialis | -12 | the thumb-side ridge that crosses the elbow; the model's leverage is on the high side |
| long wrist straightener | -4 | just below it |
| triceps, all heads | +5 | stretched, flat, quiet |
The front of the biceps shortens about evenly, 21%; its deep middle 26 to 28%, near the lower tendon only 4 to 7%
([scans, 2002](https://scilit.com/publications/88b73978fa1529b5212d0ef65473d0e4)). So the upper two thirds round up and the end by the elbow stays a flat cord.

## Shape
- Upper arm, hanging and relaxed against flexed hard: +7 to 13% round in five groups of male athletes
  ([1](https://pmc.ncbi.nlm.nih.gov/articles/PMC4335472), [2](https://pmc.ncbi.nlm.nih.gov/articles/PMC13692339)). That is the ceiling: an easy weight shows less. Ours: 40.6 to 43.4 cm, 7%.
- Skin on the upper arm slides over the bone by up to 2 cm when the shoulder turns ([2025](https://eprints.soton.ac.uk/505073/2/1-s2.0-S0021929025004051-main.pdf)). So let skin
  glide over a muscle; never paint a muscle's edge on the skin.

## The rest of him
The form file keeps feet and hips still, the elbow within 3.5 cm. So the life is above the hips. A real one-arm curl with 5 kg, 12 men: shoulder about 10 degrees forward near a third of the rep and back by two
thirds, shoulder blade up about 4 ([2024](https://arxiv.org/html/2402.11421v2)). In our filmed man the chin drops as the bar leaves, stays on it to the top, and rises on the way down.

| Part | Dial in `move.py` | In use (8 lb) | Starts |
|---|---|---|---|
| head | `nod`, `turn`, degrees | 15 down, 9 toward the weight | .25 s before |
| shoulder | `set`, `reach`, cm | 1.2 up, .8 forward | .08 s before |
| trunk above the hips | `lean`, `side`, `twist`, degrees | 1.8, 1.8, 2.4 | .1 s before |
| belly | `belly`, `waist`, mm; `soft` 0 to 1 | 9, 4, .65: smooth at rest, muscles show when braced | with the shoulder |
| chest | `chest`, mm | 10, out on the way up | with the lift |
| other arm | `free` 1 | hangs from its shoulder, sways 5 cm | a little late |

All "in use" numbers ours. Two viewers, rest of the body out of 10: real man 10, this without the belly 4.5, old 3, old leaning three times as far 3, this without the nod 2.5. The belly and the wider sway of the
other arm came after, on their word ("same abs", "dead still"), and haven't been judged. Relaxed abs are softer than the looks skill's body at rest: that is its call.

What the arm's dials give: `swell` 1.5 = upper arm +7%, right for a hard flex, a little much for 8 lb; `hold_drift` .03 = about 4 degrees; `full` 1 keeps the forearm's girth. Time near the top counts the
lift and the lowering, not the rest between reps.

## A new part
Same table, new rows: the lift's own file for form, one real clip for the clock, the muscle model for travel (it has legs and trunk too), one study with
muscle signals for effort. Mark what you chose yourself as ours.
