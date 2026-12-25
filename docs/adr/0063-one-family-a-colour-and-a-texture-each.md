# 0063 One family: one ground, one go button, one line at the top; a colour and a texture each

- Status: accepted (the owner saw the five side by side and said to put it live, Dec 22)
- Date: 2026-12-22
- Replaces the look in [0062](0062-dinner-an-app-with-its-own-theme.md); the rest of 0062 stands

## Context
Dinner opened with a theme of its own. The owner, after seeing it: he wants "a better theme all around that looks well, especially one
that ties with the overall cohesion of the app ecosystem", and the yellow and red read as fake colours, another brand's.
Pictured side by side, the other four had drifted too: the button to press first was dark green on two, teal on one, red and
black on dinner; only two pages said their name, and the ride page's was the whole site's.

## Options weighed
- **One shared frame, and a colour and a texture for each app** (chosen).
- Dinner in the shared theme with nothing of its own: safe, and bland. Theming is where he wants variety.
- A new palette for every app: the ride's colours carry meaning (heart, bolt, target, zones), so moving them costs a rider more than it gives.

## Decision
- **The same in all**: the ground, the two typefaces, one lime button with dark words (`--go`), and a line at the top with the mark, the
  app's name as its tile spells it, and "All apps".
- **Its own**: `data-app` on `<html>` sets `--app` (`family.css`), worn by the three riders behind the lead in the mark. Cycling keeps cyan,
  lifting is raspberry, Today sage, dinner apricot. And one texture: gauges, chalk, the line of stops, a woven cloth.
- The front door's tile wears the same texture, so the page behind it is no surprise.
- `--go` is what to press; `--ok` stays "on target". Day used one dark green for both.
- Dinner's mood was grain; gold beside near-black reads as another brand's too. Apricot by night and cinnamon by day clear every status, zone and
  metric colour by the audit's distances. "Red plate" is now "Peach plate"; red keeps one job, stop.

## Consequences
- A new app needs one line in `family.css` and a `data-app`; without it, it wears the brand's cyan.
- Two simulated people saw five unlabelled screens, before and after, in opposite order: "same maker" went from 3 and 4 to 6 and 6 of 7, and
  both could name every app from its top line. Both found the first lime loud and the first peach pale; both were toned, not measured again. Two people is a hint, not proof.
- Still weak, and not touched here: small print on the lifting page.
