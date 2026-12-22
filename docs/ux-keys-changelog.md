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

## 2026-12-19, independent re-key after screen changes (13f6b54 live, 2b2bb3a summary and history, 33d4198 start)

Re-keyed by an independent judge after a screen change, from the rendered screen alone, without seeing rider answers or scores. Each key was tested in node against at least 3 correct paraphrases and 2 wrong answers the judge wrote from the screen (0 misgrades); samples in `test/ux/keys.test.js`.

- 2026-12-19, live-06: key "power is under the 190–210 W band, but heart rate 189 is at your max 190, so don't push for the band: ease off" → "heart rate 189 is near your max 190, so ease off to about 150 W (you're at 174 W)". `must[0]` also takes "150"; `mustNot` adds a bare "yes" and "on target". Reason: F-35 (13f6b54) took the band off the near-max screen (it now says "ease to about 150 W"), so the key cited numbers a rider can't read; `known.json` entries for it removed.
- 2026-12-19, live-12: key text unchanged in substance (under target, 184 W, Z4 60%); evidence "under"/"184" → "UNDER 184 W"/"averaged 184 watts, under target" and "Z4 for 60%"; `must[0]` now takes any under/below/short/missed/not-quite wording (but not the rest's "under 110"); `mustNot` added for "on target", "hit/nailed it", "over the band". Reason: paraphrase test showed "It came in under: 184 W..." failing and "just under but basically on target" passing.
- 2026-12-19, sum-05: key "Only if the hardest 20 minutes (183 W) was an all-out effort; otherwise no" → "Not on this ride alone: 183 W is your FTP only if you went all out; the ride held 184 W for 90 minutes, so FTP is at least 184 W; a 20-minute all-out test settles whether to lower it". Evidence adds "at least 184"; `must[0]` no longer demands the literal 183 (takes 184, at least, all-out, a test, "doesn't mean/show"); `must[1]` adds not yet / can't tell / keep / test first; `mustNot` added for an unconditional "yes", "lower it to 183/184" with no condition, "you should lower" and "FTP has dropped". Reason: 2b2bb3a rewrote the FTP card ("Can't confirm 200 W ... at least 184 W ... A 20-minute all-out test settles whether to lower it").
- 2026-12-19, hist-02: key "Sat Dec 12 and Fri Dec 18, both marked Easy ride" → "Only Sat Dec 12 (load 30, Easy ride); Fri Dec 18 is a Moderate ride (tempo)". Evidence "Dec 18 ... Easy ride" → "Dec 18 ... Moderate"; `must` needs Dec 12 only; `mustNot` rejects naming Dec 18 (or Dec 14/16) as easy, while allowing "not Fri Dec 18 / Dec 18 was moderate". Reason: 2b2bb3a labels the Dec 18 ride "Moderate ride (feels 3–4 of 10)", so the old key failed the correct "only Dec 12" and passed the wrong "Dec 12 and Dec 18".
- 2026-12-19, ho-06 (held-out bank, kept outside the repo; key text not copied here): `must[1]` no longer takes "rest of the interval" or "not easy"; `must[0]` takes "normal"; evidence swaps the gone "under your band" for the screen's 199 W and "Rest in 8 s", adds "80–110". Reason: 13f6b54 changed the live screen (rest countdown first, heart rate "normal in hard efforts").
- 2026-12-19, ho-08 (held-out): re-keyed to "still coaching, by power, about 130 W". Reason: the screen now says "No heart rate signal: ride by power, about 130 W" (old key rejected that correct answer and its evidence "no heart rate reading" was gone).
- 2026-12-19, ho-14 (held-out): re-keyed to the summary's "2 of those 3 on target", "21% under the first" and "start the first one a little easier, near 212 W"; FTP "can't tell, don't lower it on this ride". Reason: 2b2bb3a removed the per-interval watts and "keep FTP" the old key cited; `must` holes closed ("21" matched "212", "tir" matched "entire"); `mustNot` added for "lower your FTP".

## 2026-12-19, independent re-key of the held-out bank after screen changes

Re-keyed by an independent judge after a screen change, from the rendered screen alone, without seeing rider answers or scores. Held-out content stays outside the repo, so key text is not copied here. Each key was tested in node against 3 correct paraphrases and 2-3 wrong answers the judge wrote from the screen (0 misgrades); the judge's own right/wrong samples file was updated to match. After: held-out evidence 15/15, key lock 15/15 (ho-08's two findings accepted in a held-out known file, outside the repo).

- 2026-12-19, ho-02 (held-out): key no longer cites a warm-up length or the starting FTP guess, neither on screen; `must[0]` also takes "the harder part starts in 6:00" wording; `mustNot` adds "ease off/slow down" (heart rate reads hard, but the screen says follow power) and "you're doing it wrong". Reason: key lock flagged numbers the screen doesn't show.
- 2026-12-19, ho-05 (held-out): key now says what the screen says about the lost partner and no longer tells the rider to keep riding the interval on target, since the screen now says heart rate is near max, ease off; evidence and `must[1]` use the screen's "your ride carries on"; `mustNot` adds "yes, stop" and "the partner stopped riding". Reason: the old "on target, keep riding" was now wrong and its evidence was gone.
- 2026-12-19, ho-07 (held-out): key drops the interval average the screen doesn't show and cites the screen's next-interval line and the coach's rest line; `mustNot` adds "redo it later/at the end". Reason: key lock flagged a number not on screen.
- 2026-12-19, ho-08 (held-out): key and `must` kept (the deliberate tolerance around the screen's power target stays); evidence now names only on-screen text (dropped "reading", "by feel" and range patterns). Reason: key lock flagged the range; it is accepted on purpose in the held-out known file.
- 2026-12-19, ho-09 (held-out): re-keyed to the new screen: the workout carries on, but with heart rate near max the screen says ease to an easy spin by feel, so "keep the same effort" is now a wrong answer (`must[1]` needs an ease; `mustNot` refuses same/hold effort and push). Evidence follows the screen's "no power signal" and the coach's "steps still change on time". Reason: the screen changed what to do, and the old key cited a band the screen no longer shows.
- 2026-12-19, ho-10 (held-out): key and evidence use the screen's "No heart rate signal: power still leads, ride on"; `must` takes "ride on"; `mustNot` adds "yes, stop". Reason: evidence "no heart rate reading" was gone.
- 2026-12-19, ho-11 (held-out): key drops numbers the screen no longer shows (percent of max, an earlier power, a threshold from the persona) and cites the screen's ease-to target; `must[1]` takes "ease to" and the target. Reason: key lock flagged four numbers not on screen (found while bringing the bank to 15/15; not in the original list).
- 2026-12-19, ho-13 (held-out): key and evidence use the button's new wording ("Hold 1 second to stop", "Your ride so far is saved") instead of "Hold to stop" and Past rides; `must[0]` takes "hold for a second"; `mustNot` adds "tap Pause", "nothing is saved", "lost". Reason: evidence "Hold to stop" was gone.
- 2026-12-19, ho-15 (held-out): the last ride is now labelled moderate (brisk group-ride pace, tempo), so "easy" is a wrong answer: `must[1]` drops "easy" and takes moderate/tempo/brisk; `mustNot` refuses calling that ride easy, "two weeks" and "over a month"; evidence is the ride date plus the context's today, since the screen never states the gap. Reason: evidence "24 days/3 weeks" was never on screen and the old key called the ride easy.

## 2026-12-19, independent judge 10: held-out keys that failed right answers

Ruled by an independent judge from the screens alone (rendered at 027f7ee), without seeing rider answers or scores. Held-out content stays outside the repo, so key text is not copied here. Each key was tested in node against 4-5 correct paraphrases (including one that names the on-screen decoy and rejects it, where there is one) and 3-5 wrong answers: old keys misgraded 13 of 44, fixed keys 0. After: held-out evidence 15/15 and key lock 15/15 on both banks; samples files 111/111 (v2) and 36/36 (v1).

- 2026-12-19, hv2-live-03 (held-out v2): `mustNot` no longer fails an answer that names the on-screen zone-time figure only to reject it; it still fails that figure given as the answer, stated as time in the band, or hedged against the right one. Reason: a correct answer that named the decoy failed; a hedge between the two figures passed.
- 2026-12-19, hv2-live-04 (held-out v2): `must[0]` now asks for what to go by (power), not why the heart rate is gone; `mustNot` adds the number given as a heart rate. Reason: the question asks what to go by and the number, and "ride by power" plus the number is complete; the cause was not asked.
- 2026-12-19, hv2-group-01 (held-out v2): both `must` groups take more wordings for a lost partner link and for "can't tell". Reason: correct answers ("unsure ... can't confirm", "no telling ... went offline") failed; no wrong answer passed.
- 2026-12-19, hv2-live-05 (held-out v2): `must[0]` takes "hidden" and "not visible" for the missing planned range; the on-screen number stays required. Reason: correct answers using those words failed; no wrong answer passed.
- 2026-12-19, ho-06 (held-out): `must[0]` takes "the screen doesn't say I failed" and a stated watt shortfall ("N W short/below"). Reason: an answer that says no fail verdict is shown, sizes the shortfall with the screen's number and gives the next step is correct, and failed unless it happened to say "short of".

## 2026-12-19, independent judge 11: re-key after the simulated heart rate change ("Ride a truer simulated heart, and ease when told", P-33)

Re-keyed by an independent judge from the screen alone after the simulated heart rate change, without seeing rider answers or scores. Screens rendered from the patched code (riders.mjs heartAt anchored to each profile's FTP and threshold heart rate). Each key was tested in node against 3-5 correct paraphrases and 2-6 wrong answers the judge wrote from the screen: old keys misgraded 3 (plus live-06 and live-12 stale on numbers), new keys 0. Samples in `test/ux/keys.test.js`.

**Ruling on the `state` edits (live-06, -08, -09, -12, -13 gained `state.heart`): kept in place, no new ids.** The bank's rule (header, ADR 0005, `docs/ux-eval.md`) protects a task's meaning: its question, the moment the rider is in (`where`) and what a right answer must do. Those are unchanged. The simulator change alone, with the old `state`, would have moved these screens away from their frozen `where` (live-06 "heart rate near max", live-09 "heart rate creeping"); `state.heart` is what holds the screen to that meaning, so it is a fixture pin, the same class as the screen changes the bank already absorbs under the same id with a logged re-key. Rendered before and after: the instruction a right answer gives is the same on all five (ease to about 150 W; over the band, ease 2 bpm; heart rate +7% at the same power; interval 1 under target at 184 W; 2 to go), only numbers moved (live-06 189 → 181 bpm, 174 → 158 W; live-12 Z4 60% → 73%). New ids would buy no comparability: the old ids could not keep their old screens anyway (the rider model changed under them), and the F-21/F-35/F-49 series on live-06 would be cut. Scores across that commit are a screen-change boundary like any other re-key (`docs/ux-scores.csv` rows carry the commit).

- 2026-12-19, live-06: key "heart rate 189 ... (you're at 174 W)" → "heart rate 181 ... (you're at 158 W)"; `must[1]` 189 → 181/183 (screen 181, voice 183); evidence adds "ease to about 150 W"; `mustNot` adds "go/get (back) up to 190/200/210 / harder / into the band" and "hold/keep 158". Reason: numbers stale after the heart change; the paraphrase test showed "Ease off? No, your heart rate is fine, get back up to 200 W" passing.
- 2026-12-19, live-08: key and `must` kept; `mustNot` added ("no need to ease", "not too high", "it's fine/ok", "is within the band", "push harder"). Reason: screen unchanged in kind (162 against 145–160, 2 bpm less, drink), but "Not too high, no need to ease; 162 is about right for 145–160" passed on the right words.
- 2026-12-19, live-09: key now follows the screen's own explanation (7% higher than the first half at the same power; not a harder effort; heat and fluid loss; drinking slows it) instead of "tiring"; `must[1]` takes "heart is working harder" and "7% more/up"; `mustNot` added for "you're riding/working harder", "power went up/increased", "not the same power", "over the band". Reason: a correct "heart is working harder for the same power, about 7% more" failed. The question's quoted "creeping up 7%" is still not the screen's wording (it says "+7% at the same power"); noted earlier, left to the bank owner.
- 2026-12-19, live-12: key, evidence and `must[1]` Z4 60% → 73%; key adds the screen's "still counts as threshold work". Reason: the interval's Z4 share moved with the heart change; verdict (UNDER, 184 W) unchanged.
- 2026-12-19, live-13: kept ("Two."); samples added.

Also: `test/acceptance/live10.test.js` (H26/H28, landed after the patch was cut) given the same `heart` state as live-12 for its threshold rest, and the VO2 status line's 189 → 188, as the patch did for guard, live8 and live9.

Screen notes (not keyed around): live-08/09 say "power fading 7.2% at the same heart rate" on the Check line and "heart rate +7% at the same power" under Drink: one drift, two framings, a glancing rider may read two problems (copy, severity 1).

## 2026-12-19, independent judge 12: held-out v3 keys too narrow on wording

Ruled from the screens alone (rendered at b939a1c), without rider answers or scores; key text stays outside the repo. Tested against 6-10 correct paraphrases and 6-8 wrong answers per task: old keys misgraded 15, new keys 0. After: held-out v3 evidence 15/15, key lock 15/15, samples 66/66 right pass and 47/47 wrong fail.

- 2026-12-19, hv3-live-05 (held-out v3): widened paraphrase group (`must[0]`). Reason: ordinal phrasings of the interval count, and a few words between the ordinal and the total, failed correct answers; no wrong answer passed.
- 2026-12-19, hv3-sum-03 (held-out v3): widened paraphrase group (`must[1]`); `mustNot` adds a stated better/worse comparison with last time unless framed as unknown. Reason: correct ways to say the summary gives no comparison failed; an answer that claimed a comparison after a "no comparison" idiom passed.
- 2026-12-19, hv3-hist-01 (held-out v3): widened paraphrase group (`must[1]`); `mustNot` also refuses a hedged fitness verdict. Reason: correct "aren't/isn't enough" and "insufficient" wordings failed; once they pass, a hedged verdict after them would have passed too.

## 2026-12-20, F-61 label change (held-out)

- hv3-start-02 (held-out; key text not copied here): `must[1]` and the middle evidence group now take the strap-only Start button's new label ("Start with heart rate only") in place of "Start without power"; `mustNot` adds naming Simulate first, like the other wrong buttons. Re-keyed by an independent judge from the rendered screen alone, without rider answers or scores: 3 right and 3 wrong samples, 0 misgrades, evidence on screen. Reason: F-61 relabelled the button, so the old key failed every correct answer. The re-key came after the first re-test scored 0 of 4 under the old key (every answer named the new label); that round was then graded with the new key. The baseline before the change was graded with the old key.

## 2026-12-20, start-05 independent re-key (P-345)

Screen states three hardness measures on each card and they disagree: the hardest effort zone (10 × 30 s anaerobic, Z6, which the zones note calls "harder than VO2 max"), the most load (3 × 8 min threshold, load 55, and load is "how much a ride asks of you"), and very hard with the most load among very hard (5 × 3 min VO2). An owner who reads zones off FTP can rightly pick any of the three; the old key took only VO2. New key takes any of the three paired with its own length (anaerobic ~30 min, threshold 52, VO2 47) in either order; a length from another card ("anaerobic, 47 min"), a workout no stated measure makes hardest (tempo, sweet spot) or no length fails. The old wrong sample "3 × 8 threshold, 52 minutes" is now right.

- old/new `must`: `[["vo2","5 ?× ?3","5 x 3","five.{0,10}3.min"],["47"]]` → one group of name+length pairs (either order, within 80 characters): VO2 (`vo2|5 ?[×x] ?3|five.{0,10}3.min`) with `\b47\b`; anaerobic (`anaerobic|10 ?[×x] ?30|ten.{0,12}30.s`) with `\b30[ -]?min|half an hour|thirty min`; threshold (`threshold|3 ?[×x] ?8|three.{0,10}8.min`) with `\b52\b`
- new `mustNot`: a name directly followed by another card's length (`anaerobic … 47|52 min`, `vo2 … 30|52 min`, `threshold … 47|30 min`)
- new `evidence`: all three cards with length and feel/load, and the Z6 "harder than VO2 max" line
- start-05 evidence only: the two very hard cards' patterns allow 40 characters between length and feel word (was 20). Reason: P-345 put each card's top zone before its feel word ("47 min · load 48 · top Z5, very hard"); `must` and grading unchanged.

## 2026-12-20, default heart-rate band 133–151 bpm (F-24), independent re-key

- 2026-12-20, live-08: key 162 against 145–160, ease 2 bpm → 154 against 133–151, ease 3 bpm; `must[2]` `2 ?bpm`/145–160/160 → `\b3 ?(bpm|beats)`, `three (bpm|beats)`, 133–151, 151; evidence band 133–151; `mustNot` "is within the band" trap's 162/145 → 154/133. Reason: the Steady ride's default band moved to 133–151 bpm (inside one zone); verdict (over the band, ease off) unchanged, numbers stale.
- 2026-12-20, live-09: key and `must` kept (screen still says heart rate +7% at the same power); `mustNot` "over the band" narrowed to reading the 7% creep as being over the band ("means you're over your band", "7% over/above the band", "over the band by 7%"); the "you're riding/working harder" trap also spares "not that you're pushing harder". Reason: with the band now 133–151 bpm, 155 bpm is over it and the screen says so ("Heart rate over your band", voice "over 151"), so a correct answer that also mentioned it failed; and the screen's own "not a harder effort" said as "not that you're pushing harder" failed.
- 2026-12-20, hv3-start-02 (held-out; key text not copied here): key prose and the band evidence group follow the new default Steady band; `must` and `mustNot` unchanged. Reason: the band the Start screen states moved, so the key stated numbers no longer on screen. Re-keyed by an independent judge from the rendered screen alone, without rider answers or scores: 3 right and 4 wrong samples, 0 misgrades, evidence on screen.
- live-09 state: drift 36 → 38% so the screen still says +7%, as the question quotes (same meaning; the eager rider now rides nearer the new band).
- 2026-12-20, live-09: key meaning kept (same power, not a harder effort, AND heart rate higher); `mustNot` unchanged. `must[0]` adds `same (\w+ ){0,2}(power|watts|wattage|output|effort|work|pace)`, `pedal+ing the same`, power/watts/output held/stayed/remained steady|constant|the same, watts/output haven’t changed|gone up, `(watts|power|output) (like|as|same as) (before|earlier)`; `must[1]` adds heart/HR/pulse ... faster|quicker, `heart(.s| is| rate.s| has to)? (work|beat|pump)(s|ing)? harder`, `7 percent`/`seven percent` more|higher|up, `up (by )?seven`, `above where it was`. Reason: an independent reviewer (screen alone, no rider answers) found 13 of 16 own-words correct answers failed ("heart’s beating 7% faster", "same pedaling power", "same amount of power", "watts haven’t changed", "power held steady", "heart’s working harder for the same output", "7 percent more", "up seven percent"); after: 16/16 right pass, 8/8 wrong fail, keys.test.js samples unchanged. (independent reviewer, blind to rider answers: 13 of its 16 right paraphrases were refused before)

## 2026-12-20, default power band 155–180 W (P-349) and live-09 traps (P-350), independent review

- 2026-12-20, hv3-live-06 (held-out; key text not copied here): key prose, `where`, the band evidence group and the gap number follow the new default Steady power band; the ease-off `must` group no longer accepts a bare "over"/"above" (it passed "over the band" with no number and "30 over, push" until mustNot caught it); new `mustNot` traps read the reading as the gap and a zone 1–3 reading. Reason: the Steady power default moved from 140–170 W (across the zone 2/3 edge at 200 W FTP) to 155–180 W (inside zone 3, matching heart rate's zone 3 default), so the screen's watts and gap changed. Re-keyed by an independent judge from the rendered screen alone, without rider answers or scores: 10 right and 13 wrong samples, 0 misgrades, evidence on screen.
- 2026-12-20, live-11: screen changed (band text) but the key does not depend on the band; unchanged.
- 2026-12-20, live-09: `mustNot` adds 7 traps, each skipped when a negation ("not", "n't", "no", "rather than", "rule out") comes up to 3 words before: 4 for reading the creep as a sensor or reading error, 3 for reading it as going faster (speed or cadence up). Reason: an independent reviewer (screen alone, no rider answers) found both wrong ideas passed when the answer also said "same power" (P-350): after, 19/19 right (including ones that deny those ideas) pass, 24/24 wrong fail, keys.test.js samples unchanged plus 2 right and 2 wrong added.

## 2026-12-21, held-out v3, round 12 (independent judge, blind to rider answers)

Kept outside the repo, so only what changed, not the keys. The state of the seven ride tasks now draws the page's own view (Bars while a workout step is live). Rewritten because the right answer changed: hv3-sum-03 (the summary now compares the finished intervals with last time), hv3-hist-01 (the list now says a break costs some fitness and that it can't say how much). Rewritten because Bars shows it in a picture, not in words: hv3-live-02 (no zone on screen, so an inferred zone passes and "it doesn't say" alone fails), hv3-live-04, hv3-live-05. Patterns only, same answer: hv3-sum-02, hv3-group-01. Not changed though it failed a right answer twice: hv3-set-01 ("no saving needed").

## 2026-12-22, a ride of any length is kept when the rider taps Done (ADR 0046)

- Unit keys, not rider tasks: "a ride is kept from exactly one minute" (`test/answer-key.test.js`) and "30 seconds is not kept" (`test/acceptance.test.js`) now say kept from the first moving second. `test/ride-log.test.js`: a stopped ride, and one left more than half an hour, now wait for the rider instead of being dropped. Reason: the button promised "Your ride so far is saved", and a closed page could lose the ride. No task in the bank asks about it.


## 2026-12-22, the start screen is one path with a menu (ADR 0055)

- start-04: the question asked about "the Simulate button", which is gone (every pretend ride is now a demo). It asks the same of Show me a ride; the evidence is "made-up" in place of "Simulat"; key and `must` unchanged.
- Later that day: the Coach's voice row opens its own key box; a key is no longer looked for in Settings first.

## 2026-12-22, Save ride and Discard (ADR 0046)

- ho-13, unit key only (`test/acceptance/tru.test.js`, `live8.test.js`): the line under Stop reads "Then save it or discard it", not "Your ride so far is saved", which wasn't so since a ride waits for the rider's word. Answer unchanged in meaning: stopping loses nothing. The held-out key outside the repo needs the same evidence change before its next round.
