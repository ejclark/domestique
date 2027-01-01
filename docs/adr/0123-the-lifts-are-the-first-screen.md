# 0123. On a phone the lifts are the first screen, and one of them has all of it

Status: accepted, his pick of three on Dec 29, 2026: "C, both in one"; what a tap on the large lift does: 0141; one page with every other size, and the week on it: 0156

## Context
"There is way to much text on the main page, before users can see the thumbnails is the workout, which is the main content on this page" (Dec 29). On his phone eight blocks of words stood over
the first picture: what a first-time user sees of Lifting was a page about a workout. We sorted every line (needed before Start, sometimes, never), drew 21 screens in three rounds against today's,
on nine kinds of day and four sizes of phone, and showed him the best two. Then he saw both in one, and took that.

## Decision
- One sheet, `lift-phone-start.css`, and one script, `src/strength/front.ts`, own the first screen on a phone held upright (portrait, up to 599 px). A sideways phone, a laptop and a TV can't match it.
- All lifts at once: the day in one word, then every lift with his picture, its name, its sets and its own weight. What is done together stands together, so nothing has to say "in pairs".
- A tap on a lift makes him large, the others in one row under him; a second tap opens the how-to. The large lift is an address (`#lift-db-bench`), so the phone's Back folds him in again.
- Start, with how long it takes, and the microphone's switch stand under the thumb and never move.
- One quiet line on top at most, the most pressing thing first (`frontLine`). All else stands under the lifts, unchanged, and "Plan" goes there.
- The tiles are the list's own (`lift-tile.ts`): one weight control in the app, not a copy. A picture is framed by the whole rep (`rep-box.ts`), from the films' camera, so no weight leaves it and a film
  starts without a jump. One film on the page moves, fetched once the page works.
- The note about the four days names no days and no minutes: the plan's own were not this week's, and he read 38 to 42 minutes over a page that said 28.

## Consequences
- "Start now, done by 9:41", the muscles and what to get out are under Plan. "Do A, then B" is a frame round the two; the date stands beside the day's word.
- What is wrong with the gym buddy lost its row, so it stands in full on top of Your plan, where the line on top leads.
- Two fresh readers of the built page (Dec 29) named the day, the third lift, its sets and its weight at once. Both missed which lifts go together, and read red as an error: hence the frame, and "a guess" in grey.
- A tap on a lift used to open its how-to at once. It takes two now.
- The one-arm row and the split squat have no light film yet and stand still.
- Checked in the release run by `tools/e2e/lift-front.mts`: eight kinds of day on four sizes, all lifts and one large.

## Revisit when
He scrolls down before every workout for the same thing, or the laptop's first screen gets the same two views.
