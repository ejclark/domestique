#!/bin/sh
# Mutation check for the coaching core: each module against every test file that imports it.
cd "$(dirname "$0")/../.."
for m in summary zones zone-bars records laps history coach trace story metrics ride-state plan difficulty director facts zone-style spotlight sources; do
  tests=$(grep -l "src/$m.js" test/*.test.js | tr '\n' ' ')
  [ -n "$tests" ] && node tools/mutate/run.mjs "src/$m.js" $tests
done
