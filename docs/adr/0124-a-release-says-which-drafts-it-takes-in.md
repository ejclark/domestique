# 0124 A release says which drafts it takes in

- Status: accepted (its first release, #227, closed #193 with the merge)
- Date: 2026-12-29
- Structural: one more job a pull request has to pass

## Context
62 pull requests stood open on Dec 29, all drafts. 32 were finished work that had gone live inside another release: we join several changes
under a new number so that they share one outside reading, and nothing closed the ones that went in. The slot wasn't slow: half of the 111
merges came within two hours of being opened. Closing the 32 by hand woke the old job behind each, twice: once for a comment, once for the close.

## Decision
- **A release stops until its text says of every draft it takes in `Closes #12`, or `Stays open: #12, why`.** Job `inside` in `deploy.yml`,
  `tools/ci/inside.mjs`. A draft is only told, and its green then isn't called `test` (ADR 0110), so it can't be carried into a merge.
  A run started by hand has no text to read, and is held as well.
- **GitHub closes them.** A closing word before another pull request's number closes that one with the merge
  (docs.github.com, "Linking a pull request to an issue"). One event each, no comment, nothing of ours that writes.
  A draft merged in as it stands GitHub marks merged by itself (222 and 223, one second after 220), so that one needs no word.
- **It takes a draft for taken in when nine in ten of its new lines, those main doesn't have yet, are in the release.** The lines themselves,
  in the files as they go out: not the history, not the title. On Dec 27 a join took one side whole; git counts the other side as merged,
  and two fixes are gone.
- **A draft that a join took in and lost stops it too** (under half of its new lines are there): GitHub would mark it merged with its work
  gone. The work comes back, or the text says `Left out: #12, why`.
- The next step built on a release counts with its own lines only, so it isn't named.

## Options weighed
- No new draft while its area has two waiting: it would have stopped the work he wants side by side; rejected.
- A job that closes by itself after the ship: it can close a draft that has more to give, and needs a right to write; rejected.
- Names or branches in the text instead of lines: that is what was forgotten; rejected.

## What it costs
- About 10 s for 15 open drafts, on a machine of its own; the clone comes on top.
- A stop when the text says nothing: add the line, start the failed job again. It reads the text as it is then.
- Not seen: work typed again in other words, and a draft of pictures only. A draft that an earlier join had stripped is named by the lines
  it has left (134 was, at 100%, with two fixes gone): a loss is seen only in the release that makes it.

## Check
`test/ship/inside.test.js`: a small history with a draft copied in, one merged in, a half, a next step, one live before and one the join
dropped, one that mostly moved old lines; then the whole command with a stand-in for GitHub. Replayed on 55 releases from Dec 24 to 29 against the drafts open at each: it named 19 as taken in,
at 90 to 100%, and none of them ever went out by itself later. Two more had been joined and lost most of their new lines (94 and 102, both in
one join on Dec 27). One of the 19 was an experiment that nearly all came from elsewhere (166): that is what `Stays open` is for.
Accepted on Dec 30: `Closes #193` in #227 closed that draft a second after the merge, with no hand on it.
