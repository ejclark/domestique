# 0129 A page is walked where changes meet, and each reading is a file of its own

- Status: proposed (a draft pull request)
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

## Consequences
- Easier: a finished change waits for nobody whose change it can't meet. Replayed on that night's 90 clashes, 41 are gone and 11 are the wanted kind.
- Harder: whether a page may ship needs a browser now, about a minute beside longer jobs. `gate.mjs` by itself only says which pages have no reading of their own.
- An odd walk is asked twice. A page that never walks twice alike would hold a release: then the comparison in `critic.mjs` is what to mend.
- The index of decisions (`docs/adr/README.md`) is the last shared list: 15 of the 90.
