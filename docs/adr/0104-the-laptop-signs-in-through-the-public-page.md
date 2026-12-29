# 0104 The owner's laptop signs in through the public page, and its lifts reach the phone

- Status: proposed (a draft pull request; the owner asked on Dec 26, 2026, for his real lifts on his phone)
- Date: 2026-12-26
- Structural: who may hand out a sign-in, and the laptop's own server passing rows on to the home online
- Extends: ADR 0067 (a home online), 0075 (the laptop), 0085 (copied means seen there). Changes 0075's "no home on the laptop"

## Context
Lifting on the laptop runs at `http://localhost:8765`, so its coach can think on the owner's own Claude plan. Its lifts stayed there. Google signs
people in at the public address only, and the home online answers browsers from that address only. His first real workout sets the numbers everything builds on.

## Decision
- **One sign-in, through a small window of the public page** (`devices.html#laptop`, `src/home/laptop.js`). It swaps Google's card for a sign-in as ever, hands it by
  `postMessage` to `http://localhost:8765` and to no other address, and keeps nothing. No answer from there within 5 s: the sign-in is given back.
  The laptop has a sign-in of its own, so signing out there leaves the phone alone.
- **Then the copying we have, unchanged** (`sync.js`), by way of the laptop's own server: `/local/home/` passes on the list, one lift and signing out. Never a ride, a new
  sign-in or deleting the account; a note for the feedback list since ADR 0116. Only for the page it served (`sec-fetch-site: same-origin`) and only with a sign-in.
- **It asks which account before it copies.** The window reads the address off Google's card and asks "Is that the account on your phone?". Until he says yes the home is asked nothing,
  and another can be picked right there. The laptop's page keeps saying where its lifts go.
- **A wrong pick can be taken back** (`src/home/another.js`): lifts done on the laptop are marked gone in that account and stay on the laptop; lifts that came from it leave the laptop and stay there
  (each says so in its row, `cameFrom`, which never travels). Each lift here first gets a newer time than the word that it is gone, so wherever it stops, and also after signing in there again, a
  round brings the lift back and never takes it. The home does nothing new for this.
- **Lifts only** (`kinds`). Rides have nothing to do on the laptop.
- **Every page the laptop serves gets the same answer** about the home. They share one saved sign-in. A practice, or any other port, has none.
- **Before the first copy each lift there can be left out** (`src/strength/leave-out.js`): off the list, its row marked thrown away and kept, and the weights it had set go
  back to what they were, unless a later lift or a hand changed them since. Until now no lift could be taken out at all.
- **What a lift changes in the list and the next weights is in one place** (`src/strength/settle.js`), also for lifts from other devices. Weights go lift by lift: Monday's bench that
  arrives on Wednesday still sets the bench, unless a newer workout or a hand has. A lift thrown away leaves the list on every device; it used to stay.
- **The list and the rows are settled after every round** (`settleLifts`): a lift that came to a full phone, or as the page closed, joins the list and sets its weights at the next.
- **"Delete it" on a workout still open also marks the row** a full phone had already kept of it, so settling can't bring it back.

- **A page on this machine that was told no way in has none** (`whereFor` in `src/home/where.js`). Until the laptop's program is started again it hands out the new pages without the
  window's address, and the page then showed Google's own button, which Google refuses there (origin_mismatch, Dec 27). It now says to start it again. Whatever a sign-in comes to, the page says the
  workouts are safe on the laptop. `tools/rehearse/laptop-sign-in.mjs` walks it with the real window and the real Google, up to the box for an address.

## Options weighed
- Let Google and the home answer localhost: a change to his Google settings and to the server for everybody.
- Pick the saved files on the public page, or one tap to hand lifts over after each workout: something to remember every time, and a forgotten one isn't on the phone.
- Lift on the public page on the laptop (a critic's advice): works today, but the coach there needs a paid API key.

## Consequences
- The public page goes live first; the laptop's half comes with its branch. Until both are there, nothing changes for anyone.
- Something else listening on that port of his laptop could be handed a sign-in, if he signs in for it in that window. The window says what it is for.
- Copying needs the laptop's page and Terminal open for a few seconds after a workout; otherwise it goes at the next open, and the start screen says so.
- A second reader went over it before it was put up: no lift lost or doubled, six slips in the list and the next weights. Each has its test.
- Out of a wrong account he has to be signed in to it. One taken off the invite list meanwhile can't be, and the laptop's lifts then stay with it.
- Not tried: the real Google in that window. The stand-in can't show it.

## Any lift, any time: "Don't count this workout" (Dec 27, 2026)
Eric looks at the app by lifting in it, and those looks moved his weights. He asked for one button at the end, with a real workout as the default, and gave its words.
- **One button on the finish page, no question.** Untouched, the workout counts. The same button stands where a workout the page closed on is reopened, and by
  each of the last five under Your progress, both ways. Out loud: "don't count this workout", at the end only, never asked for.
- **It is this leaving out, with a mark** (`notCounted`, `src/strength/not-counted.js`, where all its words are). Why isn't asked: a look at the app or a bad day, and nothing may read
  a reason into it. The sets stay in the row. What was said stays in the report, marked, and up to five of those are kept beside the last three workouts.
- **Weights go back to what they were, also ones set by hand.** Each row now keeps what every lift stood at before it (`was`); without it the last workout's weight came back.
  It stays on the device.
- **Online only the word that it is gone goes, as today.** Keeping such a lift online needs a kind of its own: an older page that met the whole row under `lift` would count it.
