#!/usr/bin/env bash
# Build the static site folder that GitHub Pages serves.
#   build-site.sh <source dir> <out dir> <full sha>
# Used by deploy.yml for the pushed commit, for a rollback to an older
# commit, and for the auto-revert, so every build is stamped the same way.
# Optional files (added later in the repo's life) are copied when present,
# so an old commit still builds.
set -euo pipefail
SRC=${1:?source dir}
OUT=${2:?out dir}
SHA=${3:?sha}
V=${SHA::7}
# A way back builds a commit the way it was built then, with its own tools: one that goes through the thing that may be at fault is none.
OWN="$SRC/.github/workflows/build-site.sh"
if [ -f "$OWN" ] && [ ! "$OWN" -ef "${BASH_SOURCE[0]}" ] && grep -q 'apps.html' "$OWN"; then exec bash "$OWN" "$@"; fi
mkdir -p "$OUT"
OUT=$(cd "$OUT" && pwd) # absolute: the copy below runs from inside $SRC
(cd "$SRC" && cp -r index.html *.css manifest.webmanifest sw.ts icons src "$OUT"/)
for f in layouts.html pulse.html pulse.ts strength.html today.html dinner.html ride.html apps.html devices.html hear.html hear-worker.ts two-mics.html how-said.html how-said-talk.html two-mics-sw.ts two-mics-worker.ts two-mics-reader.ts metrics; do
  if [ -e "$SRC/$f" ]; then cp -r "$SRC/$f" "$OUT"/; fi
done
# The ride page moved from the base address to ride.html, and the list from apps.html to the base (ADR 0057): both
# addresses are bookmarked, so they answer in every build, a rollback to an older commit too.
[ -e "$OUT/ride.html" ] || cp "$OUT/index.html" "$OUT/ride.html"
[ -e "$OUT/apps.html" ] || cp "$OUT/index.html" "$OUT/apps.html"
# The disk has TypeScript, the browser sees JavaScript (docs/adr/0153). From here on the site has only the names that its pages ask for.
node "$(dirname "${BASH_SOURCE[0]}")/../../tools/ts/js.mts" "$OUT"
# Mock mode (?mock=icu, src/mock.ts) reads the sanitized intervals.icu fixtures.
if [ -d "$SRC/test/fixtures/icu" ]; then mkdir -p "$OUT/test/fixtures" && cp -r "$SRC/test/fixtures/icu" "$OUT/test/fixtures/"; fi
# The hearing test's 60 MB (ADR 0119) come from their makers while a real deploy is built, never into the repository and never in a test's build.
if [ -n "${HEAR_FILES:-}" ] && [ -f "$SRC/tools/hear/fetch.mts" ]; then node "$SRC/tools/hear/fetch.mts" "$OUT/voice"; fi
# Its worker stands outside the bundle (docs/adr/0158), so what it shares with the page stands beside it.
if [ -e "$OUT/hear-worker.js" ]; then cp "$OUT/src/hear.js" "$OUT/hear-parts.js" && sed -i "s#\./src/hear\.js#./hear-parts.js#" "$OUT/hear-worker.js"; fi
# The engine of the test with two microphones (ADR 0140) starts workers of its own, so its files stand under the address its helper looks after.
if [ -d "$OUT/voice/moonshine" ]; then mkdir -p "$OUT/two-mics" && mv "$OUT/voice/moonshine" "$OUT/two-mics/voice"; fi
# Stamp the commit onto the style sheets and scripts that a page names: it says which version a page is (src/update-note.ts, sw.ts). The scripts
# themselves carry no stamp, or every one of them would be a new file in every release; files.json below keeps two builds apart (docs/adr/0131).
PAGES=$(ls "$OUT"/*.html)
sed -i -E "s#href=\"([a-z0-9-]+\.css)\"#href=\"\1?v=$V\"#g; s#src=\"(src/[a-z0-9-]+\.js)\"#src=\"\1?v=$V\"#g" $PAGES
# Notes for ourselves stay home (docs/adr/0130). An older commit is built the same way.
node "$(dirname "${BASH_SOURCE[0]}")/../../tools/weight/slim.mts" "$OUT"
# One bundle a page, with hashed names (docs/adr/0131). One that can't be bundled stops the release, and the live site stays as it is. Only a way back (WAY_BACK, deploy.yml) goes out unbundled then: one that fails is none.
CARRIES=$(sed -nE 's/^export const CARRIES_FROM = ([0-9]+);.*/\1/p' "$OUT/src/form.js" 2>/dev/null || true)
node "$(dirname "${BASH_SOURCE[0]}")/../../tools/bundle/bundle.mts" "$OUT" "$V" || { echo "::warning::build-site: NOT bundled" >&2; [ -n "${WAY_BACK:-}" ]; }
# carries (read above, before the scripts were bundled): the oldest form of a ride under way this version can go on with (src/form.ts, ADR 0066); a commit from before says 1.
echo "{\"version\":\"$V $(date -u +%Y-%m-%dT%H:%MZ)\",\"carries\":${CARRIES:-1}}" > "$OUT"/version.json
test -s "$OUT/index.html" && { test -s "$OUT/src/app.js" || ls "$OUT"/b/run-*.js > /dev/null; } # never hand Pages an empty site
node "$(dirname "${BASH_SOURCE[0]}")/../../tools/weight/list.mts" "$OUT" "$V" # last: it is about the files as they are now
