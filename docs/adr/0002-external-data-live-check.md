# 0002 External data through a live check that prints only pass/fail

- Status: accepted
- Date: 2026-12-19

## Context
The intervals.icu slice stalled on phone screenshots, password forms and a
busy shared browser. A key was pasted into chat and a password showed in a
screenshot. The repo is public, so CI output and committed files are public
too.

## Decision
The app's own reader (`src/icu.js`) is checked against the owner's real
account by `.github/workflows/icu-contract.yml` (nightly and on demand),
which reads two repo secrets and writes only pass/fail, counts and field
names to the run summary: no key, IDs, watts, heart rates or dates, and no
artifact. Personal keys live only on the owner's phone (the app's local
storage) or in repo secrets. Everyone else, agents included, works from
sanitized fixtures (`test/fixtures/icu/`) and mock mode (`?mock=icu`, which
answers before the network), with a drift check of live field shapes
against the fixtures.

## Options weighed
- Agent signs in through a shared browser: fragile, and secrets appear on screen.
- Owner pastes keys or screenshots: leaks secrets and costs his time every round.
- Commit a real export as a fixture: public personal data.

## Consequences
No agent ever holds the key. A contract break shows up nightly, not on
deploy, and never blocks a push. Fixtures must track the live shapes (the
drift check). Real numbers are reachable only by the owner's phone.
