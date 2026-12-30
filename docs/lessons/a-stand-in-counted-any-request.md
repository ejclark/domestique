# A test waited for "a request", and any request would do (Dec 30, a ride on two devices)

The test slowed the network down and waited until the page asked for something. When the switch joined a copying round that had already asked, nothing came until the page looked for a new version of itself, 175 s later. The test then went on and passed, so it only showed when the release check ran out of time: one run in seven was four times as slow, and nobody was told.

Rule: a stand-in counts only the request it is there for, and every wait inside a page has an end that says what never came. A run that passes but took one very long wait says so (`waited`, tools/e2e/run.mjs).
