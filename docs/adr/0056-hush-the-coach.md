# 0056 Hush: one tap and the coach only writes

- Status: accepted (Eric, Dec 22: live before the first real ride, which decides what stays); 0060 (proposed) moves the button to the megaphone on top
- Date: 2026-12-22
- Structural: no (extends the coach's strip, ADR 0037, and what "quiet" means, ADR 0036)

## Context
The owner, Dec 22: looking at a ride view to give feedback while the coach read out numbers was like a talk with somebody
else's microphone live; it was hard to stay on the point. He wants the word and a button both, either one enough. There was no way to stop the
voice: "quiet" only closed the microphone, and the cues went on.

Evidence for a starting point, none of it about voice in wind:
- Understandable speech disturbs reading more than speech nobody can follow: Hedges's g = -0.12, 65 studies pooled (PMC6139986).
- Phone controls on a bike: buttons ranked best and a touchpad scored lowest for ease, 14 people (arXiv 2009.04192, pre-study).
- WCAG 2.2, 1.4.2 (level A): sound that plays by itself for over 3 seconds needs a way to pause or stop it.

## Options
- **One button in the strip, and the word** (chosen).
- **The word only**: free, but it needs a Claude key and an open mic, which practice rides don't have.
- **A mute in Settings, or the phone's volume keys**: too far mid-ride, or it takes the music too.
- **Hushed lines written in the strip**: built first, dropped the same day. A transcript takes room the numbers need (the owner).

## Decision
- **Hush** is at the strip's right end, 92 x 64 px, key or no key. An answer's own words are a second button while it is being said.
  Only a question waiting for its tap has "Tap to answer" there; "quiet" still hushes. It took the room of the "My power" question:
  power is the biggest number on screen.
- **Two icons, two states**: a megaphone for the coach's voice, crossed out on a filled block once hushed; the mic beside it, lit
  while it listens. Hushed, the whole strip is one button that brings the voice back. Shape first, colour second.
- **One switch, two ways in.** Tap and word call one function (talk-ui.js `setHush`), and each asks for a state, never a flip, so
  the second to arrive changes nothing. Within 1.5 s of a change by the other way in, a tap or word is dropped: it was aimed at
  what is no longer there. Canned replies already work this way: a tap goes the way the words would, and either puts the other away.
- "Quiet" or "stop talking" hushes; "talk to me" or "unmute" brings it back. **The microphone keeps listening**; "stop listening"
  closes it. Hushed, only a line that names the coach goes to Claude, so a class can't run up calls nobody hears.
- **Pulses, not words**: the mic's icon moves while words come in from the rider, the megaphone when the voice goes off or on.
  Brief, and none when the phone asks for less motion. At rest nothing moves: as on a car's dash, quiet means healthy.
- Chimes stop too; buzzes stay. It lasts for that ride only, its closing line included.
- **Still said aloud**: help for a rider who says they feel faint or have chest pain (a tap doesn't cut it off), and on a real ride
  the first "ease off" each time heart rate gets near max.
- **Still written while hushed**, because no icon can say it: the answer to what the rider asked, trouble with the mic, that a note
  is kept, and the ride's few questions (ADR 0054), which come to tap.
- Feedback given while hushed, or not yet read back when the hush comes, waits for a look after the ride: only what was heard goes public.
- **Practice rides start hushed**, since they are for looking. Show me a ride promises the voice, so it talks. Real rides talk.
- The report logs each change as `hush {"act","by":"tap|voice"}`.

## Consequences
- A new spoken line needs nothing: the director (src/director.js `give`) keeps it off the speaker while `muted` says so.
- A new near-max line must keep the words "your max", or hush holds it (test/acceptance/hush.test.js).
- The strip must stay on screen without a key, or a practice ride is silent with no way back (e2e "hush the coach").
- Unproven: hitting it with a sweaty thumb, and whether "quiet" is heard in wind. The report's `by` counts will show which he uses.
