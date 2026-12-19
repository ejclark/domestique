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
warning lines not heard within 10 s (a retry that plays counts as heard); **contra** = spoken lines that disagree with the screen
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

## After W4 rounds 1-3 (Dec 19)

| plan | mode | nudges | worked | talk | lines/min | busiest | in band | dropped urgent | contra |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| vo2 | power | 41 | 95% | 5.4% | 0.65 | 4 | 75% | 1 | 0 |
| threshold | power | 44 | 75% | 3.5% | 0.45 | 4 | 74% | 0 | 0 |
| steady | power | 0 | - | 10.9% | 1.07 | 2 | 94% | 0 | 0 |
| vo2 | hr | 93 | 14% | 5.4% | 0.79 | 4 | 41% | 0 | 0 |
| threshold | hr | 107 | 12% | 3.5% | 0.60 | 4 | 36% | 0 | 0 |
| steady | hr | 40 | 10% | 10.0% | 1.17 | 3 | 43% | 0 | 0 |

What changed, per round, against the baseline row:

1. **One settling judgment; rest warning retried** (a1046dd). Contradictions
   vo2/hr 1 -> 0; dropped urgent vo2/power 4 -> 1. The one left: the
   ignorer eased under the hot line a second after the warning was cut, so
   the warning was no longer true. Worked % vo2/hr 17 -> 16 (one nudge
   fewer landed; it had played over a "coming down" screen).
2. **No watts verdict when coached by heart rate** (b909632). With the
   check widened to verdicts in the other unit, the round-1 code had 35
   (vo2) and 21 (threshold) contradicting lines by heart rate; now 0. Talk
   by heart rate 5.4 -> 5.1% (vo2), 3.6 -> 3.1% (threshold). Worked % vo2/hr
   16 -> 14: the plan no longer eases 2% an interval for "under target"
   watts, so bands stay where the plan set them. Kept at system level:
   grading a rider who held the band as "under target" invites pushing
   harder near threshold (the Dec 19 severity 4).
3. **Heart-rate nudges name the band edge** (78e7514, task live-08).
   Neutral by design in the sim (the rider reads the gap from its own heart
   rate, as before): worked and in band unchanged. Lines are three words
   longer, talk by heart rate +0.3 points. The replay also stopped counting
   the "back in your band" chime as talk, which is most of the drop in
   power-mode talk and busiest minute (6 -> 4).

All rows sit inside the band (lines/min 0.3-1.2, busiest 4 or fewer,
talk 10% or less) except the steady ride's status line at the rider's own
60 s setting (10.9% by power). Heart-rate nudges still rarely land within
60 s in the sim (10-14%): the rider holds a fixed effort while cardiac
drift adds up to 18 bpm, and every nudge is sized to the band edge. Next
lever, not yet tried: say how long heart rate takes to answer, or size the
ease to the band middle, and test with blind riders.

Blind riders for the reworded lines were not run: this builder's session
has no subagent tool. Lines waiting for them: "Heart rate over 160. Ease
off." and "Heart rate under 145. Pick it up." (steady ride by heart rate),
and the rest line by heart rate without the watts verdict.
