# 0071 Asked before "done", fixed on the third

- Status: accepted, on trial to Jan 14, 2027
- Date: 2026-12-24
- Structural: how a push is closed; how a repeated miss turns into work

## Context
The owner keeps finding what our green tests missed, and keeps having to name the tool that would have caught it. He asked for two
things: questions that go past "it shipped" to "can he do what he set out to do", and gaps that close without him naming the fix.

## What we tried
34 past pushes, each as its builder handed it back: 22 the owner had to come back about, 12 with nothing known wrong. A fresh reader who
knew nothing of what came after decided "done" or "not yet", and why. The keys were written first; 22 were set aside before any method was written.

| Set-aside pushes (14 missed, 8 fine) | Held back, missed | Named his exact trouble | Held back, fine |
|---|---|---|---|
| What happened at the time: nobody asked | 0 | 0 | 0 |
| One plain question, two runs | 10, 11 | 4, 4 | 0, 0 |
| The same plus a 330-word method, two runs | 12, 12 | 5, 4 | 0, 0 |

- The method is a tie: one or two more held back, the same trouble named, and two runs of one version already differ by one. On the 12 pushes used for drafting, two shorter ones named 4 and 4 of 8 against 3 for the plain question: also too close to call.
- Reading the code of that day as well (8 pushes): neither reader named any of the 6, at two to three times the tokens.
- No skill, then. The gain is in asking at all, and that is what a script can hold.
- Known methods looked at: imagining it already failed and saying why (a "premortem") was the core of two drafts. It read well and
  didn't measure better here.

## Decision
- `tools/kit/done.mjs --ask` prints that plain question, in the wording tested (only the app's own description is brought up to date), with the hand-back. One fresh reader a job answers for all its pushes.
- `close.mjs` refuses a push of 60 or more new lines in what he loads until the answer is logged, and a "not yet" until it is settled
  or named as his to settle. 60 lines takes in 20 of the 22 misses and 2 of the 12 fine ones. Smaller pushes close as before.
- When the hand-back itself says it was tried on a stand-in (a pretend phone, a headless browser), the close-out says to tell him so.
  That is how the coach's lag and the Stop button got through, and the plain question missed both.
- The third miss of a kind since its last fix starts a fix (`tools/loop/repeats.mjs`): a script, a question, a skill that must beat no skill, or
  taking out the fix that isn't holding. One at a time. Counted by code from rows logged with each correction.

## What it can't do
- It reads the hand-back. What only shows on a real phone, in a loud room or in his taste stays unseen: a control under the coach's strip, a note that never appears.
- A session can still tell him "done" in the chat without closing the push. No script sees that.
- Reader and grader are the same model family, and one person's keys were used. The pushes were chosen, not drawn at random, and the fine ones are
  mostly small, so the 60-line mark is a starting point.

## Keep it or remove it
By Jan 14, or after 20 readings if sooner: count the "not yet" that led to a change, and the pushes read "done" that he came back about
(`metrics/done.jsonl`). Fewer than 1 in 5 readings changing anything: take the refusal out of `close.mjs`.
