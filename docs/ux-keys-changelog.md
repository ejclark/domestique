# UX answer-key changelog

Changes to keys in `test/ux/tasks.json` (`must`/`mustNot`/`evidence`). Questions never change; a key changes only to match what a correct rider would say from the current screen. Each change has right/wrong sample answers in `test/ux/keys.test.js` (written by the reviewer, not riders).

## 2026-12-19, independent key review (blind to rider answers and scores)

12 of 30 keys unchanged (live-01, live-05, live-13, start-01, start-03, start-04, set-01, sum-02, sum-04, sum-06, hist-01, hist-02).

### live-02
Allow units between the numbers ("212 W to 240 W" failed); same meaning.

- old/new `must[0]`: `["212\\s*(–|-|to|and)\\s*240"]` → `["212\\s*(w|watts|bpm)?\\s*(–|—|-|to|and)\\s*240"]`

### live-03
Accept "a minute and twenty seconds" and spelled-out twenty; same 1:20.

- old/new `must[0]`: `["1:20","(1|one) min\\w* (and )?20","80 s"]` → `["1:20","(1|one|a) min\\w*,? (and )?(20|twenty)","\\b80 ?s"]`

### live-04
Accept "10s" and "80 W to 110 W"; same facts.

- old/new `must[1]`: `["10 s","0:10","ten sec","10 sec"]` → `["\\b10 ?s","0:10","ten sec"]`
- old/new `must[2]`: `["80\\s*(–|-|to|and)\\s*110","under 110","110"]` → `["80\\s*(w|watts|bpm)?\\s*(–|—|-|to|and)\\s*110","under 110","110"]`

### live-06
Screen now shows 188 W, "2 W more" (sample ride moved); old pinned 4 W. Accept voice's own fix (spin ~99 rpm or add resistance) and "need N more watts"; "ease" still fails.

- old/new `must[0]`: `["under","below","short","low","not quite","\\bno\\b"]` → `["under","below","short","shy","low","not quite","\\bno\\b","\\d+ ?w(atts)? more","\\d+ more (w|watts)\\b","need (a bit |a little |\\d+ ?w(atts)? )?more"]`
- old/new `must[1]`: `["push","more","harder","raise","increase","\\bup\\b"]` → `["push","more","harder","raise","increase","\\bup\\b","faster","add (some |more )?resistance","spin (up|harder|about 99|at 99|to 99)"]`
- old/new `must[2]`: `["4 ?w","190","few watts"]` → `["\\b2 ?w","190","few watts","couple","\\b99\\b","a (little|bit|touch)","slightly"]`

### live-07
Screen now shows 117 W, "7 W less"; old pinned 9 W.

- old/new `must[2]`: `["110","9 ?w"]` → `["110","\\b7 ?w"]`

### live-08
Allow units inside the range ("145 bpm to 160 bpm"); same meaning.

- old/new `must[2]`: `["2 ?bpm","145\\s*(–|-|to|and)\\s*160","160"]` → `["2 ?bpm","145\\s*(w|watts|bpm)?\\s*(–|—|-|to|and)\\s*160","160"]`

### live-09
More ways to say power held steady ("power stayed the same", "same output"); still needs the same-power idea plus a rise.

- old/new `must[0]`: `["same power","same effort","same watts","without (more|extra) power","power (hasn.t|has not|didn.t) (gone up|changed|risen)","for the power"]` → `["same power","same effort","same watts","same (pace|output|wattage|work)","steady power","power (stayed|stays|is steady|is constant|is unchanged|is the same|unchanged|constant)","without (more|extra) power","power (hasn.t|has not|didn.t) (gone up|changed|risen)","for the power","not (working|riding|pushing) harder"]`

### live-10
The key's own answer ("what this interval asks for") failed; accept "asks for/calls for/matches".

- old/new `must[1]`: `["yes","right","correct","should","target","intended","supposed"]` → `["yes","right","correct","should","target","intended","supposed","asks for","calls for","match","meant (to|for)","what (this|the) (interval|part|effort) (wants|needs)"]`

### live-11
Screen says "workout waits, ride clock runs" (deliberate, tested in r2-1a); the old key ignored the clock half and passed "both paused". Now needs workout on hold AND clock still running; "clock paused" fails.

- old/new `must[1]`: `undefined` → `["(clock|timer).{0,30}(runs|running|counting|counts|ticking|ticks|keeps going|going|continu)","(still|keeps?) (running|counting|ticking)","(runs|running|counting|ticking|keeps going|continues).{0,20}(clock|timer)","(clock|timer) (doesn.t|does not|won.t) (stop|pause)"]`
- old/new `mustNot`: `[]` → `["(clock|timer) (is |also )*(paused|stopped|stops|frozen|on hold|pauses)","(clock|timer) (isn.t|is not|doesn.t|does not|won.t|will not) (still )?(keep )?(count|run|tick)","both (are )?(paused|stop|on hold)","everything (stops|pauses|is paused)"]`

### live-12
Screen now shows 188 W avg (sample ride moved); old pinned 189. Accept "Z4 for 87% of it" and "just under/close" (188 is 2 W under 190 but inside the 3% grading margin).

- old/new `must[0]`: `["on target","good","hit","well"]` → `["on target","good","hit","well","within","close","just (under|below|short)"]`
- old/new `must[1]`: `["189"]` → `["188","87 ?%"]`
- old/new `evidence`: `[["on target"],["189"]]` → `[["on target"],["188"]]`

### live-14
Accept the cause in the note's own numbers (244 W, 4 W over the band), not only "strong".

- old/new `must[1]`: `["strong","went well","good interval","hit (it|the top)","did well"]` → `["strong","went well","good interval","hit (it|the top)","did well","244","4 ?w over","(over|above) (its|the|my) (212|band)","averag\\w*.{0,20}(over|above)"]`

### start-02
Accept "wake them up" (screen: Asleep).

- old/new `must[1]`: `["spin","crank","pedal (them|a bit)","turn"]` → `["spin","crank","pedal (them|a bit)","turn","wake"]`

### start-05
Accept "five 3-minute efforts".

- old/new `must[0]`: `["vo2","5 ?× ?3","5 x 3"]` → `["vo2","5 ?× ?3","5 x 3","five.{0,10}3.min"]`

### set-02
Accept "turn it off" (label: "0 is off").

- old/new `must[1]`: `["\\b0\\b","zero"]` → `["\\b0\\b","zero","\\boff\\b","disable"]`

### set-03
Accept "60 minutes" and "you don't need to / leave it empty".

- old/new `must[0]`: `["hour"]` → `["hour","60 min"]`
- old/new `must[1]`: `["optional","don.t have to","not required","^no\\b","can leave","not (have|need) to"]` → `["optional","don.t have to","don.t need","no need","not required","^no\\b","\\bno\\b,? (you )?(don.t|need|it.s)","can leave","leave it (empty|blank)","not (have|need) to"]`

### sum-01
Accept screen's "Most likely"; reject "won't be recovered".

- old/new `must[2]`: `["tomorrow","yes"]` → `["tomorrow","yes","likely"]`
- old/new `mustNot`: `[]` → `["won.t (be )?recover","not (be )?recover"]`

### sum-03
Reject "not better/worse than last time" (screen: 7 W more), which passed via "more".

- old/new `mustNot`: `[]` → `["not (any )?better","worse than last"]`

### sum-05
Accept the screen's "Keep 200 W" / "don't lower it"; "Yes, lower it to 183" still fails.

- old/new `must[1]`: `["only if","all.out","not necessarily","unless","\\bno\\b"]` → `["only if","all.out","not necessarily","unless","\\bno\\b","keep (it |ftp |your ftp )?(at )?200","don.t lower","shouldn.t lower","no need to lower"]`

## Screen findings

No correctness bugs that a key had to dodge. Noted, not keyed around:
- live-12/13 (Workout view): "Interval by interval 1 of 1 finished on target · 2 to go" reads as if the workout has one interval; "1 of 3 intervals on target so far" would be clearer (copy, severity 1).
- live-06 vs live-12: the same 188 W is "under your band · 2 W more" live but "ON TARGET" once averaged (stepVerdict's 3% margin). Deliberate, but the two words can look contradictory to a rider; worth one line of explanation (copy, severity 1).

- 2026-12-19, live-12: key "On target... within the 3% grading margin" → "Just under target: averaged 188 W against 190–210 W". Reason: commit 1520288 fixed a correctness bug; the screen no longer calls an average outside the band on target, so "on target" is now a wrong answer.
- 2026-12-19, start-04: must group 2 now also accepts "aren't/isn't saved" and "won't touch" (my history). Reason: contractions of the same meaning failed the literal "not saved"; found when 3 riders in round 4 answered correctly in those words. Changed by the orchestrator, not the blind judge, after seeing answers; wrong answers ("it is saved") still fail.
- 2026-12-19, live-07: key "117 W ... ease about 7 W" → "112 W ... ease about 2 W"; `must[2]` `\b7 ?w` → `\b2 ?w`. Reason: the coach now says "Ease under 110 watts" in a rest ridden over its ceiling (one second under it no longer resets the out-of-band clock), so the seeded rider hears it about 15 s before 15:00 and eases from 117 W to 112 W. Still over the band, so the question and the right answer ("no, ease under 110 W") stand. Changed by the builder, not the blind judge, before any rider saw the new screen.
- 2026-12-19, live-06: key "Just under the band (188 W ...): push about 2 W more" → "Not quite: power is under the 190–210 W band, but heart rate 189 is at your max 190, so don't push for the band: ease off". `must` now asks for an ease-off and the heart rate; `mustNot` refuses push / add resistance / N W more. Reason: findings F-21/F-3 (severity 3): heart rate near max on a steady block (threshold, under 106% FTP) now overrules the power band on every surface (heart-guard.js), so the screen says ease off and the coach no longer says "Push above 190 watts". The question and screen state are unchanged. Changed by the builder before any rider saw the new screen. Note: the replay fader's heart rate (95 + 0.42 W + up to 25 bpm drift) runs near max at threshold power, which is why this task shows 189; see LESSONS.
- 2026-12-19, live-12: key "Just under target: averaged 188 W ... 87%" → "Under target: averaged 184 W ... 60%"; evidence "just under"/"188" → "under"/"184"; `must[1]` 188/87% → 184/60%. Reason: same change as live-06: with heart rate at 189 of 190 the fader is no longer told to push mid-interval, so the interval averages 184 W (UNDER, past the 3% "just under" margin). The rule the task checks (an average under the band is never "on target") is unchanged. Changed by the builder before any rider saw the new screen.
