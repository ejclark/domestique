#!/bin/bash
# The newest gym and body joined on this machine only, for a live scene (live.mjs --root): live-merge.sh <folder> <branch> <branch>...
# Nothing is committed to a branch or pushed. A clash stops it with the files named, so somebody looks before a picture is shown.
set -euo pipefail
to=$1; shift
git worktree prune
[ ! -e "$to" ] || git worktree remove --force "$to"
git fetch -q origin "$@"
git worktree add -q --detach "$to" "$(git rev-parse "$(git ls-remote origin "refs/heads/$1" | cut -f1)")"
for b in "${@:2}"; do git -C "$to" merge -q --no-edit "$(git ls-remote origin "refs/heads/$b" | cut -f1)" >/dev/null || { echo "clash with $b:"; git -C "$to" diff --name-only --diff-filter=U; exit 1; }; done
for b in "$@"; do git log -1 --format="$b %h %s" "$(git ls-remote origin "refs/heads/$b" | cut -f1)"; done
