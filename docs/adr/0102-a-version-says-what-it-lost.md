# 0102 A new version says what it lost

- Status: proposed, on trial
- Date: 2026-12-26

## Context
The owner, Dec 26: removing something that made the app good is concerning, and "it's hard to remember what's not there". Tests hold
what somebody thought of. When the lifting screens were rebuilt (pull request 113), three short steps he had said he liked went back to
one at a time in a merge, for the second time in a day, and about 90 short notes in the how-to drawings stopped being drawn. No test, reader or
pull request said so.

The proof run, Dec 26: three of three things taken out were found; one version walked twice differed in nothing. The real case, the same day: walked
over that very merge, one of the two hidden steps stands fifth in the first five lines (`docs/gone.md`).

## Decision
- **Compare the versions, not a list.** `tools/gone/run.mjs` walks both the same way: every button pressed once from the fewest taps, one
  workout lived through on a phone and a laptop. What the old one said, showed or offered and the new one doesn't is listed. Plain code.
- **Three grades.** Gone from the code too (sure); met on no screen though the code has it (maybe out of reach); still somewhere, but not at the
  moment it stood there. Reworded lines are told apart, and lines behind doors left shut are counted, never called lost.
- **The rule for a release: every loss gets one line in the pull request, "what: why".** Silence means it comes back.
- **A short list first.** What left the middle of a workout, live numbers and single words aside: that is where he misses things.
- **On trial.** The workflow `gone` reports on pull requests that touch the lifting page. It can't stop one. After five real ones: does it find
  losses nobody meant, and is the list short enough to be read? If not, trim it or drop it.
- **It proves itself.** A change to the tool runs `--proof`: one version walked twice must differ in nothing, and three things taken out must be found.

## Instead of
- **A list of what he loves.** Needed too, but it only holds what he happened to say.
- **Pictures compared.** A rebuild changes every pixel; the question is what is missing.

## Limits
See `docs/gone.md`: looks, motion and timing are out of its sight, and so is the ride page.
