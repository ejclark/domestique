# Body and hands
Contents: what our test showed, order, hands, women, in the app.

## What our test showed (Dec 2026, five simulated viewers, standing, curl, row, split squat; 0 a doll, 10 a photograph)
| | proportions | muscles | joints and hands | skin | looks strong |
|---|---|---|---|---|---|
| Our body as the app draws it | 7.0 | 6.0 | 5.0 | 4.6 | 7.8 |
| **Our body, new skin and light** | 7.0 | 6.6 | 5.4 | 5.2 | 7.4 |
| Meta's MHR at our lifter's size | 5.2 | 2.0 | 3.8 | 3.8 | 1.6 |
| MHR wearing our muscles | 5.6 | 6.0 | 4.4 | 4.4 | 6.2 |

Ours under the new skin came first for four of five, ours as it is for the fifth. MHR came last every time: its 45 sliders run from thin to heavy and
hold no trained muscle ("tube arms", "boyish"). None passed for a photograph. So keep our body, and use a scan body as a ruler.

## Order
1. **Ruler.** Fit MHR to the body at rest, bone lengths and sliders held near the middle, and read the gap part by part. Pushing the sliders to
   their ends gains nothing and makes a shape no scan had.
2. **Girths** from a measured group of the right kind of athlete, never from a picture (`src/lifter3d/body/SOURCE.md`).
3. **Skin and light** (`face.md`): the largest gain here for the least work.
4. **Muscles.** The map in `src/lifter3d/muscles.js` stays the authority on what is where. Soften its edges where fat lies thicker; let none have the same groove all round.
5. **Motion.** From every side, at rest and at the hardest point of a row, a split squat and a curl. Look for pits at the hip crease, dents beside the
   kneecap and a lump on the shoulder. Joint ranges: `tools/lifter3d/limits.js`.
6. **What makes him a person:** navel, nipples, cloth that is cloth, shoes, hair. All five viewers named the bald head; three named the navel or nipples.

7. **Skin seen from two metres** gets its depth from patches of 3 to 40 mm (blood, tan, grain), not from pores. A seamless tile of scanned skin laid on
   from three sides, light only 2 mm deep, and at least 1,400 pixels across the chest: smaller, and the picture cleaner wipes it all off.
   Coarse grain belongs on shoulders and arms; on the belly it reads as wrinkles. Tan the face with the body, or he looks flushed.
8. **Neck to chest:** collarbones as a soft S with a hollow above and below, two neck cords to the notch, the dip beside the front shoulder. Without
   them the chest is a shield. Ease the head's neck onto the body's skin over about 4 cm, and blend the color over the same stretch.
9. **Shorts:** let them out from the body and drop them as cloth on a coarse copy of it (15 seconds). Hair on forearms, shins and chest, about 13 a square cm.

## Hands
- The skin of a hand is redder at knuckles and fingertips, paler in the palm; a hand darker than its arm reads as stuck on.
- Close each finger on the handle by its own three joints (MHR: about 65, 85 and 45 degrees on a 29 mm handle), then lay the thumb over the first two
  fingers. A thumb standing up, or an empty hand poking out under a weight, was noticed each time.
- MHR's hands do close into a real fist, so they are the ones to copy from when ours fail. MHR's hand sits well on our wrist: cut ours off 4 cm above it and ease one skin onto the other over that stretch.
- The scan-built hand is smooth like a glove. It needs knuckle bumps, cords and veins on the back, short creases over each finger joint, one deep crease
  under it, and nails with a groove round them, all placed from the hand's own joints. Then it holds up from half a meter.
- Hanging at the sides, palms face the thighs. Palms ahead with loose fingers read as not holding the weight.

## Women
Not tried here yet. GNM Head has a female setting and MHR's sliders cover women, but the same limit holds: no trained muscle. The lid and beard numbers in `face.md` are men's; find women's before use.

## In the app
A still from a path tracer proves the shape, not the app: repeat the test on real frames. Budget is what the lifter costs today (`src/lifter3d/body/SOURCE.md` has the file size). Keeping our skeleton keeps every lift; MHR
would mean 127 joints to map for each lift, and its joint corrections are hundreds of megabytes before shrinking.
