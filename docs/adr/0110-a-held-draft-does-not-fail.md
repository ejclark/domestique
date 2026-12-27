# 0110 A held draft does not fail, and its green can't be used

- Status: accepted
- Date: 2026-12-27

## Context
GitHub mails the owner every failed run. In one night (10 PM to 3 AM) 95 test runs of pull requests failed, all of them drafts; 56 of those
had passed everything and only owed the critics' reading, which is due before a release (ADR 0083, 0103). Beside them 83 runs of the browser
workflow failed, each one a job asking a question and being told "no". A mail that nearly always means nothing gets read by nobody.

## Decision
- **A draft that only owes a reading passes, and its last check isn't called `test`** but "held, a reading is owed". The rule on main asks
  for `test`: a commit without it can't be merged. So the green of a held draft is no use to a merge, whoever marks it ready and however.
- **One list decides both.** `gate.mjs --owed` names the pages, for a draft only. The tests let by the missing reading of those pages and
  nothing else; the check's name goes by the same words. Empty, lost or crashed: the tests are as strict as before, or the job fails.
- **Marking it ready runs the whole gate again** (`ready_for_review`), with nothing let by: `test` comes back red while a reading is owed.
- **A draft that is really broken is red, as `test`**, reading or not. A page no critic knows, a stop nobody answered, an unwalked section: also red.
- **A look that says "no" is an answer, not a broken run.** The job that asked gets the code and ask.mjs ends with 1 on it. The run is red
  only when nobody got an answer: the tool isn't there, or was cut off.

## Options weighed
- A green `test` on the draft, run again when it is marked ready: between the two the old green stands, and a merge may use it; rejected.
- Skip the check on a held draft: GitHub counts a skipped check as passed; rejected.
- A status of "pending" set by hand: needs a right to write, in a job that runs the draft's code; rejected.
- Mute the mails: the real ones go too; rejected.

## Consequences
- Easier: a red mail on a draft is a test or a browser check that failed.
- Harder: a tool that waits for a check called `test` has to know a held draft has none.
- A run started again from before the draft was marked ready still counts as the draft's: held, never `test`.
