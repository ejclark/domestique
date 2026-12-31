# 0131 A release is bundled, and a phone fetches only what changed

- Status: accepted
- Date: 2026-12-30
- Replaces: 0008's "served as written", for what goes live

## Context
The lifting page asked for 360 scripts and sheets, each one written as we write it. GitHub Pages gives every file a new tag in every release, so after each one a phone
fetched all of it again: 1.1 MB of code and 1.9 MB of 3D files on the lifting page, for a change of one line. Eric, Dec 29: "A bundle to optimize performance is a hard
requirement"; "The build should hash each chunk so you only load what changes".

## Decision
- **The source stays plain files**: no build here, on the laptop or in the tests. `build-site.sh` bundles what it hands to Pages, `tools/bundle/bundle.mjs`, with Rspack.
- **Pieces named by what is in them.** One entry a script a page names, one runtime a page. Shared code is cut in pieces of up to 70 KB of source; no piece names another, only the
  page's runtime and entries know the names, so a change renames its own piece and those. All a page starts with is in its html (`modulepreload`): one round trip, not eight.
- **sw.js holds a page to its own version's list** (`files.json`: a hash a file) and keeps files by hash. Never half old, half new; a damaged copy is fetched again; no signal opens
  the page as it last was. An update in mid-ride is offered once every piece is on the phone, those it may ask for later included.
- **The last three days' pieces stay on the site** (`tools/weight/keep.mjs`), so a page opened before a release can still get its lifter or a lesson after it.
- **Rspack 2.3.7, exactly**, with a lockfile, installed by `npm ci --ignore-scripts` outside the repository, once a machine. The app itself still has no dependency.
- **An error from his phone** names a bundled place: `node tools/bundle/where.mjs <commit> b/c-1a2b3c4d5e.js:1:523` says which line of ours. Maps are never published.
- **A way back stays one step** (`tools/rollback.sh`). A commit from before the bundler is built the way it was built then, so the way back never goes through what may be at fault.
  Tried from the bundle to the live version in the middle of a workout (`tools/e2e/from-live.mjs --back`).

## The numbers
Scripts only, squeezed, the last 13 real releases (Dec 29). "Again": what a phone fetches after a release, the middle one and the average.

| | As written | Notes out by hand (0130) | esbuild 0.28.2 | Rspack 2.3.7 |
|---|---|---|---|---|
| Lifting page, start | 1061 KB, 360 files | 690 KB, 360 | 430 KB, 38 | 409 KB, 70 |
| Lifting page, again | everything | 42 KB | 226, 233 KB | 81, 91 KB |
| Ride page, start | 694 KB, 240 files | 445 KB, 240 | 254 KB, 50 | 269 KB, 52 |
| Ride page, again | everything | 12 KB | 0, 72 KB | 12, 47 KB |
| Today, start | 640 KB, 236 files | 392 KB, 236 | 256 KB, 41 | 172 KB, 50 |
| Today, again | everything | 12 KB | 56, 80 KB | 14, 23 KB |
| The bundling itself | none | none | 0.7 s | 1.3 s |

On a pretend phone (GitHub's machine, four times slower, a line of 9 Mbit/s), everything the lifting page fetches, until the 3D lifter's shape is in:

| | As written | Notes out by hand | esbuild | Rspack |
|---|---|---|---|---|
| First visit | 5443 KB, 9.8 s | 3602 KB, 4.3 s | 3372 KB, 4.0 s | 3359 KB, 3.8 s |
| After a release that changed two lines | 4010 KB, 6.6 s | 2579 KB, 2.8 s | 201 KB, 1.8 s | 65 KB, 1.6 s |

By hand wins on code after a release and loses every first visit, and its 360 files wait for each other in eight layers.

A day and thirty releases later (Dec 31) the lifting page starts with 482 KB in 77 files, and the last 13 releases would have cost 62 KB of it again (the middle one; 76 on average).

## Options weighed
- esbuild: faster and simpler, but cuts only where pages differ, and each piece names the ones it needs, so one change renames all that lead to it.
- Rollup and Vite: the same control over pieces as Rspack, slower; not built. The next to try if Rspack ever stops being kept up.
- One bundle a page: the smallest start, and all of it again after every release.
- Smaller pieces (20 KB): half as much again after a release, 140 files.

## What it costs
A package in the release, and a bundler that must understand how we find files at run time. What it can't see is rewritten first (`places`), and a
warning from the bundler stops the build: one that nobody read had left the hearing test without its reader. The gate walks the source; after a change to the bundling, or before a
release that worries you, walk what goes out: `node tools/look/ask.mjs run tools/e2e/as-released.mjs --part 1/3`, and 2/3, 3/3. Styles are one file a page: a change in one sheet fetches that page's again, 20 to 60 KB.
