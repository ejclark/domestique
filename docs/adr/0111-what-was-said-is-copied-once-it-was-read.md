# 0111 What was said in a lift is copied to its owner's account, once Claude has taken out what is about the body

- Status: proposed (a held draft; the owner, Dec 27, 2026: notes and transcript go to his private Cloudflare. Whether pain goes too is each person's choice, [0112](0112-each-person-decides-on-pain-notes.md))
- Date: 2026-12-27
- Structural: what may leave the device, a new question to Claude after a workout, a new switch, a new address on the laptop's server (`/local/sort`)
- Extends: ADR 0109 (the transcript), 0067 (the home online), 0075 (one plug for the coach's mind)

## Context
The first draft (ADR 0109) copies no word. The owner wants to read a workout back on any device, and a browser that is cleared loses the words for good. But what is said about pain,
health and energy stays on the device, and a list of words can't find it: of 60 made-up mentions by a writer who hadn't seen the list it knew 20, and held back 10 of 60 harmless lines.

## Decision
- **Nothing goes that nobody has read.** After the workout, and at the next open if that didn't work, Claude gets the numbered lines and names the ones that tell of anybody's body or
  health, also by a hint (`src/strength/sort-talk.js`). A line may go only when it was read and not named. No key, no answer, half of one: all of it stays.
- **Three things stay whatever Claude says**: what the coach took for pain, an answer about the body or a talk with somebody else; all that follows such an alarm until the next set
  begins; and a line with a word for how somebody feels. These lines aren't sent to Claude for this either.
- **Only from now on.** A workout is marked when it begins. Lifts from before keep their words where they are, and "Copy what was said in a lift" switches it off from the next one.
- **The copy is a copy.** The device lifted with keeps every word. An older page that sends the row on without them gets them put back; deleted is still deleted everywhere.

## How well it sorts
The same 120 made-up lines, mixed, read by a helper with this very question: it named 60 of 60 mentions and none of the 60 harmless lines. That helper isn't the model the app asks, and no
real key was used, so this says the question works, not how often the app will miss.

## Options weighed
- Everything, pain too: simplest and nothing to miss. The owner's to choose; then `sorted` marks every line and Claude isn't asked.
- Only commands and the coach's fixed lines: safe, and not what anybody wants to read back.
- Asking the lifter line by line after each workout: a chore at the worst moment.

## Consequences
- About a cent or two a workout with an own key; the plan on the laptop. New: Claude also reads the lines the coach had
  answered by itself, commands and talk; not those that stay anyway.
- A gap can itself hint at something. Its owner alone sees it, and whoever runs the database, as the devices page says.
- Other people in the room can end up in the copy. The page says so.
- Look again after five of his workouts: how many lines stayed, and was any of what went something he would have kept?
