# Deploy shots: something to rate each deploy by

The owner rates every deploy Better / Worse / Neutral / Mixed. Text alone
gives him nothing to judge, so each deploy gets a folder of before/after
artifacts that fit the change.

**After your pull request merges and it deploys**, fetch the folder (its name
is the merge commit's short sha on main, not your branch's) and put its path in your
deploy report:

```sh
tools/deploy-shots/fetch.sh <short-sha>     # or: latest
# -> /mnt/project-files/deploy-shots/<short-sha>/  (prints NOTE.md and the paths)
```

It is ready about 1-2 minutes after the deploy goes live (workflow
`deploy-shots`, which runs after `test-and-deploy`, never inside it).

## What's in a folder

| File | When | What |
|---|---|---|
| `NOTE.md` | always | one line: what changed and what to look at; the range; where on each screen |
| `CHECKS.txt` | always | the screen checks on every screen (ADR 0069); lines marked `NEW` are faults this release brought |
| `before-<screen>-<theme>.png`, `after-…` | the app's screens, sheets or `src/` changed | 412 × 915 at DPR 2.625 (the Pixel 6, `tools/e2e/devices.mjs`); only screens that visibly differ (≥40 pixels changed by 64+ in a channel that a sub-pixel shift of the same picture can't explain, or a size change; the rest is render noise, checked by the `control` run: `fetch.sh control`); a screen only one side has is kept alone |
| `voice-diff.md` | coach, director, cue, voice, workout, plan, difficulty or bookends changed | spoken lines that differ, with ride time, over 16 simulated rides |
| `numbers.md` | the after-ride numbers changed | two columns, before and after |
| `meta.json` | always | range, kinds, per-screen pixel counts, timings, anything skipped |

Screens: start, focus (the view a ride opens on, Overview, 1:30 into rep 1 of
5 × 3 VO2), rest, stopped,
summary (whole card), settings (intervals.icu in `?mock=icu`), strength,
and the Show me ride (docs/demo.md) at 0:15, 0:54 and 1:58 (`demo-warmup`,
`demo-effort`, `demo-end`), plus Workout, Loop, Dial and the group ride with the
pretend partner at the focus moment (`workout`, `track`, `dial`, `group`) and focus
coached by heart rate (`focus-hr`), added after the Dec 20 audit found slips
in views the camera skipped (P-318). The Lab (ADR 0068): Settings with
Experiments open (`lab`), and mid-ride with Quick choices on, the list the beaker
opens (`lab-list`) and a choice over Pause (`lab-choice`); a commit without one of
these leaves that shot out. A ride with no workout on Overview, coached
by heart rate (`free`), and that ride with the page loaded again before Save (`reopened`). A workout on the lifting page, state by
state at the height Chrome leaves (`lift-*`, `lift.mjs`).
Day theme; night too when the change touches night styling. Nothing visible
or audible changed: `NOTE.md` alone says "Nothing to rate".

Before is the commit the previous push deploy shipped (else the parent);
both are served locally from git worktrees with this checkout's harness
(and its copy of any app file the harness imports, such as
`src/heart-model.js`, when the old checkout predates it).

Repeatable by design (P-225): once the page boots, the harness parks its
virtual clock at a fixed instant (`__px.hold()`: load + 30 s, every boot
timer re-set from there), so neither the ride nor the Show me ride depends
on how fast the runner is; only `advance()` moves time. Each shot waits for
fonts and finishes CSS animations; a viewport shot is taken when two
captures in a row match (a whole-element shot once its box holds still). A control run (same commit both sides) must keep nothing; if it
keeps a screen, find the real-time dependency rather than raise the floor.
Synthetic data only (seeded rides, mock fixtures, fresh Chrome profile);
the repo is public. Audio clips and GIFs are not made yet.

Run by hand: Actions → deploy-shots → Run workflow (after, before), or
locally `node tools/deploy-shots/run.mjs --before <sha> --after <sha> --out dir`
(screens need Chrome). Code: `tools/deploy-shots/`; tests:
`test/deploy-shots.test.js`. Published to `deploy/<sha>/` on the
`pixel-shots` branch (last 20 kept, beside pixel-eval's files).
