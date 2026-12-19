#!/usr/bin/env bash
# Publish a folder to the orphan branch `pixel-shots` without wiping what
# other workflows keep there, so pixel-eval and deploy-shots coexist.
#
#   publish.sh <src-dir> deploy <short-sha> <message>   # deploy-shots: replace deploy/<sha>, update deploy/index.json, keep 20
#   publish.sh <src-dir> root - <message>               # pixel-eval: replace everything but deploy/ and control/
#   publish.sh <src-dir> control <short-sha> <message>  # deploy-shots noise check: replace control/ (one, latest)
#
# Fetches the branch tip, changes only its own part, commits and pushes
# (never forced, so a concurrent publish is never lost); on a rejected push
# it starts again from the new tip, up to 5 times. Needs GH_TOKEN and
# GITHUB_REPOSITORY (set in Actions); deploy mode needs node.
set -euo pipefail
src="$(cd "$1" && pwd)"; mode="$2"; sha="$3"; msg="$4"
here="$(cd "$(dirname "$0")" && pwd)"
branch=pixel-shots
url="https://github.com/$GITHUB_REPOSITORY.git"
auth="AUTHORIZATION: basic $(printf 'x-access-token:%s' "$GH_TOKEN" | base64 -w0)"
valid() { [[ "$1" =~ ^[0-9a-f]{7,40}$ ]]; }
if [ "$mode" != root ] && ! valid "$sha"; then echo "bad sha: $sha" >&2; exit 1; fi
work="$(mktemp -d)"
for try in 1 2 3 4 5; do
  rm -rf "$work/b"; mkdir "$work/b"; cd "$work/b"
  git init -q -b "$branch"
  if git -c http.extraheader="$auth" fetch -q --depth 1 "$url" "refs/heads/$branch" 2>/dev/null; then
    git checkout -q FETCH_HEAD
    git switch -q -C "$branch"
  fi
  if [ "$mode" = deploy ]; then
    rm -rf "deploy/$sha"; mkdir -p "deploy/$sha"; cp -a "$src"/. "deploy/$sha/"
    for old in $(node "$here/run.mjs" index deploy/index.json "$sha" "${GITHUB_RUN_ID:-}"); do
      valid "$old" && rm -rf "deploy/$old"
    done
  elif [ "$mode" = control ]; then
    rm -rf control; mkdir control; cp -a "$src"/. control/
  else
    find . -mindepth 1 -maxdepth 1 ! -name .git ! -name deploy ! -name control -exec rm -rf {} +
    cp -a "$src"/. .
  fi
  git add -A
  if git diff --cached --quiet; then echo "nothing new to publish"; exit 0; fi
  git -c user.name='github-actions[bot]' -c user.email='41898475+github-actions[bot]@users.noreply.github.com' commit -qm "$msg"
  if git -c http.extraheader="$auth" push -q "$url" "HEAD:refs/heads/$branch"; then echo "published to $branch (try $try)"; exit 0; fi
  echo "push rejected (try $try); starting again from the new tip" >&2
  sleep $((try * 3))
done
echo "could not publish after 5 tries" >&2
exit 1
