#!/usr/bin/env bash
# One-step rollback: put an earlier green build back live.
#   tools/rollback.sh            # the newest green build before what's live now
#   tools/rollback.sh <sha>      # that commit
#   tools/rollback.sh --list     # recent green builds to choose from
# Runs test-and-deploy on main with sha=<commit>: it builds that commit with
# today's build script, deploys it and smoke-checks it (no tests; it was
# green when it shipped). Main's history is never touched; the next push to
# main ships as usual. Needs gh, signed in with actions: write.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ "${1:-}" = "--list" ]; then exec node tools/rollback/last-green.mjs --list 10; fi
live=$(curl -fsS "https://ejclark.github.io/domestique/version.json?t=$(date +%s)" | sed -E 's/.*"version":"([0-9a-f]+).*/\1/')
sha=${1:-$(node tools/rollback/last-green.mjs --exclude "$live")}
echo "Live now: $live. Rolling back to: $sha"
gh workflow run deploy.yml --repo ejclark/domestique --ref main -f sha="$sha"
echo "Started. Watch: gh run list --repo ejclark/domestique --workflow deploy.yml --limit 1"
