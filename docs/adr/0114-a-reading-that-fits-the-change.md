# 0114 A reading that fits the change

- Status: proposed, held: loosening a gate needs the owner's yes
- Date: 2026-12-27

## Context
Every new fingerprint of the lifting page owed a reading (ADR 0083), about 260,000 tokens, or 150,000 after a fix. A fix to the ride's
past rides changed two shared files and no lifting screen, and cost about 420,000. It should have been free: a walk that shows the same
gets a free receipt. On the lifting page that never fired, because the laptop's server takes another port each time and the port stood in
the address of the body picture, which went into the hash; and because loading takes a second more or less.

## Decision
`tools/critic/change.mjs` photographs every state (states.mjs, 129 on each of laptop, TV and phone) and lives the walk, before and after,
and compares by plain code. GitHub's machine takes the pictures (ADR 0103); the tool refuses to anywhere else. Clock times and "9 min early" are left out, stray pixels on letter edges too; what differs is looked at again,
up to three times, before it counts.

- **Nothing changed:** a free receipt that stands on the last one read, with its proof in `metrics/critic/K-n.proof.json`.
- **Something changed:** one reader gets those screens, with the ones before beside them, and the lines that came, went or stand 3 s longer or shorter.
  Points still open on the version before stay open.
- **The whole reading:** a release that joins several lifting changes; a base nobody read; more than 40% of the screens changed; or a
  change to what no picture here shows (the 3D lifter, sounds, the voice).
- **Always a reader:** pain, help, saved data and sign-in, by file name or by the words in the changed lines, with the screens that show them.

Tried on three real changes (dry, nobody read):

| Change | Compared | Reading |
|---|---|---|
| Past rides (d865fdfb), on GitHub twice | 0 of 387 screens, then 1 by chance (since closed), 0 lines | none by the pictures; but `saved.js` holds saved data, so rule four gives one reader 6 screens |
| The finish page's bigger pictures (64ee2216), on a builder's machine; on GitHub it ran past 20 minutes | 33 of 387 screens (32 real, 1 a clock on the TV), 0 lines | one reader, 17 pictures |
| The lifting release (ba371c36) | not needed | whole, joins several |

**Before this goes live:** give each screen size a machine of its own, so a change that moves many screens fits the 20 minutes, and have one
reader read a real part.

**Open for the owner:** Past rides meets both "nothing changed: no reader" and "saved data: always a reader". The stricter one is built.

## What it can't see
It knows what changed, never what is wrong. Both points that would stop a person in the last whole reading (K-111: "end workout" refused
while the coach talks; Start opening another workout after Later) were there before the change it read, so this would have found neither.
Nor does it see how a drawing moves between two pictures, a lift outside the walked days, or an error path nobody walks. So the release
reading is not optional: without it these stay in.

## Consequences
- About fifteen minutes on GitHub's machine and no tokens per change. A reader for a part costs about 100,000 (an estimate from readings of
  five to ten pictures; none was run for this).
- The gate itself takes a `part` receipt; nothing else about it is looser.
- Undo: delete `change.mjs`, its test and the `part` lines in `gate.mjs` and `critic.mjs`. Keep the port fix in `look.js`.
