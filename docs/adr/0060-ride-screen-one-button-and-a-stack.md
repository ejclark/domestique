# 0060 The ride screen: one button, a stack of steps, a row of hardware

- Status: accepted (Eric, Dec 22, after three rounds of pictures; no real ride on it yet)
- Date: 2026-12-22
- Structural: the ride page's template (foot and top row) and how a pause ends; replaces 0037's reserved strip and moves 0056's button

## Context
Eric, Dec 22, on pictures of the joined Pause and Stop bar: one button that splits after a tap; "over a third of the
screen is eaten up with all these buttons, especially the mic off"; changing the effort on the fly is "a very useful
mechanic"; the sensors as icons, one a piece; and this interval and the next are two blocks of text "geographically
separated", which he wants as one piece tied to "the metrics that the interval is tracking or the range". Of a pause he
said a forgotten Resume should cost nothing. On the second picture: the coach's row "shifts the pause section up", with "a lot of
touch actions kind of all there together"; tapping the mic to mute is "pretty standard"; "Coach me" is "more relevant" as an icon
in the workout; and the icons on top were too small to tap.

## Decision
- **Foot:** one Pause (`ride-bar.css`). A tap splits it into Resume and hold to finish. It stands in one place on every view,
  coach or no coach; the e2e run compares its place with the coach's strip away and up.
- **The coach's strip comes and goes** (`stripFor`, talk-ui.js). It holds no controls. It comes up over Pause, 72 px out of the
  drawing, for a question with answers to tap, for trouble with the mic, and, while the coach is hushed, for the answer to what
  the rider asked. What the coach says aloud is not written (the owner: no transcript, it takes more room than there is).
- **Mic and voice on top** (`gear.js`): the microphone and the megaphone are two switches, lit or crossed out, and the word
  does the same as the tap (0056's one switch). 48 px across and 8 px apart, Android's minimum; the tap area is about 60 px, since
  9.2 mm is what a thumb needs for single targets (Parhi, Karlson and Bederson 2006, 20 people standing still, so a floor
  and not a promise on a bike) and 48 px is 7.8 mm on a Pixel 6. The mic's icon answers him: a ring while his words come in, a
  question mark when he named the coach and it couldn't make out the rest.
- **"How am I doing?"** ("Coach" until Dec 23: on a real ride it read as a feature of its own) is a speech bubble over what it asks (the bubble alone read as help to two simulated riders), lit until its answer has been said (0036), in the step it asks about on Overview, beside the ± on the other views. With no Claude key
  it is not there; the mic stays, crossed out, and a tap on it says what it needs.
- **Effort:** the step's target with -2 and +2 opens over the drawing, right above Pause, from a tap on the number, and
  tucks away after 5 s (`effort-pop.js`). A small ± stands in sight on every view and the bar shows itself once as a
  ride starts, because a control nobody can see is found less often.
- **Sensors show only when one drops** (`gear.js`, SensorWatch): a filled amber mark with its icon and the word "lost" takes the
  place of the view's name, and the number itself turns amber and says "strap lost" or "pedals lost". Healthy ones show nothing, and
  neither does one that never read this ride. The coach still says it aloud, and the phone still buzzes.
- **Steps, stacked** (`step-stack.js`), on Overview: the step you are in as a card with its time left as the biggest
  figure on it and a fill that reaches the end as it runs out; the next steps under it, a row each with length and target;
  what is left of the ride in one line. Four rows fit on a Pixel 6, three while the coach has a question up.
- **Zones flat:** one thin strip of every zone, his spot marked, the stretch asked for lit. Power and heart rate are the same
  drawing (`wideCell`).
- **Gauge icons** are red (heart) and yellow (bolt), theme tokens of their own, used nowhere else: what a number is, never how
  it is going.
- **Overview opens first**, Bars one swipe on. A phone still on Bars from before is moved once (`firstView`, views.js).
- **Overview's numbers:** watts and cadence side by side, heart rate at the foot. Speed is left out until it nears the
  best the rider has held on a wheel sensor (`speed-moment.js`). A number no sensor gives takes no room.
- **Paused, said the same way on every view** (added Dec 25; `paused.js`, `paused.css`; the owner: "we should be able to clearly tell"). Until
  then two views named it, and on the others the clock ran on beside a red dot. Now one sign stands joined to the bar, with how long; the
  ride goes grey and steps back, the heart rate too (as in the picture the owner approved; its number still moves); Resume is the one lime thing. The bar's clock shows time without
  pauses (`heldMs`, metrics.js); `elapsedMs` still runs for the records and the file. Nothing is asked of a rider standing still: no
  "on target", push or ease. Everything he could press he still can, in its place. The sign's 72 px (56 on a short phone) come out of
  the drawing's foot, so Overview shows fewer next steps. The target bar, once asked for, lies over a new version's offer for its 5 s. On
  Workout and Data that offer and waiting feedback had stood far below the screen, unseen; their place is now counted, not measured.
- **Pause ends by itself** (`auto-resume.js`): ten seconds of pedaling at 40 W or more, or by cadence with no power, never by
  speed or heart rate. Paused with the legs still turning, they must stop first, or 30 s go by. Seconds ridden since the
  pedaling began are then counted everywhere. A paused interval keeps its time left.

## Options not taken
- A road: this step and the next as blocks on the coached number's own scale, the live number a marker between them. Built
  and shown first. Eric: the space above and below the blocks can't be used, the zones on it were six of seven, and only
  one step ahead fits. Simulated riders found "how long is left" harder on it than on Bars (6.5 of 7 against 7.0).
- The effort's buttons always in sight: 84 px on every view for something used a few times a ride.
- Ending a pause at the first turn of the pedals: a foot knocked on them does that at every light.

## Consequences
- Bars, Loop, Dial and the rest keep their own step drawings; any of them can take the stack later.
- The thresholds (10 s, 30 s, 40 W, 5 s, 93% of best) are design choices, untested on a real ride.
- Speed can't be asked for by voice yet; it is on the Power, Heart rate and Data views.
- Dec 29, 2026: on Pause the step you are in and the rows under it keep their place and size (`stackFit`, `riding`); the sign at the foot takes
  the last rows, and the line under them counts what it covers. Before, everything shrank a little and moved, which a browser showed at once.
