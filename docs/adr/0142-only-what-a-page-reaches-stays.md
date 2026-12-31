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
- **The release check refuses new ones** (`tools/bundle/dead.mjs`, in `test/ship/bundle.test.js`, on the bundle that is made there anyway, 0.1 s more): a script no page
  reaches, an export that no page takes and its own file doesn't use, a barrel (a file that hands on what another file has), a list glued together from other files' things.
  The first two are Rspack's own words. The other two hide code from it, so they are read from the source. What stood here on Dec 31 is named in `tools/bundle/old.json`,
  which only gets shorter. A script that is wanted before its screen is there says which screen and by what day (`Waits for its screen`), and passes until then. A list whose every entry can be asked for while the app runs says so where it stands.
- **An unused piece is weighed before it goes** (Eric, Dec 31: "there may be gestures that never came online that could still be relevant and/or possess knowledge we can
  leverage"): what it was for and why it never reached a screen. Then it is used, or what it knows is written down, or it goes. The lifter who grows as
  the user trains went that way: he is there to show proper form, not the user's own fitness (ADR 0096).

## The numbers (Dec 31, Rspack 2.3.7)
Each change alone, scripts squeezed. Splitting the catalog: 12.6 KB less at the start of the lifting page. Declaring `sideEffects: false` for all but the files that work on
load: 2.3 KB less there, 5.5 KB more at the start of the ride page, so it is left out. Declared for every file it "saved" 16 KB by dropping how the figure looks
(`src/strength/look.js` sets it on load), and the build said nothing.
Taking the barrels out and moving what only tools and tests use (joint ranges, the sources of the teaching, all technique sheets at once) to tools/: 14 KB less at the start of
the lifting page, 17 on the list of apps, and 170 to 190 KB less of what each page fetches behind his back after a release, of about a megabyte. One dynamic import,
`./technique-sheets/${ex}.js`, had taken the folder's `index.js` along, and with it every sheet and source, for every page.
The last 29 releases, checked one after the other: 28 pass, and the one that would have stopped had brought eight barrels.

## Options weighed
- knip: finds unused files and exports too, but has to be told about pages, workers and names put together at run time, which the bundler knows already.
- Leave the gallery and only split the catalog: the phone downloads less, and we go on testing 20 pieces that nobody sees.
- One file a part, nothing shared: the four gauges are one drawing with four descriptions.

## What it costs
No page shows all parts side by side. It comes back when it can show real ones.
