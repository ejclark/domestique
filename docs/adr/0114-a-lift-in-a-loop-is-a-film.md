# 0114. A lift in a loop is a film, and one part shows it everywhere

Status: accepted to build, in draft (Dec 27, 2026)

## Context
The owner asked for the lifts as endless loops: one shared part, one full rep that starts and stops at the same spot, and predictable, so who missed something watches a few
seconds more. A lift is shown in four ways today: a still, a flat drawing, the live 3D lifter, and clips.

## Decision
- **One part, `<lift-loop>`** (`src/lift-loop.js`, `lift-loop.css`), wherever a lift is shown. No page builds its own. The rules are at its top; the ones that shape a page: always a square, still
  first, one plays at a time (the touched one, else the lead), a rest finishes its round, less motion means still.
- **It plays a film of the live lifter**, drawn beforehand by `tools/lifter3d/loops.mjs`: one rep at a set's own pace. The round begins in the middle of the stop at the far end, so its
  first picture is also the best still, and a player's small wait at the join falls where nothing moves.
- **The round closes, by measure**: the picture after the last is compared with the first, and a film that doesn't close is refused. The light has a mode in which every round is the same.
- **A loop is there to teach**: a compound lift (split squat, row) gets a round from two sides, a whole rep from the front, then one from the side.
  The camera goes round only while he stands still, so form is never read off a moving picture. A cut was tried: it lands like a join, and the hip lines don't turn into one before your eyes.
- **The words stand on the page**, not in the film: sharp at any size, left out where they'd be too small.
- **The live 3D stays where it earns its load**: a running set, a lesson, turning him by hand.

## Why a film
Measured by `tools/lifter3d/loop-check.mjs` (a slow phone on a slow line, in a browser without a graphics card):

| | He moves after | Over the line |
|---|---|---|
| The film (its still stands there after 0.9 s) | 3.8 s | 0.6 MB |
| The live 3D lifter | 15.1 s | 1.9 MB |

At the join a player waited at most 67 ms, while he stands still. Eight films at once, which no page does, still showed 28 pictures a second.

The live lifter also needs the graphics card to itself, so a page can have one of him, not eight. A film shows the lift at one weight, from one side; both are fine for "which lift is it, and how does it go".

## Consequences
- About 0.8 MB a film, fetched only when it plays and kept for a gym without signal. All 48 lifts would be some 40 MB in the repo; film a lift when a page needs it.
- A new pose, view, light or look of the lifter means filming again; a test names the films that no longer show what he does (a new face or skin isn't in that name yet).
- Not in the parts gallery yet: its pieces draw from made-up numbers, and this one has none.

## Where it stands (Dec 28)
- **On the how-to it is the film.** Nothing 3D is loaded there; the film moves after 4 s on a phone where the live lifter needs 15, and is about 2 MB. It takes the place of the drawings of the rep, whose steps stay as words under it.
- **In the lesson it is the live lifter** (`src/lifter3d/way-in/two-sides.js`). He is there already, with this foot in front and these weights in hand, so it costs no download, and the round goes on from the held position with no cut. A film would swap the foot, the weights and the room.
- **Only the two loops from both sides are kept**, with a still of the other side for a device that asks for less motion. The five that showed one side were on no page; `loops.mjs` can film them again by name.

## Added Dec 29: the how-to page is the loop
A how-to page was up to ten numbered cards, a picture and its words each, with the film behind a small button: 319 cards and 6,866 words for 48 lifts. The film already shows most of it. Now the lift goes round
the moment the page opens, as big as the window lets it, and one cue stands under it a round. The cue changes while he stands still, so nobody reads and watches at once. The way in and the one mistake stand beside
it as small pictures; a tap changes places. Cues come from the lift's own sourced teaching (`src/strength/teaching/`), so a new lift has no page to write. What was dropped: the pace in words (the film has it), picking
up and putting down, and what to do when a rep fails. A bench that isn't flat keeps its numbers: a picture can't tell 30 degrees from 45. `test/acceptance/clip-teaches.test.js` holds the words to 26 a lift; one word
more means a better film is missing. The old cards' texts, labels and arrows went out of the lift files with the code that drew them and the checks that read them: a lift's words are
its cues in `teaching/` and nothing else.

## Added Dec 28: seen from close by
The new skin and arm are too heavy to draw on a phone, so they come as a film too (`src/lifter3d/close/`): one rep from close by, first on the lift's how-to, above steps that keep
their pictures. It is not the live lifter, so it doesn't follow what he wears, there is one file a lift, and whose work is in it is said under it. Only the how-to asks for it. The curl is the first.
Checked by `tools/lifter3d/how-look.mjs`.

## Added Dec 30: right and wrong at the same time
The owner saw a line that bends for a moment beside right and wrong together; the second makes the difference easier to spot, and it was picked. So a lift can have a pair: the same rep filmed twice, once with its one mistake, in
step, with one line on his body that shows what differs. From the first it keeps the moment it goes wrong: the two start exactly alike; the wrong one folds into the mistake on the way out, is all the way there
where he stands still, and comes back out. It takes the place of the rep and of the small still of the mistake. No words under it; a screen reader still hears every cue.
- **One film holds both halves.** Two films would drift apart on a slow phone, and he would compare two different moments. The page cuts the halves out, close on the part that differs, and stands them next to each other, on a phone held upright too, which was picked over bigger ones on top of each other.
- **The lines are data, drawn by the page** (`how/<lift>-pair.json`): sharp at any size, and changed without filming. They are worked out from his own joints and skin at 40 moments (`tools/lifter3d/how/pair.js`); a test compares them with how he moves today.
- **Where good form is a range the range is drawn** (`slices`): a slice from the joint, its edges from the lift's technique sheet, pale while he is outside it and green once his line is inside it as the picture shows the two (it went by the angle in the room at first, and turned green up to 0.3 s before the line got there), and out on his way into the mistake, even where he passes through it. Elbows on a press, hips on the leg extension, arms on a raise; and what must stay where it was (the upper arm of a curl, the chest of a row): so many degrees to both sides of where the rep began. A straight back has no range, so it has only its line.
- **A line is a check too.** What a line stands for is one measure of him with one range from his lift's technique sheet (`check` in `pairOf`): a test holds the good man to it wherever in the rep the sheet asks for it and wants the wrong one out of it. Its first run found the good elbows on the bench at 44 degrees where 45 to 70 is good. A lift gets no line without one.
- **The film starts at the far end of the rep**, where the two differ most, so its first picture is also the right still for who asks for less motion.
- A check and a cross, a whole line and a dashed one, in the slice or out of it, say right and wrong without color.
- **Its own camera where the lift's hides the fault** (`seat` in PAIRS): the bench press is seen from his side, where elbows that go out can't be told from good ones, so its pair is filmed from above.
- **Between sets too** (`src/strength/pair-over.js`): while the line that says what to avoid is on, the two lie over the lifter in his own place; nothing else on the screen moves. He stays until their picture is there. The stills and lines are fetched as a workout begins, a film when it is first shown.
- What it costs: a film for each outfit of a lift, 0.32 to 0.47 MB, filmed again whenever his pose changes, and on these pages somebody who sees the screen no longer reads the cues beside the rep.
- **The mistake is one mistake.** Filmed beside a good rep, a pose shows everything else it does: the curl also leaned back, the raise also shrugged, and the row twisted without the chest coming up, which is what its sheet measures. A test holds the rest of him to the good rep.
- **A lift filmed from two sides keeps that film** (the row): right beside wrong comes first, the film that goes round him, with its own words, is the small one next to it.
- First on seven lifts; the rest needed their mistake as a real pose first.

## Added Dec 30, later: on every lift, and the lift itself from the front and the side
- **All 48 lifts have their pair.** Each mistake and its range come from the lift's technique sheet; the six lifts without one (floor presses, push-up, overhead presses) have theirs, with sources, in `tools/lifter3d/how/pair-checks.js`.
  `mistakes.mjs` lists what a wrong pose changes besides its mistake, and a test holds every other measure of him to the good rep. Three mistakes became other ones, because a picture could not show the old one: the overhead extension arches off the
  pad (elbows out can't pass the sheet's number on this body), the pull-apart bends the elbows (its sheet has no number for a shrug), the bodyweight squat caves its knees in (heels are the goblet squat's).
- **The lift's own film goes round him** (the owner's pick): a rep from the front, then one from the side, in one loop, nothing drawn on it (`loops.mjs` TURNING). It takes the place of the film from one side on the how-to page and stands second, after the pair, with the lift's tips under it.
- **Not where the front hides the lift:** the wall before a calf raise, the post before a face pull, the machine before a leg extension, his own knees or legs where he lies on his back or front (leg curl, hip thrusts, glute bridge, dead bug, reverse crunch, floor presses), his body before the working arm (kickback). Those keep the rep from their own side, with their tips.
- **The tips came back.** On the first seven lifts the pair had taken the rep's place and its tips with it; now every page has the lift itself one tap away, and its tips are there.
- **What it costs:** a pair is 0.3 to 0.5 MB and a film that goes round him about 1.1 MB, for each outfit. Nothing is fetched until its picture is opened.
- **How they are made:** `loops.mjs` and `how.mjs --pairs` on GitHub's machines, one lift a job, about 14 minutes for both outfits.
