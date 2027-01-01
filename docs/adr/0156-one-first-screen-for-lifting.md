# 0156 One first screen for Lifting, and its days can be pressed

- Status: accepted (the owner, Jan 1: "Yes, build it", to the drawing of it)
- Date: 2027-01-01
- Changes 0123 (a first screen of its own on a phone): every size has this one now, and the laptop's list of lifts beside a large standing figure is gone

## Context
The owner, Dec 31, on the laptop: "there's still like way too much text on the screen", "rest" in other capitals than the rest, "today" in place of the day's name, arrows on the lifts, and days that
could no longer be pressed. He kept one thing: all of it on one page, "no hidden material". The page had three layouts in three sheets (phone, laptop, Plan and settings under it) and said the day in five places.

## Decision
- **When on the left, what on the right**, one layout in one sheet (`lift-day.css`). Upright on a phone the week lies on top and Start under the thumb.
- **The week is Monday to Sunday**, every day by its own name, while it has work left; once it has none, the seven days from today. Built from the kit's choice part: one of seven is shown.
- **A day pressed shows its workout.** "Do it today", or one of three on a day with nothing to do, takes a workout into today. That is a note of the page alone: nothing is saved before Start, and Undo or a reload takes it back.
- **One answer for the day** (`dayOn`, `main.ts`): the title, the big word, the lit day, Start and its minutes are drawn from the same row.
- **One quiet line**, the most pressing thing first. What one press answers goes before what stays for weeks. The question of a missed day opens from it, over the page.
- **Taken out**: the strip, the large figure from the front and behind, the day's text list, "done by", what to get out (now under Gear), the count of the week (on This week), and the rows for bonus, easy day, gear and what is left.
  The ideas in them are kept outside the repository, with the other parts that went.

## Options weighed
- The strip on top and pictures below: the strip takes height from the pictures.
- Him large with the lifts as a list: fewest words (44), but the sets and the weight buttons are gone.
- Saving a pulled workout as a change of the plan: then a look could move his week, and Undo would have to mend it.

## Consequences
- On the laptop the rep range, the muscle and the bench's angle are one press away instead of none.
- On the last days of a week that is done, Monday stands at the foot of the list; on a Friday with work left, the next Monday isn't in sight.
- The picture that is a button for a workout is the one piece made by hand here: the kit has no picture button (`start-ui.ts`).
- **To take it back:** revert the pull request. Nothing saved has changed its form.
