# When it moves
Script: `kit/clip.py`, with `ANIM=<frames>` on `kit/scene.py` for the drawn 3D frames. First small and rough (960 wide, three seconds).

## Split it by what really changes
- **Far photo, sky, house:** one picture for the whole clip. From a road high above the sea they barely move.
- **Riders and road:** 3D, every frame, at the shutter of a film camera (half the frame's time). The riders stay in the picture; road, grass and plants
  run under them. Pin cloth patterns to the body at rest, or the folds swim.
- **Drawn strokes:** drawn after, in seconds, so timing can change without drawing the 3D again. This is where most of the feeling is.

## Wind that moves like air (`kit/flow.py`)
- **Get the real speeds first:** riders, road, wheels, pedals and wind from one number. Tucked riders at 80 turns a minute do about 25 mph (11 m a
  second). A road at 11 mph looked wrong, and so did wind slower than the road.
- **Long soft streaks, not dashes.** Short marks on a stiff line read as beads on a wire. A streak fades at both ends and is a third to half as long
  as the space to the next one, so few pass any point in a second and it can still go at full speed.
- **Place the streak by travel time, not length:** it slows to under half where it meets the front and runs a little faster past the shoulder.
- Keep each line faintly there, or the shape is lost between streaks. Let loose streaks run between the lines, once a loop each.
- Lines sway behind the riders, neighbors together. Each on its own beat, they cross and read as cables.
- The front itself holds a steady glow; light may run outward from its nose.
- **The loop closes when everything counts whole:** pedal turns, wheel turns, streaks, sway, and plants repeating every loop's length of road. Road and grass
  that don't repeat: draw a few frames past the end and fade them into the first ones.
- A wheel with evenly spaced spokes seems to run backward at speed: one bright pair, whole turns a loop.
- Nothing tall goes by: a passing palm swept across the wind.
- No random numbers per frame, apart from film grain. Leave grain out of a film for the web: it costs bytes.

## Flashing: check the clip, not the plan
The rule is at its source, [WCAG 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html): no more than three flashes in any
second unless the flashing area is small. `kit/flash.py clip.mp4` counts it. It is our own count, not a certified test.
Anything on a page that moves by itself for over five seconds also needs a way to pause it (WCAG 2.2.2).

## Check before a large one
- **Watch it in motion, or ask someone who can.** Stills pass clips that feel wrong. Failing that, lay four neighboring frames side by side: a streak must
  have moved the same way in each, by less than half the space to the next.
- A sheet of six frames: does the calm pocket stay calm, do feet stay on pedals, do wheels stay on the road?
- Print the mean change per frame in the sky and its worst frame. A worst frame far above the mean is a pop.
- Three dressed riders with live cloth and motion blur took over 13 GB. Drawn one frame at a time as plain mesh they fit in 8 GB, 15 seconds a frame at 1280 wide.

## Cost on four cores, no graphics card (Dec 27, 2026)
Still, 2560 wide: 2 to 3 minutes. Moving frame, 960 wide: about 45 seconds. Strokes and lens: about a second a frame.
