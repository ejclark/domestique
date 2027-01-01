# 0149 What is typed, set, switched and picked comes from the kit, and the browser does the work

- Status: accepted
- Date: 2026-12-31

## Context
Four more behaviors of our own library (after Hold 0143, Press 0145, Open and close 0146). What was picked was said six ways (tab, radio by hand, the browser's radio, `aria-pressed`, `aria-current`, `data-on`), and only the browser's own could be walked by arrow.
A number box had limits that nothing held to: an FTP of 9999 was kept, a threshold heart rate of 50 wiped the one that was there.

## Decision
- **The browser's own input, always.** `src/kit/type/field.ts`, `number/number.ts`, `switch/switch.ts` and `pick/pick.ts` write a real field, number box, checkbox, radio or list, with its label. Arrows, Space, Tab and the phone's keyboard come with it.
- **A pick is a radio laid unseen over what is drawn** (`.opt`, theme.css), so a card with a picture is one too, and the whole face is what is pressed. What is picked is `checked` and nothing else; a style asks `:has(:checked)`.
- **A number that can't be is not kept.** `keepNumbers()` hears a change before the page does: outside the limits the old number comes back with words beside the box, between two steps it goes to the nearest.
- **A switch works at once, a tick is saved later or crosses a thing off.** Neither's words change with its state.
- **Where somebody is isn't picked**: the ride's views and today's strip carry `aria-current`. They were called tabs and had none of a tab's keys.
- A page's HTML holds letter for letter what the kit writes, as with Press. `test/lessons/kit/{type,number,switch,pick}.ts` stop a handmade one and name the part; `tools/e2e/sets.mts` works each by finger and key and loads the page anew; `sets-plants.mts` puts faults in.

## Options weighed
- Buttons with `role="radio"` and arrows of our own: no style sheet would change, but the keys, the group and the state would be ours to keep right.
- The browser's own bubble for a wrong number: it shows only when a form is sent, and ours save as he leaves the box.
- Putting a number that is too high down to the limit: 25 typed for 250 would be kept as 60 without anybody meaning it.

## Consequences
- Stay as they are, with why in `known` of those four: Pause, the vote on a plate (a press that goes on), a word marked as not true, the effort gauge (a drag over a live reading). The microphone and the coach's voice have more than two states and belong to Talk.
- On lifting's page stay, in `known` too: the six parts round the body, how hard it was (a second press takes it back), a day's card, the camera and the microphone. Its switches keep the look of a tick; whether they should look like the ride's is a matter of taste, left open.
- A stepper is Hold's repeat (0143); there is no second one. Nothing asks for typing mid-workout.
- Still passes: a tag name held in a value, and a face drawn as picked by a class of its own beside the input.
