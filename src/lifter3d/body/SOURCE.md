# Where the body comes from

- **Body, bones and weights:** the MakeHuman base mesh (hm08), its shape targets and its default rig, as shipped in MPFB2's data folder.
- **License:** CC0 1.0 Universal, public domain. The license text shipped beside those files is copied here as `CC0.md`, read whole on 2026-12-25.
- **Got from:** the `anny` 0.6.2 package on PyPI, folder `anny/data/mpfb2` (its README names it as MakeHuman assets under CC0). Only that data folder was used, none of that package's code.
- **What we did to it** (`tools/lifter3d/bake.mjs`): mixed the pack's own shapes into one athletic build, an even mix of its three base looks, so it is nobody's likeness; made the skin finer and drew the muscles on it (`tools/lifter3d/muscle.mjs`: our own strokes, from plain anatomy, no scan or photo of anyone); gave him a face of his own from the pack's face shapes (`FACE` in the bake, picked by eye from our renders, never from a picture of anyone) and a short haircut, his own scalp up to 15 mm out; left out the inside of the mouth; made our own headband and shoes (the headband is off unless a page asks for it); dropped face and toe bones. Skin tone, brows, lashes, lids, lips, stubble and the fade of his hair are strokes we paint into one small picture wrapped round his head (`../face.js`), set by where the bake finds his features (`wear.face` in `body.json`). Shorts, waistband, socks, eyes and every muscle's edge and light are colors on the skin, worked out from where each point is at rest: nothing to tear, slip or poke through.
- **Not used:** anything from `data/soma`, `faceunits01` or `smplx` (other licenses).

`body.bin` is gzip. Inside, in order: points (3 × 16 bits, in twentieths of a millimetre from `lo`), triangles, bone numbers (4 × uint8), bone weights (4 × uint8), and a shade (uint8: 0 a groove, 128 plain, 255 a ridge) the skin is drawn with. Points, triangles, weights and shade are kept as steps from the one before, which squeezes the file from 733 KB to 287 KB: `pack()` and `unpack()` in `../body.js`.
three.js is MIT, its text is in `../vendor/three.LICENSE`.

## Its proportions
Sized to men who train with weights: the mean girths of 14 competitive streetlifters in the under-83 kg class, 175.8 cm and 78.4 kg (table 1 of "Relationships between Anthropometric and Strength Profiles of Streetlifting Athletes", University of Bologna repository, <https://cris.unibo.it/retrieve/b3a55bcd-cfe8-49c9-9c4b-f1faa38cb869/Relationships%20between%20Anthropometric%20and%20Strength%20Profiles%20of%20Streetlifting%20Athletes.pdf>), scaled to this body's 174 cm. Centimetres:

| | neck | chest | waist | arm | forearm | wrist | thigh | calf | ankle |
|---|---|---|---|---|---|---|---|---|---|
| before | 36.1 | 103.1 | 76.4 | 34.2 | 26.0 | 16.8 | 57.1 | 35.8 | 20.0 |
| sized to the study | 37.9 | 107.0 | 80.1 | 35.6 | 29.3 | 17.4 | 57.5 | 37.5 | 22.3 |
| now | 37.8 | 106.9 | 80.3 | 36.6 | 29.3 | 17.4 | 62.6 | 41.6 | 22.8 |

The study has chest, flexed arm, forearm, thigh and calf. The arm here hangs straight, so 3 cm comes off their flexed arm. Neck, waist, wrist and ankle are not in it: those are our own choice, in proportion. The last row then moves arm, thigh and calf by eye: a little more arm and calf, and a fuller thigh, so his legs carry his chest and shoulders and no gap shows between them. The calf ends 2 cm over the study's mean and the ankle half a centimetre up, by eye: a reader who wasn't told which was which found the mean slim under these thighs. Measured by `GIRTHS=1 node tools/lifter3d/bake.mjs`.
