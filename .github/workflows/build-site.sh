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
mkdir -p "$OUT"
OUT=$(cd "$OUT" && pwd) # absolute: the copy below runs from inside $SRC
(cd "$SRC" && cp -r index.html *.css manifest.webmanifest sw.js icons src "$OUT"/)
for f in layouts.html parts.html pulse.html pulse.js strength.html today.html dinner.html ride.html apps.html devices.html hear.html metrics; do
  if [ -e "$SRC/$f" ]; then cp -r "$SRC/$f" "$OUT"/; fi
done
# The ride page moved from the base address to ride.html, and the list from apps.html to the base (ADR 0057): both
# addresses are bookmarked, so they answer in every build, a rollback to an older commit too.
[ -e "$OUT/ride.html" ] || cp "$OUT/index.html" "$OUT/ride.html"
[ -e "$OUT/apps.html" ] || cp "$OUT/index.html" "$OUT/apps.html"
# Mock mode (?mock=icu, src/mock.js) reads the sanitized intervals.icu fixtures.
if [ -d "$SRC/test/fixtures/icu" ]; then mkdir -p "$OUT/test/fixtures" && cp -r "$SRC/test/fixtures/icu" "$OUT/test/fixtures/"; fi
# The hearing test's 60 MB (ADR 0119) come from their makers while a real deploy is built, never into the repository and never in a test's build.
if [ -n "${HEAR_FILES:-}" ] && [ -f "$SRC/tools/hear/fetch.mjs" ]; then node "$SRC/tools/hear/fetch.mjs" "$OUT/voice"; fi
# Stamp the commit onto every style sheet, script and module import, so
# no browser ever mixes files from two builds (Pages lets browsers keep
# files for ten minutes, and a module from the last build can lack an
# export the new one needs).
PAGES=$(ls "$OUT"/*.html)
sed -i -E "s#href=\"([a-z0-9-]+\.css)\"#href=\"\1?v=$V\"#g; s#src=\"(src/[a-z0-9-]+\.js)\"#src=\"\1?v=$V\"#g" $PAGES
sed -i -E "s#(from '\./[a-z0-9-]+\.js)'#\1?v=$V'#g" "$OUT"/src/*.js
# Notes for ourselves stay home, and a script has one address (docs/adr/0123). An older commit is built the same way.
node "$(dirname "${BASH_SOURCE[0]}")/../../tools/weight/slim.mjs" "$OUT" "$V"
# carries: the oldest form of a ride under way this version can go on with (src/form.js, ADR 0066); a commit from before says 1.
CARRIES=$(sed -nE 's/^export const CARRIES_FROM = ([0-9]+);.*/\1/p' "$OUT/src/form.js" 2>/dev/null || true)
echo "{\"version\":\"$V $(date -u +%Y-%m-%dT%H:%MZ)\",\"carries\":${CARRIES:-1}}" > "$OUT"/version.json
test -s "$OUT/index.html" && test -s "$OUT/src/app.js" # never hand Pages an empty site
