# 0123 Nothing goes out bigger than it has to be

- Status: accepted
- Date: 2026-12-30

## Context
On Dec 29 the film man went live with a shape of 1.5 MB for a phone that fits in 0.7 with every number kept. The performance lens woke for a list
of files written before he existed. The one size limit about him did stop the release, and was raised from 800 to 2700 KB to let him through.
Eric: "How isn't this type of basic jr dev caliber oversight not being caught?"

Read off the live site that night: GitHub Pages sends gzip, never brotli, and nothing for pictures and films; a third of every script was our
own notes; up to eleven scripts a page were fetched, and run, twice, because folders below `src/` asked for them without the build's stamp.

## Decision
- **Every sent file is packed again in the release check** (`tools/weight/check.mjs`, run by `test/ship/weight.test.js` on the folder a release
  builds). `rules.mjs` has one rule a kind: scripts, styles and data without notes; pictures with better rows, own tables, no hidden notes; films
  without sound tracks and empty room; shapes walked triangle by triangle, each point guessed from the ones beside it. More than 5% and 8 KB
  to win in a file, or 24 KB in all files of a kind, stops the release, with the file and the command that fixes it.
- **A kind of file with no rule stops the release too**, and so do numbers (`.bin`, 40 KB and up) that no rule can open.
- **A size limit is raised with the answer beside it**: `check.mjs --raise <name>` writes `limits.json`, and refuses while the files could be packed better.
- **Waste we know of and can't take out yet** stands in `limits.json` by the file's very bytes, with why, 130 KB in all at the most: a changed or new file is never covered.
- **The build slims** (`slim.mjs`, called by `build-site.sh`), so we go on writing notes. It changes ADR 0008's "served as written" by this much: notes go out
  of scripts, styles and pages. No names are shortened and no files joined. Each script is read back and has to have the same tokens; its lines
  stay where they were, so an error on his phone names our own line. One that can't be read goes out as it was, and the check stops it.
- **One address a script**: the stamp goes on every import of a file in `src/`, from any folder.
- **The performance lens** no longer wakes for pictures, fonts and the build, which the check does better, and does wake for the 3D lifter and the workout
  screen: it is there for how fast things run, which the check can't see.

## Options weighed
- size-limit, bundlesize, Lighthouse budgets: each compares with a number a person sets, which is the way this one got through, and none opens a shape.
- meshoptimizer or Draco for the shape rule: their way of walking a shape, written in 30 lines; the packages would be the first ones the release installs.
- esbuild for the scripts: some 10% more off, but shortened names in every error he sends, and an install in every release.
- acorn is the one thing taken in (`tools/weight/vendor/`): the copy Node itself carries. Taking notes out of JavaScript without a real reader is how sites break.

## What it can't see
Whether a picture is larger than it is shown or could lose a little unseen; whether a film or WebP could be coded better; hair and other loose lines in a shape;
code that is never run; a file fetched too early or not needed at all; and that after each release a phone fetches every file again, changed or not.
