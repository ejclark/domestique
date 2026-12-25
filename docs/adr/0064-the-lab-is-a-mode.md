# 0064 The Lab is a mode over every ride screen, and a stop people come across

- Status: accepted; the Lab stop, the mode and the beaker's place superseded by 0068. Views waiting for their sensor stands
- Date: 2026-12-22
- Structural: ride state (one switch over every experiment), which views are in the swipe line, and where an experiment may be drawn
- Extends: 0027 (how an experiment leaves the Lab). Changes 0025's Lab view, 0050's exceptions for trial views, and 0060's order of views

## Context
Experiments lived on a page of their own at the end of eleven views, and two trial views stood among the finished ones. Eric, Dec 22:
the Lab as "a mode modality that you can jump into", so that experiments "can be viewed kind of in the spot that they might actually
live", with a way "to toggle on and off features on the fly, no matter where you're at", "instead of like all contained in a mix mash
within a single lab view". On the first picture, a switch and a list: "if it's not readily available, people don't see it"; the default
screens "one for power, one for heart rate zones", then data, the Lab behind it, and "custom views that people can add over time".

## Decision
- **One switch over all of them** (`src/lab-state.js`, `ride-coach:lab-mode`). Off: every experiment is off, and the ride screens are the
  clean app. On: the ones picked run, each in its own spot, marked with the beaker. Picks are kept while it is off.
- **The beaker** stands over the view's name on every ride screen, an outline when off and lit when on. It adds nothing to the row. A tap on
  it or the name opens the list between the top row and Pause, the rider's numbers under it (`src/lab-list.js`).
- **The Lab stop** is the last view, after Data: a picture and a switch for each experiment, then the finished views to add
  (`src/lab-stop.js`). Nothing runs there. The pictures hold no numbers, so none can be read as the rider's own.
- **A tap on a tile while the Lab is off** turns it on with that one alone. Every switch reads off then, so older picks don't come back unasked;
  the switch over all of them brings those back.
- **The swipe line is short:** Overview, Heart rate, Power, Data, Lab (Power before Heart rate on a ride coached by power). Bars, Dial, Loop and Workout are finished views a rider adds (`ADDABLE`,
  `domestique:views-added`); they go just before Data. Riders keeps its rule (a group ride), and the Power trial is an
  experiment, right after Power while it runs.
- **A view needs a sensor that can fill it** (added Dec 22; Eric: with no hardware those views are "effectively meaningless", and
  "I feel like we should filter that out"). Heart rate needs a strap, Power a power meter, Bars and Dial either (`needs` in
  `src/view-charters.js`). A real ride leaves out the ones its sensors can't fill; the Lab stop says which and what they need. A sensor
  that connects mid-ride brings its views, and one that drops out, or waits for a tap after an update, keeps them
  (`src/sensed.js`). A phone that opens on a view left out starts that ride on Overview and keeps its choice. A practice ride shows
  them all with made-up readings, so what the app can do stays there to see. He was "kind of torn"; the ride asks.
- **Nobody loses the view they were on.** A phone from before keeps its last view in the line, experiments that were on keep the Lab on, and a
  phone left on the Power trial keeps the trial.
- **The boundary:** with the Lab off every view uses the shared parts. An experiment may draw its own way, because the mode is what keeps it apart.
- **A quick choice stands right above Pause** on every view, before the coach's strip; it used to lie over the plan card, which most views hide.

## Options not taken
- A separate rotation of views for the Lab (his first thought, 2:53 PM): experiments would still be seen away from where they'd live.
- The beaker and the list alone (first picture): fine to use, easy never to find.
- Remembered picks shown greyed while the Lab is off: a tap on one could mean either on or off.

## Consequences
A new experiment brings a picture, a short name and its spot in `EXPERIMENTS`, and shows there and nowhere else. No real ride on it yet: the ride asks how
trying one went (`src/ride-checks.js`), and whether riders find the Lab by swiping is still a guess. No voice command switches the Lab.
