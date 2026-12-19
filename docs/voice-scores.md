# Voice scores

What the coach says, scored by the replay harness (`tools/replay`): seven
simulated riders (steady, eager, fader, lagger, stopper, noisy, ignorer),
seed 7, full-length plans, FTP 200 W, max HR 190. One row per plan and
mode, pooled over the seven riders. Reproduce a row with

```sh
node tools/replay/run.mjs --all --md --plan vo2 --mode hr
```

Columns: **nudges** spoken; **worked** = share of nudges after which the
rider was back in the band within 30 s (60 s for a heart-rate nudge, since
heart rate trails effort by a minute or more); **talk** = mean share of the
ride spent speaking; **lines/min** mean; **busiest** = most lines in any
minute, worst rider; **in band** mean; **dropped urgent** = step, choice or
warning lines lost; **contra** = spoken lines that disagree with the screen
at that second (a push while the screen shows in band, over or "coming
down"; an ease while it shows under or in band, unless a rest is marked hot;
a band or ceiling said for now that isn't the one shown, or in the other
unit).

## The band we hold talk to

Nothing in the repo set one, so this is the working band, Dec 19:

- **lines/min 0.3 to 1.2** across a workout, **busiest minute 4 or fewer**,
  **talk 10% or less** on a structured workout. The steady ride's status
  line is the rider's own setting (every 60 s here), so it may run hotter.
- Why: reduced feedback frequency helps motor learning more than feedback
  on every attempt (Winstein & Schmidt 1990, J Exp Psychol: Learning,
  Memory and Cognition 16(4), 677-691: 50% relative frequency retained
  better than 100%). A coach that corrects every chance gets tuned out.
  The ceiling of 4 in a minute is what the director's own airtime rules
  allow for nudges (15 s of quiet each, README "Voice that talks like good
  navigation"); the floor keeps a workout from going unspoken.
- Hard rules beside the band: zero dropped urgent lines, zero
  contradictions, and no "push" in beats on a short interval (the Dec 19
  severity 4, near 174-183 bpm).

## Baseline (Dec 19, before W4 changes)

The harness as first found scored heart-rate mode against a rider who
aimed at the power target (heart rate settled near 210, over max HR), never
ticked the zone clocks (so every VO2 interval "added little VO2 work") and
had no contradiction check. Kept here only for the record:

| plan | mode | nudges | worked | talk | lines/min | busiest | in band | dropped (all) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| vo2 | power | 36 | 86% | 5.9% | 0.74 | 4 | 74% | 19 |
| vo2 | hr | 188 | 4% | 6.2% | 1.10 | 5 | 7% | 28 |
| threshold | hr | 202 | 4% | 4.3% | 0.91 | 4 | 10% | 16 |

Baseline on the fixed harness (heart-rate rider rides to the heart-rate
band, heart rate capped at max, zone clocks tick, screen kept per line).
This is the row every W4 change is measured against:

| plan | mode | nudges | worked | talk | lines/min | busiest | in band | dropped urgent | contra |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| steady | hr | 40 | 10% | 9.6% | 1.20 | 3 | 43% | 0 | 0 |
| steady | power | 0 | - | 10.9% | 1.07 | 2 | 94% | 0 | 0 |
| threshold | hr | 108 | 13% | 3.5% | 0.65 | 4 | 35% | 0 | 0 |
| threshold | power | 44 | 75% | 3.7% | 0.53 | 5 | 74% | 0 | 0 |
| vo2 | hr | 90 | 17% | 5.4% | 0.83 | 5 | 40% | 1 | 1 |
| vo2 | power | 38 | 95% | 5.7% | 0.75 | 6 | 75% | 4 | 0 |
