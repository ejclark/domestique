---
name: body-motion
description: Make a body part move like a living one - an arm in a curl, a leg in a squat, any muscle working under skin - in a clip, a run of stills or the live lifter. Covers speed, which muscle works when, how the skills for form, looks, light and scene hand over, and drawing many pictures fast without flicker. Load it before animating any lift, when a movement looks robotic, floaty, weightless, frozen or flickers, when a muscle pops on like a switch, when two skills pull a picture in different directions, and before drawing more than a handful of pictures in a row.
---

# How a body part moves

Outcome: the weight reads as heavy as it is, every swelling belongs to a named muscle doing real work, and nothing shimmers.

What our test showed (Dec 2026, simulated viewers reading strips of stills, 0 a machine, 10 a film of a real man): setting the dials below took timing from 2.2 to about 5.5, without
harming skin; the looks skill took skin from 2.4 to 4.8, without touching timing; together they gave both. A real film got 9. A fresh helper given only the list of dials did as well as one
who also read our first long text. So the list is the skill. The rest here is what the list can't tell you.

## The dials
Name each one before you animate; an unnamed one gets the animator's default, and that is what looks robotic. Numbers for the arm: `references/arm.md`.

1. **Seconds** up, at the top, down, still. The lift's own file sets them (`src/lifter3d/lifts/`); form is never yours to change.
2. **When it's fastest**, up and down, each by itself. Up: early, then a glide. Down: late. An even ease both ways reads as a machine.
3. **Share of the rep spent near the top.** Count the glide in and the slow start down, not only the pause: about 30% in real reps. Ours had 38% and all five viewers
   said "frozen at the top", though every single number was sound. The form file asks for a long squeeze? Keep its seconds, and let the top wander more, breath and grip go on; don't bend dial 2 to hide it.
4. **How far the top wanders.** Never zero.
5. **Effort of each muscle, apart from the joint angle**: when it starts before the weight moves, how much less on the way down, how slowly it lets go.
6. **Size of each muscle's swelling, one by one.** Turning all of them up to grow one gives cords on the forearm.
7. **The rest of him, each part with its own start**: head follows the weight, shoulder sets, belly braces, chest breathes, other arm hangs free. Never one stiff lean: our old trunk already
   traveled 5 cm and read as frozen; leaning it further gained nothing; the nod alone gave two marks of ten. The lift's form still says what stays still. Numbers: `references/arm.md`.
8. **Shutter**: a third to half of the picture's time open; the weight must stay readable at its fastest.
9. **Skin tied to the resting body.** It stretches and slides; it never swims. No color or light on a working muscle.

## Order of work
1. Form file, then **one real clip, measured**: license read at its home, one point followed, height turned into angle. Speeds set by feel had the wrong shape.
2. Muscles from an open model and a second source; two sources or it isn't drawn.
3. Clock, effort, swelling, trunk, in gray, one change at a time, each checked by a number (`measure.py`).
4. Skin, blur, full size. Before that, read `references/frames.md`: same clip, about a sixth of the drawing time, less than half the flicker.

Tools for the arm, ready to run: `/mnt/project-files/domestique/body-motion/tools/README.md`.

**Something in his hand?** `references/grip.md`: the bends of real hands on a handle, and a tool that sets and checks the grip.

## With other skills
`references/together.md` says who goes first and who owns each thing two of them touch. Read it whenever a second skill is loaded.

## Test
Strips on one fixed clock, a picture every sixth of a second with the time on it, neutral names, shuffled. Always in the set: the old version, a licensed real clip, and **your best clip with its
timing broken on purpose**. All seven viewers put the broken one last; if one doesn't, drop that viewer's movement marks. Ask "What's wrong here?" first, then a mark each for weight, timing,
muscle and skin, never one total. Keep the whole weight in the frame from start to finish. Flicker is measured (`flick.py`), since stills can't show it. The owner's eye on the moving clip has the last word.

## Paid for already
| Seen | Cause |
|---|---|
| all muscles swing round the bone in the first pictures | the elbow's hinge was worked out from a nearly straight arm; fix it in the upper bone |
| upper arm looks soft under load | it grew under 1%; real men's grow 7 to 13% when flexed hard |
| the other arm flung out, trunk sheared | a change meant for one limb reached points outside it; look at the whole body at the top of the lift |
| forearm thins 10% as it bends | the skinning; measure girth at every bend, not only at rest |
| dark nick at the armpit | two neighbors moved by different amounts; spread the amounts over the skin |
| weight smears, handle in pieces | too few samples where it is quick; more there, shutter .35 |
| skin tone shimmers | the noise pattern changed from picture to picture |
