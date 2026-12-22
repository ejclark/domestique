# 0066 An update mid-ride leaves the ride alone, also when what is saved changes shape

- Status: accepted
- Date: 2026-12-22
- Structural: how saved data may change (`src/form.js`), what a build says it can carry (`version.json`), and a release check in the gate (`tools/e2e/from-live.mjs`)
- Extends: ADR 0061 (a paused ride takes an update), 0065 (one way to save)

## Context
The owner's rule for an update taken mid-ride: new features aside, everything goes on uninterrupted, and where a change would break
that, something has to bridge the two. ADR 0061 does it for two copies of the same code: its rehearsals release this checkout over
itself, so they can't see a change in how a ride or a setting is saved. Only the version that is live now can show that.

## Decision
In this order:
1. **Add, don't change.** A new field with a default, read as missing in older data. What an older page reads goes on being written
   until a rollback can no longer land on one. Most changes stop here.
2. **When what is there must mean something else, the form goes up by one**, with one step that brings older data up as it is read
   (`src/form.js`): for the ride under way, or for one kind of row (`src/saved.js`). Data that says no form is form 1. A step that
   rewrites the ride under way keeps the old text until the ride is filed.
3. **When a ride can't be carried at all, the build says so** (`CARRIES_FROM`, which the build puts in `version.json`). A page with
   an older ride on doesn't offer that version until the ride has ended, the way a lift already waits. Such a build must still open
   an older ride left by a closed page, to save it.

**The release check:** a ride begins on the version that is live, gets sensors, an answer, a lap and settings, pauses, takes this
build, and has to come back in the same second of the same step, with every reading, every line of the report and every setting, and
be saved whole. If the build says it can't carry the ride, it must not be offered before the end. It runs in the gate, on pull
requests too, and not knowing what is live is a failure.

## Options weighed
- A migration for every change, numbered and stored: a framework for changes that mostly never need one.
- Swap code with no reload: two versions at once is how a ride gets lost (ADR 0061).
- Check against the last commit instead of the live one: they differ whenever a deploy was held back, which is when it matters.

## Consequences
- Pages from before this one don't read `carries`, so the first build that raises it needs this one live first.
- Screens may be moved and reworded freely: the check compares the ride and what is saved, not the words.
- The gate now needs the live site and the last 60 commits; it adds one long scenario to a run of six at a time.
- Sensors still take a tap each, and a group ride has to be joined again (ADR 0061).
