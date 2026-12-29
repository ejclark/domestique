# Drawing what can't be seen
Scripts: `kit/voxels.py` (figures to a grid), `kit/air.py` (air through it), `kit/wind.py` (strokes), `kit/comp.py` (into the light).

## Get the paths from air, then exaggerate one thing
- A small wind tunnel on four processor cores: 4 cm cells, 6,500 steps, 16 minutes. It is a picture of where air goes, not a measurement.
- What it showed and what tunnels report agree in kind: air runs a little faster over the leader's back (1.08), and behind each rider it crawls
  (0.27 of full speed). Measured by others: the leader saves only 3 to 4%, the fourth in line up to 44%.
- The shock wave is the one invention: nobody rides at the speed of sound. Rules that keep it from being a laser:
  - It stands **just ahead** of the rider and never touches the head. Blunt nose, then one steady angle (sine of the angle = 1 / speed in Machs; 37 degrees here).
  - It isn't a beam. It is the line where hundreds of strokes bend, thicken and brighten, then thin out.
  - It ends by turning into something else: here the strokes roll up into the night sky.

## A front that shelters a line of riders (`kit/wind_bubble.py`, later; it won over the cone and over a shell laid on the rider)
- One unbroken curve stands off the leader: about two head widths of dark air ahead of hands, face and wheel, over the helmet, under the wheel. Air
  drawn closer than that reads as light coming off the helmet.
- The curve's nose sits halfway between road and helmet, so the gap is even all round. Brightest there, nowhere on the rider.
- Every other line comes in straight, turns on its own copy of the curve and keeps its gap. Curves alone read as wifi or sonar.
- The curve levels off over the riders behind. One that keeps climbing shelters nobody and reads as a waterfall.
- Slide the camera until the nose stands on dark, quiet ground: over lit windows both lose.

## Strokes
- Evenly spaced: start one only where the paper is empty, stop it at half that gap from a neighbor. Gaps 9 px near the shock, 16 in the sky, 26 in quiet
  parts (1920 wide). About 550 strokes; 825 was too many.
- Each has a sharp bright head, a long thin tail and ends that taper. Widths from half a pixel to three. A slow hand wobble.
- Three kinds of brightness: strongest at the shock, middling in the sky, faint in still air and ahead of the rider.
- Tint: 60% own color, the rest from the blurred picture behind it. Warm near the glow, cool above. Dim by half over land.
- Behind or in front: split by depth. In front of a person, drop to a quarter.
- Light back: one soft cool lamp where the shock is, a longer weak one above the line, a blurred mirror of the strokes on damp road.
- Empty paper is a stroke too: none in the pocket behind the leader.

## Night-sky swirls
- Real stars stay real: positions, brightness and color from a catalog, over the photo's sky.
- Swirls are open spirals (turning plus a steady pull inward), centers empty, two or three of different size, off to one side.
- A nod to old paintings is a way of moving, not a copy: no cypress, no village, no yellow moon with rings.
