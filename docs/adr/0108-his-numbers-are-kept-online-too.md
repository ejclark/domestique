# 0108 His numbers and lifting setup are kept online too, and nothing there is written over unseen

- Status: proposed (a held draft; the owner, Dec 26, 2026: numbers kept only in a browser are not good enough)
- Date: 2026-12-26
- Structural: a new kind of row on the server, and what the copying may take down and send up
- Extends: ADR 0065 (what may go online), 0067 (a home online), 0085 (copied means seen there), 0104 (the laptop)

## Context
Rides and lifts came back after a cleared browser; FTP, heart rate limits, weight, equipment, working weights and the lifting plan did not. A ride is written once,
so "the newer wins" is enough. A number changes, and every page of an empty browser writes the app's own guesses down as it opens: copied the same way, a new phone would wipe him.

## Decision
- **Five small rows a person**, kind `set`: `numbers` (FTP, max and threshold heart rate, their dates, the "eased after a break" note), `weight`, `kit`, `weights` (next weight and reps by
  exercise, what he says he usually lifts), `program`. Each is a yes-list of fields (`GROUPS` in `src/home/sets.js`) and moves whole.
- **Taken before anything is sent**, in the same round, before rides and lifts. A device that never had a number set, or lost them, only takes.
- **The server refuses a blind write.** A send names the version it replaces (`?was=`); if another is there by then, nothing is kept and the device looks again.
- **Two devices that both changed one: he is asked**, once, on the page You, with both values side by side. Nothing moves on either side until he picks, and for a week he can take the other after all.
  The clock never decides, and no two halves are mixed.
- **Three earlier versions stay beside each**, on the device and online.
- **A lift older than the weights online sets no weight** (`since` in `settle.js`): on an empty list every arriving lift looked like the newest, and an old one replaced a weight set by hand.
- **A page writes only the numbers it changed** (`saveCoach`): an open page wrote all of them from memory. What a page from before this wrote over them is asked about, never sent.
- **A home put back to an older day** is sent the newer ones again; an older version than this device has seen is never taken.
- **Signed out, it says so where it matters**: at the numbers, in the lifting plan's settings, and as a ride or lift ends: "in this browser only".
- **Not sent**: keys, what is said to the coach, pain, energy and tape, why a day was missed, target bands, ride screens, sensors, dinner.

## Options weighed
- One row for all settings: a changed weight and a changed FTP on two devices would become one question about everything.
- Merging field by field, the newest winning: the first plan. A fresh critic ran it: hand-set 45 lb became 40 when an old lift arrived, and no time is kept of a change by hand.
- A row for every change, never replaced: nothing can be lost, but it grows without end, and what is right still has to be asked.

## Consequences
- Pages from before this skip the new kind; this page with the older server says "Syncing…" and keeps everything here. The server goes first.
- No table changes. "Delete my account" always took every row; its words now say so.
- The laptop names its kinds (`['lift']`), so nothing changes there until it names `set` too and its own server lets it through.
- Known: a workout done on two devices between two rounds can end in a question about working weights. Count these before building any merging.
- Known: numbers equal to the app's own guesses, never dated, aren't sent: clearing the browser gives the same ones back.
- Known: missed days' reasons don't travel, so a cleared browser asks about last week's missed day again.
