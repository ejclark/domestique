# 0109 A workout keeps its own notes and transcript, and online goes no word of it

- Status: proposed (a held draft; the owner, Dec 27, 2026: a workout keeps its notes and transcript by default, as a meeting does)
- Date: 2026-12-27
- Structural: a new field on the lift row and what of it travels, a new screen (`strength.html#past`)
- Extends: ADR 0038 (the gym buddy's log), 0065 (rows), 0067 and 0085 (copies online), 0046 (deleting)

## Context
Everything said in a workout was kept for the last three only, in a report nobody could read back beside the workout it belonged to. Finished lifts were kept and copied, and shown
nowhere. The first plan sent the transcript online but for lines that sound like pain. A fresh critic ran that: the check that stops a set caught 3 of 30 made-up lines about health,
the coach's own later answers bring a sore joint up again, and on a phone, where every line counts as the lifter's, a gap in mid-workout would itself mean pain.

## Decision
- **The transcript lives in the workout's own row**, field `said`: every line heard and spoken with its lift and set, and a mark for each idea or problem. The device lifted with keeps
  all of it. It is made from the coach's log (`src/strength/said.js`) at the end, once more when the coach stops listening, and at the next open if the page closed before.
- **Online goes what is known to be safe, not what isn't known to be private** (`onlineSaid` in `src/home/said.js`): when each set began, which of ten short asks was made, and
  marks. Every value is a number, a lift's id as the app writes it, or on a list; a test reads the row and fails on any other word. The first draft also sent "something was said here",
  the same for the television and for pain. A security reader showed that pain ends a set in the very second of its line, so that mark told which it was: neither it nor what ended a set goes.
- **The laptop's second copy (ADR 0075) leaves the transcript out**: nothing in that folder is ever deleted, and what was said can be.
- **Notes are counted when they are read** (`src/strength/past.js`), never saved: nothing to lose, nothing to sync, and workouts from before have them.
- **Two copies meet** (`joinSaid`): the device with the words keeps them; an older page that drops the field loses nothing, and the home gets it again; deleted once is deleted everywhere
  and wins over any copy, however new.
- **A mark that became an issue** stands in the transcript as its link, its words one tap further.

## Options weighed
- A row kind of its own: a page that doesn't know it stops copying with "unreadable". A field meets discard, put back, "Copy online" off and "delete my account" as they are.
- A better list of pain words: it can only be as good as the list, and nobody would hear of a miss.
- Whole words online, privately: what the owner may want once he has decided about pain. It is one function to change, then.

## Consequences
- On another device a workout reads thinner: when, not what. It says where the words are.
- Known: a lighter weight can still be guessed at, as ADR 0067 says of the sets themselves. Two rooms' worth of people can end up in the words on a phone, which isn't called by name.
- Rides keep `talk` at home as before; they can follow once lifts have worked.
- Look again when he has read back three of his own: does he open them, and what does he look for?
