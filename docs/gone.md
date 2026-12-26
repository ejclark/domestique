# What a new version lost

Before a rebuilt lifting page goes out, both versions are walked the same way and the losses listed (ADR 0102, on trial, it stops nothing).

```sh
node tools/gone/run.mjs --before origin/main --after HEAD --out /tmp/gone    # needs Chrome, about 6 minutes
node tools/gone/run.mjs --from /tmp/gone --said meant.txt                    # the report again, no browser
node tools/gone/run.mjs --proof --out /tmp/proof                             # can it still see?
```
No Chrome? Every pull request that touches the lifting page runs it (workflow `gone`; read the job's log).

**Answer it in the pull request**, one line a loss: `- Hard rides on the days between: moved to the ride page`. Sure losses first; the ones
"still in the code" may only be out of the walk's reach, so look before you answer.

**It can't see**: a color, a size, a movement or a drawing without words; how well a line reads; anything that shows only after weeks, on a
watch, offline, with a full phone or on a real phone's sensors; a line that a setting off by default brings; doors past four taps and
all but two of a row of look-alikes (it counts those); the ride page and the other apps.

`doors.mjs` opens the doors, `compare.mjs` decides, `words.mjs` reads the code's own words, `run.mjs` runs it.
