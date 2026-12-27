# 0113 Checks sit on a bench before they go

- Status: accepted, an experiment for lifting only; look again Jan 24
- Date: 2026-12-27

## Context
An audit asked what each check on the lifting app had caught. Builders walked the expert checklists on their own lifting changes 16 times
and passed all 16. Of 17 changes builders had passed across the app, a fresh reader asked for changes on 13 (often with another checklist).
Judges built to guess the owner's taste tied with or lost to the clip judge we had. And on the lifting page 52 of 83 answers to the critics
were for a point already answered: our own tool copied the old answer along. One of those was "the screen doesn't name the lift"; the owner
then met it in a workout. On paper 30 past misses lost nothing without these checks, but 30 known misses can't show what nobody noticed.

## Decision
- **Benched, not deleted**, for changes that touch lifting and nothing else: builders' own checklist walks, and the taste judges. One list,
  `metrics/bench.jsonl`, with state, reason and last sign of life; `node tools/loop/bench.mjs` prints it. Kept whole, nothing runs at rest.
- **Back by evidence.** A new miss logged with `signal.mjs --miss` prints one question: would anything on the bench have caught this? It is
  tried on the version that had the fault. A yes puts the check back in use at once.
- **One lifting change in ten** gets the benched checks anyway. Code picks it from the change's first commit, so nobody chooses.
- **Ten misses without a catch**: the owner is asked whether to retire it. Nothing retires by itself.
- **Never benched**: what guards saved data, sign-in, private details, pain or safety. There a fresh reader looks, whatever the bench holds
  and whatever else the change touches, by file name and by the lines put in or taken out. The close-out says when one is still owed. New
  decision records and new pages already get one. Pain and safety changes keep the builder's walk as well.
- **A repeated complaint** on the lifting page is fixed or becomes one question for the owner. An answer in words, or a question he
  hasn't answered, is good for the release it was given for; his decision holds. While nothing on the page changes, the old reading stands.
- The ride page and shared files keep every check. A skill nobody needs yet costs nothing until it is opened, so it isn't benched.

## Options weighed
- Delete them: a small sample, known misses only; rejected by the owner.
- Run them in the background on every change: the full cost for a result nobody waits for; one in ten costs a tenth.
- A model that decides when to wake a check: costs tokens at rest, and it would be one more judge to judge.

## Consequences
- Cheaper: many lifting changes need no walk. Dearer: a fresh reader, about 190k tokens (four on record), and most past lifting changes
  would have needed one. If that finds little, the guards are what to look at next.
- An independent reader found ten faults in the first version of this, four of them ways a guarded change got no fresh reader.
- What it can't see: a gap nobody meets and nobody writes down, beyond what one change in ten happens to show. A check comes back only for
  a miss somebody logs, and only as well as it is tried.
- A complaint said in quite different words counts as new. On the ledger so far at least three did.
- The guarded files are a list of names and the lines a list of words: a new file that saves or warns in new words slips through.
