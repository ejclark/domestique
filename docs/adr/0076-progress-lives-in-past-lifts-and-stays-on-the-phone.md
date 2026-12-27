# 0076 Progress lives in Lifting's Past room; what is about the body stays on the phone

- Status: accepted
- Date: 2026-12-24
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

## Added Dec 27: the one line says what is still in reach, never "Not on track"
The page would have turned on people who were doing fine. Run on made-up lifters, one main lift at the same weight and reps for
its fourth time gave "Not on track. One lift has stalled" with every workout done, from the third week; one missed workout a week gave "Not on
track. Workouts are behind" while 30 was still possible. The owner's answer to such a line: it is presumptuous, a missed day may
have been planned, and what matters is what to do from here. So:
- workouts alone can hold the line back, and then it says what can still be reached and how many can be spared; it turns amber only when 30 is out of reach;
- a lift with no gain after four times is named with a fact ("same as your first time, 4 workouts in"), in plain text color. The word "stalled" is gone;
- when most lifts are flat and every workout was done, it says "Workouts on track", so nobody is told that their lifts are going up when they aren't;
- two different workouts on one day count as two: legs missed on Tuesday and done with Thursday's workout are done.
Not in here: telling real gains from noise in a lift, and a suggestion for the week ahead (draft pull request 130).
