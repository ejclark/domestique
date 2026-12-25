# Where the body comes from

- **Body, bones and weights:** the MakeHuman base mesh (hm08), its shape targets and its default rig, as shipped in MPFB2's data folder.
- **License:** CC0 1.0 Universal, public domain. The license text shipped beside those files is copied here as `CC0.md`, read whole on 2026-12-25.
- **Got from:** the `anny` 0.6.2 package on PyPI, folder `anny/data/mpfb2` (its README names it as MakeHuman assets under CC0). Only that data folder was used, none of that package's code.
- **What we did to it** (`tools/lifter3d/bake.mjs`): mixed the pack's own shapes into one athletic build, an even mix of its three base looks, so it is nobody's likeness; softened the face; cut shorts from the pack's clothes helper; made our own hair cap, headband and shoes; dropped face and toe bones.
- **Not used:** anything from `data/soma`, `faceunits01` or `smplx` (other licenses).

`body.bin` holds, in order: points (3 × uint16, spread between `lo` and `hi`), triangles (uint16), bone numbers (4 × uint8), bone weights (4 × uint8).
three.js is MIT, its text is in `../vendor/three.LICENSE`.
