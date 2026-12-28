# Starting points and their licenses
Read again at the source before you ship one; keep each license text beside the file.

| What | Made from | License | Good for | Mind |
|---|---|---|---|---|
| GNM Head (<https://github.com/google/gnm>) | many 3D scans, Google | Apache 2.0 | first choice for a head: turning eyes, teeth, tongue, 253 shape and 383 expression sliders, both sexes | files on Hugging Face; v3 also in the repo's history before Sep 29, 2026 |
| GNM Body (same place) | same family | Apache 2.0 | one mesh for head, hands and body | a preview: no correction of joints when bent |
| ICT FaceKit light (<https://github.com/ICT-VGL/ICT-FaceKit>) | light stage scans, USC | MIT | second choice: crisp lids, wet line and shadow meshes included | lids need opening to human size |
| MHR (<https://github.com/facebookresearch/MHR>) | 7,110 body scans, corrections from 26,000 | Apache 2.0 | a ruler for proportions; hands that close | everyday bodies: no trained muscle, lost our test |
| MakeHuman base mesh | shaped by artists | CC0 | the body we have, and keep | its face reads as a doll's |
| Infinite head scan (three.js examples) | one real man, eyes shut | CC BY 3.0 | skin tone and wrinkle relief | credit it; never use his face |

Need an account, so ask the owner first: FLAME, MetaHuman. Not for us: SMPL and SMPL-X (research only without a paid license).

**Is a shape human at all?** Fit GNM Head to it: line up 68 landmarks, then repeat nearest points and a ridge least-squares for the sliders, eyes left out.
Median distance after the fit: a real scan 1.3 mm, ICT's average man 1.1, our hand-shaped head 2.2.

Working scripts (Blender's `bpy`, no window needed), in the project folder, not in CI: `/mnt/project-files/domestique/human-head/tools/`:
`heads.py` loads, `fit.py` wraps, `mapheads.py` carries skin and masks over, `portrait.py` draws, `beards.py` and `hairs.py` grow.
Bodies: `mhr.py` poses MHR in plain numpy, `fitbody.py` fits it to ours, `gaps.py` reads the gaps, `scene.py` draws a lift.
