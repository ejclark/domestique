# The big screen: show him a thing, get a word back

One page stays open on the TV and shows whatever was queued last, by itself:
`http://localhost:8766/docs/picks/index.html` (8765 when the laptop runs without `--practice`).
He answers out loud. The page saves nothing, never talks, and is not on the public site (`build-site.sh` copies no `docs/`).

## Queue something

It is on his screen about 4 s after the push (measured 3 to 4 s on a local copy; GitHub adds its own second or two), as long as
the page is open: the laptop looks for pushes every 5 s, and only while a page of its own is.

```sh
node tools/local/pick.mjs "Resting: more or less?" a.png b.png        # A or B; three to nine pictures are numbered
node tools/local/pick.mjs "Say what you think" one.png                # one picture, an open question
node tools/local/pick.mjs "What was it telling you to do?" one.png --seconds 5   # seen for 5 s, then only the question
node tools/local/pick.mjs "Start an easy day" --open "/strength.html?day=easy"   # a real screen and a job to do there
node tools/local/pick.mjs --round cards.json                           # several at once: a list of the cards below
```

`--quiet` with any of these queues it behind what is up: nothing on the screen changes until the right arrow, or its address.

It adds one folder, `docs/picks/<next number>/`, and pushes that and nothing else to the branch the laptop follows. `--dry`
says what it would do. The repo is public: nothing personal in a picture, and tag made-up readings.

Anywhere a picture goes, a moving page goes too: a 16 by 9 `.html` with everything it needs inside it. It plays from its start
each time it is shown. An `.mp4` is made into such a page by itself: loaded
whole before it starts, its last frame held a second, a fade before it goes round.

## Show the map

```sh
node tools/local/pick.mjs --map                       # the map fills the screen
node tools/local/pick.mjs --map map.json              # the same, redrawn from this file (its shape: map/map.json)
node tools/local/pick.mjs --map map.json --quiet      # redrawn, but what is on the screen stays
```

M, or `#map`, shows it from anywhere, and M again goes back. The tool refuses data the map can't draw, and
anything of his own: his lane, his days and his hours live only in his browser (`localStorage` "map-you", the shape is atop
`map/index.html`), because this repo is public. A new practice clears that, so set it again after the laptop's server restarts. These pushes, like a new
round, carry no code, so they need no test run.

## Move around

Arrow keys, or the address: `#3` is round 3, `#3-2` its second card, no `#` is the newest.
With three pictures or more, a number key or `#3-2-4` shows that one big, and 0 shows them all again. A new round takes the
screen, unless it was queued with `--quiet`.

## A card

`{ "ask": "…" }` with one of `pair` (two pictures, or up to nine), `both` (one picture that already holds A and B side by side),
`picture` (add `seconds` for a first look) or `open` (a page of the app). `card.json` holds one card or a list of them.
