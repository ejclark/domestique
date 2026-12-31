# 0129 A page is walked where changes meet, and each reading is a file of its own

- Status: accepted
- Date: 2026-12-30
- Structural: test method, workflow (`reading` in `deploy.yml`, `tools/critic/same.mjs`, `metrics/critic/rows/`)
- Changes: 0083 (which version of a page counts as looked at), 0110 (who says that a draft owes a reading). Extends: 0125, 0126

## Context
In one night 150 joins of main into a finished branch were counted the way GitHub joins: 90 clashed, 53 of them in `metrics/critic.jsonl`. Every
change to the lifting page wrote a line at its end, most often a free one that said "nothing anyone can see has changed", because a receipt fits
one exact version of the files. So each merge sent every other finished change back for a join, a walk and ten minutes of tests, some of them
ten times. Two branches also took the same number: 24 numbers stood for two readings, and one hid the other's.

## Decision
- **A reading, and an answer, is a file each**, `metrics/critic/rows/`, named after the page's fingerprint. The old list stays and is only read.
- **"Nothing visible changed" is no longer written down. The release check finds it out**, in a job of its own with a browser, for a page without a
  reading: it walks the page as it stands, joined with main, and asks what the tool always asked, by the same code. The same as a page that was read: it stands
  on that reading, its open points included. Not the same, thrown, or not finished: owed. A draft is held (0110), a ready pull request is red, and on main nothing goes live.
- **Two changes that both alter what is seen still clash, on purpose.** A reading writes its name into `metrics/critic/newest/<page>.txt`, one line both
  have to write. So the second of them meets the first before it merges, and the one paid reading of the joined page happens there and not on a blocked main.
- **The push tool** lets a ready pull request go up unread only where main alone changed the page.

## Options weighed
- Files of their own and nothing else: changes would join without a clash, and main would hold a page nobody looked at.
- GitHub's merge queue: only for a repository that an organization owns (0048); moving there changes the app's address, and what a browser keeps belongs to the old one.
- Repeat only the tests that the other merge touched: saves part of a round, this saves the round.

## Tried on GitHub
A page with one word of comment more, never read: cleared by itself, a job of 37 s. Two planted changes, each walked by itself and then together: the joined page was like neither, and owed.

## Consequences
- Easier: a finished change waits for nobody whose change it can't meet. Replayed on that night's 90 clashes: 41 are gone; of the 49 left 23 are in files both really changed, 15 in the index of decisions, 11 the wanted kind; with no more rows in that index its 15 go too.
- Harder: whether a page may ship needs a browser now, half a minute to three, beside longer jobs. `gate.mjs` by itself only says which pages have no reading of their own.
- No two walks fall quite alike. On 45 pairs of walks of one lifting version a third differed, and on the ride most did: a check that asked once would hold a good
  release. So up to three walks of the lifting page and five of the ride are held together (`alikeIn`): what is in all of them counts. Then the lifting page passed in two walks 98 times of 100,
  the ride in five 6 times of 6, and all 1,101 pairs of lifting versions that differed walk by walk still did. The ride's walk sometimes misses a whole screen: that is the walk's to mend.
- A page that threw in any walk is broken, however well the next one went. Pictures, talk and spoken lines have to be right within one walk; what only some walks
  showed is named in the check's notices. So a fault that comes and goes on screen can still pass: it is told, not stopped.
- The index of decisions was the last shared list. A new record has no row in it: `npm run info` reads its title and status from the file.
