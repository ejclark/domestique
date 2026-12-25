# The big screen: put a thing up, get a word back

One page stays open on the TV: `http://localhost:8766/docs/picks/index.html` (8765 when the laptop runs without `--practice`).
He answers out loud. It is not on the public site (`build-site.sh` copies no `docs/`), and what it keeps stays in his browser.

**It holds still.** Nothing that comes by itself takes the screen while something is on it: it waits in line, and a thin strip at the
bottom says what is next and how many more. Why: ADR 0088.

## Put something up

Three roads, quickest first. Times are from a copy of the laptop's server and a Chrome with no screen; the browser tool adds its own second or so.

| Road | Good for | On the screen after |
|---|---|---|
| `tv.show(...)` run in that tab | anything already there, or a drawing or mock-up of a few KB | 0.03 to 0.5 s |
| a file put in the page's box, "Hand files to the big screen" | clips and whole pages, up to 3.8 MB a call | 0.2 s for a 2 MB clip |
| `pick.mjs`, by a push | when nobody can reach the tab | as soon as the laptop has the push (it looks every 5 s) |

### By a call in the tab
```js
tv.show('6')                                                    // round 6; '6-2' its second card; 'map'; or a name you gave
tv.show({ ask: 'Which one?', pair: ['<svg …>', '<svg …>'] })    // drawn here and now
tv.show('/docs/picks/round-2/5.html', { ask: 'Too fast?' })     // any file of the laptop's own
tv.queue({ ask: '…', html: '<…>' })                             // in line and ready; the screen stays as it is
tv.next()   tv.back()   tv.map()   tv.hold(true)   tv.hold(false)   tv.state()
```
`show` answers once it can be seen: what is on, its `version` and the `ms` it took (`hidden` when another tab is in front). A card has an
`ask` and one of `html`, `picture`, `pair` (two, or up to nine), `both`, `open`; add `name` (a few words for the strip), `id`, `seconds` (seen that long, then only the
question). Hand over a better one under the same `id` and it is a thing of its own: the one on the screen stays until you `show` it, and keeps its own guess.
The last thing asked for wins. What can't be shown changes nothing. One tab at a time: a second one waits for the first to close. `hold(true)` stops even what is sent to go up at once, and the strip stands still too.

### By a file
```sh
node tools/local/tv.mjs pack "Could you copy this?" clip.mp4 --now --id bench --out <folder>    # one file, bench.tv.json; without --now it waits in line
```
Put it in the file box with the browser tool's file upload. Ready ahead of time without `--now`, it then goes up with `tv.show('bench')`. Any picture, clip or
page works by itself too: it waits in line under its own file name.

**One scene after another, him talking and nobody typing:** `node tools/local/tv.mjs scene clip.mp4 "Rest, squat" "What do you do next?"` makes the
file, squeezes a clip that is too big, refuses a question over eight words, and prints the three calls to run. Nothing moves until `tv.show`, and
`tv.hold(true)` keeps a pushed round off the screen too. About half a second a clip here, 0.2 s in the page, 0.06 s to show.

### A live scene: the screen itself, changed while he talks
A clip has to be filmed again for every word he changes. This is the app's own screen, running from one moment on, in one file that is handed over the same way:
```sh
node tools/local/live.mjs "Rest, live" "What do you do next?" --at "rest, goblet squat, 0:58"     # or "set, goblet squat, 5": rep 5
```
Then, one call for each thing he says:
```js
await tv.do({ tweak: { line: { only: 3 }, lifter: { scale: 1.12, y: -3 }, clock: { size: 0.6 } } })   // text color size scale x y fade hide gone
await tv.do({ tweak: { colors: { green: '#…' }, pace: 0.8, step: 3 } })                              // the lifter's speed; seconds on each point
await tv.do({ flip: true })      // the version before, and again: back.  undo: one step off.  again: from the moment's start.  list: every name
```
The answer has the whole list so far (`tweaks`), what the screen still breaks (`rules`), and `refused`: a change that newly breaks a settled rule (`tools/local/settled.mjs`) is
taken back before a picture of it is drawn. `anyway: true` shows it all the same. About a second to the first picture, under a tenth of a second for a change.
It makes no sound. `trail` (the stroke behind the weight, off) and `headband` are switches, `lines: true` or `'stay'` draws the dotted lines to hold where the drawing has them: `{ tweak: { headband: false } }`. Every answer says how much rest is `left`; `tv.do({ left: 41 })`
takes the next scene on to there.

**The 3D lifter, the same way:** `--at "gym, goblet squat, 3"` (second 3 of his clip) with `--root` a checkout that has `src/lifter3d`. There a change is
`camera: { round, up, near, side, high, turn }`, `first`/`second` (the places the camera swings to), `freeze: 'bottom'`, `lines`, `pace`, `hold`, `green: 1.5`, `light: { all, key, edge, fill }`, `look`.

`--at "plates, 25, 52.5"` is his dumbbell alone, changing its plates in the stand.

Before he sees it: `node tools/local/live-check.mjs scene.tv.json` looks at the first second and at the picture changing size (nothing may flash by), and for the
3D lifter at every tenth of a second of two loops: nothing missing, nothing extra, nothing through him. It doesn't look for his own arm through his own leg.

Afterwards `--code list.json` says which file, number, color or words to change, and `--tweaks list.json --shot picture.png` gives a judge the picture.

### By a push
```sh
node tools/local/pick.mjs "Resting: more or less?" a.png b.png [--now]  # A or B; three to nine pictures are numbered
node tools/local/pick.mjs "Start an easy day" --open "/strength.html?day=easy"   # a real screen and a job to do there
node tools/local/pick.mjs --round cards.json                           # several at once: a list of cards
```
It adds one folder, `docs/picks/<next number>/`, and pushes that and nothing else to the branch the laptop follows. `--dry`
says what it would do. **The repo is public:** nothing personal in a picture, tag made-up readings, and it refuses a guess or a critic's word.

### What it won't show
An address from anywhere else, whoever asks. It shows the laptop's own files and what is handed to it, and pages inside it can't load anything
from outside, read this page or leave their frame.

## Slow it down, or make it something to press

`tv.do({ speed: 0.25 })`, `tv.do({ play: false })`, `tv.do({ t: 1.2 })` (a second in the clip) work on every clip and moving page as it is; so do
Space, `,` (slower) and `.` (faster). Shown again, it starts over at its own speed. A mock-up is a few lines, and gets its buttons and slider by itself:

```html
<script>mock({ length: 3, knobs: { count: { label: 'Count', of: ['Small', 'Big'] }, ring: { on: true }, glow: { from: 0, to: 1, value: .5 } },
  draw(t, k, el) { el.innerHTML = `…`; } })</script>
```
`t` is the second it is at, `k` the knobs, `el` where to draw. He can press them, or say it: `tv.do({ count: 'Big' })`. Without `length` there is no slider.

## What he says

```js
tv.before('bench', { guess: 'He asks for slower', critics: 'The elbows can\'t be judged' })   // before he sees it, or it is refused
tv.said('his words, exactly', { at: '2026-01-02T03:04:05Z' })                               // at: when he said it, if a while ago
tv.unsaved()                                                                               // lines to write down
```
A line holds when, what was on (with its exact version, and where a mock-up stood), his words, our guess and the critics' words. What came after his first look is left out, and
so is anything not known. A press on A or B is a line too. They stay in his browser over a reload; a `warning` means they don't. Write them to disk:

```sh
node tools/local/tv.mjs keep lines.jsonl        # into the private log; then run the tv.kept([...]) it prints
node tools/local/tv.mjs catch <id> "<his words>" --critics first --proof "<their words>"    # or --critics missed; none looked: leave it out
node tools/local/tv.mjs trend                   # of what he catches, the share our critics caught first
```
A catch is something he would change or couldn't read, in his own words. "First" needs the critics' own words from before he first
spoke of that screen; kept in a file of their own, name it with `--from` and `--at`. Never in this repo: the tool refuses.

## Show the map

```sh
node tools/local/pick.mjs --map                       # the map fills the screen
node tools/local/pick.mjs --map map.json              # the same, redrawn from this file (its shape: map/map.json)
node tools/local/pick.mjs --map map.json --quiet      # redrawn, but what is on the screen stays
```

In the tab, `tv.map()` shows it. M, or `#map`, shows it from anywhere, and M again goes back. The tool refuses data the map can't draw, and
anything of his own: his lane, his days and his hours live only in his browser (`localStorage` "map-you", the shape is atop
`map/index.html`), because this repo is public. `tv.mine({ … })` sets it, and puts it back by itself after a new practice clears it; `tv.mine(null)` forgets it. These pushes, like a new
round, carry no code, so they need no test run.

## Move around

Right arrow is next (then whatever waits in line), left is back, H holds. The address says what is on: `#3` is round 3, `#3-2` its second card.
With three pictures or more, a number key or `#3-2-4` shows that one big, and 0 shows them all again. Loaded again, the page is where it was.
