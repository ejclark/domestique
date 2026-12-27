# Proportion: every part against its neighbour, before any detail
Why it exists (the owner, Dec 27): "there needs to be some metric on proportion ... as you zoom in on the different parts, they link together ... a recursive pattern". A biceps tuned alone looked good and made the forearm look "atrophied" and the triceps "missing".

**Run it** on each new shape, before muscles, skin or light: `python ../scripts/proportion.py mesh hanging.npz bent1.npz bent2.npz` (needs numpy, scipy). `python proportion.py people` prints the ranges and shows that people kept out of them pass.

**The pattern, the same at every size**
1. Whole: arm against chest. 2. Its parts: forearm against upper arm. 3. Parts of a part: back against front, wrist against forearm.
At each step: size against the neighbour, the outline where they join, and the same through the whole movement. The largest failing thing is fixed first; nothing inside it is polished until it passes.

**Rules learned**
- Compare with a range from many people, never one target. Ranges: `../scripts/people.json` (11 groups measured by tape, 10 arms read off photos; numbers only, no pictures).
- Compare like with like: same pose, same side. A raised arm hangs fuller under the bone than a hanging one, so photos are grouped by pose.
- Tape numbers come from a hanging forearm and a tensed upper arm. Measure ours the same way.
- Check several points of a movement. A part that gets thinner as it works is a fault.
- A pass is not proof: a trained eye (a life-drawing anatomist, told nothing) looks second. On the old arm it named the triceps second and the forearm only fifth; the script named both.

**Weak spots, honestly**
- Wrist against forearm rests on one group of athletes who don't lift for size. Lifters' forearms grow and wrists don't, so a miss of a few percent there is not a fault.
- Photo widths are read by hand, good to about 5%. Four arms held down come from two men.
- Room added around the groups (4%, photos 7%) is a judgment. "Bent forearm keeps its size" is reasoning, no source.
- Shoulder: only the outline check covers its join; chest girth is in the table but not measured on our body yet.
- Men only.

**First test, Dec 27:** old film arm: forearm 0.67 of the upper arm (real 0.73 to 0.86), underside hollow near the elbow at two of three bends (0.02 and 0.05; real 0.07 to 0.22). Kept-out people (30 powerlifters; an untrained man's arm) pass. The first version of the outline check compared a hanging arm with raised arms; it was changed to like-for-like before these numbers.

**Next to add**, as each is reached: neck against shoulders, shoulders against waist, trunk against hips, thigh against calf, hand against forearm. A new range needs people measured the same way, some of them kept out to test it.
