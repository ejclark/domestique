# 0122. A phone's rest has one frame too: the lifter first

Status: accepted, his pick of three on Dec 29, 2026

## Context
ADR 0106 gave the laptop and the TV one frame and left the phone as it was. There the weight to fetch and the lift's name were the small things, what stood where went by
what came up (a question, three steps, a bench to set), and a rest on the phone is where he is on his feet with the phone on a bench, two steps away. We drew many
rests by script, stressed them with 240 moments out of made-up workouts that went wrong, and showed him the three that held. He picked "Lift first".

## Decision
- One sheet, `lift-phone-rest.css`, owns a rest on a phone held upright (portrait, up to 599 px). A sideways phone, a laptop and a TV can't match it.
- Top to bottom: the lift's name; the lifter; one row for whatever is said or asked; the weight; the time and the reps. Name, weight, time and reps are read from two
  steps away. Each has one place and one size.
- The weight is one line: "Get two 15s" or "Same two 15s". Only the first word and the brightness say that it is new. Never "15s" alone: beside a clock it reads as seconds.
- The row for words has one height. A question that needs more reaches up over the floor he stands on; he never makes room for it. Only putting the last set right, which
  they open themselves, takes what it needs.
- Back and End workout are behind one button in the corner, up for 8 seconds. Both words always work.
- The buttons beside the microphone stay as they were (`lift-strip.css`).

## Consequences
- A lift's name or a weight that is long is written smaller to stay on its line, never under 33 px on his phone.
- Ending a workout by touch takes one more tap than before.
- The day's number of sets as a strip is gone from the phone's rest: "Set 2 of 3" and "Done by" say it.
- Checked in the release run by `tools/e2e/lift-phone-rest.mjs`: every lift of the library, new and again, and the 240 moments, at three sizes.

## Revisit when
He looks for the way out and doesn't find it, or walks up to the phone to read the weight.
