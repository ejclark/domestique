# 0080 The way into a lift starts where a person does: standing, hands empty

- Status: accepted, in draft; no screen plays it yet
- Date: 2026-12-25
- Structural: who owns the steps before a lift's own Set up, and the one call a screen makes

## Context
A lift's Set up loop (getin.js) starts half way there: seated with the dumbbells on the thighs, or squatting with a hand on the bar.
Blind readers asked to copy six of those loops from standing could copy none. Someone about to lift is standing, and the weights are on
the floor.

## Options
- **Steps in front, as data beside the lift** (chosen): the lift, its cards and its short loop don't change, so nothing that reads them can break.
- **More Set up cards on the lift itself**: every still, card count and get-ready time would grow with them.
- **Words only**: they were there already, and people still couldn't tell.

## Decision
- **`leadin.js`** puts the missing steps in front of a lift: `leads/*.js`, one file a family, a pose and a line of words a step.
- **A screen calls `leadIn(id)`** and nothing else: `null`, or `{ says, svg(t), stepAt(t), sec }`, t from 0 (standing) to 1 (the rep's first frame).
  It draws through the same calls as every other loop, so it wears whatever look is on (ADR 0079).
- **`test/strength/lead-rules.js`** adds what getting set needs to ADR 0073's rules, every 1% of every clip: the hand (or both) on the handle
  before a weight moves, the body's weight over its feet until something carries it, a flat back at the pick-up, a bar round the knees,
  the head and hips out of the bench, and an end that is the rep's first frame.
- **A picture and its words get a reader each.** The side view can't show a grip; the words must, and agree with the teaching's (ADR 0078).
- Left out, and `null`: mostly bands, machines, front views and lifts with empty hands.

## Consequences
- Blind model readers, three rounds, two readers a clip, on the plain figure: of 32 lifts both could copy 28, one of two could copy 3 (both hip
  thrusts, the floor press), and neither the bar floor press without a hard moment: that bar must come over bent knees, which is true of
  the lift. They caught 24 of 28 planted faults. Read again in ink, one reader found nothing untrue in either hip thrust and caught both
  faults planted beside them. A filter, not proof: nobody has yet lifted from one.
- A lift whose Start pose changes is re-read: its clip ends there, and the rules say so if it no longer does.
- The rules read the plain figure's shapes; a look paints the same joints. Getting in takes longer than the short loop: `sec` says how long.
