# 0039 Reps from the watch: Garmin counts, the gym buddy names the lift, the lifter taps Save

- Status: proposed (a test version on a branch until the owner says go)
- Date: 2026-12-22
- Structural: a new data source for lifting (the watch's own activity file, through intervals.icu)

## Context
The gym buddy logs the planned reps unless the lifter says otherwise. Eric's Epix 2 counts reps in its Strength
activity, and he wants it wired up "like the cycling", "the easier that is, the better". A web page can't start a
Garmin or read its wrist sensor.

## Options
- **The watch's file, fetched from intervals.icu** (chosen): his Garmin already sends every activity there and the key is
  on his phone (ADR 0004). Nothing to do after a lift but save it on the watch.
- **He exports the file and picks it**: works with no key, but on a computer and every time. Kept as the way out.
- **intervals.icu's own activity fields**: they carry no sets (live check, Dec 22; a user says the same on its forum).
- **Our own watch app**: one press for everything and live counts, but a second codebase and a store. Idea O-9.

## Decision
- One line first, spoken and shown: "Start Strength on your watch." One at the end: "Stop and save on your watch." On by
  itself where intervals.icu is connected; one switch in Plan settings.
- After a lift the page looks for the activity recorded while the workout ran, opens its FIT file and reads the active
  sets (message 225). It looks again when the lifter comes back and every two minutes while open.
- **The buddy says which lift, the watch says how many.** The watch's own guess at the exercise is not read. A watch set
  goes to the workout set whose time holds its middle.
- **Nothing is kept until Save.** A set is put first, with the planned number standing, when the watch missed it, split
  it, or is more than 2 reps off (`NEAR`, our guess). Reps the lifter gave always stand.
- Saving redoes that workout's weight step from the real reps. A lift changed since is left alone.

## Consequences
- Checked live on Dec 22 with the nightly check (counts only, ADR 0002): 6 of his 6 Garmin files came back, may be read by
  a web page and opened. None was a Strength activity, so **no real counted set has been read yet**. The check now
  reports how many files carry sets.
- Garmin is reported to strip some messages from files it sends to other apps (intervals.icu forum, Oct 2026). If sets are
  among them, the picked file still works and the check will say so.
- `NEAR` and the time match are set from made-up workouts; tune them on his first real ones.
