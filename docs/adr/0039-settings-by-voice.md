# 0039 Settings by voice: a short fixed list, checked on the phone; laps are the first

- Status: proposed (built and tested on a branch; it goes live on Eric's own yes)
- Date: 2026-12-22
- Structural: what a microphone may change in the app, and where laps are set

## Context
Eric, Dec 21: a lap is ride configuration, "minutes or miles or whatever", and he'd rather tell the coach than manage a
button mid-ride. The open mic also hears a class, music and the coach itself, and Claude's replies can be wrong.

## Options
- **A fixed list the phone checks** (chosen): `src/voice-settings.js` turns words into one checked value, or passes.
- **Let Claude change settings with a tool call**: understands more wordings, but a misheard class or a wrong reply could
  then reach a setting, and every change would cost a call and a few seconds.
- **Keep the Lap button**: the button he said doesn't belong on the ride screen.

## Decision
- `BY_VOICE` lists what a voice may change: `auto-lap`, nothing else. Adding one updates this record. **Never on it**: keys, FTP,
  max or threshold heart rate, or anything tied to safety. Claude is told it can't change settings, and has no way to.
- `src/lap-rule.js` reads a line into miles, minutes or off. It must name laps and ask for a change; for a minute after laps
  were spoken of, "every two miles" or "make that ten minutes" is enough. A bare "ten minutes" counts only as the answer to
  our own question, since a class says that all day. Two numbers, or an unsure recogniser, change nothing.
- Every change is said back, and "undo that" reverts the last one. Near max heart rate a setting waits; marking a lap doesn't.
- A half-said rule is asked about ("10 minutes or 10 miles?") with those two to tap.
- Laps by miles need a speed (measured, or worked out from power). With none, the coach says minutes would work better.
- No Lap button on the ride screen. "Lap" marks one by voice. **With no mic**: Mark lap is in the Adjust sheet, its Undo
  beside it, and Settings has the same rule as a number and miles, minutes or off. 5 miles stays the default, as Garmin's.
- The FIT file says how each lap closed (by hand, time or distance), so Garmin shows it as its own Auto Lap would.

## Consequences
- With no mic, marking a lap takes two taps more than before, and in the Workout view, which has no target bar, a change of view.
- The words are matched by rule, so an unusual wording goes to Claude, which can only tell the rider the words that work.
- Untested on a real microphone, headset or class.
