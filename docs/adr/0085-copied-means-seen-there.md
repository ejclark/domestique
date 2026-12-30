# 0085 "Copied" means seen online, and what is only on this phone is said

- Status: accepted (Eric, Dec 24, 2026, on a call: "just ship it"; live once every check is green)
- Date: 2026-12-24
- Structural: when a ride or lift counts as copied, and what the copying may do
- Extends: ADR 0067 (a home online), 0065 (rows). Changes 0067's "asks what is new since 41?": it asks for the whole list

## Context
The phone kept a note of what it had sent and called that copied. It never asked the home. Made to happen on made-up rides: the home
emptied, the page still said "Everything is copied", and nothing was ever sent again. One row the home turned down stopped every row
behind it, for good, under "Will sync later". And only a saved ride asked the browser to protect what is stored; a lift never did.

## Decision
- **Every round looks first:** the home's list of what it holds (names and times, never what is in them), then sends what it lacks, looks
  again, then fetches. A workout counts as copied only when it was on the list at this version. An emptied home, or one put back to an
  older day, is filled again with nothing tapped.
- **The look only adds.** It asks for lists and rows and puts rows; it has no way to delete, on either side. The home refuses an older copy
  over a newer one. What a person discards still goes as ADR 0067 says, and of two versions the newer still wins (0065), but the
  device that takes in a newer one keeps what it had beside it, as `before`: one back, never sent.
- **Thrown away stays away.** The newest version this device ever sent or took in is noted apart (`had`), written as each row goes, and kept
  when the home loses it: a wiped home or a second device's old copy can't bring back what left this phone a week after a discard.
- **A save puts the tick in doubt** until the next look, also when the page closes right then (`unsure`).
- **One bad row holds up nothing.** Turned down for what it is (too big): named, and tried again a day later or once it changes. The home
  failing: tried soon, and three failures in a row end the sending, not the round. A no about the row is never counted as one of the three.
  Whatever didn't get through, either way, is noted (`failed`) and goes after the others next time, so three rows that always fail, or one
  that always takes longer than the wait, can't keep the rest from going. (Dec 25: until then they did, F-95.) 
- **A full phone.** The note keeps 4,000 characters free inside itself, so it can still grow by about sixty workouts when nothing else fits.
  Where even that is gone the round goes on without the note, in any order, and never ends well: the note's time is made 0, so no page
  shows a tick from it.
- **Purged only once settled.** A workout thrown away a week ago leaves the phone only after a look that found nothing open (`mayForget`):
  with its row gone and its copy still online, it would have come back. Signed out, it waits for the next sign-in, which starts in doubt.
- **One that can't be read** makes the browser fail the whole list: then each is read by itself, and only that one is left out.
- **"All" is what the last look saw.** Sent, answered yes and not on the list afterwards ends a round as `part` (F-97); rows this device can't
  read, and a discard whose copy is still online, put the tick in doubt. The page says "Everything is copied." only while nothing is only here (F-96).
- **It is said where it is asked:** the button at the door reads "2 only on this phone"; the page You names them by day. Signed out, the
  page says that all of them are, before it offers the sign-in.
- **A lift asks for protection as a ride does,** from one place (`protect` in `follow.js`), at any save. Chrome decides by itself. It stops
  Chrome making room, not a person clearing the browser or losing the phone.

## Options weighed
- A look once a day: fewer requests, and up to a day of saying something untrue. The list is small: one row of text a workout.
- Send everything again now and then: no list to compare, but megabytes, and still only a belief.
- A sync library: merges edits nobody makes here (0065).

## Consequences
- The server doesn't change. Each round reads the whole list: at 1,000 workouts about six requests and 60 KB. Beyond that, a count or a
  checksum from the server would do.
- It checks that this version is there, not every byte of it. A damaged copy shows when a device fetches it: that one is stepped over.
- A home put back to a day before a discard gets the discard again only from a device that still has the row (a week).
- `test/home-check.test.js` runs made-up weeks of two devices, bad signal and a home wiped or refusing: nothing lost on either side.
- Two readers who hadn't built it went over it in turn before it went out: nine faults, among them a discarded ride that came back. Each has its test.
- Dec 25: three more readers went over the F-95 to F-97 change in turn (fourteen faults, most of them on a full phone), the first with 300 made-up runs of rows that fail for good (`test/home-one-bad.test.js` has the cases).
- Known, not built for: a wiped home and another device's older version can bring back what was thrown away here over a week ago.
- Known from before, not changed here: if the browser loses the rows but keeps the notes, a live workout online isn't fetched again (`had`).
- Where the browser can't read one stored ride, Past rides shows the others and says how many it can't. A best taken back meanwhile is worked
  out from the rides that can be read.
- Known: what is under way, and settings but the ones in ADR 0127, still live on this phone only.
