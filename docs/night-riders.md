# The night riders

Three riders in a line, the front one taking the wind, behind the bike coach's opening page (`night-ride.css`, `src/night-ride.js`, `ride.html`).
Put there on Dec 27, 2026 as it stood; the look is on the shelf and may change. Made by us in 3D; no real person, house or place.

| Screen | Still | Film (one turn, 2.3 s) |
|---|---|---|
| under 700 px | `icons/night-ride/phone.webp`, 68 KB: the front two riders and the curve of air | none: cards stand in front of most of it |
| wider | `icons/night-ride/wide.webp`, 115 KB: all three, and the house | `wide.mp4`, 415 KB |

Rules
- Scenery before a ride, by night only. Never on a ride, a demo, the page after a ride or the pages behind the menu. By day the page stays plain.
- The still comes last (lazy, low priority), and the film only after the page has loaded.
- It shows once the page knows which screen opens; before that it stood higher and dropped. Measured with and without it on one machine, line and processor slowed
  (`tools/look/opens.mjs`, Dec 29, 2026): the first paint is as soon (within 35 ms either way), the page is loaded at most 70 ms later, nothing jumps because of it, and it brightens once, with no
  flash. A real phone wasn't measured.
- It moves for two turns, 4.6 s, then rests on the still. Anything that moves by itself for more than five seconds beside other content needs a way to
  pause it ([WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)), and it stands right above Start.
- Only the still on a phone, and for someone who asks for less motion, saves data or has a slow line. Nothing at all for someone who asks for more contrast.
- Flashing: under the area [WCAG 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html) allows, by our own count, not a certified test.

## Credits (needed wherever it is public)
- Milky Way: [ESO/S. Brunier](https://commons.wikimedia.org/wiki/File:ESO_-_Milky_Way.jpg), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), changed: its stars taken out, its color deepened.
- Roadside plants, all [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), changed: relit and scaled. By PlantCatalog: [cabbage tree](https://sketchfab.com/3d-models/3141378c324343a1ad6cb17aaa23778f), [hibiscus](https://sketchfab.com/3d-models/d8e34b4a6ca547c7a21409eca1148357) and [another](https://sketchfab.com/3d-models/a7c0dec54ef3461e9119c9217ca056e7), [Turk's cap](https://sketchfab.com/3d-models/508fdc22ac234da490dd140ab643e256), [sago palm](https://sketchfab.com/3d-models/76ef787eb1644874a1ebc97416665ab4) and [another](https://sketchfab.com/3d-models/3758781068984a40918c18f85b70ea46), [polypody fern](https://sketchfab.com/3d-models/1e673c2b22eb41e9b12b6a3ca8ef8ae9). By mozzarellaARC: [tropical plants pack](https://sketchfab.com/3d-models/2f093afb792742438f0f7ba7eaab90f0).
- Places of the bright stars: Yale Bright Star Catalogue as JSON, Copyright (c) 2016 Bretton Wade, MIT License.
- Mountain shapes: U.S. Geological Survey 3DEP lidar, public domain. Rock, road and leaf photos: ambientCG and Poly Haven, CC0.
