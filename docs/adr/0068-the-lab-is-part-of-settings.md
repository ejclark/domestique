# 0068 The Lab is part of Settings, and the ride shows a beaker only while something is being tried

- Status: accepted (Eric, Dec 23, on the drawing: "Build it with that fix", the fix being that the beaker never moves the view's name)
- Date: 2026-12-23
- Structural: ride state (no switch over every experiment), the views in the swipe line, two new saved names, a page per experiment
- Changes: 0064 (the Lab stop, its mode and the beaker's place go), 0050 (Bars, the one view with a bar of its own, goes), 0035 and 0027 (a third door)

## Context
The Lab stop put experiments, plain preferences and finished screens side by side at the end of the swipe line (0064). Riders
who saw it for the first time couldn't say what a tile did, two of the six only worked before a ride, and "the Lab is off, so none
runs" stood on a page with no switch. Eric asked for the Lab in Settings, with a back button at the top left, a beaker on the ride only
while something is on, swipes that end at Data, and Bars gone. On the beaker over the name: he didn't care for how it pushed "the view
heading down".

## Decision
- **Three groups in Settings**, each thing where its kind belongs: *What the coach says* (`src/says.js`: preferences, two people can both
  be right with opposite choices), *Ride screens* (finished views to add: Dial, Loop, Workout) and *Experiments* (on trial).
- **An experiment opens on a page of its own** (`#try-pivots`): what you get, where it shows, one switch. Back lands on Settings with
  Experiments open. It has one name everywhere, short enough for the view switcher beside the beaker: Power trial is **Stamina**.
- **No switch over all of them.** Nothing on is the clean app. `ride-coach:lab-mode` is only read: `off` on a phone from before means
  nothing ran. It is still written as `on`, so an older page finds the same picks after a rollback.
- **On the ride**, the beaker stands left of the view's name while an experiment runs. It takes no room of its own, so the name is
  in the same spot on or off; `tools/e2e/lab.mjs` measures that on every view. A tap opens only what is on; Back, on the screen or the
  phone, shuts it. A switch mid-ride can only take something away; finding more is for before a ride.
- **A third door out of the Lab** (0027): some things were never a trial but a taste or a question. New bests is a switch. Carry
  difficulty is a question on the workout, when the last one ended easier or harder (`src/carry.js`): no answer rides it as planned.
- **Bars is gone**, with its drawing. Overview says the watt range in words and has the same act. The layout it gave its name to,
  `body[data-view="focus"]`, stays: every one-screen view sits in it.
- **Nobody loses what ran**: picks, new bests and added screens carry over; whoever had Carry difficulty on goes on starting there until
  they tap As planned; a saved view that is gone opens Overview, also for a ride that takes the update while on it.

## What each experiment has to prove
Our picks, put to Eric as suggestions and not agreed yet. One that doesn't prove it by then is suggested for removal.

| Experiment | Has to prove | By | Else |
|---|---|---|---|
| Quick choices | most are answered, the moment felt right, each rule has a source | the 3rd workout with it on | drop it, or keep only "rest now" |
| Stamina | riders swipe to it over Power | the 3rd ride with it on | drop it |
| Friend's phone | two real phones finish a ride linked | the first ride with someone else, or Jan 31 | drop it |
| Pretend partner | nothing of its own | when Friend's phone is decided | demo only |

## Options not taken
- Bars kept as a screen to add: on a sweet spot ride its target is about four times as wide as Overview's. Overview names the range, and
  one view fewer is one fewer to keep alike.
- The beaker in the row beside the name, or a narrower name: either moves or shrinks what the rider reads.
- Settings open during a ride: it can't be, so the list says to look there before one.

## Consequences
The Lab is no longer met by swiping, so its way in is the menu's line for Settings, which names it. Which views a sensor leaves out was said on the
Lab stop; Settings says it in one line now. The ride asks how riding with an experiment went (`src/ride-checks.js`). No real ride on it yet.
