# 0027. Every lab experiment leaves by a door

Date: 2026-12-20. Status: accepted; 0068 adds a third door.

## Context
Eric, Dec 20: "Wasn't the intent of experimenting in these to determine the
pieces to adopt and the pieces to ignore.. meaning we should be working in the
lab to generate features." Eleven experiments had piled up in two days, none
with a verdict or a test that would end it.

## Decision
An experiment leaves the lab by one of two doors (src/lab.js): GRADUATED
(always on, switch gone) or RETIRED (always off, switch gone, code kept until
a cleanup). Every experiment still in the lab names its `exit`, shown under
its switch as "Joins the app when ...". At most 7 may wait for a verdict
(test/acceptance/lab-exits.test.js), so new experiments force old ones out.

## First verdicts (Dec 20)
| Experiment | Verdict | Why |
|---|---|---|
| Ghost of your last interval | graduate | Pacing against yourself; research backlog ranks ghosts high; faint dashed and labelled so it doesn't read as a second rider |
| Learn the zones as you ride | graduate | Eric's principle: absorb knowledge while executing; sourced (Coggan), one fact per zone per ride on easy stretches |
| Headwind cost | retire | Needs a wheel sensor outdoors; Eric rides a Peloton indoors |
| Pedal stroke | retire | Needs pedals that send stroke angles; a new rider couldn't read it (Dec 18) |
| Heart-rate creep tip | retire | Research compares halves after the ride, which the summary already does |
| 90-second lanes in Focus | retire | The comparison is settled: lanes lead Workout, bars lead Focus |
| Pretend partner | keep | Exit: a peer watching a demo reads both riders at a glance |
| Call out new bests | keep | Exit: a real ride shows callouts land on real efforts |
| Mid-interval choices | keep | Exit: a published source per choice; folds into the adaptive coach (P-307) |
| Carry difficulty | keep | Exit: an accept step and a source for the range; folds into P-307 |
| Group ride with a friend | keep | Exit: two real phones finish a ride linked |

## Consequences
The lab is a pipeline, not a drawer: each new experiment ships with its exit
test, and each verdict is a line in this table.
