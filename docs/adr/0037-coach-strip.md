# 0037 The coach's strip: one reserved place at the foot of every ride view

- Status: accepted; its strip states are extended by 0056 (Eric saw pictures of the three states, then said to put it live); 0060 (proposed) replaces the reserved place: the strip comes up over Pause only when there is something to read or tap
- Date: 2026-12-22
- Structural: a fixed part of the ride screen's template that every view must leave room for

## Context
What the coach said and the answers to tap floated over the view, on top of the power number for up to 22 s. Eric, Dec 21:
the canned replies feel like they "stomp all over the current interface", and he asked for "the page template" to offer "a
solution to quickly get in and out of that style of communication". The bar also covered the group panel on group rides
(F-80) and, on Power and on a laptop, pushed Pause and Stop off the bottom.

## Options
- **One reserved strip** (chosen): the bar that says where the mic stands moves out of the view to the foot of the screen, and
  everything the coach shows goes there. Costs every view 72 px, always.
- **A talk mode or a sheet that slides up**: no room lost at rest, but it covers the ride while it is up, which is the complaint.
- **A place in each view's own drawing**: tighter, but every new view would have to solve it again.

## Decision
- `#talk-bar` stands after `main.ride`, outside its scroll: **64 px high (`--strip`) with an 8 px gap above (`--strip-gap`), 72 px
  in all**, above the page's own bottom padding (10 px, or the phone's safe area). Nothing in it is positioned over anything.
- It never grows. It shows one thing at a time (`data-strip`): *quiet* (mic, two ready questions, mic switch), *says* (a line,
  with the mic beside it), *asks* (the question and "Tap to answer"), *answers* (up to three buttons).
- One tap opens the answers; they fold away when one is tapped, when the rider answers aloud, or after 22 s. A second tap within
  350 ms doesn't count, so a bouncy finger can't answer by accident. Only the question is shown; the voice says the rest.
- In a one-screen view the drawing gives up the room, never Pause or Stop. A view too tall even then scrolls.
- Bars stays the sketch at its own size on the full 915 px screen (ADR 0035): it gives up only the empty foot under its last
  mark. So the fidelity gate now compares down to that mark, at the same 0.99, and also fails if a control stands on the
  drawing or Stop is off the screen, which it let through before.
- The size that counts is 412 x 813, what Chrome leaves with its address bar showing (Eric's screenshots, Dec 21: Stop was
  cut off there while the 915 px check passed). There the drawing is smaller. The e2e run checks both heights, all seven
  views, alone and on a group ride. New one-screen views draw for the page's height less 72 px.

## Consequences
- Buttons are 64 px high, not 72: still above the 48 px the page audit asks of ride controls.
- A long line is set smaller (14 px) to fit three lines; anything longer is cut on screen, and is still said aloud and in the report.
- Real use mid-effort is untested: whether 64 px is enough to hit with a sweaty thumb is for Eric's next ride.
