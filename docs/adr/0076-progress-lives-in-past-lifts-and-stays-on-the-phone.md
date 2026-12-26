# 0076 Progress lives in Lifting's Past room; what is about the body stays on the phone

- Status: accepted
- Date: 2026-12-24
- Changed by: 0100 (when a lift is up or stalled, the arm, and what decides the one line)
- Structural: a new saved name that never leaves the phone, a new address, and when the app may say on track or not

## Context
The lifting page saved every set and showed one line about the last one. Whether the lifting is working could only be
answered from memory. On the app map, Past lifts was a room with no page. Saved lifts are copied online once signed in
(ADR 0067), and a tape reading or an energy rating put inside a lift would have gone with it one whitelist edit later.

## Decision
- One screen, "Your progress", at `strength.html#progress`: the first page in the Past lifts room. Two doors: a row on the
  start screen and a button after a workout. The list of past lifts joins it there later.
- Tape and energy have a saved name of their own (`K.liftBody`, kind `device`), never a field of a lift. Copying them
  online would be a new decision, asked of the person first.
- A judgment needs enough to stand on, else it says too soon to tell:
  - workouts: a week counts once it is over; behind means more missed than the goal can take, spread over the weeks;
  - a lift: its first best set against the better of its last two; four of the same lift with no gain is a stall;
  - the arm: only past 0.3 in, what a tape can be off by (Ulijaszek and Kerr 1999). The chest and energy are shown and not
    judged, since we hold no source that says how much is a lot.
- "On track" is workouts and lifts together. Hard sets are shown beside them and don't decide.

## Consequences
- The nine weeks are written in code (`LINE`). A second line, or someone else's, needs it to become a setting.
- A browser that keeps no rows counts workouts and says it can't compare lifts.
- An outside read found it calling a lift stalled after a kit swap, and one missed workout "not on track"; both are tests now.

## Added Dec 25: nobody is behind before they began
Somebody whose first workout falls inside the nine weeks was told "Not on track, 4 missed" the same evening. A workout can be
missed only from the first one on: earlier weeks owe nothing, and the week of the first one owes the planned days still to
come. The goal stays 30, so a late start has less room, and when 30 is out of reach the screen says that a late start did it.
