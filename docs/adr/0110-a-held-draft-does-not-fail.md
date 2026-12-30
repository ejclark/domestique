# 0110 A held draft does not fail, and its green can't be used

- Status: accepted
- Date: 2026-12-27

## Context
GitHub mails the owner every failed run. In one night (10 PM to 3 AM) 95 test runs of pull requests failed, all of them drafts; 56 of those
had passed everything and only owed the critics' reading, which is due before a release (ADR 0083, 0103). Beside them 83 runs of the browser
workflow failed, each one a job asking a question and being told "no". A mail that nearly always means nothing gets read by nobody.

## Decision
- **A draft that only owes a reading passes, and its last check isn't called `test`** but "held, something is owed" (from ADR 0124 also a word about a draft that goes live inside it). The rule on main asks
  for `test`: a commit without it can't be merged. So the green of a held draft is no use to a merge, whoever marks it ready and however.
- **One list decides both.** `gate.mjs --owed` names the pages, for a draft only. The tests let by the missing reading of those pages and
  nothing else; a draft's check says "owed" unless that list came back empty. A word lost on the way means held; a crash fails the job.
- **Marking it ready runs the whole gate again** (`ready_for_review`), with nothing let by: `test` comes back red while a reading is owed.
- **Ready and really broken is red, as `test`**, reading or not (until Dec 30 a draft too, see below). A new page no critic knows, or a stop nobody answered on a page that was read: also red.
- **A look that says "no" is an answer, not a broken run.** The job that asked gets the code and ask.mjs ends with 1 on it. The run is red
  only when nobody got an answer: the tool isn't there, or was cut off. A tool that crashed by itself is one more "no": its job reads why.

## Options weighed
- A green `test` on the draft, run again when it is marked ready: between the two the old green stands, and a merge may use it; rejected.
- Skip the check on a held draft: GitHub counts a skipped check as passed; rejected.
- A status of "pending" set by hand: needs a right to write, in a job that runs the draft's code; rejected.
- Mute the mails: the real ones go too; rejected.

## Consequences
- Easier: a red mail is a pull request that was marked ready, or main (since Dec 30).
- Harder: a tool that waits for a check called `test` has to know a held draft has none.
- A run started again from before the draft was marked ready still counts as the draft's: held, never `test`.
- Known and older than this: a green `test` from before main moved stays on its commit, since the rule isn't "up to date". Marking ready
  runs it afresh; main's own run is strict too, so an unread page would stop there and not go live.
- Tried on GitHub (pull request 157): a draft owing a reading with a broken browser part was red as `test`; its rerun ended held, and GitHub
  called it blocked; marked ready it stayed blocked while the gate ran again, and that came back red for the missing reading.

## Update, 2026-12-30: a draft never fails the run
On the night of Dec 29 (9 PM to 12:12 AM) 46 runs of pull requests failed again, none on main. 5 owed only a word or a reading and had been
marked ready too early; 11 were cut off because the test's own browser hung (mended in 23aac13c); 30 were work in progress, pushed
to see what fails. Each mailed the owner, who can do nothing with it: the job that pushed is the one that reads it.
- **On a draft every job may fail without failing the run** (`continue-on-error`, for a draft alone). Each failed part stays red on the
  pull request, by name, with its log. The run passes, so no mail.
- **A draft's last check is "held, still a draft" (or "held, something is owed"), never `test`**, even when everything passed: its result is
  worth nothing to a merge. Marking it ready runs the whole gate again, with nothing let off.
- **That last check is red when a part failed.** GitHub calls a job that was let off a success in `needs` (seen on pull request 238), so the
  check asks for how each part really ended. Jobs merge their own work: nothing broken may look green to them.
- **Opened again, a draft is strict.** Its commit may still carry a green `test` from a time it was ready, and only a new `test` replaces that.
  Left open, and rare: a new pull request made from the very same commit.
- The thumb press (`thumb-press.yml`) lets a draft off the same way, and runs again when it is marked ready.
- Weighed: mute the mails (the real ones go too), a filter in the mailbox (hides a broken release with the rest); both rejected.
- Harder: the run's own mark is green on a broken draft. Read the checks, or follow.mjs, which does.
- **A look that ran out of its 20 minutes is an answer too** (Dec 30, 11:54 AM to 12:15 PM: six films of the lifter, six mails). The job
  that asked gets code 124 and what the tool had said. Red stays for a tool that never ran or died.
