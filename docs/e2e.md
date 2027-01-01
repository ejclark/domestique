# End-to-end tests without the owner in the loop

Eric, Dec 19: "We need a more effective way to enable you to connect and
perform e2e tests." The intervals.icu slice stalled on screenshots from his
phone, password forms and a busy shared browser. This is the kit that
replaces them.

## One command
```sh
npm run e2e                                                  # this checkout, local server
npm run e2e -- --url https://ejclark.github.io/domestique/   # the live site
npm run e2e -- --only icu                                    # scenarios matching "icu"
npm run e2e -- --part 2/4                                    # one of the gate's four shares (ADR 0105)
npm run e2e -- --letters-late 1500                           # our lettering comes 1.5 s late: which checks measure before it is there (then `await p.letters()` first)
node tools/look/ask.mts run tools/e2e/as-released.mts --part 1/4   # the app as a release bundles it (ADR 0131)
npm run e2e -- --device all                                  # Pixel 6 and the Mac laptop
```

## Devices
Every page renders as a device from `tools/e2e/devices.mts`, sources cited
there. **Primary: the owner's Pixel 6 in Chrome** (412 × 915 CSS px, DPR
2.625, touch, Android user agent): the default for `npm run e2e`, and the
same device the audit, pixel riders and deploy shots assume. **Second: a
MacBook Pro in Chrome** (1512 × 860, DPR 2, no touch), `--device mac` or
`all`. The first-run scenario also checks the fit: no sideways scroll on
either; on the phone, Show me a ride and Set up my bike on the first screen
and at least 48 px tall (sweaty-hand S1).

Cost: devices run side by side in one Chrome, so `--device all` took
10.2-11.5 s against 9.5-10.4 s for the Pixel 6 alone (Dec 19, cold Chrome;
the demo ride is still the long pole). The gate runs the Pixel 6 only;
`--device all` and `--url <live site>` are run by hand; the live site is asked without the paths a stand-in answers
(`liveToo` in `run.mts`: the made-up Claude, intervals.icu, microphone and home); the run names what it left out.
Headless Chrome, a fresh empty profile per scenario and device, six pages at a time
(~30 s; all sixteen at once was slower, and on a busy machine pages took over 15 s to open). No packages: `tools/e2e/run.mts`
drives Chrome over the DevTools protocol with Node's own WebSocket. Without
Chrome it prints `e2e skipped: ...` and exits 0 (set `CHROME=/path`).

| Scenario | What it proves |
|---|---|
| first run | a new rider's start screen: steps, preflight line |
| demo ride | `?smoke=1` rides the demo to the summary (`src/smoke.ts`) |
| group ride sheet opens where it can be tapped | Host a ride opens its sheet in sight, and closes, on the Demo page and on Build & test |
| icu connect (mock) | Settings → intervals.icu reads the fixture account, the table shows it, no request reaches intervals.icu, Copy diagnostics gives a clean blob |
| icu refused (mock) | a turned-down key says so in words |
| talk (mock) | no strip without a key, and the mic icon says off; with one, save and test, tap a question, ask one aloud, go on after a pause with no second tap; nothing reaches api.anthropic.com, no key or words in the log; the report copies with the words, never the key, and two taps delete it |
| open mic (mock) | a ride with no sensors and open mic on: a question is heard and answered with no tap, and no reading is made up; the summary offers the report |
| coach asks first (mock) | a quiet rider with no sensors is asked one free question (trainer or road, ADR 0054), its answers come up in the same strip by themselves, and a tapped one is heeded with no call; a remark with no word first is in the coach's record, and leaves no phone that isn't signed in |
| a newcomer finds the way to the coach (mock) | the first tap on Talk with the coach is answered before the build's name has come; it leads to the key box and its steps |
| hush the coach (mock) | a real ride: one tap, then 14 minutes off target with nothing said; near max heart rate exactly one line aloud; "talk to me" and "quiet" work; the report says which. A practice ride with no key: silent for a minute, and a way to hear it |
| laps by voice (mock) | no lap button on the ride screen; "lap every ten minutes" is said back, kept and shown in Settings, "undo that" puts the old rule back, no call to Claude; with no mic, Mark lap and its undo work in Adjust |
| an open ride waits | a page closed mid-ride 45 minutes ago: the app opens on it, Start can't be tapped over it, Discard and Undo work, a double tap on Discard starts nothing, Save ride keeps it once (the ride was lost before ADR 0046) |
| discard a saved ride | Past rides: Discard beside a ride takes it and its best out, a double tap doesn't take it back, Undo does; the same from the ride's own summary, where a past ride's own report is copied; on the next visit it is under Discarded and can be put back |
| what the phone already holds | a ride and three lifts, written straight into the browser as the version before left them: each lift gets a row, word for word, and the old copy isn't touched; the ride is listed, discarded, and still opens the way an older page opens it; both pages open with the phone's store full; every saved name is on the list (ADR 0065) |
| stop, resume, done | the finish screen fits the phone; Resume carries the same ride on; stopped twice it is one ride in Past rides |
| the Lab, in Settings and on the ride | a phone left on the Lab stop opens on Overview with what it had on; the workout asks whether to start where the last one ended, and the watts follow; Menu, Settings, Experiments, one opened, switched on, and the phone's Back lands there again; on every ride view the beaker stands beside the name and the name is in the same spot with it on and off, a tap opens what is on, Back on the screen or the phone shuts it, a quick choice stands right above Pause, and Pause never moves; all off, no beaker (ADR 0068) |
| ride bar, every view | on every view of a group ride, by finger: one wide Pause and no Finish, a tap splits it into Resume and Finish in the same place, nothing lies over them, a brush, a slide off or a second finger on Finish does nothing, a hold ends the ride; then by key; the ± opens the step's target clear above Pause, +2 moves it, and it tucks away |
| a page opened while the service worker gets ready has it too | `tools/e2e/left-early.mts`: a first visit left for another page at that very moment, on purpose every time; Chrome leaves that page out, and it has to ask (`src/worker-here.ts`) |
| paused, every view | `tools/e2e/paused.mts`: the sign stands on the bar and counts from the tap, the time on the bar waits, no view says on target, push or ease with the legs still turning; whatever a finger reached while riding it still reaches in the same place, the ± still moves the target, a new version stands above the sign on the screen; pedaling ends the pause and counts |
| the browser killed right after a word | `tools/e2e/killed.mts`: a workout and a ride, every process of the browser killed a second after a line; the page opened again has it |
| today page | `today.html`: asks for the usual week, leads with the lift, fits the phone on its own, steps back out by the back gesture, opens the lifting page, and keeps nothing but the week |
| front door | The base address is the list of apps, for a new phone and a known one; every app leads back to it ("All apps"); the demo ride starts from its tile, ends on the way back; the example day ticks the ride and leads on to the lift; nothing of the example is kept |
| lifts from the laptop, on the phone | `tools/e2e/lifts-across.mts`: a practice offers no way online; the laptop's start screen has Sign in in sight and over nothing; a try is unticked; Google in the small window; the lift is on the phone once and sets its weight, the try isn't; no internet is said and the lift goes later; a full phone's list catches up; one thrown away leaves both; signing out leaves the phone signed in |
| signed in, back where it began | `tools/e2e/return.mts`: Sign in pressed on the front door, Lifting, a picked day of it, Past rides and a phone's workout end: once in, the browser is on that same page and the same spot, in sight, says Signed in; the account page opened by itself stays |
| a workout left halfway | `tools/e2e/lift-visits.mts`: Lifting opened from the front door, by a bookmark and after a refresh lands on what is left, with no other screen before it; Later starts nothing and holds until the page is opened again; ended for good, it is gone |
| a tap on what is drawn is taken | `tools/e2e/taps.mts`: on every lifting screen, at the size of a Pixel and of a laptop, a tap in the middle of what is seen of each button, link and field is its own, and every word that ends in › is on one; on the phone each lift is made large and a finger put on "How to" (Dec 30: those words were the style sheet's, and nothing took the tap) |
| think out loud, to the one question | a trial page on a laptop (ADR 0151): a pause never ends his turn, "over to you" and a question do, Claude's own voice doesn't stop it and his does, Space works wherever he last clicked, the two kinds of talk differ in nothing but the marks, which it was shows only after he has judged, and no word of his is kept |
| the big screen | the page left open on the TV, on the laptop's own server: a card by hand is up at once, a round that comes by itself waits, held means held, a made-up reaction keeps its words and what was on over a reload, a mock-up follows, and an address from outside is refused |
| dinner game | `dinner.html` played whole by two on one phone: every picture fits the phone, a never-food is gone from the recipe and the list, the hand-over survives a closed page, "Find it near me" is a map search with no place in it, and a test round leaves the real picks alone |
| a new version | the site built twice with the deploy script, the second time under the open page: a practice ride and a lift are left alone, the button comes into sight when the ride ends, and coming back updates the ride page (an open ride still waiting), the lifting page and Today |
| a new version mid-ride, by voice / that fails / no sensors / in a practice ride, by tap | a newer version taken over a pause (ADR 0061, `tools/e2e/swap.mts`): the ride is back in the same second with its laps, target, hush and mic; a file missing, no signal at the tap, an old page and a version that doesn't start all keep the ride |
| views wait for their sensor | a real ride with no sensors has no Heart rate or Power view, as Settings says; a strap mid-ride brings its view without moving the screen; an update and a lost strap keep it; an update taken on a screen that is gone lands on Overview; a practice ride shows them all (ADR 0064) |
| from the live version, mid-ride | the release check (ADR 0066): a ride begun on what is live now takes this build over a pause and has every reading, report line and setting on the other side, then is saved whole; `LIVE_SHA=<commit>` checks against another. A build that can't carry it must wait for the end |
| coach strip keeps every view clear (three rides) | every view, with the strip away and with answers up, Pause in the same place both times, alone and on a practice group ride, at the full 915 px, the moment Chrome's address bar leaves 813, and once redrawn there: the coach's strip is 64 px at the foot, Pause and Stop are all on the screen, and nothing runs under the strip or into anything else |

Where it runs: in the gate, on every pull request and before every deploy
(`--require`: no Chrome is a failure there, not a skip; ADR 0049), and by hand
through `node tools/look/ask.mts e2e`. A scenario waits for something on the
page (the ride clock moving), never a fixed time, taps with `p.tap` (Chrome
treats it as a finger's), and sets up the moment it checks. One that fails now and then is a bug report: don't loosen or retry it.

## A real thumb press: `tools/touch/run.mts`
Headless Chrome's touches skip Android's own long-press handling, so holding Stop selected its words on the owner's Pixel
while every check here passed. The thumb-press workflow presses Stop, Pause and the mic's icon in Chrome on an Android emulator with
`adb shell input`, after proving it still catches that bug on the old build (ADR 0043). It needs a booted emulator or phone on
adb; cloud sessions have neither, so push a branch, open a PR and read the job's log. New ride button: add a line to
`tools/touch/press.mts`.

## Mock mode: `?mock=icu`
`src/mock.ts` answers every intervals.icu call from `test/fixtures/icu/`
before the network, so any key typed is never sent (even a real saved one).
Scenarios: `icu` (full account), `icu-empty` (no curve, no rides),
`icu-401` (key refused). Fixture dates move forward with today. A corner
label says "Mock data" so a screenshot is never mistaken for a real account.
Works on the live site too (the build ships the fixtures). In a real
browser, press Forget key afterwards: the fake key stays in that profile.

## Fixtures and the drift check
- `test/fixtures/icu/*.json`: athlete (cycling FTP 230 W, threshold heart
  rate 165), 42-day and 1-year power curves, a year of activities (one
  Strava copy of a Garmin ride, one Strava-only ride). Fake values only.
  `test/icu-fixtures.test.ts` fails on anything key-, id- or e-mail-shaped.
- `tools/icu-contract/fields.mts`: the fields `src/icu.ts` reads, with types.
  When icu.ts reads a new field, add it there and to the fixture together.
- `tools/icu-contract/shape.mts`: compares the live answers' keys and types
  with those fields (values never printed). Runs in `icu-contract.yml` after
  the Ride coach contract check, once the repo secrets are set.

## Copy diagnostics
Settings, under the intervals.icu block. Copies JSON: build, user agent,
screen, Bluetooth/speech/wake-lock support, mode, FTP, max and threshold
heart rate, cue interval, mock scenario, whether a key is saved, the last
read (presence and counts, no values) and each intervals.icu call since the
page opened (path with `{id}`, status, ms, field shapes), and why sheets,
dialogs and voice lines went away (`closes`: counts by surface x reason and
the newest 20 records; vocabulary in `docs/evals.md`). Every string is
redacted for key, athlete-id and e-mail patterns (`src/shape.ts`). Ask the
owner to paste it instead of sending screenshots.

## Browser hygiene
- Prefer `npm run e2e` (headless, throwaway profile) over the shared remote
  browser. Use the shared browser only for what headless can't do.
- A session that opens a shared browser window closes it when done and never
  holds one idle.
- One window is always left free for the owner's sign-ins.
- Never type the owner's password or key anywhere; mock mode needs neither.

## Would a dedicated test intervals.icu account help?
Yes, modestly. Creating it is the owner's step (an account is his to open).
1. Mock mode already covers the app's whole read path; a test account adds
   what fixtures can't: real CORS from a browser page, real auth refusals,
   rate limits, and new fields intervals.icu adds before we model them.
2. Its key could live in repo secrets for an e2e run against the real API
   (`?mock` off), without ever touching his own rides or health data.
3. We could seed it with known rides (FIT uploads) and assert exact FTP
   dates, curve values and Strava-copy counts end to end.
4. Writes (future: pushing a planned workout) could be tested safely there.
5. Until then: mock mode for e2e, the drift check on his account for honesty.

## The pilot rehearsal
`npm run e2e -- --only "a whole"`: one lift and one ride from start to saved, by voice, the page killed midway, resumed and
kept (`tools/e2e/pilot.mts`, ADR 0052). `tools/rehearse/world.ts` makes up what is round the page: a clock turned by hand (40
minutes in about 15 s), a voice that takes as long as speech, a microphone that misses words while it restarts, a strap and
pedals, and a stand-in for Claude. `lifter.ts` and `rider.ts` do what the coach says; give them lines to say or things to tap
at a moment, and answers to the coach's questions (`answers`, said or tapped: the ride's own five are in it, ADR 0054, and those about new features, ADR 0058; `tools/rehearse/ninety.mts` rides a whole 90 minutes, not in the gate), and they return what was heard, said and shown, with the time. World options: `echo` (no headset), `mic: 'blocked'`,
`getDevices`, `killed`. No real voice, microphone, Bluetooth or call is in it, so hearing over a loud room, Chrome's own
microphone restarts and a sensor's range are still the phone's to show.

## The first lift
`node tools/rehearse/first-lift.mts --out <dir>` (not in the gate): the whole easy day on a TV-sized window from the laptop's own server, lived by
thirteen made-up lifters (`gym-lifters.ts`), nobody touching anything after Start. What each really did is set beside what was saved, so a wrong rep or a lost
note is found by arithmetic; `report.txt` has them worst first, with where the minutes went. Under four minutes with pictures; `--as plain,notes --words` is 35 s. Whether a screen is
clear is for a fresh reader who gets one lifter's folder and lives it in time order: with the TV, by ear alone, or only for hands and gear. The three found ten different things.
