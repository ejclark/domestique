# 0117 No process that somebody has to keep alive

- Status: accepted
- Date: 2026-12-29

## Context
We had 39 processes: 26 logs fed by hand, 11 things that start by themselves, 2 that block. Of the logs 13 had gone quiet, unnoticed,
because each session starts fresh and nothing refuses to go on without them. Everything that starts by itself did run, and the run at
night was red eight nights in a row; on the last four it named a real fault (Pause moved a button 267 px) and nobody read it. Both that
block were alive. Eric, Dec 29: custom process that silently fails, answered with more custom process, "seems destined to repeat the
same mistake"; fold it, "quality over quantity".

## Decision
- **One question for every process: would somebody have to keep it alive?** Then it goes into the release check, where it blocks, or it goes.
- **The release check takes in what was worth keeping** (`deploy.yml`): job `faults` puts twelve old ride bugs back and five faults into
  Pause, and each has to be seen, and today's screens have to hold; job `home` runs the two-devices check when a pull request touches it;
  `npm test` takes the simulated riders and the page audit.
- **Gone:** the run at night, the stall watch, the board sync, the thumb press's schedule, the loop (`npm run loop`, its board, queue,
  sparks, budgets, efficiency and performance audits), the findings and review ledgers, stream logs, agent cost, release timing.
- **A finding ends the same day**: a draft that fixes it, a GitHub issue, or it is let go. What a reviewer said goes in the pull request.
- **Data stays as history** (`metrics/README.md` says which files are still written).
- What a walk taps has to be on the screen, or the check stops: one had pressed a hidden button for days and looked at nothing.

## Rejected
- A flag for logs that go quiet, a morning script, end dates on every log: three more things to keep alive.
- A red night that holds the next release: GitHub has no switch for it, and a slow night on the live site would stop a good one.

## What it costs
- **New made-up rides every night.** They had found three real faults. `tools/chaos/ride/run.mjs --night` still makes them, by hand.
- The browser run at laptop size and on the live site: by hand (`npm run e2e -- --device mac`, `--url`). The smoke check after a release stays.
- The thumb press on a real Android screen runs when a button's files change, no longer every night.
- Nothing notices a release that never started: whoever releases follows it until it is live (`docs/ship-safety.md`).
- No trend lines: a slow release shows when a job runs over its limit.
- These are faults we know. New kinds come from the owner and the critics.

Replaces 0016, 0021 and 0023, most of 0010 (the bar's targets stay) and the nightly parts of 0049, 0069 and 0098.
