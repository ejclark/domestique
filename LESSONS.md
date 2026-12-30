# Lessons

**New lessons don't go in here** (ADR 0125): each is a file of its own, `docs/lessons/<name>.md`,
so that two pull requests never clash. `node tools/kit/lessons.mjs --rules` prints these rules and the new ones.

Read the Rules below at the start of every session: short rules grouped by
theme, each ending in the ids of the entries it comes from ([4, 10]). Open
an entry when its rule bears on your work. Each round: write the rider's
question and its answer key as a failing test in
`test/acceptance/<stream>.test.js` first, build until it passes, then check
it on the live page. The check fails if an entry goes uncited, a cite names no entry,
or the index passes 5,000 bytes (merge lines, don't grow it). `--archive`
moves entries older than a week to docs/lessons-archive.md, ids kept, so the
rules still cite them. Merge an entry into an older one when they teach the
same thing, and move its id in the rule lines.

Adopted from Eric's mentor (github.com/zpratt/lousy-agents, lousy-list):
spec first and outside-in, fast feedback the agent runs itself, a lessons
file read before edits and added to at the end. Their Vitest and Biome
setup doesn't fit a no-build static page; `node --test`, `node --check`
and the page audit (`npm run audit`) are our fast loop.

## Rules ([n] = entry ids)
### Numbers and sources
- Quote what a source says a number means, in scope, from its table; try thresholds on his rides; a second reader reopens it [1, 2, 12, 164]
- A number breaking its own definition says so; no sourced threshold, no verdict word; settings need evidence at or above; "behind" = vs plan [3, 26, 46, 108, 161, 220]
- A default (gear, plan) says so; who set a value needs a record; a record needs an earlier best [22, 27, 39, 204]
- Know why a source leads [68, 89]
### Tests and checks
- Shortest real case, both modes, his screen, window, server, day; cold, wrong, waits [4, 10, 159, 162, 170, 189, 199, 203, 236]
- Pin numbers, timing edges both sides, file formats by field; odd timing [11, 13, 14]
- Test outcome or every writer of a field; find lines by content; hit? [21, 52, 190, 191, 192, 237]
- Test what CI tests (clean, one deep, own history); never load app.js; fail fast [60, 76, 82, 134, 136, 155, 174, 177, 181]
- Flaky = a bug: force it; slow: profile; teardown [35, 111, 123, 140, 153, 158, 171, 186]
- A new check fails first; edges hold that; phone bugs by phone; scrollers; wake by event; dialogs; a check refuses; measure what he'd see [8, 15, 71, 72, 106, 112, 114, 119, 124, 126, 129, 141, 150, 169, 182, 183, 196, 215, 216, 217, 218, 221, 226, 233, 235]
- Mutate after logic edits; survivors first; no timeout; git diff alone [11, 18, 54, 120]
- Logic (screen lines too): pure functions, both modes, given values; load()/main() read [28, 79]
### Screens and copy
- Marks answer in words; buttons look it; know each job; live line first; one story a view; undo stays [9, 25, 30, 125, 142, 143, 146, 168, 185, 198, 200, 202, 207, 210, 219, 223, 238, 239, 241, 245]
- Missing sensor: dash, not 0; empty says why, what next; sensors agree [17, 34, 98, 100]
- Promise only what a default ride does; tryouts name gaps [19, 97, 99, 246]
- Scope zone selectors (new data-m text: a day rule); prefix part classes; class display beats hidden [7, 43, 103]
- One reload, say so; no tap waits on the network; pop-ups get room; double-tap swaps; deletes say all [20, 102, 116, 131, 149, 176, 229]
### Voice
- Speak effort in the unit the screen coaches; held-state timers survive noise (test) [33, 36, 96]
- The rider's words win: keep, stop; test long talk, others; heard = to its end; no coach line has "stop"; orders hold amid talk [101, 103, 115, 128, 184, 205, 206, 227, 230, 243]
- A longer line fits its time or moves to screen; an ignored act-now line returns in 30 s [47, 53]
### Data, readers
- Compute a judgment once for all [31, 44, 51, 188]
- New input, word, view, switch reaches all callers (app, screens, replay, links, gates) [40, 42, 45, 95, 104, 121, 132, 138, 139, 160, 180, 187, 222, 232]
- Trace new state to readers, hidden too; saved=read back; rehearse whole, cut, mid-ask, mute, next day, word saves set; keep the before; 2 devices 2 rows, random weeks [5, 16, 73, 109, 113, 117, 122, 127, 130, 135, 147, 157, 166, 197, 201, 208, 212, 213, 234, 247]
- Ledger tools take paths by ??; spark: subject first [75, 77]
### Git, push
- Gate pushes on npm’s exit code; pick ADR and spark ids after the last pull --rebase (conflict: renumber) [50, 57, 59]
- ls before creating; git status after mutate; live = files today; scratch /tmp/<v>/; public: listed words; secrets: gate [48, 61, 77, 78, 110, 195, 242]
### Riders and evals
- Full method (key, riders, heuristics) every few features; re-test changed screens + drift sample; held-out stays unread, full [23, 24, 86, 145, 193, 194]
- Score whole transcripts per mode (--suite arc), not moments [32, 80]
- Blind riders read all: opaque names, hidden keys; walk a first run with no sensors on iPhone [29, 38]
- Judge pictures: new reader, plain ask, likeness; draw what pages do [88, 107, 144, 151, 211, 214, 224, 225, 228, 231, 240]
- A task sets its state explicitly, neighbours checked; a rider-model fix is its own re-key push, keys first [55, 62]
- Sim riders stay in real limits (heart vs threshold HR at that power), act on every line [6, 41, 63]
- Several personas an agent, one solo a round; stuck designs: sketch first (real chrome), rank signals by deprivation; pass = named right in a blurred 2 s look; judge it beside its sketch, an app beside kin; ship the sketch, tested by it [85, 90, 91, 92, 93, 94, 133]
### Pictures
- Render the page, not a part; pixel diffs need a control; fixed clock, no animation; deploy cards: shot screens; one context each [37, 56, 65, 81, 87, 118, 152, 172]
- Before redrawing, grep every way it's drawn and fixed CSS sizes [58, 67, 178, 209]
- Fit-test strings, cards, big type; limbs reach marks; frames obey the body, read as lifts; shoot states; words measured; right by wrong; film motion; read pictures [49, 64, 69, 70, 105, 154, 156, 163, 165, 167, 173, 175, 179, 248]
### Performance
- Bank before, after, slow; short loads [83, 84, 137, 148, 244]
- Script a step done twice; derived renders after paint [66, 74]

## Numbers and sources
- **1. Hold time mix-up (Dec 18):** the zone chip read Coggan's typical effort lengths as "can hold". Rule: quote what the source says a number means, and test the label against the source's own words.
- **2. 5% decoupling mark (Dec 19):** TrainingPeaks' 5% mark is for steady rides at easy aerobic pace; long rides held at threshold are above it. Rule: before applying a source's threshold, check its scope against how the rider really rides, and add that kind of ride as a test case.
- **3. More than an hour at threshold (Dec 19):** Friel: a workout over an hour can't average 100 TSS an hour. A load that says so is a sign the threshold is set low, not a big ride. Rule: when a number breaks its own definition, say what that means instead of showing it plainly.

## Short and edge cases
- **4. "No time in Z4" after a 35 s Z5 interval (Dec 19):** a 60 s floor hid the first hard interval. Rule: test the shortest real case (the first interval of a quick workout), not just long rides.
- **5. Record lost while the voice was busy (Dec 19):** state was marked done before the line was spoken. Rule: commit state only after the side effect it depends on succeeds.
- **6. Simulate heart rate 223 bpm (Dec 19):** a straight line on power ran past max. Rule: keep simulated data inside real limits, and test its range.

## Screens
- **7. Day theme painted every zone one colour (Dec 18):** a shared `[data-m]` fill rule beat the zone colours. Rule: style zone parts with scoped selectors; the audit checks each role's colour in day and night. Hit again by live8 (13f6b54): a new text with data-m (the status line, the countdown) took the metric's colour by day; any new data-m text gets its own day rule in the same push.
- **8. Capital width 0.67 em missed a collision (Dec 19):** the measuring stick was off. Rule: calibrate every audit check against a known past bug before trusting it.
- **9. Interval-average ring sat on the zone digit (Dec 19):** Rule: check every new mark on the live page against the text already there, and drop it if another view already says the same.
- **10. "−2 bpm" spilled out of its button (Dec 19):** only power mode had been looked at. Rule: check both coaching modes (power and heart rate) live.

## Tests
- **11. Tests ran the code but didn't pin it (Dec 19):** a planted bug survived 61% of the time in the coaching core; a zone edge could move by a tenth of FTP and every test still passed, and the voice timing survived 89% of planted bugs. Coverage said these lines ran; it couldn't say they were checked. Rule: every sourced number and every timing edge gets an answer-key test on both sides of the edge (59.9 s and 60 s), and `tools/mutate/run.mjs` on the module after any logic change. A survivor is either a missing test or a provably equal change (note which).
- **12. Expected values written from the wrong zone table (Dec 19):** 230 W on a 200 W FTP is Z5, not Z4; a settling check reads six samples back, not five. Rule: work out each expected value from the source table or the code's documented rule, never from memory, and let a failing test correct the test before the code.
- **13. Voice wrinkle found while pinning (Dec 19):** a warning may cut in on a status line still playing, yet right after that line ends it must wait 8 s. Pinned as-is; a candidate fix is to measure the quiet gap from the end of the last line. Backlog, not a bug the rider has hit.
- **14. Round-trip tests let a wrong field number pass (Dec 19):** the FIT writer passed its tests through our own reader, yet 65% of planted bugs survived, because the reader only looks at a few fields. Rule: for a file format, check one small file field by field against values worked out from the format's own profile, and decode a real export with the vendor's tool (Garmin's FIT SDK) before shipping.
- **15. The bug planter mutated numbers in trailing comments (Dec 19):** "1989-12-31" in a comment counted as five uncaught bugs. Fixed in the tool, with a known case in its own test.
- **16. Paused seconds leaked into the summary (Dec 19):** pause held the live stats, but the summary rebuilds from the logged samples, so its zones still counted paused time. The live check caught it. Rule: a new state that changes what counts (pause, stop, demo) gets traced through every reader of the samples (live stats, summary, laps, FIT, history), with a test at each.
- **17. Missing read as zero (Dec 19):** a strap-only ride showed normalized watts and kJ as 0, because the power window filled gaps with 0. A zero claims the rider made no power; a dash says we didn't measure. Rule: any number built from a sensor reads as missing when that sensor never reported, and a sample ride without that sensor is in More so the live check covers it.
- **18. The bug checker had its own blind spot (Dec 19):** markup in a template string spanning several lines, and numbers in a quote with an escaped apostrophe, were treated as code, so the tool reported false survivors (why.js read 12%, sources.js 0%; both really 100% / nothing to plant). Rule: when a module's score looks wrong, read the survivors before writing tests; a survivor in wording is a tool bug, fixed in the tool with a self-test case.
- **19. A promise must match the default ride (Dec 19):** the first draft of "speaks only when it counts" listed "a new best", which only Lab says. A test now checks that no promise names a Lab-only behavior.
- **20. A deploy isn't atomic for the phone (Dec 19):** right after a deploy, one page load got the new page but a module failed (likely a brand-new file not yet served everywhere), so the whole app was dead: "Build dev", blank checklist. Cache-busting stamps can't help when the file itself isn't there yet. Rule: the page has an inline boot guard that reloads once if the app hasn't started in 8 s or a script fails, then shows a message instead of looping; the app announces when it has started.

## 21. A source-pattern test that watches one call misses the other
The drift fix checked only renderRide calls, but renderFatigue is what sets drift. Test the outcome (the grid value), or every call that writes the field.

## 22. A first value isn't a record
The summary called every length a "new record" on a first ride (5 at once), which cheapens the word. A record now needs an earlier best to beat; the first ride says its bests are saved.

## 23. Features checked one at a time hid a severity 4 all night
Ten features each passed their own live check, but only a whole-app test with a new rider found the heart-rate guide sending them to push harder on short intervals. Run the full method (key, blind riders, heuristics, sensei) after every few features, not only per change.

## 24. Cutting can bury answers
Moving lines into a collapsed section dropped two answers testers had before (recovery, the VO2 dose) and garbled others when reworded. Retest the same questions after a cut, against the earlier score, before calling it better.

## 25. Separating hue isn't the same as separating attention (Dec 19, round 13)
I moved zone 4 away from amber by hue and the test passed, but the new lemon yellow became the brightest block on the night screen and a new rider still half-read it as a caution. A colour check should also ask which element draws the eye first, and whether that element is the instruction.

## 26. A verdict word costs more than the number it sits on (Dec 19, round 14)
"Easy ride as planned" was chosen by largest share, so 55% in and 46% over earned "as planned". A new rider stopped reading at the verdict. When a rule picks a verdict word without a sourced threshold, state the numbers and leave the verdict out.

## 27. A guess shown as a fact (Dec 19, W3 first run)
The start screen showed FTP 200 W and max HR 190, our starting guesses, as if they were the rider's own, and a new rider who didn't know their FTP had no way to tell or to fix it. Rule: any default that shapes coaching says it's a guess until the rider sets it, and says how to get a real one.

## 28. `?.` hid a wrong id (Dec 19, W3 first run)
Step 3 read `$('mode')`, an id that doesn't exist, so it always said "FTP" even when coaching by heart rate; optional chaining turned the typo into a silent wrong answer. Rule: build screen lines in a pure function tested in both coaching modes, and pass it values, not lookups.

## 29. No route for the rider without the gear (Dec 19, W3 first run)
With nothing connected, or on a phone without Bluetooth, step 1 gave a count or "Needs Chrome on Android", never the way to see a ride at all (Simulate, one tap away). Rule: walk the first run as a rider with no sensors and an iPhone, not only as one who has both.

## 30. A shape or a dash with no words is a riddle mid-ride (Dec 19, W2 rounds 1-3)
Heuristic walkthrough of Focus, not yet blind-checked: the next step showed as an unlabelled dashed box, a missing power meter as a huge "--" over an empty bar on the top row, and the uncoached heart-rate row as a bare "below guide". Each asks the rider to work out what it means. Rule: every mark that answers a rider question carries its answer in words (what, how much, when), the coached row sits on top, and a cue on a metric the rider shouldn't act on says which metric to follow.

## 31. Two readers of one judgment drift apart (Dec 19, W4)
The coach judged "settling" before adding the newest heart rate, the screen after, so "Ease 6 beats" played over a calm "coming down" screen. A replay check that compares every spoken line with the screen at that second found it. Rule: a judgment shown and spoken is computed once, on the same readings; keep the line-vs-screen check in the replay score (contradictions must stay 0).

## 32. A replay that can't ride the mode can't score it (Dec 19, W4)
The heart-rate replays had a rider chasing the power target, so heart rate sat near 210 (max 190) and nudges looked 4% effective; the zone clocks never ticked, so every interval "added little VO2 work". Rule: before trusting a harness score, read one full transcript per mode and check the simulated rider is doing what the screen asks, inside real limits.

## 33. Graded in a unit the rider wasn't shown (Dec 19, W4)
Coached by heart rate, the rest line said "averaged 179 watts, under target" to a rider who held the heart-rate band, and eased the plan for it. Rule: a verdict or number spoken about the rider's effort uses the unit the screen is coaching; the replay check flags a verdict in the other unit.

## 34. An empty answer with no reason (Dec 19, intervals.icu)
The first intervals.icu read said "No power curve for the last 6 weeks yet" and silently dropped the FTP date it promised, so the rider couldn't tell a bug from missing data or know what to do. Rule: when a read comes back empty, count what was there (rides, their source, which carry the field) and say the likely reason and the next step; show "date unknown" rather than leaving a promised field out.

## 35. A cleanup raced the process it cleaned up after (Dec 19, e2e)
The first nightly `npm run e2e` passed every scenario, then crashed deleting Chrome's temp profile while the killed Chrome was still writing to it. It had never run on a machine with Chrome before it reached CI. Rule: wait for a child process to exit before removing what it writes to, and never let teardown fail a run whose checks passed.

## 36. One noisy second reset the coach's clock (Dec 19, eyes-off live-07)
A rest ridden 7 W over its ceiling never got a word: power noise dipped to 110 W every few seconds, and each in-band second restarted the 15 s out-of-band clock (and chimed "back in"), so the clock never ran out while the screen said "over your band" all along. Silence plus the "speaks when you drift" promise told 3 of 3 blind riders they were resting right. Rule: a timer that needs a state held for N seconds must not be reset by one noisy reading; test it with a rider who hovers at the edge with real noise, not only clean steps. (Fixed in rests; intervals have the same pattern, left to W4 because the fix re-keys three frozen tasks.)

## 37. Two renders of the same commit aren't pixel-identical (Dec 19, deploy shots)
The first deploy-shots runs kept "changed" screens the commit never touched: a spinner mid-turn, then, with animations frozen, still 2-7k faint pixels (text edges, a hairline divider) from sub-pixel layout. Rule: any pixel comparison gets a control run (same commit both sides, must keep nothing) before its results are trusted, and keeps a pair only on a visible change, not any change.

## 38. A file name told blind riders the answer (Dec 19, parts)
The first blind prompts pointed at images named `arc-over.png`; caught before any rider ran. Rule: anything a blind rider can read (paths, alt text, captions) is part of the test; give images opaque names and keep the key in a file they're never shown.

## 39. No record isn't proof of a default (Dec 19, W6, F-16)
The summary called a typed FTP "the app's starting value, not yours" whenever Settings held no date for it, and a fold below said "set in Settings". The rider had typed that number in; a value typed before dates were kept, or typed equal to the default, leaves no stamp either. Rule: a claim about who set a value needs a record that proves it; with none, say what is known ("no date recorded; the app also starts at 200 W") and claim neither, and state each setting a number rests on once, in one place.

## 40. A fix the eval renderer never drew (Dec 19, F-1/F-2/F-3)
09f96e9 wired sensor-loss fallbacks and the near-max line into app.js, and its unit tests passed, but the blind-rider screen builder (tools/ux-eval/screens.mjs) called watchItems and renderInstructions without the new inputs, so riders at ae29dcb still saw "All clear" and "follow power". The replay harness didn't speak the spotlight either. Rule: a new input to a surface goes into every caller (app.js, screens.mjs, tools/replay) in the same push, and the acceptance test asserts on the rendered prompt (liveScreen), not only on the pure function.

## 41. A simulated heart that lives near max (Dec 19)
The replay rider's heart rate is 95 + 0.42 W plus up to 18-25 bpm of drift, so a 153 W steady ride reads 179 and a threshold block 189 on a 190 max (threshold 173). Once near max started to overrule the band, two frozen keys moved (live-06, live-12). Rule: before trusting a simulated screen for a heart-rate rule, check the rider's heart rate against the profile's threshold heart rate at that power; a fix to the model belongs to the replay owner and re-keys tasks, so it is its own push.

## 42. The renderer showed a screen the page never drew (Dec 19, W3 start, F-23/F-41/F-33)
The blind-rider start screen stacked all three setup steps at once, while the page showed one step at a time and hid Start until step 3; it also dropped the cards' load the page showed. So "Start without power" was asked about on a screen where the rider could see the pedal row, which the page never allowed, and "no load on the cards" was a renderer gap. Rule: the screen builder renders the page's state for the task (which parts show, in which order), and a new page word lands in screens.mjs in the same push; read both side by side before trusting a finding about layout.

## 43. A variant name became a layout class (Dec 19, parts)
Pieces tagged their outer element `pt-${variant}`, so a variant called "grid" or "bento" picked up the inner grid's layout rules and squeezed everything into half the width; it took a screenshot to see it. Rule: name a piece's own classes with a prefix no layout class uses (`pt-c-`, `pt-s-`, `pt-view-`), and test that no outer element carries a layout class.

## 44. Two judges of one step drifted after the workout ended (Dec 19, live8)
After the last step the watch line judged a heart rate near max as a steady ride (no step) while the coach still held the cool-down's "easing" effort, so the replay heard "stay under 255 watts" over a screen that showed no near-max state. The replay's line-vs-screen check caught it once the screen carried the near-max state. Rule: every input a shared judgment reads (here the step's effort) changes in the same place for every reader, including the plan finishing, and the replay screen carries every state a spoken line can refer to.

## 45. The prompt builder drew drift the app hides (Dec 19, live8, not fixed)
screens.mjs passes raw drift to Focus and the spotlight, but the app shows drift only through driftCue (no plan, Lab drift tip on, 20 moving minutes). live-08 and live-09 (steady heart-rate ride, 15 min, no Lab) show a drift line and a "drink" voice line no default app ride shows. Fixing the builder would bury live-09's answer and re-key live-08, so it waits for a decision (ungate drift on heart-rate rides, or re-key both at 20 min with Lab on). Rule: when a surface reads a gated value in the app, the prompt builder reads it through the same gate, or the task names the gate in its state.

## 46. A floor below the value isn't support for it (Dec 19, W6, F-37)
The FTP check said "Don't lower it: yours is at least 184 W" on a 200 W FTP. A lower bound under the set value argues for neither keeping nor lowering. Rule: a verdict that keeps a setting needs evidence at or above it; under it, say what the evidence proves, that it can't confirm the setting, and the test that would, with both sides of each edge tested.

## 47. A longer spoken line crowded out an urgent one (Dec 19, W6, F-42)
The first "still counts" line for a missed interval made the rest's step line about 3 s longer, and the warning for a rest ridden hot never got a turn (w4's replay test caught it). Rule: an addition to a spoken step line fits the time of what it replaces (speechMs), or it moves to the screen; run the replay suite after any voice wording change.

## 48. Two builders, one /tmp (Dec 19, technique variants)
Variant B's review contact sheet came out stale because the parallel builder wrote its own `/tmp/sheet.py` over mine. Rule: in a fan-out round, keep scratch files in a directory named for your variant (`/tmp/<variant>/`), and look at a regenerated picture's timestamp before judging it.

## 49. A clamped limb looks fine and lies (Dec 19, technique cards)
Inverse kinematics clamps an out-of-reach hand or foot instead of stretching the limb, so a pose with the bench far hand 3 units out of reach drew a plausible arm that wasn't where the move file said (and a bar that wasn't over mid-foot). Separately, a thumbnail's bigger arrow words ran off the card edge, seen only in the phone mock. Rule: test that every hand and foot reaches its mark on each card, and size-check text in the largest type each display mode uses, not just the default.

## 50. Two builders, one ADR number (Dec 19, ADR 0014)
I wrote ADR 0013 from a fetch a few minutes old; another builder pushed their own 0013 first, and the rebase conflicted on the index (and my commit message, trailer and spark text all said 0013). Rule: pick the ADR number after the last `git pull --rebase`, and when a rebase conflicts on `docs/adr/README.md`, renumber yours and grep commit messages, trailers and sparks for the old number before pushing.

## 51. A label and a plan computed two ways (Dec 19, strength P-38)
The short-day switch said "25-minute version" (the cut-off constant) while the plan it produced said "about 20 min" (the estimate), so blind lifters saw two answers to "how long". Rule: a control that promises a number shows the number the result will show, from the same function, and a test flips the control and compares the two.

## 52. A test that reads a screen by line number (Dec 19, W6, F-45)
The fitness line above past rides broke a screens test that compared `split('\n')[2]`, the first ride only by position. Rule: find a screen line by what it is (the first `[button:`), not by its index, so a new line on top doesn't fail an unrelated check.

## 53. Said at the start, silent by the minute (Dec 19, live9, F-49)
The near-max "ease to about 150 W" line was spoken when it appeared, then again only every 3 minutes, so a rider who hadn't eased sat under an amber act-now screen with nothing heard for minutes; blind riders read the 45 s window as "nothing to do". Rule: an act-now line the rider hasn't acted on comes back inside the window a glancing rider remembers (30 s here), in a shorter form, and backs off to a reminder the moment the readings show they are acting (power at the number, heart rate falling).

## 54. A killed mutation run leaves its mutant behind (Dec 19, live9)
`tools/mutate/run.mjs` edits the source file in place and restores it at the end; two runs I stopped with `timeout` left a flipped comparison in preflight.js and spotlight.js, and the full suite still passed with the preflight one (sensor row tone for "off" is untested). I found them only by reading the whole diff before committing. Rule: never wrap the mutation tool in `timeout`; give it the time it needs, and read `git diff` line by line before every commit after one ran.

## 55. A truer simulated heart re-keys five tasks (Dec 19, live9, P-33, not changed)
The replay rider's heart rate is 95 + 0.42 W plus drift up to 18 bpm (25 for the fader) over 20 minutes, so the steady persona reads 181 forty seconds into a 200 W threshold block on a 190 max (threshold 173). A model anchored on threshold heart rate at FTP (63 + 0.55 W, drift about 6 bpm an hour) failed 20 tests and dropped evidence to 26 of 30: live-06 and live-12 lose near max, live-08 and live-09 lose their drift, live-10's zone moves. Two more gaps feed it: replay.mjs gives the coach no threshold heart rate (near max is then 171, under the rider's own threshold), and `askedWatts` ignores "Ease to about N watts", so no persona ever eases. Since F-49 the unheeded near-max line repeats every 30 s, which shows as threshold talk 3.7% to 9.7% in the replay. Rule: a rider model fix is a re-key push of its own: new task states written with their keys before riders see them (held-out style), not a side change in a voice or screen fix.

## 56. A mark that exists isn't a mark you can see (Dec 19, technique engine v3)
The first front-view figure passed "both delts lime" (two lime primitives in the scene), but the arms were drawn after the muscles, so neither showed in the PNG. Rule: a test that counts marks proves they're drawn, not visible; for anything layered (muscles, faults, insets), look at the rendered picture, and draw highlights after whatever can cover them.

## 57. A piped test run pushed red (Dec 19, legs technique round 2)
`npm test 2>&1 | grep -E "^# (pass|fail)"; git push` printed "fail 1" and pushed anyway: the pipe hid npm's exit code, and an acceptance test (test/acceptance/strength.test.js) pins the split squat's set-up words verbatim, so a caption rewrite turned main red for a few minutes. Rule: gate the push on npm's own exit code (`npm test > log && git push`, never through a pipe), and grep test/acceptance for a caption before rewording it.

## 58. A taller card meets a fixed CSS ratio (Dec 19, technique v4)
The bail line made flagged moves' cards three caption lines taller, and the PNG renderer drew them right, but strength.css pins `.st-tech-card svg` to `aspect-ratio: 200 / 275`, so the page would have squashed them. Caught by grepping the CSS before pushing, not by a test or the PNGs. Rule: when a picture's size changes, grep the page CSS for a fixed width, height or aspect ratio on it, and carry the new ratio on the element itself (tested) rather than trusting the renderer.

## 59. Spark ids collided on a rebase (Dec 19, kit)
I logged ten sparks, then pulled: another builder had appended P-150..P-152 meanwhile, so `metrics/findings.jsonl` conflicted and my ids clashed (the audit doc and commit message named them too). Rule: log sparks and findings after the last `git pull --rebase`, right before the push; on a findings conflict keep main's lines, rerun `spark.mjs` for yours (never renumber by hand), and grep docs and the message for the old ids.

## 60. A new file nobody staged (Dec 19, parts state words)
`git commit -a` stages changes to tracked files only. The vocabulary commit imported a brand-new src/state-words.js that stayed untracked, so every local test passed (the file was on disk) while main could not load it; the deploy gate held the site. Run the tests on a clean checkout (`git worktree add /tmp/clean HEAD`) or refuse to push with untracked files under src/, test/ and tools/.

## 61. A stash pop can conflict silently inside a chained command (Dec 19, loop board)
`git stash; git pull --rebase; git stash pop; git add; git commit` committed `metrics/loops.jsonl` with merge markers, and the full test run passed because nothing parses the metrics files. Check `git diff --check` (or grep for `^<<<<<<<`) before committing after a stash pop, and stop the chain on a non-zero pop.

## 62. A rider who never eases hid a coach that flips (Dec 19, P-33 + P-126 re-key)
With the truer heart (per-profile line, 2%/h drift) and riders that act on "ease to about 150 W", near max resolves within a minute or two, as it would on a real ride, but on a heart that runs hot the coach then says "push above 190" the second heart rate dips under 1.02 x threshold, and the rider is back near max a minute later (P-192). The old rider sat near max for whole blocks and never eased, so the flip could not show. Picking a task's hot-heart state also took several tries: most (start, size) pairs landed between flips at the task's second. Rule: a task that shows a state the rider would act on sets it explicitly (state.heart), and is checked across neighbouring values (here 25-32 bpm from 980 s all show near max with no push heard), so one small model change doesn't move its answer.

## 63. A margin on the judgment didn't stop the flip it was for (Dec 19, P-192/P-193)
A 4 bpm release margin on near max looked like the fix for "ease to 150" / "push above 190" every minute, but a replay with a rider who does ease (3 x 8 min threshold, heart 5-30 bpm over its line) still heard 9-30 ease/push flips inside a minute (10-38 without it): heart rate falls 4 bpm within seconds of easing, the push follows 15 s later, and heart rate is back near max 20 s after that. What stopped it was not pushing back up to the band near max ran at until the band changes. Also: the "before" Show ride was clean on the owner's numbers (169 of 190); the hot heart showed in the free Simulate ride and the Simulate workout. Rule: before shipping a fix for a coaching oscillation, count it in a replay with a rider who acts on every line (before and after), and measure which demo path actually shows the bug before saying which one it was.

## 64. A new status line wider than its slot (Dec 19, P-210)
My first words for the coached row after near max lets go were "HR came down: build back by feel", 32 characters at 17 units from x 172 on a 388-wide panel: about 100 px past the edge. Every test passed and the audit was green, because no test and no audit state renders that row in that state; I caught it only by reading the slot's geometry before committing. Rule: a new string on a fixed-width SVG row gets a width test against its slot (characters x font size x 0.58 <= the room), in the same test that pins the words.

## 65. A virtual clock that still followed real time (Dec 19, P-225)
The pixel harness runs the page on virtual time, but until `ride()` stopped its pump the clock followed real time, and `ride()` stopped it only after awaiting its imports; the Show me job never called `ride()` at all. So a control run of one commit against itself kept five screens: the demo had run on for however long each real step, font wait and screenshot took (up to 7.5% of pixels), and the preflight's 500 ms repaint, set during boot, sat at a different phase against the rider's readings ("94 W" vs "104 W" on Stopped). Small demo diffs on real deploy cards were this noise. My first fix's two-captures-in-a-row check then shifted Settings 13 px, because a beyond-viewport capture reflows the page. Rule: anything a screenshot depends on must be on the virtual clock from a fixed instant (`__px.hold()` right after boot, before any await), and every change to the camera is proven by a control run that keeps nothing, not by unit tests alone.

## 66. A derived view drew the whole catalogue a second time (Dec 20, shadcn absorb)
The gallery's Built from rows came from drawing every piece in every variant and state, on page load, before the gallery's own pass drew them all again: about 80 ms more in Node, a few hundred on a phone, and ?only pictures paid it to show one piece. An independent architect review caught it, not a test. Rule: anything derived by rendering runs after first paint (idle callback) or reuses the paint's own pass, and picture modes skip what they don't show.

## 67. Two names for one picture pattern (Dec 20, setup steps)
The brief said "the lifts with setup.frames" are the ones riders called unsafe, but half the named lifts (db-bench, incline-press, seated-ohp, rdl, sl-rdl) drew their first step a different way: a hand-made mini/miniSide panel inside a full-size card, which the engine change alone never touched. Caught only by rendering and looking at each named lift. Rule: before changing how a pattern draws, grep every way the code draws that picture (here frames, mini(, miniSide(, stepBadge() and check the named examples use the path you're changing.

## 68. A leader judged by its talking points (Dec 20, shadcn absorb)
The owner relayed a principal architect's pick, shadcn/ui. My first pass judged it on the usual talking points (published research, accessibility claims), found little, and took two ideas. The owner: if the usual talking points miss yet it leads, that gap is the signal; something is not on our radar. A second pass on why it leads (adoption loop, a CLI and docs built for coding agents, behavior contracts, whole-screen blocks) found a dozen ideas the first missed. Rule: when a respected source recommends something or it leads its field, run a "why does it lead" pass (absorb step 0) before judging; if its lead isn't explained by what you found, keep digging, don't conclude.

## 69. A new card type overflowed its caption band (Dec 20, gear cards)
The first "Your gear" render ran two captions to six lines (the band holds five) and put two label boxes over each other; no test covered a card type that isn't a move file, and only the PNGs showed it. Rule: a new kind of card gets the size checks the technique cards have (caption lines <= CAP_LINES, label boxes inside the picture and apart, text widths) in its first test, before the first render.

## 70. An angle blended the long way (Dec 20, way-in loop)
The first way-in frames for the close-grip press pushed the dim far foot through the floor: figure.js blend lerps a foot angle, and sitting (180°) to lying (0°) went through 90°, toes straight down. Every key card was fine; only the in-between frames showed it, and only in the PNGs. Rule: an angle interpolated between two keys turns the short way (half a turn: the side that stays clear of the floor), and a motion test checks every in-between frame against the floor and the hands, not just the keys.

## 71. A fixture with extra text hid its own edge (Dec 20, part health)
The "one character is something" case drew a dash plus the words "no reading", so a planted `text.length > 1` still passed; the bug planter caught it. Rule: an edge fixture holds only what the edge is about (the dash alone), and the mutation tool runs on any new checker before it ships.

## 72. A rewrite dropped an argument, and every test still passed (Dec 19, E-1 back)
6ec340f passed the workout step to every near-max reader; 20 minutes later 6746b9f rewrote the watch line's call and left the step out, so the voice said "near your max" inside the plan's band again. The unit test read heart-guard alone, and the acceptance replay rode the new default rider, who has a threshold HR, so the bug's condition never came up. Rule: a regression check proves it can still fail: plant the bug it guards after changing riders or defaults (the eval gate's header says how), and give the sweep the rider profile the bug needs as its own axis.

## 73. Two readers of one ledger drifted, and the bar read a re-test (Dec 20, process audit)
`rounds.mjs` learned the newer held-out banks (`hv<N>-*` task ids) and folds each into its own round; `next.mjs` still read only `ho-*` as held-out, so round 10's v3 riders were counted as tuned (tuned n 135) and the bar's held-out check read a 6-task v1 re-test (1.00, n 18) instead of the full v3 set (0.89, n 45). Rule: when one reader of a ledger learns a new id shape or round kind, grep for every other reader in the same push (`rg "ho-" tools/`), and a partial round is marked a slice so no reader takes it for the full set.

## 74. The same deterministic step, done by agents again and again (Dec 20, process audit)
A blind rider costs about 155k tokens of fixed overhead whatever it does, and builders hand-walked lens triage, key checks and round reports that a script gives the same answer to. The owner, Dec 19: scripts cost tokens once to write and are free to run. Rule: if an agent does the same deterministic step twice, script it, and log tokens per round before and after (metrics/round-cost.jsonl).

## 75. Templated sparks fold into one (Dec 20, F-68)
The efficiency audit's first breach sparks shared one sentence frame, so sparks.mjs folded them as near-duplicates (word overlap 0.6+) and only one reached the top 10. Rule: a machine-written spark leads with its own subject and a hint in distinct words, keeps the shared frame short, and its test checks the pairwise overlap stays under FOLD.

## 76. A test pinned to what history happens to hold (Dec 20, P-290)
My close-out CLI test picked "the last commit that touched push.mjs" as its sha and asserted which lenses it routes to; the lens set changes the moment the next commit touches that file (mine did), so the assertion was true only until push. Rule: a test that reads real git history asserts only what holds for any commit it could pick (the lens the picked file always triggers), or builds its own temp repo.

## 77. The bug planter wrote to the real ledgers (Dec 20, P-290)
Running tools/mutate on close.mjs flipped `typeof f.ledger === 'string'`, so the test's temp paths fell back to the defaults and the mutants appended junk fixed rows to metrics/findings.jsonl, metrics/reviews.jsonl and the shared kit stream log; I saw it only in `git status` before pushing. Rule: a tool that writes ledgers picks its paths with plain `??` (no comparison a mutant can flip), and after any mutation run, `git status` and the project-folder logs are checked before the commit.

## 78. A new test file overwrote an existing one by name (Dec 20, focus10)
I wrote `test/focus.test.js` for the ranking focus without looking; the repo already had one for `src/focus.js`, and Write replaced it. Only `git status` showing `M` instead of `??` caught it before the commit. Rule: before creating a file, `ls` its path (or `git ls-files <path>`); a new file must show as `??` in `git status`, and a test file is named for its module's folder when the bare name is taken (`test/loop-focus.test.js`).

## 79. A dated repo setting leaked into undated unit tests (Dec 20, focus10)
The first focus build made `rank()` read metrics/focus.json by default; the sparks tests use random words (bench, curl, squat) and fixed dates, so they started failing only because "today" fell inside the focus window, and would have passed again on Dec 22. Rule: pure functions take dated or repo-wide settings as an argument with a neutral default (null); only `load()`/`main()` read the file.

## 80. Moments passed, the workout didn't (Dec 20, arc evals)
Every frozen task asks about one second, and they passed; a whole heart-rate VO2 workout heard end to end graded each interval in watts the rider wasn't shown, five times word for word, never named the last interval, promised a heart-rate drop in every rest and never followed up. Rule: score whole transcripts too (`--suite arc`), and have blind listeners hear the arc before trusting a builder's own checks. A related trap: a silence metric that counts any speech rose when halfway lines filled silences out of band without addressing them; gate the new line on being in band and let it yield to corrections, then compare the metric against main ride by ride.

## 81. A camera that skips a view hides its slips (Dec 20, UI audit)
Struck-through trace labels and a zone frame on a digit had shipped unseen: the deploy camera never shoots Workout, Lab, the group ride or heart-rate mode. Rule: before trusting deploy cards for a screen, check the camera shoots it (P-318).

## 82. A test that passed everywhere but CI, and a failure that took 6 minutes to say so (Dec 20, deploy queue)
fe2a56c added a CLI test that read git history. push.mjs tested a full worktree, so it passed; CI checks out one commit deep, so 8 runs in a row failed on it. Each held the deploy queue 6 minutes, because the test process lingered after printing its summary and the gate waited for an exit code, while other builders' pushes queued behind. Rule: test what CI tests (push.mjs now tests a one-commit-deep copy), and make a failure fast: the gate answers from the test summary. (Not `--test-force-exit`: it cut one file short and 12 tests silently stopped guarding deploys, P-319; a test-count floor in test/floor.json now fails the gate and push.mjs on any silent drop.) Time to first failure is a budget in the efficiency audit.

## 83. Three instructions on what to read disagreed (Dec 20, context budget)
brief.mjs told builders to read the last entries of LESSONS.md; builder.md and CLAUDE.md said read LESSONS.md, so a builder loaded between 1.9 KB and 38 KB of it depending on which line it followed, and the cost of a spawn couldn't be measured. Rule: what a role loads at start is said in one place and measured (`tools/metrics/context.mjs`); every other file points there.

## 87. A half-run fade confounded a pixel rider round (Dec 20, F-43)
A scratch camera for start and summary shots skipped the deploy camera's animation freeze, so one start shot caught Preflight mid-fade (its `rise` runs on real time); three older riders called it "too pale to read" and rated it 2 to 3, where the same screen frozen rated 4 to 5. Caught by measuring that region's contrast across every rider image (stddev 9.9 against 20 and up). Rule: finish or park every animation before a rider picture, and check the pictures' contrast before trusting their scores.

## 88. The text screen showed demo buttons the page hides (Dec 20, F-61)
The start screen's text render kept the practice row (Show me a ride, Simulate) after the first question, but the Ride path hides it (entry.css), so blind riders on the strap-only start read two demo buttons and called the screen crowded; the deploy shot showed the intent tabs instead. Caught by setting the strap-only shot beside the rider prompt. Rule: before a rider round on a screen, hold its text render against the deploy shot of that state and render only what the page draws.

## 89. Copy can't settle a question with three right answers (Dec 20, P-345)
"Which workout is hardest?" has three honest answers on our cards (peak zone, total load, longest at very hard) and the key takes one. Adding minutes at the top level to the hard cards made owner riders reason harder and pick the peak zone: success fell from 3 of 3 to 2 of 4, so it was reverted before push. Rule: when riders split between defensible answers, settle the definition (a stated order, or a key review) before changing copy.

## Performance
- **84. CLAUDE.md sent builders to the whole LESSONS.md (Dec 20, perf1):** the Rules index existed (3c45ff2), but CLAUDE.md said "Read `LESSONS.md`" and the stream-pickup skill said "all of it", so a builder that followed either loaded every entry; both now point at the index, and an entry is opened only when its rule applies. delta: 46,209 B → 6,761 B of LESSONS per builder start (-85%, about 9.9k tokens less per spawn; whole start load 57,619 B → 18,171 B, by tools/metrics/context.mjs). Rule: bank each performance change here with its measured before and after numbers.
- **85. One agent can ride as three riders (Dec 20, planning):** a blind rider costs ~155k tokens of fixed harness setup whatever it reads, so docs trims barely move rider cost; the number of agents does. One agent answered tuned batch 1 as riders A, B and C, against three separate riders on the same file. delta: 3 agents 500k tokens → 1 agent 172k (-66%); task success 93% vs 87% (separate riders failed live-09 three times on one wording), ease means within 0.5 per task; answers varied more, not less (word overlap 0.42 vs 0.75, ease spread 0.54 vs 0.28), so separate riders were the clones. Rule: ride a batch as several personas in one agent, and keep one separate rider per round as the independence check.
- **86. Most deploys change no rider screen (Dec 20, vdom1):** re-rendering every task's screen text at both commits (tools/ux-eval/changed.mjs) showed 9 of the last 10 site commits changed 0 of 30 tuned tasks and 1 changed 4. delta: a typical re-test round 30 tuned tasks → 3 (the drift sample), tuned riders 6 → 3; 7 of 10 commits changed files the text render can't show (CSS, intents), listed as unseen. Rule: re-test only changed screens plus a fixed drift sample (`round.mjs prep --changed-since`); full held-out rounds stay full.

## 90. The better design was outside the kit (Dec 21, sketch-first)
Focus variants had thrashed for days inside the component kit. Twelve freeform SVG sketches from unrelated metaphors (instruments, landscape, body, poster), fed the same data, were judged blind: a letterpress-poster sketch scored ease 6.4 vs the live screen's 5.6, and two held-out riders on new questions both ranked it first and the live screen last. Decorative metaphors (plant, flock, hourglass) lost space and words. Rule: when designs thrash, sketch whole screens as art first, show the owner all of them unscored, judge blind, confirm with a held-out round.

## 91. Riders ranked what Focus needs only when given less (Dec 21, deprivation)
Asked what a screen should show, riders praise whatever is there. Shown only power and asked to add signals one at a time (tools/ux-eval/deprive.mjs), 6 riders at 4 moments agreed: glance = time left + target (or the instruction in words for feel riders), rest = time left + what's next, last 30 s = time left alone; speed, W/kg and the coach's line as text were never wanted, cadence barely. Rule: rank a screen's signals by power-only deprivation ladders before laying it out.

## 92. Riders with no clock rewarded big type the owner found slow (Dec 21, glance test)
Blind riders read sketch images with no time limit, so a dense all-caps poster (D2) won ease 6.4, while Eric said it read like a magazine cover and was hard to pull information from quickly. Re-scored blurred (as if glanced at from the bars) and answering only from the first three fixations, riders preferred D3 (want 5-6 vs 4-5), matching Eric. Rule: judge glanceability from a blurred render with a first-three-fixations limit, and weigh the owner's taste as the primary user.

## 93. The owner didn't get the sun, and the build undersold the sketch (Dec 21, comprehension + fidelity)
The sky Focus (sun over the target band) won blind preference against the old Focus, yet Eric said the sun rising and setting felt weird and he didn't get it, and that the drawings oversold what shipped. Both misses came from the gate: riders compared it to the old screen, not asked what it meant, and the build was judged against the old view, not its sketch (which used the whole canvas and drew the controls tiny). A first-glance comprehension check (2 s, "what is this telling you?", no explanation) scored the live sky 4-5 and track 2-3 of 7, while plain bars and a dial with the target arc scored 7. Rule: a design passes only if riders say the right thing unprompted at first glance; sketches reserve the app's real chrome; a build is judged side by side against its sketch before it ships.

## 94. Rebuilding the sketch in the kit lost the art, twice (Dec 21, sketch as the view)
Bars, Dial and Loop passed the side-by-side gate and the 2 s check, yet Eric rated them "Mixed: the sketches are still better across the board". The gate compared by eye, and the rebuild had quietly changed sizes: the time went from 124 px to 88, the bars got thinner, the sketch's Inter became Space Grotesk, the track colour got darker, and a 400 x 560 drawing sat inside the page margins. Drawing the sketch's own coordinates (viewBox = the sketch canvas cropped to the band between the view bar and the controls), with live values bound in and a test that checks every sketch shape lands in place, gave a screen a blind judge mostly couldn't tell from the sketch. Rule: ship the sketch itself as the view, with values bound in, and test it against the sketch file; don't re-draw it in the kit.

## 95. The riders were tested on a view the app no longer opens with (Dec 21, round 12)
Bars became the default ride view on Dec 21, but the text render still drew the old Focus, so held-out live tasks scored a screen the phone doesn't show: on the page's own view "which zone am I in?" fell from ease 4.5 to 2.75, because Bars names no zone. The same render listed text that closed folds hide. Rule: when a default view, fold or order changes, change what the riders read in the same push, and re-run the tasks whose answer it carried.

## 96. A fix said on one hard stroke sent an uneven rider out of the band (Dec 21, P-351)
Leading the minute's voice line with "Ease under 180 watts" whenever the reading was over cost the replay's noisy rider 6 points of time in band (52% to 46%), which no unit test showed. Judged on the last 6 seconds together it cost nothing, and a brief spike hears only "Power over your band" first. Rule: an instruction in a voice line waits for a held state; replay every persona before and after, not only the tidy one.

## 97. The owner waited to hear a coach that a silent check would never play (Dec 21, open mic)
The listening check said "what the coach would hear" and "never asks Claude", yet Eric sat through it saying "I can't hear anything": nothing said that it doesn't talk back, or how to hear it for real. His seven lines also showed that a first-person rule let small talk through, which made-up test lines had missed. Rule: a rehearsal of a feature says before, during and after what it leaves out and how to get the real thing; the first real lines a phone hears become test cases.

## 98. The voice failed 60 times and we only had the count (Dec 21, diagnostics)
Diagnostics from Eric's Pixel showed 60 of 159 voice lines ending in "error", each in about 0.1 s, but the kind of error was dropped on the way, so the cause couldn't be named, and nothing had tried a line twice. The same blob showed the page three versions old, with nothing on screen saying so. Rule: a recorded failure keeps its kind and the state around it; a hands-free path retries, then says it failed in a way that needs no eyes.

## 99. The check was silent, so it proved half the loop (Dec 21, two tries)
The listening check showed what the coach would hear and never spoke, and
trouble with the microphone was only on screen. Eric talked to himself, twice,
and could not tell which link was broken: his mic, the voice, the key or us.
Rule: a check runs the whole loop the rider will use, in the channel they will
use, and names the link that failed.

## 100. We checked that a reading came, never that it could be true (Dec 21, a ride)
A strap read far below the watch worn with it. The app took anything above
zero as real, so the coach would push a rider whose heart rate it could not
see, and the near-max warning could never fire.
Rule: check a sensor against the others before coaching by it.

## 101. The filter was tested on what to drop, never on what it lost (Dec 21, first real ride)
Any overlap with the coach's voice dropped the whole line, and remarks that
didn't sound like ride talk went too: 18 of 34 lines. The coach then asked Eric
to repeat himself and promised to keep notes nothing kept. He quit at 6 minutes.
Rule: test a filter on the words it must keep, with a replay of a whole
conversation; a dropped line stays visible to whoever answers next.

## 102. The reply buttons passed every check and sat on the power number (Dec 21, Eric)
They were big, tested and answered in one tap, and they covered the live
numbers for up to 22 s. Eric: they "stomp all over the current interface".
The same bar had already covered the group panel and pushed Stop off a laptop.
Then Eric's screenshots showed Stop cut off: every check drew the whole 915 px
screen, and Chrome's address bar leaves 813.
Rule: give what appears mid-ride its own reserved place, then walk every view,
the group ride and a laptop with it open, at the height the page really gets.

## 103. A made-up mic that behaves hid the turns that don't (Dec 22, gym buddy)
Every rule passed alone, yet a whole made-up workout broke three times: the buddy's own "say ready" made the lifter's
"ready" look like its echo, its heads-up reset the very clock that triggered it, and a sentence the phone finished late
was cut in two. A look at the page found one more no test saw: rest buttons showing during a set, because a class that
sets `display` beats the `hidden` attribute.
Rule: test a conversation as one long run with the app's own voice, late words and pauses in it; and any class that sets
display gets a `[hidden]` rule.

## 104. The check that would have caught it existed, and nobody ran it (Dec 22, laps by voice)
Overview, Power and Heart rate went live drawing down to the page's foot, 72 px too far, so Pause and Stop sat under the
coach's strip on every ride. The e2e scenario "coach strip keeps every view clear" fails on that in 5 s, but e2e is not on
the push path. The views and the strip were built side by side, each green alone.
Rule: a change to a ride view, the strip or the controls runs `npm run e2e -- --only strip` (with Chrome) before its push.

## 105. A restyle whose tests all passed broke in the first pictures (Dec 22, lifting page)
2,005 tests were green while the times sign between reps and weight had become a grid cell of its own and pushed the two
numbers onto two rows, the lift shrank to a thumbnail, and "medium band" ran over the buttons beside it. The stand-in document
knows words, not places. The camera had shot only the start screen of this page, so a set had never been looked at there.
Rule: before judging a restyle, photograph every state at the phone's real height, with the longest name and the load that
has no number; and let the camera walk the whole thing and fail when a screen scrolls.

## 106. Every touch check passed and Stop still didn't stop (Dec 22, Eric)
Holding Stop selected its words on the Pixel and Android cancelled the press. Headless touches go straight to the page and
skip Android's long press, so no check could see it, and the first test of the fix read the CSS instead of pressing.
On an emulator the first real press showed it: a still thumb selected "STOP", a rolling one lost the hold.
Rule: a bug that lives in the phone, not the page, is tested through the phone's own input, with the old bug as a control.

## 107. Text riders scored the old ride screens 5.3; riders shown the picture gave the new ones 3.6 (Dec 22, picture rounds)
The three views passed every rule we had written: quiet zones, one screen, a cyan zone to chase. Nobody had asked what a
rider needs that isn't there. Shown the real picture, no rider could say from it how long was left or what came next, and 185 W read "on
aim" with 190 to 210 asked, because the aim was a zone and the ask is a band. Keys written from the ride's facts, before
anyone saw a screen, caught both in the first round.
Rule: judge a drawn view from its picture, with questions and keys written from the ride's facts by someone who never saw it.

## 108. The first nudge would have named the back nearly every week (Dec 22, body map)
The sketch lit the area with the fewest sets. Worked through on the real 3-day plan, the back gets 9 sets and the legs about
43, so a week done exactly as planned would still have been told it skipped the back. The sketch's made-up week hid it.
Rule: before a screen says something is behind, run it on a week done as planned; it must stay quiet.

## 109. The app promised "Your ride so far is saved" and could write over it (Dec 22, end-of-ride walk-through)
The Stop button's words were tested, and saving at Stop was tested. Nobody had closed the page mid-ride and come back an
hour later: no Resume was offered and the next Start wrote over the only copy. Walking the seven ways a ride can end on a
simulated phone found it in one run, with the summary 280 px below the screen and a 40-second test setting records.
Rule: for anything the rider can't get back, walk every way it can end (stop, crash, close, full store, twice) and check
what is stored after each, not what the screen says.

## 110. Only a full ride had been tested (Dec 22, Today page)
A kept 20-second test ride ended the day on the Today page, and one tap along the foot broke its way back: each path had
been checked once, on its own. An independent reviewer who combined them found eight faults in three minutes.
Rule: test a day with its short, extra and repeated entries, and give a new page one independent read before asking the
owner. In a public repo, sample people, hours and places come from round, invented numbers.

## 111. The check that failed now and then was right every time (Dec 22, Pause and Stop)
"Coach strip keeps every view clear" failed in some runs and passed in others, was put down to load, and changes went live
over it. The views were sized by a script once a second, so when Chrome's address bar appeared Pause and Stop sat
under the strip until the next turn; the check caught that only when the turn fell between its two looks. It had also
failed in the nightly, which nobody read, and lesson 104 had left running it to memory.
Rule: a check that fails now and then is a bug report: find what differs between runs, then make the check set that moment
up. And a check that isn't in the gate doesn't guard anything.

## 112. A gauge label lost its last digit and the layout check said "ok" (Dec 22, Dial)
"183" was cut to "18" at the right edge. The check asks whether a text leaves its drawing or the window; it did neither. The
scroller round the drawing was 12 px narrower than the page, and a scroller cuts at its own edge. Looking at the picture found it.
Rule: a clipping check measures against everything that can cut (each scroller round the drawing), not only the page.

## 113. Every part had passed and nobody had done a whole workout (Dec 22, pilot rehearsal)
Lesson 109 walked every way a ride can end, and the next page over still lost a whole lift when Chrome closed it; Resume, just
shipped, brought back the readings but not the interval or the sensors. "Ease off", right once, was said every 30 seconds for
half an hour inside the rider's own band. Each showed in the first whole session run start to saved, in 15 seconds of made-up time.
Rule: rehearse the whole session, long and interrupted, before calling it ready, and carry a fix to every page with the same risk.

## 114. The update button existed and never showed (Dec 22, Eric's phone ran the old Dial)
Its test called the look by hand and passed. On the phone nothing called it: looks were skipped during a practice ride and
none came at its end, and one failed look waited three minutes. The page also asked the site which version it was running.
Rule: test a watcher through the events that wake it (open, return, end of ride, failed look), and ask a thing about itself
at the thing, not at the place that describes the newest one.

## 115. "They heard it" was counted when the line began (Dec 22, riders' feedback)
A read-back that a warning cut off after one second counted as heard, so a line the rider never got to refuse would have gone
to a public list. Our own tests let every line play out. Two independent readers each found it, by cutting it short.
Rule: consent runs from the end of a line heard whole. Test every wait for a yes with the line cut, the words barely heard and the yes too late.

## 116. The first tap was lost while the page waited for its own version number (Dec 22, first screen)
The page put its buttons to work only after `version.json` had answered. Two checks tapped sooner, now and then, and nothing happened;
on a slow signal a rider's first tap would have been lost the same way. Making the file 4 s late made it fail every time.
Rule: nothing a tap needs waits on the network. Test the first tap with the network slow.

## 117. Every made-up ride passed, and in the page another voice cut the question off (Dec 22, mid-ride questions)
Nineteen simulated rides said the coach's questions gave way to every cue. The first run in the real page had "I haven't heard
anything yet" cut in two seconds after a question, and in another check the answers to tap never came up, because Chrome's "the
line has ended" can be lost. The simulated ride held only the voice it was built around, and an event that always came.
Rule: before trusting a simulated session, list everything on the page that can speak, and drop each event it waits for once.

## 118. One rider's data showed on another rider's screen shot (Dec 22, start screen)
The camera opened five rider states in one browser. Storage carried over, so the strap-only rider showed the owner's workout
and an easing offer, and the "before" pictures were wrong. Rule: one fresh browser context for each state in a picture run.

## 119. A new "show only this page" rule hid a dialog, and the open dialog froze the page (Dec 22, start screen)
Everything at the foot was hidden unless marked, the group-ride sheet too. 2,186 tests and every browser check passed; an independent
reader found it, with a reconnect that a tap doubled and an easing that trusted a five-week-old read. Rule: after a rule that hides by
default, open every dialog once in a browser; before shipping a change to state or sensors, one fresh reader looks for ways to break it.

## 120. A browser check failed because the bug planter was editing the same files (Dec 22, hush)
Run side by side, the mutation tool's planted bug in `src/hush.js` was served to the rehearsal, which then heard eight lines where one was right.
It looked like a real fault for a while. Rule: while files are being mutated, nothing else reads that checkout.

## 121. The address that opened the ride page now opened something else, and our own links still used it (Dec 22, front door)
The bare address began sending unknown phones to the new front door. Browser checks caught the runs that open it; nothing caught
Today's "Ride page" link and lifting's "Ride coach", which looped a visitor back to the front door. A fresh reader found both by
driving it on a slow line, plus the old screen flashing first. Rule: before an address changes meaning, grep every link and
check that uses it, follow each one as a new visitor, and load it once on a slow connection. (Same day: the owner, a known
rider, was sent past the list and "stuck"; walk it as him too. When the base moved for good, the old version's own links broke
in open tabs: follow those as well.)

## 122. A question the hushed coach only showed was over before it could be read (Dec 22, feature checks)
"Another line has cut in" compared the last line spoken with the question. Hushed, the question isn't spoken, so the last line was always
another one, and each question closed within a second. The test for a hushed coach had no earlier line. Rule: test a silent or muted path in
the middle of a busy session, after other lines, not as the first thing that happens.

## 123. A ship was stopped because a card was measured while it slid in (Dec 22, voice check)
The row is 56 px, but the card it sits in arrives scaled to 98.5%, so a look in the first moments read 55 and failed the gate. Two sessions had
seen it before and put it down to the machine. Rule: measure laid-out size (offsetHeight), not the drawn box, and when a check fails "only here", find why.

## 124. A tap on Pause could press the button that appeared under the finger (Dec 22, ride bar)
Pause splits into Resume and Finish on lift, and Chrome then sends the click to whatever stands there now. On the right half
that was Finish, so two quick taps asked to end the ride. Every test pressed the middle.
Rule: when a press changes the layout under the finger, test the press at both edges, and act on the pointer that went
down, never on the click that follows.

## 125. Pause stood higher with the coach on, and only the owner saw it (Dec 22, ride bar)
The coach's row under Pause came with a Claude key, so the same button had two places. Every check asked whether each layout was whole,
none whether the two agreed. Rule: a control used by feel is measured in every state of the screen, and its place must be the same.

## 126. The effort button was dead on Bars, one swipe after Overview (Dec 22, ride bar)
Overview hides the shared ± while its own drawing is on the page; after a swipe the drawing stayed behind, hidden, and so did the button. The
walk through every view rode with no workout, where Overview draws no ±. Rule: walk the views in the ride that draws the most, in swipe order.

## 127. Coming back to a ride put its whole time into one zone, and nobody had looked (Dec 22, update mid-ride)
Resume after a closed page rebuilt the clock and the averages, so every check passed. The zone clocks, distance and laps had started from
nothing, and the first second back took all the ride's minutes into its own zone. Comparing every number on the screen before and after
the page loaded found it at once. Rule: to test that something survives, compare the whole screen before and after, not the fields you thought of.

## 128. The mic "cut off" on a computer while every listening test passed (Dec 22, mic cut-off)
The test microphone heard only the rider, as a headset does. Beside speakers the coach and the rider come back as one line; it was judged whole,
as the coach's echo, so the coach talked on and the words were lost. Rule: a stand-in for a device must carry what the room adds (desk.mjs), and "still" in a report means the tests can't see it.

## 129. A check passed four times and stopped the deploy the fifth (Dec 22, mic cut-off)
The update rehearsal said "update" whenever the page was ready, and now and then that fell in the half second between two microphone sessions, where
words are lost. Forcing that moment failed it every time, on the old code too, so the change under test was innocent. Rule: for a check that fails
only sometimes, find the moment it depends on, force it on the old code, and wait for that moment in the check; never just run it again.

## 130. The first real feedback issue reached nobody (Dec 22, a ride's feedback)
GitHub's form names the label `feedback`, but the repository had no such label, and GitHub drops an unknown one without a word. So the owner's first note
(#41) sat outside everything that looks for the label. The sending was also tested one note at a time, never a ride's worth: 16 taps for five.
Rule: a hand-off to an outside service is checked from its far end, on real settings, and a flow is rehearsed with a real ride's amount.

## 131. A double tap on one screen worked the button under it on the next (Dec 22, discard)
Start ride came up right under New ride, so the second half of a double tap started a ride nobody asked for, and left it open. The finish screen
ignored early taps as it opened, never as it closed. Rule: when a tap swaps the screen, the next screen's button in that place ignores it too; press it twice in the check.

## 132. Loop kept its own rough zone bar for days after the shared strip was good (Dec 22, zone strips)
Loop and Bars were written exceptions to the shared gauge (ADR 0050), so no check asked again, and the owner saw the gap first. Rule: an exemption
from a shared part is debt: list the exempt ones, and look at each again whenever the part changes.

## 133. Dinner looked like someone else's app (Dec 22, one family)
It shipped with a theme of its own, judged on its own, and he had just seen it as a sketch he liked. Beside the other four it was the odd one out
at once, and so were their buttons: five fills for "press this first". Rule: picture a new app beside every other, at phone size, before it ships.

## 134. "Every view" was the first seven, so Pause stood too high on Workout and nobody saw it (Dec 22, Lab mode)
The coach's strip check stepped through the views a fixed number of times. New views and a new order moved Workout past the count, and before that
it had never been in it: with no plan its page is short, Pause stood under the last line, and the strip pushed it down 72 px. The new
check then hung the gate for 240 s with no word: once touched, the page asks before leaving a ride, and that question holds the whole browser. Rule: a check over "every view" walks until the
line ends, and one that leaves a ride answers the page's question first.

## 135. A finished lift could vanish on a full phone (Dec 22, one way to save)
The page wrote the finished lift, swallowed the "no room" error, and then dropped the lift under way, its only other copy. Two open pages wrote
over each other the same way: each wrote back all it had read when it opened. A fresh reviewer of the decision found both, before any code.
Rule: a save is done when it reads back; drop the old copy only then; and change what the store holds now, not what the page remembers.

## 136. The tests were green with a ride page that couldn't start (Dec 22, one way to save)
A merge left a name declared twice in app.js. No test loads that file, so 2,471 passed; only the browser run would have seen it.
Rule: after a merge or a scripted edit, `node --check` every changed file, and wait for the browser run before calling it green.

## 137. The wait for an answer was mostly ours, and the first guess blamed Claude (Dec 22, faster answers)
Replies took about a second and came whole; the coach then sat out timers meant for cues nobody asked for, and beside a class it waited many
seconds. Streaming, the first idea, would have saved a fifth of a second. The first sweep tried two pauses and said "no more
talking over"; every pause from 0.4 to 2.4 s said three times more, and up to four extra calls. Rule: split a wait into its parts, from a real report, before
cutting any, and sweep the whole range of what the cut could cost before saying it costs nothing.

## 138. A page with an address and no door (Dec 22, Today)
Today went live with its own address, and the front door shipped hours later with only the example day leading to it, so the owner's own page could be reached only by way of a made-up person's. Every check opened today.html by typing its address, so none noticed; a paper review of the site's structure did. Rule: a page people come back to has a plain door on the front page, and a test lists the pages and looks for each door.

## 139. The rehearsal of switching it on skipped the browser (Dec 22, home online)
A feature went out switched off, with a browser check that said "no page mentions it". Switching it on was rehearsed with a made-up address, but only in the tests that need no browser: this machine has none, the run said "skipped", and the release stopped on that very check with the rider waiting. Rule: a switch is rehearsed on, whole, before the day (a draft PR runs the browser checks where a machine can't), and a check on it follows the setting.

## 140. Two checks that passed or failed by luck each hid a bug (Dec 22, ride night)
"Discard, then an instant Start" and "undo that" went red now and then on the same code, and read as slow machines. Forcing the unlucky moment made both fail every time: a phone slow to put a ride away took a late second tap as Start, and a line the phone's voice refused left the coach deaf to its words for as long as the line would have lasted. Rule: sweep the gap between a flaky check's steps until it always fails; then decide whether app or check is wrong, and keep the unlucky moment as the check. A third, "feedback sent from a pause", spoke in the quarter second while the microphone reopened (`ear.lost`): a script that means to be heard says `open: true`.
A fourth, Dec 23: the lift check read "5 of 22" while the sixth set was landing, then failed because the reopened page rightly said 6.
A check that reads a moving count allows for the one in flight, both ways.
A fifth, Dec 25: the moving figure, slowed four times on a machine already half as fast, drew four pictures a second and "jumped" by its own rule.
A check that slows the machine on purpose measures the page and slows it less when it is slow already.
A sixth, Dec 26, stopped a release: the same check and the figure's clock each counted slow pictures by their own reading, a few ms apart, and disagreed where a picture took just the limit.
A check that repeats the app's rule is run against the app's own code, with the two clocks out of step.

## 141. A browser check that hung on a question nobody saw (Dec 22, ride night, twice)
Leaving a ride that a finger has touched, Chrome asks "leave this page?", and headless it waits for an answer for ever: one rehearsal sat there five minutes, the next builder's two. Rule: in a browser check, end the ride before leaving its page, or answer with Page.handleJavaScriptDialog as pause-notes.mjs does, and set `p.doing` so a stuck check names its spot.

## 142. Every check passed and he still couldn't find it (Dec 22, screen logic)
The Lab went live with a plain preference filed as an experiment, and sign-in with a door that never said "sign in". No check asked whether a thing belongs where it is or can be found. Ten candidate rules, tried blind on screens as they were when the owner found a problem, caught 5 of his 11; a fresh reader with no rules caught 4, and both missed the preference. "Could two people both be right with opposite choices?" then caught it blind, and a goal told without the place caught the sign-in. Rule: a screen that gains an item walks the lens `information-architecture`; a new page gets a fresh reader and a goal in `tools/loop/doors.mjs`. Our browser check had missed the sign-in too, because it opened `devices.html` by its address: a check of a feature starts at the front door and taps its way there. Still missed by all: what belongs together sitting far apart, and a part that moves when another appears.
Again, Dec 30: a new way to change a weight between sets passed its tests, a browser walk and a reading, and on the live page it wasn't there: it came only after a question that wasn't put. Every test had answered it first. Walk to a new control with only the presses the page asks for.

## 143. A mark that came and went pushed the name it stood over (Dec 23, Lab in Settings)
The beaker got its own line above the view's name, so the name sat lower than it had without one; every check passed, because each looked at one state. Eric saw it in the first picture. Rule: a mark that comes and goes takes no room of its own, and its check measures what is beside it with the mark on and off, on every view, the longest name first. (An absolutely placed mark keeps the spot it would have had in the line only as inline-block; as a block it jumps to the edge.)

## 144. Twelve careful questions lost to one plain one (Dec 23, screen checks)
Questions written from 48 past catches, each with a pass condition and exceptions, were scored on 37 the writer never
saw. They found 10; the lens's rules 17; "what is wrong with this screen's design?" 18, with fewer complaints than the rules.
A narrow question can't see what nobody thought to ask. Rule: before adding a check a model reads, score it on hidden
cases against one plain question; keep it only for what that misses. Distance and movement go to a script. ADR 0069.
The scripts then stopped a release: 20 s of browser here pushed the gate's tests past their five minutes. Read how long
the last release's tests took before adding to them; what needn't block runs after it.

## 145. Two scores from different samples read as a slip (Dec 23, evals skill)
The full voice sweep was meant to run after voice changes. Eighteen such commits landed from Dec 19 to 23 and it ran for
none of them. Scored again, "warnings are never dropped" read 96% after 100%, and went to the owner as warnings the coach
skips. Both halves were wrong: the new run rode 168 rides, not the first run's 84, and in all 6 failing rides the coach had
just said to rest or cool down, so the check was too strict (F-93). A second reader found the first half:
ridden on the same 168, the coach of Dec 20 scores the same 162. Rule: an eval that runs "when X changes" names X in a
file a script reads, and the script says when X changed and the eval didn't run (`.claude/skills/evals/scripts/stale.mjs`); before reporting a rate, read its failures and check the samples match.
A shallow clone hides this: the agents suite counted 50 commits of 872 and said nothing, so fetch the whole history first.

## 146. The front door kept sending its daily rider to the demo (Dec 23, front door)
The big button and the tile started the 2-minute demo; riding was the quiet second choice. It was tested on simulated
strangers only, and they did find the demo. Nobody asked what the person who comes back every day taps. Rule: the filled
button is for the most frequent visit, not the first one; a once-only path is a link beside it. Test a door as both.

## 147. The clock stopped at the first sound, on a tidy phone (Dec 23, first ride after "faster answers")
The report said half the answers came within 1.7 s; the rider felt 10 to 30 and stopped. It timed 8 of 26 questions, counted an answer cut off
after 0.2 s as an answer, and left out silence. The pretend phone heard words as they were said and finished every line in a second, so nothing
in the tests was ever slow. Rule: time what the person gets (an answer heard, or none), count every try, and rehearse on the worst phone and
room we know of; when a report and the rider disagree, the report is measuring the wrong thing.

## 148. The guide said rules load by path; in our jobs they don't (Dec 23, Anthropic's docs)
Our own research had proposed splitting this file into rules that load when a matching file opens, straight from the guide.
A one-line probe rule, a subfolder `CLAUDE.md` and our rider type were each tried in a cloud job first: none loaded, and the
guide has a separate page saying such jobs load less. The split would have hidden rules from every job, with no error.
Rule: before moving a rule to where a tool promises to load it, plant a probe line there in the kind of session that does the
work, and see it arrive. The table: docs/agent-kit.md, What loads where. (Also checked and left alone: `npm test` prints
600 KB, but the recent jobs sampled send it to a file already, so shrinking it would save next to nothing.)

## 149. A button about copies deleted the account (Dec 23, the account page)
"Delete the copies online" took the account and every device's sign-in. The owner tapped it to clear three test rides, was signed out,
and read only "Deleted". The front door then said "Sign in", rightly, and he took that for a fault. Every line was true somewhere in small
print. Each part had passed its own check; nobody had asked where the button belongs or how much it takes. Rule: name a delete after the
biggest thing it takes, ask on a screen that says what goes and what stays, and title the next screen with the new state.

## 150. Three paid runs tested a script that printed nothing (Dec 23, lessons at the edit)
A trial had builders reread the Rules before finishing. The script that printed them cut at the wrong heading, so all three got a title
and an empty list; its first output, on screen beforehand, showed that and went unread. The scoring stand-in in the same trial also skipped
the class two builders had changed, and called their right answers wrong. Rule: before paying for runs, read the whole of what each side
will be shown, and score through the app's own parts, with the old mistake and its fix as controls.

## 151. The careful method tied with just asking (Dec 24, "is it really done?")
22 past pushes shipped green and the owner came back about each. A fresh reader given only the hand-back and one plain question held back
15 or 16 of them and none of 12 fine ones. A 330-word method on top named his exact trouble in 4 and 5 of 14 unseen ones, against 4 and 4
without it: a tie. Reading the code as well found none of six, method or not. Nobody had been asking; that was the gap. The run with the code also
cost three times its plan, since nothing capped what a helper could open. Rule: before writing a method, test the bare question; what was missing
may be the asking. Cap a helper's reading by lines, not by files.

## 152. Finish hung off the top of the lifting screen (Dec 24, the starter pack's first run)
Every one-screen check passed: they measured the workout's own box, which fit. On a real page a build line and an account button stood under
it, so the page was 76 to 115 px taller than the phone, and the start screen's scroll carried over: Finish and the progress marks were
above the top edge. It showed on the first walk from the front door to the last set on a phone-size page. The same walk found that one set
and Finish used up the day, a set nobody ended went silent for good, and How to do it was out of reach once a lift began. Rule: measure the
page, not the part, with everything the page adds; and walk the whole job once, start to saved, before planning what to build.

## 153. The release gate ran out of time, and drawing nobody sees was why (Dec 24, the lift coach's release)
The gate gives the tests 300 s beside the browser run. The release before had passed at 291 s; this one was cut off, printed "0 tests ran",
and nothing went live an hour before it was needed. Nobody had looked at how close it was. A profile showed 85% of every replayed ride was
the plan strip drawing into a pretend screen; giving that screen no size took three rides from 11.5 s to 0.25 s, word for word the same.
Rule: when a check is slow, profile it before giving it more time, and read a limit's headroom on every green run, not on the first red one.

## 154. Fixed what he named, not its kind (Dec 24, the lift animations)
Eric named elbows bending both ways; the fix and its test covered knees and elbows only. Two days later he found weights changing
shape and things teleporting, and rules for what a real body and real gear can't do then found faults in 31 of 46 lifts, among them feet
drawn backward on every bench lift.
Rule: when he names one impossible thing, write down everything that kind of picture must obey, run it over all of them, then fix the shared cause.

## 155. He mirrors the phone, and nobody had turned it (Dec 24, the lift coach on his TV)
Every lifting screen was walked upright only. On the wall TV he turned the phone and Done fell off the screen, with most of the TV black.
Fresh readers of the first wide layout then took a huge "Done" for "you have finished", because no word said go.
Rule: walk a screen the ways it is really held and shown, sideways and mirrored too, and let the word for now lead, not the button.

## 156. Possible is not the same as right (Dec 24, the lift animations again)
All 46 lifts passed rules for what a body and its gear can do, and four fresh readers then found real faults in most of them: a lateral
raise with empty hands, a deadlift bar inside the shins, elbows folding under a hanging weight, a curl that read as another lift.
Rule: after "can this happen?" ask "is it clearly this, done well?" of someone who hasn't seen the code, with planted faults to show how far to trust them; each kind they find becomes a check.

## 157. What a round takes in must count row by row, not when the round ends (Dec 25, a second look at the home online)
Lifts coming to a new phone were saved one by one, and marked as taken in one by one, but told to the lifting list only when the whole
round was over. A page closed in between left lifts on the phone that no list showed, for good. Every test ended its rounds.
Rule: a test of anything that copies or files many things stops it in the middle, opens the page again, and looks at the screen's own list.

## 158. A check that stops its own process breaks its neighbours (Dec 25, the check of a new phone cut short)
A new browser check fetched the live version's files with a call that waits. Six checks share that process: it stood still for about 0.9 s,
so another's 200 ms brush on Finish lasted past a second and ended the ride. That check went red twice; the app was right.
Rule: a check that suddenly fails beside a new one: look first at what the new one holds up; anything slow in a shared runner is awaited.

## 159. Right to those who knew, unreadable to him (Dec 24, the first dry run on his laptop)
The laptop coach passed every check, and he hit ten things in twenty minutes: a 560 px column, a coach that wasn't signed in, an answer gone
before he could read it, "bodyweight" in small print, no word on how to hold anything, 8 lb turning into 20 with only the number moving. The
sizes tested were a TV's, Claude was a stand-in, and every reader knew the lift. "Leave site?" hid the same way: the rig said yes to every dialog.
Rule: before he does, stand where he stands: his window at 100%, the real sign-in, sound off, someone told nothing asking what, how much, how, how many, what next.

## 160. A new calendar knew its own days, and four older rules did not (Dec 24, the four short days)
Twelve tests of the week passed, and an outside read still found ten faults, nearly all where the new calendar met something older: the Today
page showed a lift before the plan began, a page left open overnight kept yesterday, a link picked the same day again on every load, a lift
from another device lost its count of planned sets, and a 25-second move lost the words that belonged to a 15-second one. Rule: when a
screen starts to depend on the date, list who else reads or keeps "today" (other pages, open tabs, links, other devices) and test each one.
Hours later a walk from the live version's own data found an eleventh: set up on a Thursday, the week began that night and Monday asked about
a weekend nobody had planned. Walk it from the day it will really be opened.

## 161. The progress screen gave bad news too early (Dec 24, before it went live)
Its own tests passed, and an outside read still found one missed workout in the first week called "not on track" beside "you can miss 5
more", and a lift called stalled after one session because three of another lift had stood in for it. The tests held each rule at its own
numbers, never the first day it could fire. Rule: try a judgment with the least data that can set it off, and read it beside everything
else on the screen: if two lines disagree, one is wrong.

## 162. Every screen right, the minutes between them wrong (Dec 24, the first whole-workout read)
Written down as one script, screen by screen and line by line, the workout had what no check had seen: a lift that promised to wait and
began after four minutes, "Go" while he was still turning dials, "done" after four seconds saved as ten reps, a question only its own name could answer.
Rule: before a lifting release, walk the whole workout with a lifter who does it wrong (`tools/rehearse/hear.mjs`), and read it in order: what now, what next, waiting for what.

## 163. A label stated a number the drawing didn't have (Dec 24, the bench press)
"Elbows 45°" stood beside an arm drawn at 19°, with 2,900 tests green and four rounds of readers; "the knee stays put" was drawn as a pinned
point and three deadlifts became squats; "low back arches" was drawn sagging and the ruler was happy with the size of the bend. Rule: a test that a
drawing is possible is no test that it is right: measure what the words name (signed, at every moment of the rep) off what is drawn.

## 164. A page was cited that said less (Dec 24, the lift cues)
Two checkers reopened 83 sourced cues: every page was real, and a third of the lines leaned on something it didn't say (a wall, a finish, a depth).
Rule: someone who didn't write a sourced line reopens its page with a neutral question; what isn't there is marked common practice.

## 165. Every still was right and the film was wrong (Dec 25, the moving figure)
Screens passed at seven sizes. Watched as film they cut from a lying man to a standing one, raced after a stall, and a press went toward the head.
Rule: judge a screen that moves by a film of the page's own drawing, at its own speed: the largest step between two pictures, and "which way does it go?".

## 166. Saved sets nobody did (Dec 25, lifting chaos)
A "done" over the coach's own "Go", "one" read as one left, "three left" keeping 4 of 10, two yeses at squats silencing the bench: each took one
ordinary word at a bad moment, and tests written from the code's own phrases found none. Rule: before something is saved, ask what must be true for it
to be real; follow the one word that did it; let made-up lifters who talk like people try it fresh, 100 at a time.

## 167. The picture passed, its words didn't (Dec 25, the way in; the ink figure)
Readers shown the frames could copy the way into a lift; one shown the words found 36 misses, three that could hurt someone. Ink said "feet wide"
while the teaching said "shoulder width". Rule: a picture with words gets two readers, one a half, and both halves read from one place.

## 168. The list that was liked went out with the wall of text (Dec 25, the three steps)
"Too much text" led to one lit line at a time, and the three steps he read while getting ready were gone. "Upper 1" stood on every screen for a day
and meant nothing. Rule: before cutting or naming, list what each line is for; what answers "what do I do" stays, in words two fresh readers get.

## 169. The critics worked and nobody had to run them (Dec 24, the critics)
One evening of real use found 33 faults on a page every check had passed. Rule: a check counts from the day something refuses to go on without it;
show it refuse a planted fault. One reader with seven questions finds more than five readers with one, and settles only what it was shown.

## 170. Every rehearsal used the side door (Dec 25, the first lift)
Six kinds of made-up lifter and three whole walks opened `?day=easy`. Opened as he would, two days before the plan starts, the page said "No workout
today". The laptop's own server also refused a new file type that the test server gave out. Rule: once before a release, open it the way he
will: his address, his server, his calendar day, nothing in the link.

## 171. A stop with no program behind it stopped the test run (Dec 25, the lifting page's release)
Stopping a `claude` that had never started sent the stop signal to a number left over in memory. Here that number was nobody; on GitHub it was at times
the whole run, nine times in a day, with no failing test to show for it. Rule: a run cut off at the same place twice is a fault of ours, not bad luck:
trace the signals (`strace -f -e trace=kill`), don't press retry. And stop only a program that has a process number.

## 172. The critics never saw the 3D (Dec 25, the camera swing)
The walk that makes the critics' pictures runs with no graphics card, so it draws the flat figure, and a new camera swing got a free "nothing changed"
receipt. A fresh reader with pictures from the running 3D app found the cross that hid the very knees it was about. Rule: before trusting a free receipt,
check that the walk can show what changed; if it can't, photograph the running app and have those pictures read.

## 173. Every lift passed the ruler, and twelve still looked wrong (Dec 25, the 3D lifter on the rest of the lifts)
All 48 lifts met every measured rule (joints, balance, contact, no weight through anything) and waited, unseen, while the app showed the flat figure for 43.
Fresh readers who weren't told the lift named 12 in two minutes: open hands, an EZ bar inside the thighs (the ruler checks dumbbells only), a shoulder that caves
in overhead, a camera that hid the back foot or the band. Rule: a drawn thing that passes its numbers goes to a fresh reader the same day; the numbers say it isn't broken, not that it reads.

## 174. A test that read our own history broke the day the history changed (Dec 25, the first merged pull request)
The close-out test ran on "the newest commit that touches push.mjs". The first change to come in by pull request made that a merge of a whole release,
which close-out rightly held, so the test failed in every full clone and the push tool stopped every job. GitHub was green: with one commit checked out
the test skipped itself. Rule: a test builds the history it needs (two commits in a temp folder, `GIT_DIR` pointed at it), and a skip on GitHub means nobody is checking.

## 175. A guideline placed by rule landed on the bench (Dec 25, the words beside the ring)
The words of a guideline were set clear of the lifter's body, looked right on the squat, and lay over the bench on every press. All 135 of them drawn on
one sheet showed it in a glance, and three lifts whose words named no part of the body.
Rule: when code places something on every lift's picture, draw every lift on one sheet and look, before looking at the one screen.

## 176. "Options shows no options" (Dec 25, a reader of the rest screen's pictures)
With the microphone on, a touch in a rest brought three things to one place: the last set, a question about it, and the options, drawn over each other;
with two weights to pick from, the options landed on the clock. Each had been photographed alone, by touch or by voice, never a touch while the voice was on.
Rule: parts that share a place are photographed in pairs, each with each, in both ways of using the screen (walk `rest-touched`).

## 177. Three good drafts, joined: the lesson never began (Dec 25, the lifting screens)
Each draft passed its own tests. Joined, one gave the line under the lifter to how to hold the weight, the other waited for that line before it
moved, so a new lift's lesson stood still for the whole rest. Later the same line said "Weights end over your face", the mistake, with nothing
to tell it from an instruction. Rule: after a join, live each side's own walk on the joined page, and look at every place two sides now share.

## 178. The better-looking picture was the worse teacher (Dec 25, the 3D lifter as still pictures)
Swapping the drawings on the how-to sheet for pictures of the 3D lifter dropped some 30 cues written inside the drawings, and every arrow; it looked right to its builder.
Three fresh readers in a row would rather copy from the old drawings (6, 6 and 5 of 7 against 5, 5 and 4), also after the words and arrows were back: the working muscle hardly shows.
Rule: before replacing a picture that teaches, list what the old one says (words, arrows, marks, color) and have a test hold the new one to it; then ask a fresh reader to copy from each.

## 179. The wrong way he showed was not wrong enough (Dec 25, the camera swing on the rest of the week)
The live curl lesson leaned him back 9 degrees and said "swinging"; its own technique sheet calls it that mistake from 12. Nothing compared the two until every lesson's
mistake was read by the ruler the sheets use. Rule: a picture of "wrong" is measured against the line its source draws, as "right" is.

## 180. At 6 PM the short night was gone (Dec 26, the ride page's readiness)
"Which day is it" was asked of `toISOString()`, the day in Greenwich, so from 6 PM in Iowa last night's sleep was yesterday's and "Moderate session" became
"Hard session is fine". The Today page had met it and worked round it in its own caller; every test ran at 3 PM UTC. Rule: the rider's day comes from `localDay` (day.js),
windows count calendar days, and a rule about today is tested at every half hour of a day in two time zones, clock changes included.
Same day, same kind: Overview chose its drawing by one sum of the slot's height and drew it by another, so a laptop got its parts on top of each other.

## 181. The release was photographed, except the part it changed (Dec 26, the lifting screens go live)
The pictures of a workout, taken after every release, had stopped working when the new screens and the question about usual weights came in; the note
said "Not shot" for thirteen of them and nobody was asked to read it. Working again, the same walk found the set screen 5 px too tall and four
rests cut off at the edge. Rule: whatever runs only after a release runs once before it too (`tools/e2e/release-shots.mjs`).

## 182. The check passed the very arm he had turned down (Dec 26, teaching the judges his eye)
A first check held the chart of the muscles against the bones and called the arm with the red on the triceps side fine: the chart's heights held, the color on the skin did not. Run on the version he
had seen, it said so in a second; run only on today's, it would have looked like proof. Rule: a new check meets the version the owner objected to before anything else, and measures what he sees.

## 183. Nothing was photographed, and it passed (Dec 26, the browser on GitHub)
The first three asks for a browser on GitHub misspelt what they wanted. The lifting screens' tool matched no screen, took no picture and ended green;
three asks in the same second got one name, so the one that failed was handed to all three. Tests had passed each part alone. Rule: a run that did
nothing fails and names what it knows, and a name that has to be the only one is tried twice in the same second.

## 184. "I felt a pop in my shoulder" was nothing (Dec 26, the lifting coach)
The pain list held the joints and the wordings its builder thought of, and its tests used the same ones. A stranger's 90 lines missed 42 on the first try, and a numb arm beside a heavy chest would have been told "today" and not 911. Rule: a list of words is tested on lines somebody else wrote, both ways, and each sign asks what else it can be a sign of.

## 185. The way in was on the page and out of sight (Dec 26, lifts from the laptop)
The laptop's start screen got its Sign in at the foot, where the phone has it. There the page is one screen that doesn't scroll, so nobody could have reached it; every unit
test passed. The first browser walk looked for its words and found them. Rule: a walk checks that the thing to press is inside the window and that nothing lies under or over it.

## 186. Six of ten alarms were the alarm's own (Dec 26, the night's made-up rides)
The night named ten new breaks. Riding each again with the app's own notes beside it left three real faults behind four of them; in six the rule was wrong (a note standing
where the step was read as a new step, zero watts as no reading). Beside them, a check that "timed out" was a ride the account page really missed. Rule: before a fix, play the
break with what the app itself wrote down; mend a wrong rule by what it should have asked, never by asking less, and put each old bug back to see that it still goes off.

## 187. A third button hid the tip (Dec 26, the four-day plan)
"Swap this lift" joined a row of two on the get-ready screen, wrapped to a second row, and the shorter figure pushed the squat's one tip off the
phone. Every test passed: each piece was right alone. A walk of the live page and the new one side by side (`tools/critic/walk.mjs --root`) showed
it as one line, "GONE". Rule: after adding anything to a screen, walk old and new, and read what is gone, not only what is new.

## 188. The bench number nobody held to the bench (Dec 26, the leg lifts)
The words and the small drawing said back pad 85 for the leg extension and flat for the leg curl; the how-to, the big drawing and the 3D man all had one 15 degree slope. Four of
the five agreed because a test read them against one table; the fifth had a table of its own. Rule: a fact shown in several places is read from one table, and the test walks every place.

## 189. The next lift was the one he couldn't fail (Dec 26, the steps up when a weight runs out)
A bench press that outgrew the dumbbells led to a bar over the chest, for somebody with no rack and nobody there. The ladder was judged by how much weight the next lift
holds, never by what happens when its last rep stops halfway. A paper plan for later found it, not a test. Rule: a step the app takes for you is tried at its worst moment,
alone, before it goes on the ladder; what isn't named safe is refused.

## 190. The close-up nobody could open (Dec 26, the coach's questions and the goblet hold)
A close-up of the goblet grip was drawn, tested and called done, on a card the app never shows; the moving figure still had a fist round the handle. Two of the coach's
questions were only heard. All of it passed, because the tests read the parts and not the screen. Rule: a picture or a question is done when a walk through the running app
has it on the screen, from the way a person gets there; a test goes through a whole workout and fails on any question that is only heard.

## 191. The ten nobody did (Dec 26, a set stopped early)
A set stopped at five asked how many it was, got no answer and was saved as ten; the next weight went up on it. A default written over a missing answer looks like the answer
to everything that reads it: 14 places did. Two of the coach's own shortcuts then cleared the mark again ("two left", a yes to an earlier quick set). Rule: what nobody said is kept
as a question on the record itself, every reader of the record is listed and checked, and only the person's own word takes it off.

## 192. Every joint was right and the shoulders still dropped (Dec 26, Eric on the curl)
Checks held each lift's own pose to its numbers, but what he watches is that pose with a bracing laid over it, and that layer tipped the shoulder blades with the effort: 3.4 cm down as the weight waited
at the top, then up again, in nearly every lift. The curl's own file was clean, so was every test. Rule: measure the finished body through a whole rep, all layers on, and let a part move only for a reason the weight gives.

## 193. Three quarters understood, until somebody else wrote the lines (Dec 26, talking to the coach without its name)
The plain words for "done" and "ready" were written beside the lines that tested them: 75% taken at the first try. On lines written apart, 44%. Nine hundred more lines, again written
apart, brought the unseen ones level. Then two fresh reviewers, each writing and running their own lines, found eight faults apiece that none of it had shown, the second as many as the first. The rehearsal had faults of its own: a lifter who did one side of a two-sided set, so honest sets looked cut short.
The words for pain had never been scored at all: one in three ways of saying it was noticed, on the live version too. Rule: what people say, pain first, is scored on lines the builder has never read, counts only; when old and new are compared, both get the same lines, and a surprising miss is first checked in the rehearsal.

## 194. "How am I doing" was read as "what's next" (Dec 26, plain questions to the lifting coach)
A wider pattern for "what's next" also caught "how am I doing", the very question it was meant to leave alone, and read the next set out. All 3,816 tests passed, and the score went up: answered is answered.
Rule: after widening a pattern, count what it takes from its neighbours as well as what it gains; and wordings written by its builder gained 17 points on seen lines, none on new ones, where weights learned from lines gained 19.

## 195. The filter judged a line's first words, and the next line walked in behind them (Dec 26, what goes to Claude)
Lines about money and family were left out by their words, but only where a new thought began. An open one took any line that followed: "how much is it", then an account number, and both went. The count of calls that reached Claude didn't show it; playing private lines close behind harmless ones did.
Rule: what must never leave is a hard rule at the last door, over the whole message (newest words, earlier talk, asides), and is tested by reading what was sent.

## 196. A stuck weight was noticed every time, because nothing was being lifted (Dec 26, the coach without its name joins the laptop)
The score for pain and stuck weights jumped to 100% after a merge that hadn't touched them. The coach's first line had grown to 20 seconds; the pretend lifter said "ready" into it at 16, it was taken for the coach's own voice, and every line was scored before a set had begun.
Rule: a tool that puts somebody in a place checks that he got there, and says so instead of scoring; a number that gets better by itself is looked into like one that got worse.

## 197. A new version came in and forgot what was still open (Dec 26, 1,160 made-up workouts)
Keeping a workout through a page load kept what was settled: the sets, the weights, the clock. It dropped what was pending: "did you get them all?" after a set stopped short, so ten reps were
saved for four, and that he had said "pause", so the next set began in an empty room. Every test loaded the page at rest. Rule: what survives a page load includes each open question and each
promise; load the page again at every state, the ones that wait for him first.

## 198. "He looks like he's sunburned", then two skin colors (Dec 26 and 27, Eric on the lifter)
Muscles washed in red read as sore, and the back's patches as a face. The next version lit the muscle and darkened the rest of him: worse, two skin colors on one man. Four fresh viewers in a row had said it ("a paler man", "two different
skins") and each time only "did they find the muscle?" was counted. Rule: a figure is first asked what a stranger could take it for, and an answer about skin, race, injury or body stops the version, however well it does its job. A person's skin is never a gauge.

## 199. Our checks drew his knee another way than his screen did (Dec 27, Eric's bent knee)
Eric saw a hard ring and a deep notch behind the lifter's bent knee. His laptop's graphics card bends the skin itself; our pictures and films bend it in the page, and only the card's way turned the swelling twice, so every picture we judged was free of the ring. Rule: when a picture has two ways of being drawn, one check draws both and compares; judge the one he sees.

## 200. Only one state of the switch was ever measured (Dec 27, Eric's phone)
Tapping the microphone off made the lifter jump 74 px, 187 with a question up. The checks looked at every screen with the microphone working, and at one screen without it; the rule "a touch moves nothing" was tested for a touch, not for
the switch. The same walk found a click on the laptop's microphone landing on an empty bar over it. Rule: a control that changes what is on the screen is flipped in every screen, and what is there both times must stand still and be reachable.

## 201. A workout taken out gave back the wrong weight (Dec 27, before it shipped)
Leaving a lift out put its weights back to the last workout's, and a weight set by hand since then was lost; the rows held only what each workout left, not what it found. Its test then sat two folders deep, where `npm test` doesn't look, and the count of tests gave that away. Rule: what can be taken back keeps what was there before it, and its test starts from a number set by hand.

## 202. The page's biggest words lost their last letter (Dec 27, on a picture, before it shipped)
"Lifting about 18% more" was drawn at one size wherever he stood, so on one day in four it ran off the edge or over his head; two checks looked at the finish on days 1, 24 and 60, and only at where the button was. Rule: words drawn into a picture get the room they have, by letters counted and measured, and a browser reads every word on the page for cut edges over the whole run of days, one, two and three digits.

## 203. The arm change was given the time it takes to get in from nothing (Dec 27, his first lift in the whole app)
Between the right arm and the left the count waited 20 seconds, our own number for putting it down, walking round and kneeling. He changes hands in a second or two, so a set was cut in two and the pace went. A test held the 20 as a floor, so no check could find it too long. Rule: a wait we made up has a ceiling as well as a floor, says whose number it is, and is measured in the first real workout.

## 204. The gear the app assumed was never read back to him (Dec 27, his first lift)
The kit had fixed pairs of 3, 5 and 8 lb; his are 8 and 15. He found out holding the wrong ones, mid workout. Rule: gear a plan leans on is shown to its owner, piece by piece, before the first workout that needs it.

## 205. The coach's own line hid his "stop" (Dec 27, found while testing "back" and "wait")
The coach said "Stop with 2 or 3 left." His "stop", said over it, was dropped as the coach's echo. Rule: the coach never speaks a word that must always work when the lifter says it.

## 206. The microphone heard him and the app never said what it did with it (Dec 27, his first whole workout)
Lines it took for talk in the room were left alone in silence: "I was completely blind to that". Rule: anything that listens shows three states, each its own look: nothing heard, heard and left alone, heard and done.

Again Dec 30: with no key every line nothing understood got "Got it.", 72 times in one workout, four of them to a weight that never changed. Rule: a word
that says "done" is said only by the code that did it; a line nobody understood gets the number it asked about, what does work, or silence. And a command said
in two breaths, or in the middle of a sentence, is still a command: test it in pieces.

## 207. Every way led forward (Dec 27, his first whole workout)
A tap by mistake had its own small undo in one state and none in the others. Rule: anything the user does in a run can be taken back by one control in one place, and what was logged is put aside, never lost.

## 208. Two saves under one id would have lost half a workout (Dec 27, before it was built)
A plan joined a workout's second go into the first one's saved row. The copy online keeps the newest of an id and never merges, so a second device whose copy was late wiped a whole go; a fresh critic ran it and showed it. Rule: what two devices can both write gets a row each and a pointer to its first; joining is done by whoever reads. Later the same day a second reader found eight more: each reader of the old shape (list, rows, older version, page closed halfway) needed the pointer, and four of them lost it. Grep every reader before the first push, not after.

## 209. The green patches came off the 3D lifter and stayed on the flat one (Dec 27, seen in our own hand-over picture)
"No color on a working muscle" was applied to the 3D body and its check draws that body only. The flat figure, which stands in while 3D loads, kept its green; tests even
demanded it, and the picture handed over showed it. Rule: a rule about the lifter goes to every way he is drawn (3D, flat, from the feet), and a test that demands the old look is part of the old look.

## 210. Three pictures side by side read as one story (Dec 27, he read it so)
A picture for him showed two stops of one day and, third, a Sunday with three lifts moved to Monday, all of them faded. He counted on five done by then and took the third for a mistake; "Not now, next is Day B" left him unsure whether it skips ahead. Rule: pictures in a row are one story in order, and the odd case stands apart with its name; a button says what it does here, never what comes after it.

## 211. We asked him to choose between two pages that looked the same (Dec 27, Eric: "I don't see the difference")
A was today's split of the finish page and B gave the lifts three fifths; the room went into gaps, the pictures stayed the same size, and we knew where to look. Rule: before a comparison goes
to him, a fresh viewer gets both for five seconds and says what is different. If they can't, there is nothing to choose; and room that is won goes to the thing that matters, not to the space round it.

## 212. The day after a lift, the page asked if he was back after a break (Dec 27, a rehearsal of the Monday found it)
One rule, "half its sets", answered two questions: is the day done, and has he lifted lately. A workout put down after two lifts was right for the first and wrong for the second, so the next
morning opened on an easy day with the same lifts. Rule: a rule that answers a second question gets its own test for that question; and rehearse the day after, not only the day.

## 213. The news came while another screen was up (Dec 26, lifts from the laptop; 187 on main)
A lift that reached the phone during a workout's finish was saved and listed, but the start screen had only listened while it was showing, so it came back with old weights. The
walk had tried a closed phone and a full one, never one in use. Rule: a screen that listens for news reads again as it comes back, and a walk lets the news come on every screen.

## 214. A line that touched one thing too many read as a menu row (Dec 27, a fresh viewer)
The line to the elbow in light also ran up to the clock, because the older line did. A fresh viewer took the box it made for a chosen row and the lamp at its end for a button; the one in air had no end anybody could find. Rule: a pointer joins two things
and nothing else, and its end is a ring round the spot. And after a repair, ask again before saying what viewers think: the second two put another version first for speed.

## 215. The tool gave the old answer for us (Dec 27, an audit of the lifting checks)
A critic said the lifting page doesn't name the lift just before a set. Two rechecks found it still there, our own tool copied the first answer onto both, and the owner
then couldn't tell which lift he was on. 52 of 83 answers on that page were for a point already answered. Rule: an answer in words holds for the release it was given for;
the same point after that is fixed or asked once, never repeated.

## 216. "Should I stop?" hid the pain (Dec 27, a fresh reader of the first big release)
Made for a room with other people in it, the ear for pain learned what isn't the lifter's: a question, a "we", "my wife", "no more". On the phone, where every line is theirs, "my knee hurts, should I stop" then no longer
stopped the set, as it did on the public site. Every test had a line with pain or one to ignore, never both in one, and a second reader broke the first repair. Rule: what learns to ignore keeps the older, plainer ear beside it, and what that one hears is asked about at least.

## 217. The count looked calm because nobody fed it (Dec 27, an audit of his remarks)
The tool that starts a fix at the third remark had no new row for four days, while he made 94. It printed the old list as if it were today's.
Rule: a count that people feed says how old its newest row is, and warns when that is too long ago.

## 218. The picture he said yes to was missing on half the phones (Dec 27, the front door)
The front door's night picture showed only when the phone was set to dark, and every picture shown for the yes was taken in dark mode. Nobody said that a phone set to light would get the plain page.
Rule: a look is shown for a yes in light and in dark mode, on the sizes people hold, or the yes covers less than he thinks.

## 219. Asked for loops to teach with, we made loops to decorate with (Dec 27)
Loops were asked for right after a day of front-to-side technique clips. We built one angle a loop and offered them for the start screen. What was meant was one loop that shows the lift
from both sides. Two hours and five films later we knew.
Rule: before building a format, say back in one line what it lets the rider see or do; the format alone (loop, card, page) isn't the job.

## 220. "Not on track" was waiting for week three (Dec 27, before it reached anyone)
The progress page looked fair on the day it was looked at: "Too soon to tell". Run forward day by day with made-up lifters, it told somebody with every workout done "Not on track" at a lift's fourth
same weight, in week three. Rule: a page that judges is run forward to its last day, with somebody who does everything right, before it goes live.

## 221. The list of sentences lost each time somebody new talked (Dec 27, four readers)
Three times the words for pain were widened with what the last reader had said, and the next reader's 50 or 110 lines lost a quarter to a half again. The rule now is that one word is enough, and only what is known to be harmless is let go.
The answers had the same hole: asked whether something hurt, 41 of the same 110 lines counted as silence and the count went on.
Rule: where a miss costs more than a question, list what is harmless, not what is dangerous; and score it on lines from somebody who has seen neither. The same goes for the answer to that question.

## 222. The new picture made everything on it look old (Dec 27, the owner, an hour after release)
The front door got a film-quality night while its tiles kept a flat dial, a line drawing and a checked cloth. Every check passed, since each asked about the picture or the tiles, never both.
Rule: when one part of a screen gets much better, look at the whole screen and list what now looks left behind, before release; say it with the release if it waits.

## 223. The list was the new lifter and one tap further was the old one (Dec 27)
Every list, set and rest had moved to the 3D lifter, and the how-to page behind each lift still had the flat drawings: a note in the code said why, and nobody told the one who opens it.
He met two different men a tap apart. No check could see it, since each page was right by itself.
Rule: when a look replaces another, walk one tap past every screen that changed, list where the old one can still appear, and add a check that fails there. A part kept old on purpose goes on that list, said out loud.

## 224. All 48 lifts passed, and overhead the tank was a boat neck (Dec 28, the lifter's tank)
A test moved him through every lift and found no skin through the cloth, and clay pictures of the standing pose looked right. The first drawn sheet showed what neither asked: with the arms overhead the armholes rode up like sleeves, and the edge ran in steps, because points just past it were saved as "far outside".
Rule: a test for one fault says nothing about how it looks. Draw what is worn at the far end of every lift, and look at an overhead one at full size, before calling the cut done.

## 225. The push-up lost his head, and every check was green (Dec 28, the how-to pages)
Filming the bare set measured the crop again out of the bare pictures, twelve of which were framed as before a later fix, so the tank's page cut him off at the neck. The pictures' names hold what he does, not how the camera is framed, and "nothing is cut off" looked at the page, not into the picture.
Rule: a number two sets share is measured in one named set, and after new pictures the pages of the odd ones (lying, reaching up) are looked at again, not the ones that were fine.

## 226. A promised second go never came, because two rules met (Dec 27, the season replayed)
A new weight that fell a rep or two short was to get a second go. Another rule lowers the weight by itself after a short set, so the next workout only saw the lighter one and took the raise back: over half of the raises lost. Each rule had a passing test; no test had both.
Rule: when a rule reads what a set or a day ended on, test it with every other rule that can change that ending.
And a limit in a check needs its source: "about 35 minutes" was our own comment, and it called fine workouts a fault for three days.

## 227. New words for the buttons, tried only where they should work (Dec 28)
Every button of a workout got the words people use, and 300 lines did what they should. An independent reader said ordinary ones: "one down" took weight off, "one less next time" rewrote the set just done, and "next set" walked past the wait after a call for help.
Rule: a new spoken word ships with the lines beside it that must do nothing, and every word that can begin a set goes through one list that the safety wait reads (room.js STARTS).

## 228. The right answer to the only question asked (Dec 26, a before and after of the lifter)
A new light darkened the body and left the working muscle pale. Its reader was asked whether the muscle could be found, said yes, and the picture went to the owner with a harmful likeness in it.
Rule: a look at a picture starts with what a stranger could mistake it for and whom it could offend. One line in the look that happens anyway; the owner wants no process around it.

## 229. The picture that stood somewhere else for a second (Dec 29, night riders)
A picture behind the page took its place from a word that a script writes later, so it stood 118 px too high for a second and dropped. Every still was taken after that and looked right; timing the page with and without it showed the jump. The first timing was wrong too: the side without the part lacked a script, and the page loaded itself again.
Rule: a part placed by a state that a script sets stays away until the state is there; open the page with and without a new part and compare what moved, and check that the side without it is still the same page.

## 230. The way out of a wait was in the coach's own words, and it was deaf to them (Dec 28)
After a call for help the coach says "Say I'm fine first". Said right back, that was taken for its own voice out of the speaker, so the next set could not be begun by voice. The test for that wait said ten wrong words to it and never the right one.
Rule: a test of a wait says the words that end it as well, at once, exactly as the coach has just taught them.
Then a new reader said it in other words: "that was me" held nothing, "yeah, I failed the last one" held everything. What an answer means comes from the question it answers, not from its first word.

Again Dec 30: the word it waited for, said twice or with "I said" in front, was noise, and "Through?" took no yes. Rule: when the coach waits for one word,
try it said twice, said crossly, said as "I already said it", as the recogniser misspells it, and as the plain yes to its own question; and then try every one of
them at a moment when it isn't due, and in a song.

## 231. The stand-in contradicted the words, and only a slow browser saw it (Dec 28, the position lesson)
With no 3D the lesson showed one picture for all of its steps: him at the bottom with weights in his hands, beside "Kneel, hands empty". Every look at the lesson had 3D on, so the stand-in was only ever checked for being there.
Rule: what stands in for something is walked through like the real thing, every step of it, and its words promise only what it can show.

## 232. Each cry for help was tested where it was found, and four others still let the set begin (Dec 29, help holds)
"Help" and "I'm stuck" held the next set in a rest on the phone. A dropped weight, a faint, a hurt shoulder and the laptop did not: "ready" said twice began the set. Each had tests, none of them went on to say "ready".
Rule: a promise of safety is tested as a grid, every line at every moment on both sizes, up to the act it must prevent.
Then the owner asked where it all came from: nobody had ever asked for it. It was our own idea on day one, and every miss since had been mended by adding more, 3,500 lines by the end (ADR 0118). "Pause" already did what was needed.
Rule: when a part needs its third repair, find whose ask it is before mending it. No ask: say so and offer to take it out.

## 233. My own walk said a remark was safe that was gone (Dec 29, what is called out mid-lift)
The made-up page that "loaded again" kept its old self running, which wrote the lost words back, so the old version passed the case it should have failed. The before-run on the old version looked too good, and that gave it away.
Rule: a rehearsal of a closed page silences the old page first, and each fault it is for is seen to fail on the version that has it.
Then a filter, blanks and a yes for songs were built so that the words could go on a public list. The owner's answer was a private place, and all three went. When a way out needs a guard after a guard, ask first whether it has to be that way out.

## 234. The made-up reader heard whatever the screen said, so it couldn't notice a word nobody had listened to (Dec 29, hearing test)
The test page passed start to verdict twice, once with the real reader, while its first word was judged on the seconds before it: the microphone had been saving them up. A fresh reader found it in the code.
The same page counted a song the phone never heard as a song withstood.
Rule: a stand-in that can't fail proves nothing about the part it stands in for. Check the timing too, and let a test say "not tried" where it learned nothing.

## 235. I looked at 48 lifts and called the shirt fixed; its strap was sinking into the shoulder (Dec 29, the tank)
The owner saw it in the first picture he opened. I had made cloth draw over skin, which hid the tear and left the cause: the strap turned with the arm. The sheet showed each lift 2 cm high, and the
test measured only skin under the middle of the cloth, so both agreed with me.
Rule: a patch that hides a fault isn't the fix; ask what moves wrong. Then measure the thing he would point at, in every pose, and see the measure fail on the version he saw.

## 236. A check waited in silence, and the reason was the way it left a page (Dec 29, the how-to page is one clip)
The walk through every lifting address went through about:blank between two loads. Once a clip had been fetched, the test's Chrome never came back from there, and the gate ran out of time without a word. Five ways a person has of leaving never did it.
Rule: a walk moves between pages the way a person does, and each of its steps says its name, so a wait that never ends points at itself.

## 237. The light under his skin was gone in the app, and every picture still looked fine (Dec 29, the film man)
Our lines are put into three.js's own text by looking for a sentence in it. The app's three.js words one of them differently, so nothing was found, nothing was put in, and nothing was said.
I had looked at 48 lifts and called the skin good. A test that asks "did each of our lines land?" found it on its first run.
Rule: a replacement in someone else's text is checked for having happened; looking at the result only shows what is there.

## 238. A weight could be tapped for two days and nothing showed it (Dec 29, weights on the day's list)
Tests, critics and the browser walk all pressed the weight by its class name, so none of them had to find it. The owner did, and couldn't: a dotted line in the color of the row lines was all there was.
Rule: a control stands there as a control before anything is tapped, and someone told nothing is asked what they would do. Plain code holds the look he named: test/lessons/a-faint-line-is-no-button.js.

## 239. The marks were right from the front and from the side, and wrong on the way between (Dec 29, the marks in light)
Every picture of the line beside the row came from one of its two views. A walk that turned him in the middle of a rep showed the words of the front cut off at the edge, and a camera from between the two hung the line beside his other arm.
Rule: a mark is drawn only from where it is read, and its words fade with that view; look at each mark from between its views too.

## 240. The picture he picked from showed our screen worse than it is (Dec 29, the phone's rest)
The sketch of "today" beside the three new ones was drawn from one state, a question up, where the lifter is small. In a plain rest he is large. The pick stands, but part of its reason was ours.
Rule: "today" in a comparison is the real page's own picture, in the same state as each new one beside it, never a sketch of it.

## 241. Everything passed, and in the browser the pictures were cut, then gone (Dec 29, the lifts first)
A page of 1,200 green tests had its first look in a real browser only after it was whole. An older sheet's square shape won over the new frame, a phone turned on its side kept the upright tiles, the large film never played because less than half of it fits its frame, and the way out of "can't chat" had gone with a row nobody listed.
Rule: a new layout is looked at in a real browser before its second part is built, at each size and turned from one to another; and what the old page said and offered is listed by hand, each line with where it went.

## 242. "Already in" by git's word, and gone from the app (Dec 29, sorting the open drafts)
32 drafts were called live because their lines had stood on main at some time. In one, two fixes had been merged on Dec 27 and thrown away by a later join that took the other side whole; git still counts them as in, so merging the draft again would bring nothing.
Rule: whether work is live is read from today's files, line by line, and a fix that git says is merged is put back as a patch, not as a merge.

## 243. "Pause" was lost while the coach was answering (Dec 30, breaking Lifting on purpose)
Every spoken order had a test, each said into silence. Two seconds after "two left", as the answer came in, the same words were taken for more talk: pause, back, the reps, the pounds. The fix for each order alone had been right.
Rule: a spoken order is tested in the moments around other talk too: just after an answer, while it thinks, while it speaks, and as the screen changes.
The same workouts: a set the count had under half done, its question unanswered, was written down as the count's number, so ten real reps became two. An estimate never replaces a number nobody has denied; it stays a question until somebody says.

## 244. The smaller file made the stand-in slower (Dec 30, the film man's file)
Half the size, the film man's shape reached a very slow phone just in time to be worked out beside the drawn man, who then stood there a second later. On a normal line it was three seconds sooner. Rule: time a lighter
file on the line it was made for and on the slowest one, and see who does the work it brings, and when.

## 245. Back worked, and landed at the top of the page (Dec 30, Eric mid workout)
Every way back had a test, and each asked which screen was up, none where on it. Only the week and the settings kept the spot, each in code of their own; the lifts' own how-to, the one opened most, had none.
Rule: a test of a way back checks that what was tapped stands where it stood, from far down the page; and what one screen needs on the way back lives with the addresses, not with the screen.

## 246. "Synced just now", beside another workout than his phone had (Dec 29, one address, two plans)
The copying of plans had been built, tested on thousands of made-up weeks and left as a draft for three days, waiting on a reading. Meanwhile the badge spoke for all his data and copied a part of it, and a
browser with nothing of its own showed the plan everybody starts with as if it were his. He met both in front of the TV, about to lift.
Rule: a status word covers everything he would think it covers, or names what is left out; what an app makes up for somebody unknown says so on the screen; and a finished draft that fixes his data goes out that day.

## 247. Seventeen tests passed and a stranger's random weeks lost eight numbers (Dec 26, numbers kept online)
Each test of the copying walked one path its builder had thought of. A reader who hadn't built it drove three made-up devices through 2,100 random weeks with three plain rules (never lost unasked, never asked
twice, all the same in the end) and found eight; on Dec 29 the same run found a ninth in a rule added that evening, and a reader six more it couldn't see: a new phone, one workout into the starter plan, wiped the real one everywhere. Rule: what merges state from several places gets a random run with rules a rider would state,
again after each change to it.

## 248. The strongest single picture lost to two weaker ones side by side (Dec 30, lines on the how-to)
Seventeen designs were judged one at a time: how big he is, how soon the line reads. That ranked a big lifter whose line bends red for a second above two smaller ones, right and wrong together. The owner took the pair at once: it helps him spot the difference. Half the size had counted against it, and nobody had asked what the picture is for.
The next round leaned the same way twice more: halves on top of each other because he is bigger so, and the slice of good angles dropped twice as clutter. He took next to each other, and the slice.
Rule: when the job is to tell two things apart, both are in view at the same moment, next to each other, in step, from one camera, and what is allowed is drawn with them; size comes after that.
