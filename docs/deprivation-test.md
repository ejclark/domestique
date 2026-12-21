# Deprivation test and sketch-first design

Two methods for deciding what a ride screen shows and how it looks (ADR 0032).

## Deprivation test (Eric, Dec 21)
"You are on a ride and can only see your power output. Your FTP and basic power levels are part of your base knowledge.
What information is missing, or that you wish you could see?" (Eric's words, paraphrased.)

1. Riders (persona panel, several per agent, LESSONS 85) see **only live power** at each ride moment
   (`interval`, `rest`, `last30`, `fading`): `node tools/ux-eval/deprive.mjs show <moment>`.
2. **Free list first**, before the menu: what's missing, in their words. This catches needs we don't offer.
3. **Ladder**: `catalog`, then add one signal at a time in the order the rider wants it, looking at the new screen
   (`show <moment> id,id`) after each. Record where the screen first becomes **enough for a 2-second glance**,
   keep going for what belongs **one tap away**, note what the rider would **not** want. Outside the menu: `wish:<text>`.
4. `node tools/ux-eval/deprive.mjs tally <files>` ranks signals by Borda score per moment and overall, with glance share.
   Glance items earn the top of the screen; the next items go one tap away or small; never-asked items leave Focus.

Moments, signal values and FTP live in the tool, so every round asks the same thing. Change the scenario there.

## Sketch-first design (Eric, Dec 21)
When designs thrash inside the component kit, draw whole screens as freeform SVG art on a blank phone canvas first,
from many unrelated starting metaphors (round 1: 12 sketches from instruments, landscape, body, poster schools),
all fed the same scenario data. Show the owner every sketch before scores. Judge them blind with the usual measures,
then a held-out round with new questions and new personas the designers never saw. Build the winner as parts.

## Round 1 results (Dec 21)
- Sketches: `/mnt/project-files/domestique/sketches-r1/`. Ease (n 2 each): D2 letterpress playbill 6.4, B2 velodrome 5.9,
  D1 constructivist 5.8, D3 sun over the band 5.7, live Focus 5.6 (want 3.8, lowest). Held-out (2 riders): D2 first for both, live Focus last.
  Decorative metaphors (plant, flock, hourglass) cost space and words; big plain words won.
- Deprivation (6 riders x 4 moments, `/mnt/project-files/domestique/deprive-r1/`): glance = **time left + target**
  (number riders) or **instruction in words** (feel riders); rest glance = **time left + what's next**; last 30 s = **time left** alone.
  One tap away: intervals left, heart rate with its meaning, average power this step. Never wanted: speed, W/kg, the coach's line as text;
  the zone line repeats the target. Cadence barely asked. The pro rejects word signals that repeat a number; feel riders need them.
