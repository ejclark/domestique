# 0003 No personal data in the public repo

- Status: accepted
- Date: 2026-12-19

## Context
The repo is public and read by every agent session. Work needs real
context: the owner's account, task briefs, blind-rider answers, held-out
tests whose keys must stay unseen by builders.

## Decision
Nothing personal is committed: no keys, account or athlete IDs, health or
training numbers from the real account (heart rate, HRV, sleep, weight,
FTP), real ride files, or names beyond what the code needs. Task briefs,
rider answers, held-out task banks and anything drawn from real data live
in the project folder outside the repo (`/mnt/project-files/domestique/`).
Tools that measure take a path (`--bank <path>`) so outside banks use the
same code.

## Options weighed
- Private repo: loses free Pages hosting and public CI minutes; still copies data into every clone.
- Redact on review: misses slip through and can't be unpublished.

## Consequences
Docs say "the owner", not a name; older first-name mentions are cleanup,
not precedent. Held-out keys stay unseen by builders because they never
enter the repo. A session without the project folder can still build and
test, but can't score held-out rounds.
