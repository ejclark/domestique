# 0065 One way to save: one door, one list of what is saved, one row per ride or lift

- Status: accepted
- Date: 2026-12-22
- Structural: every read and write of saved data goes through `src/saved.js`; `src/saved-keys.js` lists what may be saved
- Extends: ADR 0008 (no server today), 0046 and 0052 (one open workout, none lost), 0061 (an update mid-ride)

## Context
The owner wants the ground settled before more is built on it, so nothing is done twice. A home online (a server, sign-in) may
come next; it is not decided here. Counted on main 5033c90: 49 named values (51 by the time it was built), read and written straight from 48 files, some names
spelled in up to four of them. Two shapes for the same thing: a ride is a row of its own (IndexedDB `domestique-history`), a lift is
an entry in one value holding kit, program, weights and lifts (`domestique:strength:v2`), cut at 60, so the 61st pushes the first
off the phone for good. Dinner is one value for both people. Nothing says which values are secret but the code that reads them.

What is saved, by what may happen to it (each name, its kind and its owner is in `src/saved-keys.js`):

| Kind | Rule | Examples |
|---|---|---|
| record | never lost; may go online | rides, lifts, best efforts, dinner picks, ride feedback |
| open | never lost; stays here until finished | the ride or lift under way, a kept ride not yet filed |
| setting | may go online | target band, weight, week |
| device | stays on this device | paired sensors, view, microphone, the coach's and gym buddy's reports |
| key | never leaves but to its own service | the Claude key, the intervals.icu key, the invite |
| scratch | can be thrown away | last read from intervals.icu, tour ticks, retry counts |

## Decision
- **One door, two shelves.** `phone` and `tab` are the small values, answering at once: shaped exactly like the browser's own
  storage (`length` and `key` too, which finding a kept ride rests on), over the same names. A name that isn't on the list fails the
  tests. `records(kind)` is for things he collects, a row each in
  IndexedDB, always awaited (`get`, `all`, `put`, `remove`), so the same call can later be answered from further away.
- **One shape for a row:** `{ id, form, changed, discarded?, ...its own fields }`, the shape rides have plus the two. `form` is for
  the day the shape itself changes (ADR 0066); none means the first. `id` is the moment
  it began, in ms, or a word where no moment fits; owner, kind and id name it for good. `changed` is when it last changed: of two
  copies the newer wins. A row without it (every ride so far, or one an older page discarded) reads as the later of its id and its
  discard. `discarded` is a time, not a delete, so Undo works and a second device can be told.
- **Rides stay where they are.** Their store fits, so nothing moves. Its version number is never raised: an older page asks for
  version 1 and would be refused. Each kind has a database of its own, so none ever needs raising, and lets go when a newer page asks.
- **Lifts get a row each**, all of them kept, with what can't be made up later: every set (weight, reps, reps in reserve, when), the
  plan, the time away, and the working weights it left. The screens go on reading the old value, at once, as before; the rows are a
  second copy that is checked, and what other apps read.
- **The old value still gets everything.** Each time a page opens, what it has and the rows don't is taken in, so a rollback or a
  page closed halfway is finished by the next open. Where both have a lift, the newer wins; same time but different content means
  an older page edited it, so the old value wins, keeps the row's extra fields, and both get the new time.
- **Nothing is let go before it is safe.** A lift under way is dropped only once the finished one reads back. What only the row will
  hold (every set) waits in the old value, written in the same go, until the row has it. A lift leaves the old
  value (60 at most) only once its row does. A save changes only its own fields of what is there now, so two open pages don't undo
  each other. The same lift finished twice is one lift, and moves the weights once.
- **Nothing on screen waits for the rows.** Where they can't be reached (blocked, hanging), the old value carries on alone.
- **What may go online is a yes-list:** record and setting. A key, or a name not listed, is a no, tested on every name.
- **A check** (`test/saved.test.js`) fails when any other file touches the browser's storage or spells a saved name itself.
  Exempt: the boot guard in `ride.html`, which runs before modules, and the service worker's copy of the site.

## Options weighed
- Leave it: every one of the 48 files changes when a server comes, and lifts go on falling off the end.
- The door alone, over today's values: smallest, and no data moves. But two phones changing one value lose one side's lift, so
  lifts would be redone.
- Everything into one new database: one store to reason about, but every ride is copied, small values would have to be awaited at
  start, and a rollback would hide each ride made since.
- A list of every change, or a sync library: merges any two edits. A dependency (ADR 0008) and far more than one person's rides and
  lifts need, which are written once and hardly touched.

## Consequences
- An older page finds everything where it left it, and a newer one takes in what it did.
- Lifts are written twice until a later release, which the owner is told about, stops writing the old copy.
- Kit, program and weights still share the old value, so it is marked as staying here: what goes online is sent by field, then.
- Left for the day there is a server, all of it behind the door: who changed a row, what is still to be sent, a mark that outlives
  a discarded row's week, and a time on each setting. If two devices hold different settings that day, he is asked once.
- A ride's row carries its part of the coach's report, his own words: whether that goes online is his to say, then.
- Dinner stays one value: one game on one phone. Dinner for two gives each person a row, taken in from it the way lifts are.
- New things he collects start as rows, never as a list inside a value.
