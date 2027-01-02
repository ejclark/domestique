# Domestique

**[▶ Open Domestique](https://ejclark.github.io/domestique/)**

A phone web app that coaches a bike ride by voice, like the teammate who sets
your pace, using live heart rate, power, cadence and speed from Bluetooth
sensors. Design: the "Live ride coach design" doc.

## What it does

One page that:

- connects the chest strap (Heart Rate 0x180D), power pedals (Cycling Power
  0x1818, which also gives cadence) and wheel speed sensor (CSC 0x1816) over
  Web Bluetooth;
- shows heart rate, 3-second power, cadence and speed in big numbers, with
  left/right power under the total when the pedals send balance;
- with no wheel sensor (indoors on the Peloton), estimates speed from power
  as `factor x watts^(1/3)`. Peloton doesn't publish its formula, so enter
  one steady reading from its screen in Settings to match it;
- after **Start ride**, speaks a status cue on a timer (default every 60 s,
  steady rides only; a workout's step lines carry it) through the phone's
  text-to-speech, so it plays in your headphones;
- keeps the screen awake (Wake Lock);
- logs 1 Hz samples (including chest-strap RR intervals for HRV, and which
  optional fields the power pedals send) and every event (connects, drops, cues, screen on/off)
  and lets you download the ride as JSON.

### Coach and metrics

The big panel is laid out as a grid: the dial takes whatever height is
left and stays square, then the zone bar, then the chips. Nothing overlaps
or moves the page as numbers change.

The page has two layouts. Before and after a ride: the Domestique mark,
the preflight, Start, and the last ride's summary, with tools and settings
folded under More and Settings. During a ride it fits one screen with no
scrolling and no title bar: one slim ride bar (clock, view pills, sensor
lights), the tiles, the effort dial, a compact grid of ride and fatigue
numbers, the trend chart, and Hold to stop along the bottom. Stop needs a
0.9 s press so a sweaty brush can't end the ride.

### Preflight

The start screen is a checklist that catches a forgotten strap before you
leave the house. One row each for the heart rate strap, the power pedals
and (optional) speed sensor, plus the workout to ride:

- a row goes green only once real numbers arrive. A strap that's paired but
  sends nothing, or sends 0 bpm because it isn't on skin, turns red after
  6 seconds with what to do ("Wet the pads and snug the strap");
- only the next thing to fix shows its hint, highlighted; green rows stay
  one quiet line;
- remembered sensors reconnect on their own when the page opens; tap a row
  to pick one, or to retry a silent one. A live row ignores taps;
- Start says what's missing ("Start without heart rate") and only lights up
  as **Start ride** once heart rate and power are both live. The mark's dot
  beats and a chime plays when everything is ready.

During a ride there are three views; swipe sideways or tap the pills in the
ride bar:

- **Focus:** one big panel, the effort bar and the watch line. Tap the big
  panel to cycle heart rate, power, cadence and speed, or tap a small tile to
  bring it up. Each big panel shows what explains its number, live:
  - heart rate: a zone dial around the number (five zones by % of max
    heart rate, the coach's band as a white arc, % of max in the zone
    line), time in each zone this ride, drift, and breathing rate (an
    estimate from your strap's beat-to-beat timing)
  - power: a zone dial (seven zones by % of FTP, with % of FTP and the
    left/right split inside it), time in zones, then one row of chips:
    reserve above FTP with how long you can hold the current power (W'
    balance, with W' assumed at 20 kJ, so an estimate; a thin gauge along
    the chip drains and refills), training load so far in plain words
    (TSS underneath: light, medium, solid, hard or huge load; an hour flat out
    at FTP is 100), how hard the whole ride has been as a percent of FTP
    (intensity factor), VO2 work, and a small crank circle with the peak force angle only while
    your pedals send stroke angles (Settings says what they do send)
  - cadence: a sweet-spot track (80 to 95 rpm) and torque per stroke
  - speed: distance and average speed
- **All:** every tile, the dial, ride and fatigue numbers, the chart.
- **Trends:** the chart large, tiles in one row, the dial compact.

**Zones everywhere:** the heart rate and power tiles carry a colored zone
badge on every view, and the Trends chart shades heart rate zones behind
the lines.

**Connected visuals:** numbers sit with what explains them. The effort bar
has a track with your band and a live dot. The power tile has a left/right
split bar with a notch at even. Time in band carries an under / in / over
split bar. The chart predicts heart rate from power (fitted on the first
half of the window, with a 25 s lag) as a dashed line and shades red where
real heart rate runs above it: drift you can see.

**Spotlight:** when something needs attention, the number it is about
glows and the watch line under the dial says what to watch: out of your
band (the coached tile), heart rate drift of 5% or more, left/right
balance 4 points or more off even, or cadence under 70 or over 115 rpm.
Each view keeps the watch line, so the action and the number to watch stay
connected wherever you are. The demo ride includes a stretch of uneven
pedaling and a low-cadence grind to show it off.

The numbers are grouped by what each is for:

- **Now:** the big tiles. The coached tile is outlined green in the band,
  amber under it, red over it, grey while stopped. Under them, a slim
  **session control**: big minus and plus buttons for 1% steps (hold one
  to keep stepping, faster the longer you hold), with the
  target between them ("80% of max HR") and the ride level chip when a
  workout has adapted ("▲102%"). Tap the target to open **Adjust**, a
  panel that slides up with the full effort dial (a half-circle gauge in
  percent of max heart rate or FTP, band as a bright arc, needle for where
  you are; drag for 1% steps, with arrows at the band's ends that nudge
  outward until you have dragged once), coach by heart rate or power, band width,
  and how often status cues speak. Max heart rate and FTP are in Settings.
- **This ride:** moving time, average power (moving only), normalized
  power, kJ, average heart rate, time in band.
- **Fatigue:** ride-average left/right split, heart rate drift (Pw:HR
  decoupling, first half vs second half, from 10 moving minutes; green
  under 5%, amber to 8%, red above) and watts per heartbeat (NP / avg HR).
- **Trend:** the last 10 minutes of heart rate and power with the band shaded.
- **Last ride:** the same numbers, frozen when the ride stops, also spoken.

The coach is simple rules on the phone, no AI service: coach by heart
rate or power (Settings), one spoken nudge after 30 s (HR) or 15 s
(power) out of the band, then at least 45 s of quiet; "back in your band"
after a nudge. A nudge says the gap on the dial and nothing else: "Push
12 beats", "Ease 15 watts" (watts to the nearest 5). A near miss (under 3
beats or 8 watts) gets no nudge, and a repeat is skipped while the gap is
closing (down to three quarters of the last one); it speaks again only if
you stall. Power under 15 W for 5 s (and no wheel speed, so coasting
doesn't count) holds the workout: no corrections, band time paused. Over
40 W rolls it again, with 30 s to ease back in before corrections resume.

### Workouts that adapt

Pick a workout on the preflight or under **Adjust > Workout** (Steady,
5 × 3 min VO2, 3 × 8 min threshold).

The workout lives on the **main dial**, so one glance answers "what now?".
Each ride starts with the coached metric (heart rate or power) as the big
dial, and it carries:

- the step and its countdown above the number ("Interval 1/3 · 0:19");
- how far off target you are under it, in plain words and color: "Push
  12 W" (amber), "On target" (green), "Ease 8 bpm" (red), with the target
  range beneath;
- a time ring around the dial that runs down with the step, in the step's
  color;
- in the last seconds, the next step instead ("Next 105–137 · 0:04"),
  with its band ghosted on the ring.

The **workout panel** under the tiles is the map:

- **Now:** the step ("Interval 1 of 3"), what to do ("Hold 212–235 W") and
  a big countdown, with a thin bar filling as the step runs down. Hidden
  while the coached dial is the big panel, since the dial already says it;
- **How you're doing:** the watch line, then the strip;
- **Next:** "Next · Rest · 3:00 · 100–140 W", lined up in the corner and
  brought forward in the last 10 seconds of a step.

A steady ride shows the same panel with just the band to hold. Adjustments
stay outside the panel, in the session control under it.

The strip shows the whole plan: each
step in its zone color with its target range drawn bright, your effort
traced over it (red when a rest runs hot, amber when an interval falls
short), and a cursor at now. The coach's band follows each step and says
it: "Interval 2 of 5. 3 minutes at 212 to 240 watts." The plan clock runs
on moving time, so a stoplight pauses it.

A rest ridden more than 15% over its range for 8 s gets called out
plainly ("It's a rest. Ease 30 watts so the next one counts"), and the strip and
tiles glow red. The last 15 s of a rest is left alone for spinning up.

At a few points the coach offers a fork, with two big buttons in place of
the watch line:

- **Reserve almost empty** mid-interval: rest now, or push on.
- **Strong finish** with reserve left: add a minute, or rest on time.
- **Rest ridden hard**: start the next interval now, or keep resting.
- **Heart rate still high** near a rest's end: rest a minute more, or go now.

You can answer with your legs. Holding the power takes the harder path,
easing off takes the easier one; the coach decides once power has said so
for a few seconds (or, for a strong finish, at the step's end) and says
which way it went. Taps work too; with no answer after 20 s the plan
carries on.

Each answer also moves the rest of the ride. Harder choices lift every
interval still to come by 2%, easier ones lower them 3%, and each finished
interval adds 1% when it averaged at the top of its range or takes 2% off
when it fell well short (85% to 115% overall). The new level is said as
the next interval starts ("Bumping the rest of the ride up 4 percent"),
shows as a chip in the session control (reset it under Adjust > Ride level),
and is kept for the next time you ride that plan. Demo rides start at
100% and keep nothing.

### FTP and max heart rate from Garmin rides

Zones, targets and the reserve all hang on FTP and max heart rate. Under
**Settings > Set from Garmin rides**, pick one or more rides exported from
Garmin Connect (open a hard ride, gear menu, **Export Original**; the .zip
works as is, or the .fit inside it). The files are read on the phone and
never uploaded. You get:

- FTP as 95% of your best 20-minute power across those rides
- the highest heart rate seen (a 10-second average, so a strap spike
  can't set it); your real max is at least this
- what your Garmin itself is set to, from the file

**Use these** fills FTP and max heart rate (the estimate for FTP, the
higher of seen and set for max heart rate). Both stay editable.

### Voice that talks like good navigation

Every spoken line goes through one director, so the coach speaks for
events and stays quiet otherwise. Step changes and forks always speak.
Warnings wait 8 s after the last line, nudges 15 s, and status lines 40 s
of quiet; a lower line never cuts off a higher one, and the same line twice
within 30 s is dropped. Small good news ("back in your band") is a chime.

Before each step change you get a heads-up 10 s out ("Interval 2 of 3 in
10 seconds, 212 to 240 watts") with a chime, three countdown ticks before
an interval, and then a short "Go. 212 to 240 watts." when it starts.

### Grouped by lens, and power as cadence × resistance

Each view answers one question. **Focus** is "what do I do this second":
the target dial on top, then one row with heart rate (what it costs your
body) and the output map (how your legs are making the power). **All** adds
the cadence and speed tiles and a "this ride so far" row: can hold, load,
ride vs FTP, VO2 work, breathing and the stroke. **Trends** is history.

In Focus the lead metric follows the phase (`src/focus.ts`): a rest is
about recovery, so heart rate takes the big dial with "▼ 14 bpm in
30 s" and power shows as a ceiling ("power under 110 W"); other steps lead
with the coached metric. Tap a tile to lead with it until the next step.
Heart rate that is already heading toward a new target reads "Coming
down" in calm blue, never red.

Focus is laid out by purpose, top to bottom in the order the eye checks:
now (the big dial), systems (the pillars), why (the output map), path (the
workout strip) and control. The big dial is the lead pillar grown, so that
pillar leaves the row rather than repeat its number, and the map lights up
only when power is off target, without changing size.

Under the dial sit the pillars (`src/pillars.js`): heart rate, power
and cadence, in a fixed order, each with one arrow (▲ more, ▼
less, • hold). The coached metric's arrow is the goal; cadence points at the
easy fix when spinning faster or slower would close the gap; the pillar to
act on pulses. Tap heart rate or power to put it on the dial. Each pillar
carries a small gauge (`src/meters.js`), like the oil or boost dials beside
a car's speedometer: the target lit on a half circle and a needle for the
reading, so every system shows its state without reading a number.

The dial is a template, not a sentence: the step line, the gap pill and the
target line always sit in the same places, and the gap is three fixed slots
(arrow, number, unit), so a reading that changes every second changes only
digits. On target is a check; heart rate already on its way is the arrow
alone. The output map says its fix the same way, with an arrow beside the
cadence or resistance pill instead of words.

The output map (`src/output-map.ts`) draws the equation behind power:
watts = torque × 2π × rpm / 60. Across is cadence, up is resistance (torque
at the crank, which the Peloton knob sets). Points of equal power make a
curve, so the watts target is a green curved stripe; your dot and a 20 s
trail show where your legs are, with a crosshair to its cadence and
resistance on the labelled axes. Above it the equation reads "97 rpm × 23
N·m = 230 W", and under it one line says which control closes the gap:
"6 rpm faster, or add resistance" (spinning stays within 70 to 105 rpm;
past that it suggests only resistance).

### Buzzes you can feel

Each moment that matters also buzzes the phone, one pattern per meaning
(`src/haptics.ts`): ba-ba-BAAM for an interval starting, one long buzz for
a rest, two medium for a warm-up or cool-down, two soft 10 s before a
change, a blip on each of the last 3 seconds into an interval, three quick
for "push", one firm for "ease", and a roll when the workout's done. A
nudge buzzes only if it was actually spoken. Phones buzz only after a tap
on the page (Start counts) and while the page is on screen; mounted on
the bike you'll mostly hear it against the mount. Settings has a switch to
turn it off.

### VO2 work

VO2 work is time spent at or above 106% of FTP (power zones 5 to 7), or in
heart rate zone 5 with no power meter. It sits as a chip on the power
panel, not as a target. After each interval the coach credits it ("That
one added 47 seconds of VO2 work"), or says when an interval stayed below
VO2 power, so you learn what counts.

### Demo ride

**Try a 4-minute demo workout** on the start screen runs a quick version
of the 5 × 3 min VO2 workout (3 short intervals) with a simulated rider,
so the heads-up, forks, a hot rest, the difficulty change and the VO2
credit all come up in about 4 minutes. Good for showing someone.

**Demo ride** plays a scripted 6-minute loop (warm-up, steady, a hard
push, a stop at a light, rolling again) through the same screen, coach and
voice, so changes can be tried from the couch. With a workout picked, the
demo rider rides a shortened version of it instead, strong early and
fading late, so every fork, the hot-rest call and the ride adjusting both
ways come up in about 20 minutes. **Replay last saved ride**
(Settings) plays back the last real ride. Demo rides never overwrite the
saved ride log.

A ride survives a reload: the log saves every 5 s, and on reopening the
page offers **Resume ride**, which reconnects the sensors picked before
(where Chrome allows reconnecting without the picker) and carries on the
same log. Pull-to-refresh is off, Chrome asks before leaving mid-ride, and
the page installs as an app (Chrome menu, Add to Home screen) with no
browser bar or reload button.

The sensors also broadcast ANT+, so the Edge 530 keeps recording as usual.

### What the first ride answers

1. Do all three sensors connect at once and stay connected for 90 minutes?
2. Do spoken cues keep playing with the screen off, or with another app
   (music) in front? The log marks each event with whether the page was
   hidden, and `speech-start` only appears if a cue actually played.
3. Is the cue audible over wind through bone-conduction headphones?

### Replay harness: test the coach before anyone rides

`tools/replay/` rides the real coach, voice traffic control and workout on a
virtual clock, one reading a second, and keeps every line it tried to say.
The riders are simulated people with habits, so a change to the coach can be
checked against all of them in a minute:

| rider | habit |
| --- | --- |
| steady | does what's asked |
| eager | goes 12% over on intervals and rides rests hard |
| fader | fades through each interval, heart rate drifts up |
| lagger | slow to change pace, a touch under on intervals |
| stopper | stops for 30 s mid-ride |
| noisy | power jumps around stroke to stroke |
| ignorer | hears the coach and does nothing |

```sh
node tools/replay/run.mts --all --plan vo2                 # one row per rider
node tools/replay/run.mts --all --opts '{"cueGapMs":30000}' # A/B a coach setting
node tools/replay/run.mts --persona fader --plan vo2       # what was said, and when
node tools/replay/run.mts --log ride.json --mode hr        # a saved ride log
```

Each row scores what a rider would feel: lines a minute, the busiest minute,
share of time talking, lines dropped as too close together, time in band,
how often a nudge got the rider back in the band within 30 s, and the longest
stretch out of the band with nothing said. Each line keeps the screen it
was heard against, so a line that disagrees with the screen (a push while
it shows in band, the wrong band) counts as a contradiction; dropped urgent
lines are counted too. `--all --md` gives the pooled row kept in
`docs/voice-scores.md`.

### Use it

Open the deployed link in **Chrome on Android**. Tap each preflight row and
pick the device, set wheel circumference in Settings if needed (2155 mm is a
700x35 hybrid tyre), then tap **Start ride**.

## Develop

No build step and no dependencies here; a release is bundled on its way out (ADR 0131).

On a new machine, install [mise](https://mise.jdx.dev) once. It gets the Node that `mise.toml` names, the first time:

```sh
brew install mise     # once, on a Mac; elsewhere: https://mise.jdx.dev/getting-started.html
mise run start        # every app, at http://127.0.0.1:8000
```

With Node there already (without it, put `mise exec --` in front):

```sh
npm test          # unit tests (node:test)
npm run serve     # the same as mise run start
```

Web Bluetooth needs HTTPS or localhost. For testing on the phone, push to
`main`: CI runs the tests and deploys to GitHub Pages, and the page footer
shows the commit it is running.

## Layout

- `src/ble-parse.ts` — GATT notification parsers
- `src/rates.ts` — cadence/speed from revolution counters, rolling averages
- `src/sensors.ts` — Web Bluetooth connect and auto-reconnect; `src/sensor-ui.ts` the connect buttons and remembered devices
- `src/output-map.ts` — the cadence × resistance map and its hint; `output.css` the lens grouping and map styles
- `src/voice.ts` — speech output and chimes; `src/director.ts` decides what gets said and when; `src/haptics.ts` the buzz patterns
- `src/cue.ts` — cue wording
- `src/ride-log.ts` — on-device ride log
- `src/coach.ts` — rule-based coach (band, nudges, stops); `src/coach-ui.ts` its settings and the effort dial wiring; `src/gauge.ts` the dial; `src/spotlight.ts` what to watch; `src/views.ts` the ride views; `src/fx.ts` rolling numbers and pulses
- `src/metrics.ts` — ride metrics (NP, kJ, EF, drift) and the spoken summary
- `src/chart.ts` — 10-minute trend chart
- `src/panels.ts` — fills the metric panels; `src/hero.ts` the big tile views; `src/focus.ts` which metric leads each phase; `src/pillars.js` the three pillars and their arrows; `src/meters.js` their small gauges; `src/stroke.ts` where in the pedal stroke power lands
- `src/plan.ts` — workouts and the plan clock; `src/instructions.ts` the workout panel's words (now, next); `src/dial-target.ts` the workout on the big dial (step, countdown, gap to target, time ring); `src/workout.ts` runs one on top of the coach; `src/pivots.ts` the forks and how the legs answer them; `src/difficulty.ts` the level that follows the rider; `src/strip.ts` the workout strip
- `src/zones.ts`, `src/zone-panel.ts`, `src/ring.ts` — zones, reserve above FTP, training stress and the zone dials
- `src/demo.ts` — simulated sensors and log replay
- `src/fit.ts` — reads Garmin FIT files (and Export Original zips); `src/baselines.ts` FTP and max heart rate from them; `src/fit-ui.ts` the Settings picker
- `src/preflight.ts` — the start screen checklist: a sensor is ready only on real numbers
- `src/ride-bar.ts` — the bar under a ride: Pause, Resume, Finish, Start; `src/kit/hold/` how a press that is held behaves, for every screen
- `src/app.ts` — page wiring
- `docs/system-design.md` — the system design: one ride state, the data model, what each view and voice line answers, paired mode
- `tools/replay/` — the replay harness: `run.mts` the command line, `replay.mts` the engine and scoring, `riders.mts` the simulated riders, `fake-dom.mts` a stand-in page
- `sw.ts`, `manifest.webmanifest`, `icons/` — installable app; `tools/make-icons.py` draws the icons from the same mark as the start screen
