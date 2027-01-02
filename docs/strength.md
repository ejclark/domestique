# Strength program and coach between sets (explore)

A structured program for home free weights, with a voice coach for the
rests, as its own page: https://ejclark.github.io/domestique/strength.html
(not linked from the ride app, which stays demo-safe). Phase: explore.
Built from the domain brief `strength-home.md` (section 3, the time-maxed
week; ideas S1 between-sets loop, S2 double progression, S3 weekly sets,
S4 short day).

The need it answers: "structure in what lifts to do, how many reps". The
start screen is today first (the owner: a wall of text doesn't help, visuals
first), and on a laptop (1512 by 860, cast to a TV) it needs no scrolling (`lift-start.css`): what today is, how long and
when it would be over, what to get out (`gearOut`), Start, whether the gym buddy will listen; beside it every lift of the
day as a tile: the lifter, the short name, the weight as a picture (tap it for a step lighter or heavier, `tile-weight.ts`), sets x reps small. One line over them says how a pair runs. Until the first
workout two rows by Start show the gear and a workout that plays by itself. With nothing left to do today it says "Done"
or "Rest day", what was done, and what comes next, on every split. Under it rows: progress, the week, the plan settings
and the body map; below those what is read once. A phone held upright has the same order in one column.

## The kit it is built for
Home kit: adjustable dumbbells to 52.5 lb (the maker's 15 settings, 2.5 lb
steps to 25 then 5 lb), fixed pairs of 8 and 15 lb, an EZ curl bar with one
pair each of 45, 25, 10, 5, 2.5 lb plates (bar weight 20 lb is an estimate:
weigh yours and set it in Your gear), an adjustable bench with a plate-loaded
leg attachment (leg extension; leg curl and a preacher pad are "if yours has
it" boxes, off by default), two bands. No rack, so bar lifts start from the
floor (RDL, bent row, hip thrust, floor press, curls, skull crushers).
Every lift has a swap (`alt`) for a missing piece, down to bodyweight, and the one that stands in keeps a weight of its own, like any other. That is only where it starts: whose gear it is, and what a change
of it does, is on Your gear (`#gear`; `kit.ts`, `gear-words.ts`, `gear-change.ts`, ADR 0161).

## The program
- **Days a week** is a setting: 3 full-body days (a new phone's start, about 37 to
  41 min each with supersets), 2 full-body days (45 to 49 min), or 4 short days
  upper/lower (30 to 34 min; below). Answering "how many days" only changes the setting.
- **Each day**: antagonist supersets, main lifts first (e.g. Day A: rear-foot-
  elevated split squat with one-arm row; dumbbell bench with EZ-bar RDL; leg
  extension with EZ-bar curl; lateral raise with band pull-apart). Sets x rep
  range, a target rep, the starting weight (a guess until set 1), and how to
  load the EZ bar ("bar + 25 + 5 + 2.5 a side").
- **Weekly sets**: about 10 hard sets per muscle (3 days: quads 14,
  hamstrings 11, glutes 21, chest 9, back 9, side delts 8, rear delts 9,
  biceps 11, triceps 10), counting an indirect set (rows for biceps) as half.
- **Legs with a 52.5 lb cap**: split squats on the bench, EZ-bar RDL and hip
  thrust (the bar loads to about 195 lb), leg extension, single-leg RDL,
  reverse lunges.
- **Variety**: main lifts stay; one accessory per muscle swaps every 5 weeks
  (EZ-bar curl ↔ incline curl, hammer ↔ dumbbell curl or preacher curl, lateral ↔
  lean-away raise, skull crusher ↔ close-grip press, triceps extension ↔
  kickback, face pull ↔ rear-delt fly).
- **Four short days** (`u4a` to `l4b`, ADR 0074): chest and arms first (10 to 12 hard sets a week each), back 8, side and rear
  shoulders 6 each (9 for the side with one bonus), quads 9, hamstrings 11, glutes 16, calves 5, core 3. A pair never moves the
  bench: flat on Bench and rows and on Hips and core, the leg attachment on Thighs and calves only, two changes on Incline and curls. Curls and rows are palms up or facing.
- **The week keeps a calendar** (`week-plan.ts`, four days only): upper Monday and Thursday, legs Tuesday and Friday. Miss one
  and the week slides in order, one workout a day; what no longer fits is let go and Monday starts over. The start screen shows the
  week as seven cells, asks once what got in the way, and answers; the same reason twice in four weeks gets an answer about the cause.
  With nothing due it says so, and Start becomes "Start ... early".
- **The first two weeks are lighter** (`build-up.ts`, four days only): fewer sets, fewest for the arms, all of them from week 3; again after
  two weeks away. Counted from workouts done. The switch is in Plan settings. ADR 0074.
- **A pull-up bar** (Your gear, off until ticked, or "I have a pull-up bar now"; `JOINS` in `program.ts`, ADR 0138): pull-ups first on both upper
  days, 4 sets of 3. On Incline and curls they replace the supported rows. All sets with two left: a rep more in each next time, up to 10. A set
  that falls short turns the rest into three slow lowerings off a chair ("slow lowers", or its button). Chin-ups are the swap.
- **Tuesday opens with a dumbbell in each hand** (`db-squat`): a hand each side, nothing to cup under the chin. Goblet squat is its backup.
- **"Swap"** (`swap.ts`, a button or the word, between sets): each lift has one backup, for today only; said again, the first one is back.
  The split squat is no longer in the four-day week; it is the backup of Friday's lunge.
- **Overhead triceps stays at 8 lb** (`fixedOnly` in `library.ts`): it uses the short fixed dumbbells alone, because the adjustable one is long
  enough to reach the pad and the head. It adds reps instead; its backup is the kickback.
- **Small lifts rest a minute** (`REST_SMALL` in `planner.ts`), four days only, and the plan's minutes follow the lifter's own pace (ADR 0077).
- **Bonus** (`BONUS`, `strength.html?look=bonus`): dead bug, lateral raise, reverse crunch, calf raise, about 14 min, no bench. Offered
  on a day with no workout; never next, never missed.
- **Easy day** (`EASY`, `strength.html?look=easy`): five light lifts, 13 sets, one at a time, about 32 min, mostly chest and
  arms. Offered under Start after 14 days with no lift, always in This week, never "next up" by itself. Its loads run light
  to heavy to light, with one fixed-dumbbell warm-up, so there is one dial change a lift at most.
- **A day counts** once half its planned sets are done (`didDay`): one set and Finish keeps the numbers, and the day stays next.
  For "back after a break?" three sets are enough (`longAway`): whoever did a lift last night isn't coming back to lifting.
- **The end of a workout** (`src/strength/finish/`, ADR 0099): his own climb since day one, a step a workout (`climb.ts`), the three
  lifts that went up most (`grew.ts`), drawn by `scene.ts` in a wide and a tall shape from the saved rows. Then **"How hard was it,
  1 to 10?"** by tap or voice, or no answer; the workout is saved before it shows. It is only kept (`hard.ts`).
  The answers and the tape readings live in a value of their own on this device (`body-log.ts`, `K.liftBody`), never in a lift or its row, because rows are copied online once signed
  in. Until Dec 25 it asked for energy, 1 to 5: those answers stay, on their own bars. Pictures: `tools/finish/shoot.mts`.
- **Your progress** (`finish-line.ts` works it out, `progress-ui.ts` draws it, `strength.html#progress`): workouts done against
  the plan (`LINE`), each main lift's first best set against its latest, tape typed in, how hard each workout was, and hard sets for chest and
  arms over seven days, with one line on top: on track, what is still in reach, or too soon to tell. It never says "not on track". ADR 0076 has the rules. A workout
  can only be missed after the lifter's first one. Adding a reading has the sheet to itself (`#measure`).
- **Phase**: Build (now) or Lean out (later). Same lifts and volume; one line
  says why (keeping the training holds the muscle while food does the
  leaning). No food numbers here.
- **Short on time**: a switch to about half an hour keeps the first two pairs (main
  lifts), names what it skipped, and fits the window.
- **This week** (`week-view.ts` works it out, `week-ui.ts` draws it, `strength.html#week`; every screen has its place in the address, ADR 0107 and `places.ts`): a card a day with its lifts and how long,
  days off narrow, a missed day struck through with where it went, next week's first beside a week all done; the easy day and the bonus
  apart. A tap puts that workout behind Start and starts nothing. "I did Day A without the coach" marks a day done with no numbers.
- **Plan settings** (`settings-ui.ts`, `strength.html#settings`): the next workout stands on top and changes with every choice. A look at
  another number of days and back leaves the week where it was.

## Progression (double progression)
When every set reaches the top of the range at the planned effort (big lifts
1 to 3 reps in reserve, small lifts 0 to 1), use the next real setting and go
back to the bottom; otherwise same weight, one more rep. The EZ bar climbs by
plate pairs and skips totals one plate of each size can't make (60 and 65 lb;
a second pair of 10s would fill that gap).

**A light day is that day's only** (ADR 0157, `ownWeight`): next time starts at the weight they had lifted before; the coach
says why, once. Lighter again the next time, or "stay at 30", and it is theirs at once. Set lighter on the list before Start it is kept as `day` beside the weight.
Only a tap or a plain order
makes a light day: on one where anything may hurt no weight comes back by it (`maybe-hurt.ts`).

**The ceiling, never silent**: at 52.5 lb (or a full bar), each time the top
is reached the lift takes one rung: range to 20 reps → lower over 3 s → the
harder version (split squat → 1½ reps, goblet squat or lunge → split squat, RDLs →
EZ-bar RDL, hip thrust → the bar, hammer curl → EZ-bar curl) at a guessed start, or at their own
weight there if that is lighter (the old one is kept, and shown) → with
no harder version, one more set (to 5). **Presses and rows have none**: the next lift would
be a heavy bar over the chest, face or head, or hung from a bent back, with no rack and nobody
there. A step up has to stand in `SAFE_ALONE` (`library.ts`) with its way out, or
`test/acceptance/lift-alone.test.ts` fails; a phone that saved such a move goes back to the lift it
came from. Stuck on a press: to the chest, and if that fails let go, one out to each side (`let-go`). The coach says it before the first heavy press of a workout, while that lift is still taught.
The bar is loaded and unloaded on the floor: across the end of the bench one side alone tips it.
Bands go lighter → heavier → both first. Each lift's numbers are kept by lift
(`store.lifts`), so they carry to every day the lift appears.

## The coach
One screen that never scrolls (ADR 0040; drawing in `live-ui.ts`). Set (`strength-set.css`: which set it is, the one
big number and its bar top left, the lifter on the floor line, under it the seconds before the first rep, or one line of words when it is needed, `captionFor`; from the last planned rep on, “Done” and “Keep going” stand there as buttons, `ends.ts`), rest (the clock over a bar
that wears away on the left, the next set on the
right, the next lift moving between them, and one line of text under it, `restFoot`; ADR 0077), summary (per lift: up, hold with the
reason, or the ceiling rung), Show me (a 1-minute made-up workout).

### The set, moment by moment
- **The number top left is reps, never seconds** ("3" was read as three reps): dim 0 of 13 over an empty outline of a bar until the first is done, then whole reps.
  The seconds to the first rep, and "Go", stand big under the floor (`stripWord`). The last ten seconds of a rest that runs into a count look the same (`aboutToCount`).
  The lifter gets in as they do and never lifts before them. The set about to start is an outline at the top, filled once it is done.
- **The words under the floor**: which arm first and which is next; how to end the set, two reps from the target of the first two sets; "That's it" at
  the last rep, and the words to go on where the set is still open five seconds later.
- **Last time's numbers to beat** (`last-time.ts`, from the saved rows, nothing stored for it): in a rest "last time 20 lb × 10" under the next weight;
  in a set at the same weight a notch in the bar, "9 last time"; once it is passed the same small line says "1 more than last time"; from the coach one dry line a lift, "One more than last time.", only for
  reps that were told or counted to the end. Easy days, slow lowering, and counted reps against own-pace reps are never compared; a first time,
  or lighter on purpose, says nothing. The finish screen can use `againstLast`.

### Upright on the phone: the buttons beside the microphone (`lift-strip.css`)
- Buttons come and go with the microphone (`hands-free.ts`). They stand in its strip, so nothing above makes room: the lifter, the numbers and the line of words keep
  their places on, off or blocked. `tools/e2e/lift-mic.mts` flips it in every screen, at five window sizes, and compares where each thing stands.
- A question by tap has the place it has by voice: the answers on the line of words, the question over them. What is wrong with the microphone stands beside the number in a
  set; in a rest it lies over the line of words for 9 s, then the amber microphone says it.

### The first screen, every size: when on the left, what on the right (`lift-day.css`, `src/strength/start-week.ts`, `start-ui.ts`, `front.ts`, ADR 0156)
- **Left**: the ways on by name (Progress, Body, Gear, Plan), the day in one word, Start with its minutes, one quiet line at most (`frontLine`), and the week, a day a press. **Right**: every lift as a picture that is its
  own button, with its sets and its weight; what is done together shares a frame. On a phone held upright the week is on top and Start under the thumb.
- **A day is pressed** and its workout stands there, with "Do it today". A rest day and a finished one offer three: the next one, the easy day, the bonus. What is taken into today is the page's own until Start; Undo takes it back.
  Title, week and Start are one answer (`dayOn` in `main.ts`), so they can't name two workouts.
- **A lift pressed is large** (`#lift-<id>`) and teaches itself (ADR 0141), with its rep range, its muscle and the bench's angle beside its sets. A picture is framed by the whole rep (`rep-box.ts`; `LOW` is measured in the films: a film drawn anew is measured anew).
- What is seldom needed stands on Plan, under the settings. Checked in every state at nine sizes by `tools/e2e/lift-day.mts`; the large one by `lift-front.mts` and `lift-large.mts`.

### Upright on the phone: a rest has one frame, the lifter first (`lift-phone-rest.css`)
- The name, the lifter, one row for whatever is said or asked, the weight ("Get two 15s", "Same two 15s": `live-ui.ts loadSay`), the time and the reps. Each keeps its place and its size
  from rest to rest. A new part goes into the row for words (`said`, 98 px high, the page's width), where the weights to choose from are, or says why not.
- Eric's pick of three, Dec 29. A sideways phone, a laptop and a TV can't match the sheet. Look again when he can't find the way out, or walks up to the phone to read the weight.
- Back and End workout are behind the corner button (`rest-ways.ts`). `tools/e2e/lift-phone-rest.mts` draws every lift and 240 rests of workouts that went wrong into the real page and measures them.

### One frame, on a laptop or a TV (`lift-frame.css`, ADR 0106)
- **Each thing has one place from the rest to the set to the end**: the number top left (seconds left, or reps), the bar beside it, then the next lift's name or how many reps are to go, with its weight and reps
  under it, words on the left, the lifter on the right. Only what is lit changes. `tools/e2e/lift-frame.mts` measures it in a browser.
- **He never leaves a workout**: no fade between a rest and its set, no dimming at the last rep, no "Go" over the whole screen. His box goes by the lift
  alone (`frame.js`): under the name, or beside it with all the height for a squat and a curl. `in3d.ts` reads it and frames him in it, near and cut at the thighs where only
  his arms work (`cutAt`); the room behind stays.
- **In a set** the lift's name is small and quiet over the reps. The seconds, "Go" and how to end it stand on the left under the number; under them one quiet cue, the last step the rest showed, while the lift is still taught.
- **Technique inside the reps**, on the easy day's five lifts (`src/strength/set-cues.ts`, Eric, Dec 26; yes to the squat's clip Dec 27). That quiet line is another cue each set, two to four of the lift's own checked words. In two or three reps of the set it lights on the way down, and a ring closes on the spot on him it names (`src/lifter3d/set-spots.ts`, `set-ring.ts`); it is dark again before the rep is counted, so the number and the cue never change together. The line on him is drawn whole and only at the bottom, where what it shows is true: growing on the way down, the knee's hung beside his ankle. It is in the garage's chalk (`--cue`, docs/palette.md): red means wrong, and pink can pass for red. It needs him in 3D: the flat figure can't show it, so there the line stays the last one the rest taught. No sound: he asked for less talk, and has music or a podcast on. It reminds and never judges, since nobody sees how he moves. It leaves as the teaching does: three reps while a lift is new, one while it is getting known, none after.
  - Where the light beside him shows the thing already (the row's pull and how high the elbow goes, `light-line.ts`), the words light in the same reps and no second mark is drawn. A lift the camera watches
    from the side for two reps (`OPENS`) gets its marks from the fourth rep on, when the picture stands still. A lifter turned by hand has no mark, only the words: it is made for the set's own view.
  - **The rest right before it teaches it** (the rest is where they look; in the set it is a reminder). Between two sets of a lift the lifter does the coming set's own step, big and alone on the
    page (`rounds.ts roundsOf` `say`, `rounds-film.ts` `one`), where it was the same step before every set. The first set's cue is one of the three steps of the walk before the lift. Those that are not
    on that list are in `LATER`. So no set names a thing nobody has shown; a test holds it for all five lifts.
  - A curl's first set has "Only your forearms move": twelve people curling until they were tired moved more at the shoulder (arXiv 2402.11421). The last cue there, on the presses and on the row is our own
    judgement; tired bench pressers do keep the bar more over the shoulder (18 lifters, J Strength Cond Res 2007), which is no fault.
  - The last set has "Thighs level", our own judgement that depth goes first when somebody is tired: six people squatting without weight until they couldn't came up short of level (WKU 2025, abstract), while 21 trained men doing the same kept their range (PMC10681224).
  - Too much is when it costs the count: more sets put right by voice ("I got 8") in sets with a cue than without, or he sends the teaching away.
- **The end** (`finish/scene-end.ts`): his side is given to the day's lifts in pictures, done or skipped (`finish/recap.ts`, the tiles of the day's own list, `lift-tile.ts`; every screen size): picture and name, a word only when there is news, the rest on a tap; three fifths of a big screen, "Easy day done", one line of result (`finish/line.ts`: what beat last time, else how much was done, never what was
  less), what is next, a tap away in the same pictures, how hard it was. The climb and each lift are under it, behind "Details". The coach asks how hard it was first,
  and the goodbye is the last thing said: "7. Good work. Monday is ...". What to change next time is asked on the screen only, and still heard.
- **A count that went in wrong** (`finish/sets.ts`, `fix-set.ts`): any set, by tap (the lift's picture, its set, the right number) or by voice ("the second set of rows was eight", "it was 13, not 16", "go back"). Next time's weight follows it
  (`watch-save.ts`), and the coach says both back. Nothing stands on the page until a lift is pressed. A line with one word in it that isn't about a lift, a set or a number is a remark and changes nothing.
- **"Don't count this workout"** (`not-counted.ts`) stands small in the corner where "End workout" was. Pressed, how hard it was and "Each lift" go, and the goodbye names what comes next now.
  `tools/e2e/lift-end.mts` reads every word on the finish for cut edges and overlaps, on days 1, 25 and 61, and holds the button in view, over nothing and far from Done.
- **Stopped with lifts left** (`visits.ts`, ADR 0109): "Done for now", how many are left and "open today" or "through tomorrow", and the tiles say how many sets each still has. The start screen opens on the same tiles with
  "Carry on" and "Later", whichever way the page is opened (`tools/e2e/lift-visits.mts`); the next go is an ordinary workout of what is left, saved with `partOf`.
- Phones keep the layout below.

### The rest, moment by moment
- **The weight and the bench first**, on the right from the start, with how to hold it under the weight; a short name on one line (`shortName`; the full one is in the sheet and in what is saved).
- **Then three short steps**, all up at once and numbered, left of the lifter who shows them for the whole rest (upright phone: under the floor; a phone on its side: one at a time there) (`teach.ts threeOf`, `test/acceptance/lift-came-back.test.ts`); the one meant lights up, with a ring on the body (`cue-tag.js`) and the figure standing still at that moment. A question borrows the place and gives it back. How to hold the weight stands under the weight.
  Where the camera has a lesson of its own its two steps are on the list, and the third is the one that matters most of those it leaves out. Elsewhere one is always the breath, in one wording (`teaching/every.ts` `breath`: push, pull, stand, curl, lift), on the hard half of the rep. A lift with three cues gives up its least useful one for it (`least`), never
  its first, never a safety cue. The steps come in the order of the rep. Taught before, a lift shows fewer (`FADE`), as ever.
- **Then clean reps, and the last ten seconds quiet**: no step, no set-up line.
- **What the next lift works** (`worksSvg`): between two different lifts only, a small body, front and back, under the last set, with two words at most, in one green of its own (`.st-works`): a chart beside the lifter, so his own rule of one even tone holds. Not on a phone: no room there.

### Kept to the clock
- **Minutes left** stand top left the whole way, worked out from the sets still to come (`leftSec`), so skipping a lift or a
  long rest moves them.
- **When to go**: from 10 s left the next set lit in cyan and the seconds large under the floor, then three rising notes, GO across the screen for 2.5 s when the clock runs out by
  itself, and the buddy's call. A set open past `LONG_SET` gets "finished?" up to three times, then silence.
- **Next set's weight** (`next-load.ts`): once the reps left are answered, the other weights ("Too heavy?" a step
  down, "Too easy?" a step up where the program allows it), each with about how many reps to shoot for: Brzycki's equation (reps-at-weight) less the 2 kept in
  the tank. Not for legs, bands or the leg attachment. Missing the low end picks the lighter one by itself.
- **How to do it** and **Skip this lift** (two taps; Back brings the lift back) sit on every set, and on a rest once the reps left are answered.
- **No filler**: every spoken line is a fact or an instruction for the next thing to do, or it isn't said (first dry run, Dec 24, 2026; it had been a push, `drill.js`).

### The gym buddy (ADR 0038)
On from Start unless switched off: says the lift, load, reps and one form cue, goes quiet for the set, then talks in the
rest once there's breath. Talk over it any time.
- **Phone only, no key needed**: "ready", "done", "got 8, 2 left", "I did 8 of 10", "I'm going to lift 25", "going with 22.5", "I used 25", "too heavy", "make it 20", "skip", "more time",
  "undo", "what's next", "quiet", "finish the workout".
- **"Pause"** (or "stop") stops everything at any point, for as long as they like; "carry on" or "ready" goes on from the same place. It never asks why (ADR 0118).
- **With the Claude key saved on the ride page** (same phone, same browser: nothing to add here): it answers whatever else is said and reads reps, effort and "that was
  heavy" out of ordinary talk.
- **Finding the weights, the first time through**: a weight said before the first set is taken, any the gear sets, also for the lifts marked light, and next time
  starts from what was really lifted. The first number in "8 of 10" is the reps done. Counts and weights are said back at once, with no call to Claude. A
  number that could be pounds or reps ("let's do 10") gets "Is that pounds or reps?", and over 20 is never taken for reps unless it says so. "20 pounds" just
  after the buddy said it is taken for the speaker, not the lifter.
- **No name first, on the laptop too** (ADR 0100): its microphone hears calls, the TV and the coach's own voice, so each line is weighed by its words, the
  moment and the other talk in the room; alone in the room a question is just answered; in doubt it asks "Was that for me?". "Coach" in front settles it. `node tools/rehearse/room.mts --runs 160` scores it in 15 s.
- **Anything said about the app is just said** (ADR 0120): it stays with the workout and goes to the lifter's private account by itself (`../words-out.ts`). The summary (and later the start screen) has Copy report.
- **"Back"** undoes the last thing, as often as wanted (`step-back.ts`); **"wait"** gives more time; **"ready"** goes on. ADR 0108.
- **The microphone shows what it heard** (`mic-look.ts`): bars move with any voice, a tick for a line it took, an amber ? for one it left alone.
- **The microphone turned off by a tap changes only who answers**: a rest that waits for "ready" goes on waiting, for the "I'm ready" button, also after it is on again. No set begins by itself for it. A microphone that breaks by itself lets the clock go on, with the buttons up,
  but never in a rest they had turned it off in (`mic-off-waits.test.ts`).
- **On screen**: one strip at the foot of the screen, always the same height, as on a ride. Done, +30 s, Skip rest and End workout (it asks once, over the whole screen) all
  still work by hand.

### Knowing the limits (ADR 0081)
- **A big step is named before it is taken**, whichever way the weight comes in: "40 is a big jump from 20. Take 22.5, or say 40 anyway."
  It is measured from what they have lifted or told us, never from our own starting guess: then their word is the start.
  The rule is `limits.ts`, the question `limits-live.ts`, its box `ask-ui.ts`. `THEIR_CALL` is the one switch between warning and holding.
- **Two easy sets** of calves or core, offered once a workout after the weight is settled, are the only sets the app adds.
- **"Anything hurting?"** after Start (`hurt-ask.ts`, `hurt.ts`): the day changes to fit. The answer stays on the phone.
- The days it must speak up on, and the ordinary ones it must stay quiet on: `test/strength/limits-cases.ts`.

### The body map (ADR 0045)
A row under the week opens a sheet with a body, front or back: tap an area on it, or its name, and start either of two
lifts from the program, or both (`body-ui.ts`). `areas.ts` holds the facts: sets saved in the last 7 days against each area's share of
the week's plan. The area at 60% or less of the best-served area's share is lit first; an even week lights nothing. A
picked area is not a program day, so "next up" stays. One area at a time, six areas (the core says "extra" where the week gives it nothing), rides not counted.

### Reps from the watch (ADR 0042)
Garmin counts, the buddy names the lift. "Start Strength on your watch." comes first; after the last set, "Stop and save
on your watch." Then a card on the summary and the start screen fills itself from the watch's own file
(`watch-icu.ts`, the intervals.icu key from the ride page), matched by when each set ended (`watch-match.ts`). Sets the
watch missed, split or counted more than 2 off come first with a tap to fix; nothing is kept before Save, and Save redoes
the next weights from the real reps (`watch-save.ts`). The switch is in Plan settings. Garmin says the count appears after
at least four reps, one kind of move per set (epix Gen 2 manual, Recording a Strength Training Activity).

## Rules and sources
`src/strength/sources.ts` (same shape as `src/sources.ts`). Every cue names a
source; `test/strength/sources.test.ts` checks each module's header cites its
ids. New in the program: weekly sets and half credit (dose-response), planned
variation (exercise-variation), the lean phase (recomposition), short day
(time-efficient), and the kit facts: dumbbell settings, leg attachment, EZ
bar weight. Starting weights, the pace of a rep and 30 s for a change of lift
(`count.ts`, `pace.ts`) are design estimates, labelled so.

## Code
Pure logic, unit-tested: `library.ts` (exercises, kit, real weights, plates,
swaps), `program.ts` (days, splits, rotation, weekly sets, short day,
next day), `planner.ts` (order, rests), `pace.ts` (the one sum for how long), `session.ts`,
`progression.ts` (double progression + ceiling ladder, per-lift updates),
`next-load.ts`, `last-time.ts`, `words.ts`, `summary.ts`, `store.ts` (localStorage v2), `heard.ts`, `demo.ts`,
`render.ts` (program view, live, summary + text), `batch.ts` (screens for
blind lifters). Buddy: `buddy.ts` (turns, clock, asking), `buddy-commands.ts`,
`plain-talk.ts` (what people say to a trainer), `room.ts` (who a line is for, on the laptop),
`buddy-plan.ts` (what may
change a weight), `buddy-echo.ts`, `buddy-words.ts`, `buddy-claude.ts` (prompt
and fields), `buddy-log.ts` (report), `report-out.ts` (the report on its way to the account, ADR 0134); DOM and sound: `buddy-ui.ts`,
`buddy-report.ts`, `buddy-voice.ts`. DOM: `main.ts`, `live-ui.ts`, `technique-ui.ts` and `gear-ui.ts`; reuses `voice.ts`,
`haptics.ts`, `wake.ts` read-only.

## Technique pictures
Today's list is picture cards (each lift's picture, big, then sets x reps x
weight); a tap opens how to do it: the lift going round, one cue a rep
(`how-show.ts`, ADR 0114). The flat drawing behind the set screen and the way in:
`figure.ts` (body, kit, marks) and `card.ts` (a pose in its picture, SVG); one
file of poses per lift in `moves/` (format: `docs/strength-moves.md`, ADR 0013).
Review PNGs: `node tools/strength/frames.mts <dir> --morph`.

"Your gear" (`gear.ts`, drawings `gear-draw.ts`, DOM `gear-ui.ts`): one card
a kit piece naming the parts the lift cards' words assume (dial and cradle,
bench notches, pegs, roller, pivot, extension vs curl, EZ-bar bends and clips,
the two bands). A slim row under This week / Plan settings until opened once
(`gearSeen`), then a button under the plan. PNGs:
`node tools/strength/frames.mts --gear`.

```sh
node --test test/strength/*.test.ts test/acceptance/strength.test.ts
node tools/mutate/run.mts src/strength/progression.ts test/strength/progression.test.ts
node -e "import('./tools/strength/batch.ts').then(m=>console.log(m.strengthScreens().pick))"
```

## Adding a lift: what the screens read
The set and rest screens hold nothing about any one lift. A lift is whole once these say something about it; a test names what is missing.

| What | Where | What the screen makes of it |
|---|---|---|
| Reps, muscles, gear, rest | `library.ts` | the target, the dumbbells drawn, the weight change |
| Poses at the rep's ends, tempo, view | `moves/<id>.ts` | the moving lifter; the count's pace |
| Way in from standing | `leads/*.ts` | sitting down, picking up, lying back; played backwards it is getting up |
| Up to three points: `at` which moment, `say` in 3 to 5 words, `src` | `teaching/*.ts` | the three lines under Next; which is lit, where the figure pauses, the ring (from the body part named) |
| Second view | `angled` in the move | the camera goes round on the way down |
| Bench: back and seat | `bench-set.ts` | "Back 30, seat up one", said and drawn when it changes |
| Out of sight (lying, bent over) | `out-of-sight.ts` | the reps are said aloud |

Then `node --test test/strength/film.test.ts` (nothing jumps, every point is shown) and `npm run e2e -- --only "lifting screen"`.

## Known gaps (explore)
- A workout under way is kept on the phone (`src/strength/open-lift.ts`, ADR 0052): if Chrome closes the page, it opens on
  Carry on, End workout or Delete it. `npm run e2e` does one whole lift that way, by voice (`tools/e2e/pilot.mts`).
- `npm run audit` and the deploy smoke don't open this page. The deploy camera does: eleven moments of a
  workout, and a walk through each day that fails if a screen scrolls (`tools/deploy-shots/lift.mts`).
- `src/strength/*.ts` ship unstamped by `build-site.sh`; the page registers
  the network-first service worker.
- Starting weights are light first-session guesses for someone still learning
  the lifts (coach review, Dec 19: 2-3 reps in the tank); the first
  session fixes them. With the buddy on, "too heavy" moves the next set.
- Marking a day done without the coach logs no numbers, so nothing moves up
  from it; Edit weights is the manual path.
- The buddy has not met a real gym yet: built and tested with a made-up mic,
  voice and Claude. It can't turn supersets or the short day on by voice.
- Not built: Garmin round trip (S7), drop sets, a past-session list, a
  per-muscle bar chart (weekly sets is one line of numbers).
