#!/usr/bin/env bash
# Pixel riders, step 3: fetch the latest pixel-eval shots from the orphan
# branch `pixel-shots` (written by .github/workflows/pixel-eval.yml) through
# api.github.com only, for sessions whose network can't reach the artifact
# blob host. Then rewrite the rider prompts so they name the local images.
#
#   tools/pixel-eval/fetch.sh [dest]   # default /mnt/project-files/domestique/pixel
#
# Writes <dest>/manifest.json, <dest>/<task>-<theme>.png and <dest>/prompts/.
# Needs gh (signed in) and node.
set -euo pipefail
dest="${1:-/mnt/project-files/domestique/pixel}"
repo="${PIXEL_REPO:-ejclark/domestique}"
here="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$dest"
get() { gh api "repos/$repo/contents/$1?ref=pixel-shots" -H 'Accept: application/vnd.github.raw' > "$2"; }
get manifest.json "$dest/manifest.json"
files=$(node -e 'for (const t of JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).tasks) console.log(t.file)' "$dest/manifest.json")
n=0
for f in $files; do
  case "$f" in *[!A-Za-z0-9._-]*|.*) echo "skip odd name: $f" >&2; continue ;; esac
  get "$f" "$dest/$f"
  n=$((n + 1))
done
node "$here/prompts.mjs" --manifest "$dest/manifest.json" --images "$dest" --out "$dest/prompts" --batch 5
echo "Fetched $n shots from $repo@pixel-shots into $dest"
