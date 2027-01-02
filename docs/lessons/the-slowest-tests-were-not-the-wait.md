# The slowest tests were a third of all test time and a second of the release (Jan 2, tools)

Fifteen tests took 870 of 2,734 s, so they looked like the thing to cut. Held against 22 real releases, a release with tests that take no time at all would have ended one second sooner: the browser walks run beside them and end last. And what made the tests slow was hardly what they check: a page script whose types were taken out again at every load, 170 MB of films copied for a server that reads none, one man put in place again for every camera, a pair of keys made again for every made-up home.

Rule: before making a part faster, take it out of the last twenty runs on paper and read what is left; then profile the whole run by function (`NODE_OPTIONS="--cpu-prof --cpu-prof-dir=<folder>"`), because the waste sits under many tests and not in the slow one's name.
