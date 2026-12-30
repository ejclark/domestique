---
name: human-model
description: Make, change or judge a 3D human - face, eyes, skin, beard, hair, hands, muscles, a whole body or a still of one - so people read him as alive and not as a doll. Load it before the first stroke of any work on the lifter's looks or shape, when someone says a figure looks like clay, plastic, a mannequin or a game character, when picking a base mesh or scan, and as soon as the same body part comes back for a second round of tweaks.
---

# A believable human

Outcome: fresh viewers place him clearly nearer a living person than the version before, and every file in him may ship in a public app.

Why this skill exists: four rounds of pushing points on a hand-shaped head ended at "looks like a mannequin". One evening of swapping one thing at
a time settled it. The head lost to one built from real scans, five viewers out of five. The body didn't: under the new skin and light ours beat a
scan-built one, five out of five, since scans of everyday people hold no trained muscle. Without the swap we would have thrown out the wrong part.

## Order of work
Each step hides the faults of the one before, so judge before you go on.

0. **A body part? Size it against its neighbors first**, in plain gray, before muscles, skin or light: `python scripts/proportion.py mesh hanging.npz bent.npz`
   (arms so far; how and why: `references/proportion.md`). Whole, then parts, then parts of parts; fix the largest miss and polish nothing inside it until it
   passes. No part is marked alone: a biceps tuned by itself passed three viewers and left the forearm looking wasted.

1. **Look for the real thing first, then test it.** Scans or a statistical model made from scans, with a license that allows use, changes and sharing.
   Read the license in the file's own home and write it down beside the file: who, which license, what it asks for. "Free download" is not a
   license. Known good ones: `references/sources.md`.
2. **Gray, bald, neutral.** Several people from the model on one sheet, one lamp, no color. A wrong skull shows here at a glance and
   is nearly invisible under hair. Pick by eye, then blend two or three so he is nobody's double.
3. **Eyes.** Most of "alive" is here. Real balls that turn, lids at human places, pupils aimed the human way.
4. **Skin.** Light that passes through, color in zones, relief copied from a scan.
5. **Bald and clean-shaven test** with fresh viewers (below). Hair waits for this.
6. **Hair and beard**, few and thick, then the test again.
7. **Expression and light**, last and least.

Numbers and recipes for steps 3 to 6, with sources: `references/face.md`. Read it before building an eye or a hair.
For a body, hands included: `references/body.md`.

## The test
Five fresh viewers, same pose, framing and lamp, order shuffled, the old version always among them (nothing old yet? today's nearest figure),
neutral file names. Always one version that is the old shape under the new skin and light: it tells you which of the two did the work. One picture at a time:
1. "Is this a real person's face?" (a hand, "a real hand?"; a body, "a real, strong man or woman?") "What gives it away?" First, with no hint,
   because any later question tells them what to look for.
2. How real, 0 a doll to 10 a photograph, a mark for each part. This mark follows skin and light: three viewers gave 8 or 9 to an arm the owner
   had turned down for its shape. Never use it as proof that a shape got better.
3. Who is it, how old, what are they like? A picture can be real and still be the wrong person.
4. Point at each small flaw put in on purpose: "life, or a mistake?" Take out or redo whatever reads as a mistake.

Go on only when the new one beats the old for at least four of five. Report the score per part (face, proportions, muscles, joints, hands, skin),
never one total alone. Give every version the same hair, shoes and props: a bald head and bare feet cost marks that belong to no body.
Helpers start with this project's notes in view, so tell nobody which picture is yours, and say in the report that they aren't fully blind.
Before a picture of a person goes to the owner, also ask what it could be mistaken for or whom it could offend.

## Stop and change course
- **Same complaint twice about one part**: stop pushing points. The base, the light or the method is wrong. Name which, by swapping one.
- **Measure the shape**: fit a scan-built model to it (`references/sources.md`). Real heads came within 1.3 mm; the hand-shaped one stayed 2.2 mm off
  and 5.5 mm in its worst tenth. For a body the gaps say where to look (ours: thighs too thick for the hips), not whether to throw it out.
- **Three starting points and none wins**: say what it would take, and stop.

## Mistakes already paid for
| What viewers said | What it was |
|---|---|
| "claymation", "rubber" | one skin color, one bump size, no light passing through |
| "cross-eyed", "iris at the edge" | the iris slid over a ball that never turned; then both pupils aimed straight at the camera |
| "empty", "staring" | white showing under the iris, clean bright whites, no lid shadow, no wet edge, no light in the pupil |
| "carpet", "stuck-on beard" | ten times too many hairs, all fine, straight, equally long and one color; a cut-out edge |
| "lost weight in the jaw" | beard shortened until the jaw under it, which was guessed, had to carry the face |
| "same head, different wig" | hair added before the bare head had passed |
| "shop mannequin", "tube arms" | a real but untrained body, or a strong one with no edge between its muscles |
| "video-game chest", "stamped-on abs" | every muscle outlined with the same groove; edges must fade where the skin is thicker |
| "creepy", on a bare chest | no navel, no nipples |
| "shorts painted on" | cloth copied from the skin, cleft and all; give it a surface of its own |
| "frosted temples" | the same strong pores everywhere, lit from the side |

## Imperfect on purpose
The owner's rule: uniform perfection looks fake, and tension is what makes it art. So one clear decision with something loose against it:
a beard cut to a sharp edge with a few hairs past it, a tan that follows the sun and breaks up in patches, pores, a mole or two, left never quite
like right. Scatter flaws at two or three sizes and keep them few. Even noise all over reads as dirt or illness (freckles 5 mm wide did).

## House rules
One even skin tone, no color or light on a working muscle. Every ridge belongs to a named muscle or bone. Close to a person in spirit, never a
double of someone real: no photo of anyone goes into the repo, a page or a service. Women are a setting, so prefer a base that has both.
