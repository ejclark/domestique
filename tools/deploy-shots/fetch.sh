#!/usr/bin/env bash
# Fetch one deploy's before/after folder (written by
# .github/workflows/deploy-shots.yml to deploy/<sha>/ on the `pixel-shots`
# branch) through api.github.com only, for the deploy report.
#
#   tools/deploy-shots/fetch.sh <short-sha|latest|control> [dest-root]
#   (control: the last noise check, same commit both sides; must hold only NOTE.md and meta.json)
#
# Writes <dest-root>/<short-sha>/ (default root /mnt/project-files/deploy-shots)
# and prints NOTE.md and each file's path. Needs gh (signed in).
set -euo pipefail
want="${1:-latest}"
root="${2:-/mnt/project-files/deploy-shots}"
repo="${PIXEL_REPO:-ejclark/domestique}"
raw() { gh api "repos/$repo/contents/$1?ref=pixel-shots" -H 'Accept: application/vnd.github.raw'; }
if [ "$want" = latest ]; then
  want=$(raw deploy/index.json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s)[0]?.sha??""))')
  [ -n "$want" ] || { echo "no deploy folders published yet" >&2; exit 1; }
fi
if [ "$want" = control ]; then dir=control; else
  want="${want:0:7}"
  [[ "$want" =~ ^[0-9a-f]{7}$ ]] || { echo "not a short sha: $want" >&2; exit 1; }
  dir="deploy/$want"
fi
names=$(gh api "repos/$repo/contents/$dir?ref=pixel-shots" --jq '.[].name' 2>/dev/null) || {
  echo "no folder for $want yet (the deploy-shots workflow runs after test-and-deploy; see its runs)" >&2; exit 1; }
dest="$root/$want"
mkdir -p "$dest"
for f in $names; do
  case "$f" in *[!A-Za-z0-9._-]*|.*) echo "skip odd name: $f" >&2; continue ;; esac
  raw "$dir/$f" > "$dest/$f"
done
cat "$dest/NOTE.md"
echo
for f in $names; do echo "$dest/$f"; done
