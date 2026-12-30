# Where the film man comes from

- **Head shape:** Google's GNM head, version 3 (Apache License 2.0, its text is in `APACHE-2.0.txt`; <https://github.com/google/gnm>), built by Google from many scans. We changed it: fitted to our body, its shape set by its own controls.
- **Pores** (`pores.webp`): made from the skin detail of "Infinite, 3D Head Scan" by Lee Perry-Smith (CC BY 3.0, <https://creativecommons.org/licenses/by/3.0/>, from www.triplegangers.com), cut to a small repeating piece and changed.
- **Body, bones and weights:** the app's own (`../body/SOURCE.md`, CC0), with muscles, skin colors, eyes and hairs written by our own scripts. No photo is in any of these files.
- **Shorts:** hung on him by our own cloth simulation.

The head and the pores are credited in the app: plan settings, by "Your lifter" (`CREDIT` in `../who.js`).

`phone/` and `laptop/`: `shape.bin` is gzip (`film-man-file.js` reads it, `shape.json` says where each part is), and pictures for color, relief, shade and the iris.
