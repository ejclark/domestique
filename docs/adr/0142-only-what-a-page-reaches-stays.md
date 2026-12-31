# 0142 Only what a page reaches stays, and each piece goes by its own name

- Status: accepted
- Date: 2026-12-31
- Changes: 0011 (its levels above a gauge, the gallery, the catalog), 0022 (parts printed as docs and as a registry)

## Context
The parts library drew 4 of its 24 gauges, groups and screens on a real screen. The rest stood on `parts.html`, a gallery for builders, with tests, a health grid, a docs
printer and a registry of their own. Eric, Dec 31: "Your suggesting a wide range of dead components?" All of them sat in one `CATALOG` object that the lifting page imported,
so a bundler had to keep every one. Eric: "problems like this are organically boiled out with a build process as ootb behavior"; "Barrel imports would import dead code
which we would want to remove. This enables effective tree shaking".

## Decision
- **A part goes in with the screen that draws it**, never for later. The 20 pieces, the gallery and the tools that served only them are out; the code is at `ddce5d0`.
- **No list of all parts in the app.** A screen imports the part it draws and hands it to `draw(PART, data)`. A list by id is for our tools (`tools/parts/list.js`).
- **Made by a call at load? It carries `/* #__PURE__ */`**, or the bundler has to keep it.
- **The four gauges keep their four looks**: a phone may have saved one as its pick, and there is no way back to a pick once its look is gone. Nothing saved is deleted.

## Options weighed
- Leave the gallery and only split the catalog: the phone downloads less, and we go on testing 20 pieces that nobody sees.
- One file a part, nothing shared: the four gauges are one drawing with four descriptions.

## What it costs
No page shows all parts side by side. It comes back when it can show real ones.
