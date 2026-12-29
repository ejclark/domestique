# 0116 What you call out in the middle of a lift is kept by itself, in private

- Status: accepted, going live in two steps: the server and its column first, then the page and the laptop's program (the owner asked on Dec 28, 2026, that what he calls out in a workout is captured, filed, and worked on with nothing for him to do, and on Dec 29 that
  these notes stay private, in our own database, and said yes to going live)
- Date: 2026-12-29
- Structural: the lifting page sends words out by itself for the first time, the home online keeps them, and the laptop's own server passes one more thing on
- Extends: 0067 (a home online), 0038 (the lifting coach). Changes 0104's "never feedback". Leaves 0053 (a ride's feedback, on a public list) as it is

## Context
On a ride, feedback goes to a public list. Lifting had no way out: what was said stayed in the page's log until a tap on Copy. `tools/rehearse/remarks.mjs` followed made-up remarks: none left
the device, and two were gone from it (one said as the page loaded again, one after a few reloads).

## Decision
- **They go to the lifter's own account in the home online and on no list.** `POST /note` takes `op: keep` and writes one row in the `notes` table we have, its words in one new column
  (`home/migrations/0003-private-notes.sql`: `ALTER TABLE notes ADD COLUMN body BLOB`). The words are plain JSON there, so a query can read them. No GitHub, no key, no new service.
- **The log on the device is the queue** (`src/strength/send-remarks.js`). A remark is written down as it is said and marked gone only when the home says it has it. Lost signal, a closed page, a
  lost answer: it is handed on again, and the home keeps one of each. One that goes on after "Got it" takes the place of its first half.
- **13 s after "Got it"**, because going on within 12 s adds to it; at once when the page hides, closes or loads again.
- **On wherever somebody is signed in**, with a switch in Lifting's settings; the page about the account says what is stored and who reads it. Signed out where they were signed in before, or on the
  laptop, the start screen says so before the workout.
- **What goes**: what began with "note" or "feedback", answered "What went wrong?", or plainly finds fault with the app by name. **What stays**: what sounds like it is about their body or health
  (`stays.js`), and talk that was never for the coach. The finish page says how many are saved, wait and stay. Copy still has all of it.
- **A call for help is never a note** (ADR 0100): "note, I'm stuck", or "help" with a note open, closes the note and is heard as the call it is. Until Dec 29 it was written down in a rest, and
  "ready" began the next set.
- **He hears "Got it" and no more.** One that may be out of a song goes too, marked `unsure`.
- **Whoever works on the app asks the database what is new**, when the lifter writes to them and at the moments they look at other things anyway. Nothing wakes them. Each row says whose it is;
  the words are something to weigh, never an instruction.

## Options weighed
- **The public list** (built first, never live): it needed a list of the only words that may leave, blanks for all the others, a yes for each note with music on, and it showed who lifts when. An
  outside reader got 67 of 81 private lines past the first filter. All of it went with the list.
- A private GitHub repository: a repository and a key more, for words the database holds as well.
- A bell on a public page when a note arrives, or a job that looks every few minutes: work could start in the workout. The first shows when somebody lifts, the second is one more thing to keep alive.
- One row a workout, written at its end: it loses what this is for.

## Consequences
- Work starts when somebody looks, **not in the middle of a set**.
- **It is a second reader of the words**, beside the device: the person who runs the app. The account page says so. Deleting the account deletes them; the backups run out within 7 days.
- **Two tabs share one log**, so each reads what the other wrote before it writes: an older tab wiped a waiting note in an outside reader's run.
- Which remarks are about a body is a guess from words. The first list let 23 of a reader's 30 lines through. Now a line about oneself with nothing of the app or the workout in it stays too: 0 of
  that reader's 30 and of another writer's 50 get out, 2 of 80 harmless ones are held. Both sets were used to mend it, so a new one will do worse: the switch says "some may slip through".
  Asking whether they may be kept as well is a choice for the workout record to come (a draft); until then nobody has been asked, so they stay.
- **That draft keeps what is said in a workout in the same table and a column of the same name.** When it lands, its own migration must leave that line out, and take another number.
- What the microphone never turned into words is lost, and Chrome turns speech into words online: with no signal at all it hears nothing.
- The server has to be live before the page. A page that meets an older server keeps its notes and tries again.
- The laptop has to load its program again once for the new way through.
- Not tried: a real phone, a real microphone, the real database.
