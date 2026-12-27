# A place that could be real
Numbers marked (m) are measured or from physics, (t) came from our own viewer tests, (h) are habits that worked once.

## Far ground: a daylight photo turned to dusk
Better than any terrain we coded: ground 1.3 to 6.7 of 10, light 2.7 to 7.0 (t). Script: `kit/plate.py`.
1. Pick a photo taken from above with a clean horizon. Put its horizon on yours. Never show it wider than its own pixels.
2. Cut the sky out by color; draw the outline by hand where far land is as pale as cloud. Look at the edge at full size.
3. Take the sun out: split brightness into a wide blur and the fine detail. Keep the detail, shrink the blur to about 30%.
4. Relight: blue from the whole sky, a little orange only on faces that already caught light and face the glow. Then haze by distance.
5. Sea: keep the photo's ripples and pale shallows; swap its color for the new sky. Near water shows its own color, far water mirrors the sky (m:
   2% looking straight down, nearly all at a low angle). Don't mirror a far island in open sea.

## The hour
- Clear sky loses about 1.4 stops for each degree the sun sinks (m, one evening). Sun 5 to 6 degrees down: warm band still there, stars allowed as drawn.
- Haze share = 1 - e^(-3.9 x distance / visibility) (m). At 60 km visibility: 2 km 12%, 10 km 48%, 20 km 73%. One formula for ground, trees and house.
- Color fades with light: full above 4 cd/m2, gone below 0.01 (m). Lit windows keep color, unlit plants lose it.
- Low light comes from one side only. A sun that has set can't light a road: link the warm lamp to people and plants.
- Bend the glow: low and to one side, crossed by thin flat cloud. An even ring round one center reads as an eruption (t).
- **Night, the owner's words (Dec 27):** no glow with its center behind the subject; several light sources, not one; dark overall while colors stay
  strong; depth through haze. So: put the brightest sky away from the main figure, let moon, windows and lamps each do a part, and check that a dark
  corner still has a hue.
- Depth in layers: main ridge far enough back, a paler second range behind it, haze thicker low down (t, front door picture).
- Moon on water is drawn as thin broken dashes in a narrow wedge toward the moon; a lamp gives a white slab. Moonlight fades down a slope, and the
  moon on the water and on the peaks must come from one side (t, front door picture; a night photographer's view caught both).

## Near ground
- Two scans at two sizes, mixed by large soft noise, so nothing repeats. Then one dug-up patch with straight edges, cracks in some places only, an edge
  line worn through, dirt creeping in from the verge, damp low spots with wide soft borders.
- Break the edge between near and far with grass blades and three to six kinds of plant, sizes 0.6 to 1.25 of each other, leaning a little.
- One tall plant at a side closes the frame. Plants that open as they are: `assets/plants/plain/`.
- Distant trees: leaves at most 1.5 pixels, roughness about .7, low shrubs in every gap, crowns lifted on slopes (t, front door picture).
- A hillside of rainforest and a lagoon you can see into (sand, reef heads, a channel, red lost first with depth) are already solved:
  `forest.py` and `lagoon.py` in `/mnt/project-files/domestique/naming/domestique/front-door/scripts/`, lessons beside them.

## House
- Warm windows about as bright as the sky at its glow. Not every window lit, not all one color, something standing inside.
- Sit it on a ledge the photo really has; trees in front of its foot, warm spill on the rock round it. Floating is the first thing seen.
- Someone lives there: an open door, chairs, a path light.

## People at 200 to 400 pixels
- A body made from real people, posed by its bones, beats one built from shapes: no viewer said headless or masked again (t). `kit/riders.py`.
- Let the afterglow draw their edge and leave the rest dim. Even light shows the doll.
- Still the weakest part (3.7 of 10): plain cloth without folds, smooth skin. Try first: the scanned head and
  skin from `human-model` on this body. After that: a scan of a real rider on a bike.
