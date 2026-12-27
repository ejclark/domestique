# 0090 Nothing goes on his TV that no judge has looked at

- Status: accepted (the owner asked for hard gates on events, and for a judge he can trust before he spends his own eyes), look again Jan 14
- Date: 2026-12-25
- Structural: test method (a model watches a clip, plain code holds the door), workflow (the tools that put things on the TV)
- Extends: 0083 (the same idea for the lifting page), 0069 (plain readers)

## Context
Clips, pictures and maps went to the owner's TV for a quick word. In one evening he named 52 faults; the critics we had, on the same files, 10. Every one he named first is a
minute of his evening that a machine could have spent.

## Decision
- **One command** for a clip, a picture or a page: `tools/critic/clip.mjs`. Settled rules run first as plain code and cost nothing (dark ground, words readable from the sofa, the
  lifter biggest, few buttons, no jumps, no color that switches, not the same topic twice). Only then does one fresh helper look, at moving frames, with sourced numbers beside it.
- **The door is code.** `clip.mjs show`, called by the tools that hand a file to the TV, refuses a file without a receipt, or with a "stops" nobody answered. `--unseen "<why>"`
  lets it in and writes the reason down: he must be able to ask for a thing this minute.
- **Same file, same questions: never judged twice.** The questions carry a version. When it rises, `again` lists what passed the old ones, and we count how many now fail.
- **A change to the questions stays only if it finds more of the owner's own catches** that were set aside, without more false alarms.
- **What the judge can't see gets a check of its own, not a longer list** (Dec 26): whether a lit muscle sits on its own side of the bone is plain code (`muscles.mjs`, in `npm test`), and a second
  reader asks about the muscle alone. That reader is on trial: its findings are kept in the receipt and never refuse a file. After ten remarks of his it has not seen it is promoted or retired (`docs/critics.md`).

- **First, what could it be mistaken for?** (Dec 26) One question in a file of its own, before the helper knows what the picture is for: what could this be mistaken for, or whom could it offend
  (`likeness.mjs`)? A harmful likeness is the one stop that no answer and no `--unseen` opens. The owner widened it the same evening to what a logo reviewer looks for,
  rude or hateful shapes nobody meant: every new picture, icon, logo, silhouette and pose, and twelve moments of whatever moves. The same tool takes those; `poses.mjs` draws the way of a lift.

## Options weighed
- A judge on every save: about 73,000 tokens a file, for work that isn't done. No.
- Several judges who vote: in the first exam one reader who asked the questions in turn matched a panel at a fifth of the cost (`docs/critics.md`).
- Watching whole videos: helpers read pictures only; four sheets of frames, one whole rep laid over itself and three close-ups held up against that.

## Consequences
- About 145,000 tokens for two clips, before he sees either. A file he turns down costs him more than that.
- The receipts live in the shared folder, not in this public repo. A session without that folder can't put anything up.
- A page drawn straight into the open tab can't be stopped by a file check; its maker runs the command first.
- The muscle check repeats a few lines of the skin's shader. Change those lines in `lifter.js` and `npm test` stays red until `muscles.mjs` is brought up to them, by hand. The reader on trial adds about 90,000 tokens
  for each new look of the body.
