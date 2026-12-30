# Face: numbers and recipes
Contents: eyes, lids, skin, brows and lashes, beard, head hair, light. Millimetres unless said. "Ours" = found by trying here, not published.

## Eyes
- Build: white ball; a colored disc set back behind the surface, slightly bowl-shaped; a clear bulging dome over it (index 1.376) that bends light to the
  camera but lets the lamp through; a thin line of water where the ball meets the lids (1.336). Unreal's digital humans add a soft shadow sheet
  under the lids too: <https://docs.unrealengine.com/4.26/Resources/Showcases/DigitalHumans>. A path tracer gives that shadow by itself.
- Iris about 12 wide, dark rim, radiating fibres, a warmer ring round the pupil. Whites are gray-pink, darker toward the corners, never white.
- Aim: each eye turns by itself, to a point about 2 m or more away. Then turn each about 4.5 degrees outward: the pupil's axis isn't the line of
  sight (<https://eyewiki.aao.org/Optical_Axes_and_Angle_Kappa>). Four of five viewers said "cross-eyed" before this, none after.
  Sony's active US patent covers doing this with a target and a control handle (<https://patents.google.com/patent/US9336622>). Fine in a private
  still. In anything that ships, set both eyes straight ahead, parallel and fixed: tried beside the other, he looks calm, not cross-eyed.
- Turn the head at most 15 to 20 degrees from where he looks, or the far iris runs into the corner.
- One clear reflection of the key lamp in each eye. Fill lamps make none.

## Lids
Men, measured (<https://pmc.ncbi.nlm.nih.gov/articles/PMC10371930>): opening 9.0 high, 26.1 wide, upper rim 3.5 above the middle of the pupil. Lower rim
just under the iris, no white below it. Move lids by turning their points round the ball's centre, so they slide over it and never cut in.
Pink, matte rim. Take out any inner lining that shows in front of the ball.

## Skin
- Light passing through (random walk): about 2 deep in red, a third of that in green, a sixth in blue.
- Color in zones: redder nose, cheeks, ears, lids; yellower forehead; grayer jaw where a beard grows. Blotches over all of it, a few moles.
- Relief at three sizes: wrinkles from a scan, pores (strong on nose and cheeks, weak on temples, neck and scalp), fine criss-cross.
- Shine: more on nose, forehead, lower lip. Roughness 0.36 to 0.6 (ours).
- A scan's skin moves to another head by fitting one scan-built model to both. Take out the man in it: brows, stubble, lips.
- Short pale fuzz at the edge of the cheek softens the outline; too thick and it reads as frost.

## Brows and lashes
Brows about 6 to 8 long, up at the inner end and out along the tail, thin at both ends, low and flat on a man. Lashes in small groups: about 130 above, 60 below,
8 and 4 to 5 long (ours).

## Beard
Real: 20 to 40 hairs a square cm on the lower cheek, 30 to 80 upper cheek, 80 to 110 upper lip, 70 to 120 chin; 0.09 to 0.23 thick, scalp hair 0.08 to 0.12
(<https://www.keratin.com/hair-biology/beard-hair-biology-structure-density-growth-rate>). A whole short full beard took 26,000.
1. Paint where it grows, soft at the cheek line. Darken the skin under it a little.
2. Direction: down the cheek, forward under the jaw, outward from the middle over the lip.
3. Leave the skin at 25 to 40 degrees. Every hair gets its own bend; curl grows with length.
4. Bunch about ten to a clump toward the tips, let a fifth stay free, 7 in 100 longer strays
   (order from <https://renderman.pixar.com/from-hick-to-hipster>).
5. Thin, short and sparse at every edge. A shaved outline comes from scissors at the end: cut each hair where it crosses the shape.
6. Three or four tones in one beard: fair over the lip and chin, dark on the jaw, a few silver.
7. Push hairs out of the skin. The mustache must reach the lip and join the beard at the corners.
8. A grown beard (20 to 40 long) is arcs, not waves: 5 to 8 straight out of the skin, then a turn of about 9 radius, each hair in its own plane.
   Make hairs longer than the shape, then cut: a level foot, straight sides, rising toward the jaw. Too short to reach the cut, the edge goes round and fuzzy.
9. Color each hair root to tip by eye (dark root, fair tip). Melanin settings turn fair hair orange in a thick beard. Match one patch of cheek
   at the photo's own angle and light before the whole beard.

## Head hair
About 110,000 hairs. Fade by length (0.4 up to 12 mm over about 4 cm of height), not by fading the color. Bunch the top about 60 to a lock. Let the hairline be uneven and
fine. Join the sideburn to the beard.

## Light
Large warm key high to one side, weak cool fill, two soft rims. A hard rim across pores looks like frost.
In real time, bake skin relief and color into pictures, keep the turning eyes and the wet line, and draw a share of the same hairs.
