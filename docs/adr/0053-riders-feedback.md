# 0053 Riders' feedback: one line, read back, to a public list, checked by plain code before it can start a build

- Status: replaced by 0120 (Dec 29, 2026): nothing goes on a public list any more. Was: accepted for the app and the public list (the owner, Dec 22); proposed for builds, off until he turns them on. Until his relay is set up the app offers GitHub or the share sheet
- Date: 2026-12-22
- Structural: a new outside service (a Google Apps Script relay), a workflow, and strangers' words reaching an agent

## Context
The owner wants feedback given on the fly, in a clean dialogue, by him or others, to come back as work: issues that
start workflows on his own Claude account, as another project of his does. The site has no server (ADR 0008), the repo is public
(ADR 0003), a rider may have no GitHub account, and a public issue can hold anything.

## Options
**How a phone files it**
- **A small relay in the owner's Google account** (chosen): free, no new account, holds a token that can only write issues
  here. An invite link carries its address and code, so the page and the repo hold neither.
- A token in the page: public the day it ships. A token on each phone: only the owner could make one.
- GitHub's own form, filled in: needs an account and a hand on the screen. Kept as the way with no invite, beside sharing.

**What starts a build**
- **Plain code decides, then calls the owner's own scheduled task by its API trigger, with the issue number only** (chosen). The stored
  secret can start that one task and nothing else, and it runs on his plan.
- The scheduled task's own GitHub trigger: its filters cover pull requests only, so any stranger's issue would start a session.
- Claude inside the workflow (the other project's way): needs his Claude token beside hostile words, on a public repo.

## Decision
- `src/note-filing.js`: when the rider stops, Claude (their key) makes it one to three short lines, the coach says them back, and what is
  said is what goes. "Scrap that" drops it, "no, I meant" fixes it, one question at most, none on a hard effort. 20 s of silence means
  yes, only with an invite **and** "Send as I ride" ticked; else it waits for a look after the ride. The 20 s start when the line has been heard to its end; one cut short is
  said again, and one never heard whole waits for a look. In doubt ("scrap that" barely heard, or over the coach) it is held back.
- `src/send-note.js`: the line, the build and a made-up id leave the phone, nothing else. The owner, Dec 22: public is fine with a short
  notice, and personal details come out first. Patterns take out keys, email and web addresses, phone numbers, handles, street addresses and names with a clue beside them
  ("my neighbour Sam"); Claude leaves names out when it sums up. A bare name typed with no clue can get through, so a line that was changed is shown before it can go. No signal: it waits and goes once.
  A sent note can be taken back, by "scrap that" for two minutes after or on the page. That closes the issue; it can still be read, and the app says so.
- `tools/feedback/relay.gs`: checks the code, 20 notes a day, one issue per id, mark-up stripped.
- `tools/feedback/gate.mjs`: leaves a fingerprint of the words it passed, and `read.mjs` hands the build only words that still match. Only the relay's or the owner's issues, or ones he labels `feedback: ready`; odd ones are held for him;
  3 builds started in 24 hours, none while 3 finished ones wait for him. Off until `FEEDBACK_BUILDS` is `on`.
- Skill `feedback` sorts into fix, idea or the owner's call, and builds a fix as a draft. `tools/feedback/scope.mjs` says which files a
  fix may touch (the drawing and wording ones, named one by one), run from main's copy. Nothing merges by itself.
- **Builds stay off until main refuses a push that isn't a pull request** (the rule in ADR 0048, with nobody on its bypass list). Until then what keeps a build
  off main is a line in a skill, which is not enough beside strangers' words. Notes, sorting by hand and ideas work without it.

## A ride in one issue (added Dec 22, 2026)
- After his first rides with it the owner, Dec 22: sending each comment as its own issue is "very time consuming"; "consolidate that into a comprehensive issue"
  that a process can pick apart, else "just ship it all together". It took 1 + 3 taps a comment, 16 for five; now 4 for any number (GitHub's own button
  and the way back included), 2 with an invite.
- **One list, one Send, one issue a ride** (chosen). Send all with one issue each: a browser opens one page a tap, so no fewer taps. Sending by
  itself after the ride: the owner didn't pick it, and this list is public, so he looks first.
- **A session picks it apart, a script keeps it honest**: `split.mjs` refuses a plan that leaves a comment without a place. Repeats become one issue that keeps
  the count, his clue to impact. Kept to that: "I don't necessarily want to ... overbuild the process".
- A comment too long for a line goes on in the next, a ride too long for one address waits as a second, and the relay takes all of a ride or none: nothing is cut or lost quietly.
- "Send as I ride" still sends one line at a time, as each is confirmed on the bike. Only invited phones have it.

## A ride wakes the chat (added Dec 22, 2026)
- The owner, Dec 22: no polling for new feedback. So a push: `.github/workflows/ride-note.yml` runs when he files a ride's feedback and leaves one
  comment on a standing draft pull request, which the project's chat is subscribed to. Nothing runs, or is spent, until he sends something.
- **Its own workflow, not a job in `feedback.yml`** (chosen): that one never reads a title and never holds `pull-requests: write`, and a check keeps it so.
  This one needs both, and nothing else: no key, no checkout, no other permission.
- It matches on the title and on who filed it, never the label: GitHub's form drops a label the repository doesn't have.
- The comment is a fixed line with the issue's number and link. The words stay in the issue, where whoever reads them treats them as data.
- The pull request is locked, so a stranger can't wake the chat by commenting there; the workflow opens the lock for its one comment.
- **Not proven yet**: whether a comment by GitHub's own bot reaches the subscription. If it doesn't, next is a failed check on that pull request's last
  commit, set by the same workflow with no key.

## Sent from a pause (added Dec 22, evening)
Eric, before a ride with fixes shipping along the way: "if my feedback exposes a bug or a feature that would be helpful, like, why not queue that up". Without an
invite a note could only go after the ride. Now a paused ride with notes waiting shows them above Resume with one button: the same list, the same
one tap to GitHub's page, no new way out. What went isn't asked for again; "Open again" and the list under Send feedback stand in if he didn't post it. The ride stays
paused in its own tab; if Chrome drops that tab it comes back with Resume (ADR 0052), and the sensors take a tap each. Rehearsed in `tools/e2e/pause-notes.mjs`.

## Consequences
- A key phrase filter can't recognise every hostile text. It saves spend; the safety is what a build can reach, the file list, and the owner's merge.
- Dec 25: the scope check moved from a `pull_request_target` job to `feedback-scope.yml`, which starts when a feedback pull request's tests end.
  GitHub blocks `pull_request_target` on public repositories since Dec 2, 2026, so the job never ran once: 243 runs failed at startup, before builds
  were ever on. A ride's feedback was never held up; `ride-note.yml` carries that, and ran for both rides sent. The new one also runs main's copy of
  the rule, and puts a commit status named `scope`. Weighed: allowing the old event for this repository (a setting of the owner's, for the event GitHub
  now warns about), or `pull_request` (runs the change's own copy of the rule). A `workflow_run` only starts from main, so its first real run is still to come.
- `scope.mjs` catches a build that wandered, not code written to hide: the owner looks at every change from feedback before it merges, so these pull requests never get auto-merge.
- A note held over the cap doesn't restart by itself: the owner labels it `feedback: ready`, so nothing runs while he isn't looking. A lap shows him how many wait.
- Anyone holding the invite can send up to the day's cap; `newInvite` in the relay ends every old link.
- An invite link from someone else would send notes to their script, so the app asks before keeping one and says what goes.
- Not yet run on Google, on a real phone, or with a real build.

## Through the home online (added Dec 22, 2026; not live until ADR 0067 is)
- The owner, Dec 22: he wants what he tells the app's coach on a ride to reach the list by itself, so it can be built while he rides.
- **A third door, for someone signed in to the home online**: `POST /note` (`home/notes.js`) takes and answers what the Google relay does, so
  the outbox, the read-back, "Send as I ride" and the limits stay as they are, and `ride-note.yml` wakes the chat as before. A test holds the
  two servers' issues side by side. Signed in comes before an invite; with neither, GitHub's own page.
- Its key writes issues in this one repository and lives on the server only. A note is claimed before GitHub is asked, so a repeat files
  nothing. The server keeps which note became which issue, never the words.
- A note heard to its end no longer waits for a look when the page takes an update mid-ride: it goes by itself after a fresh 20 seconds. One
  given while the coach is hushed still waits (ADR 0056: only what was heard goes public).
