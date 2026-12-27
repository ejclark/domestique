# When it moves
Script: `kit/clip.py`, with `ANIM=<frames>` on `kit/scene.py` for the drawn 3D frames. First small and rough (960 wide, three seconds).

## Split it by what really changes
- **Far photo, sky, house:** one picture for the whole clip. From a road high above the sea they barely move.
- **Riders and road:** 3D, every frame, at the shutter of a film camera (half the frame's time). The riders stay in the picture; road, grass and plants
  run under them. Pin cloth patterns to the body at rest, or the folds swim.
- **Drawn strokes:** drawn after, in seconds, so timing can change without drawing the 3D again. This is where most of the feeling is.

## Wind that flows without flicker
- **The stroke stays put, a mark travels along it.** Paths are made once for the whole clip. Nothing starts or stops, so nothing pops.
- The mark has a sharp head and a long tail, so its direction shows even in one frame.
- Close the loop by letting a whole number of marks pass along each stroke.
- Speed is honest: marks near the riders move as fast as the road under the wheels. Marks in the sky move about ten times slower.
- By the riders draw on every frame, in the sky on every second one: smooth where eyes follow, hand-made where they rest.
- No random numbers per frame, apart from film grain. Seed everything else once.

## Check before a large one
- A sheet of six frames: does the calm pocket stay calm, do feet stay on pedals, do wheels stay on the road?
- Print the mean change per frame in the sky and its worst frame. A worst frame far above the mean is a pop.
- Slow motion is cheaper than speed: at riding speed the road passes 11 m a second and needs a longer road and more blur.

## Cost on four cores, no graphics card (Dec 27, 2026)
Still, 2560 wide: 2 to 3 minutes. Moving frame, 960 wide: about 45 seconds. Strokes and lens: about a second a frame.
