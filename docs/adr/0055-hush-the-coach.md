# 0055 Hush: one tap and the coach only writes

- Status: proposed (built on a branch; the owner left the starting point to us, and a real ride decides what stays)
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
- **A button in the strip, and the whole strip while the coach talks** (chosen): the biggest target at the moment it is wanted.
- **The word only**: free, but needs a Claude key and an open mic, which practice rides don't have.
- **A mute in Settings, or the phone's volume keys**: too far mid-ride, or it takes the music too.

## Decision
- **Hush** is at the strip's right end, 92 x 64 px, key or no key. Only a question waiting for an answer has "Tap to answer" there
  (its "Not now" stops the questions; "quiet" still hushes). While the coach says a line its words take the strip
  and a tap on them hushes too. It took the room of the "My power" question: power is the biggest number on screen.
- Hushed, the whole strip is one button that says "Hushed" on a filled block, shows each line as it would have been said, and
  brings the voice back. Chimes stop too; buzzes stay. It lasts for that ride only, its closing line included.
- **One switch, two ways in.** The tap and the word call the same function and each asks for a state, never a flip, so the second
  to arrive changes nothing. A tap or word within 1.5 s of the other's change is dropped: it was aimed at what is no longer there.
- By voice: "quiet" or "stop talking" hushes; "talk to me" or "unmute" brings it back. **The microphone keeps listening**; "stop listening" closes it.
  Hushed, only a line that names the coach goes to Claude, so a class can't run up calls nobody hears.
- **Two lines are still said aloud**: help for a rider who says they feel faint or have chest pain (a tap doesn't cut it off), and on a real ride the first
  "ease off" each time heart rate gets near max. Its repeats only show.
- **Practice rides start hushed**, since they are for looking. Show me a ride promises the voice, so it talks. Real rides talk.
- Feedback given while hushed, or not yet read back when the hush comes, is kept but waits for a look after the ride: a note goes public only once it was heard read back.
- The report logs each hush and return as `hush {"act","by":"tap|voice"}`.

## Consequences
- A new spoken line needs nothing: the director (src/director.js `give`) sends it to the voice or the screen.
- A new near-max line must keep the words "your max", or hush holds it (test/acceptance/hush.test.js).
- The strip must stay on screen without a key, or a practice ride is silent with no way back (e2e "hush the coach").
- Unproven: hitting it with a sweaty thumb, and whether "quiet" is heard in wind. The report's `by` counts will show which he uses.
