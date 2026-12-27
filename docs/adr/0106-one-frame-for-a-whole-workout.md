# 0106. One frame for a whole workout on a big screen

Status: accepted to build, not live (Dec 26, 2026)

## Context
On a laptop or a TV the rest had the clock left, the lifter in the middle and the next lift right; the set hid the name and made the lifter larger; the
end sent him away for a chart. Eric, at the TV on Dec 26: a screen that swaps its parts "forces me to focus on the screen ... otherwise I'm going to
miss information", and he wants most of it to stay "static throughout" while the emphasis moves. He then saw a 73-second film of a run in one fixed
frame: "looks pretty good overall", with nothing against the frame itself.

## Decision
- One sheet, `lift-frame.css`, owns the places (`--fr-*`) for windows wider than high; the rest, the set and the end use them. Phones keep theirs.
- The lifter's box goes by the lift alone, so he never moves from a rest to its set: under the name, or beside a short one with all the height (squat, curl). In lifts that only his arms do he stands near, cut at the thighs. His room is drawn over the whole frame.
- At the end his side is given to what was lifted (changed Dec 27, after his first whole workout in it): every lift of the day as a picture, done or skipped, as on the day's own list. He had called that list "like a menu" and wanted it at the end; the lifter standing there said nothing the pictures don't.
- Those pictures have three fifths of the screen, the words two (changed Dec 27, his ask for "a little more room on that side"): the one place where the middle line of the frame moves, and only once the workout is over.
- The picture is the tile there (changed Dec 27, his pick of the wide side "because it wasn't wrapped in the words"): three across, each name on one line under it, and looked at closer (`still-focus.js`), so a lift reads from across the room. Only a change in next time's weights is said beside them.
- In a set the reps lead, "8 to go" is second, in the place where a rest has the next lift's name, and the name is small over the reps (changed Dec 27: the name is "not the important part", but he has to be able to look it up).
- The finish page's climb, lifts and progress stay, one tap down. The question how hard it was stays on the screen and is still heard.
- The coach's goodbye is one line that leads on, no longer the count of sets; the result is on the screen. How hard it was is asked before it, on every screen size, so nothing is asked after it out loud.

## Consequences
- Under a long name he is smaller than before: the price of never moving, and of a name big enough to read from the bench.
- Two layouts to keep, upright and wide, as before; the wide one is now one sheet over three.
- A new part of the workout has to find a place in the frame or say why not.

## Revisit when
He loses his place in the frame during a real workout, or the lifter is too small to follow from the bench.
