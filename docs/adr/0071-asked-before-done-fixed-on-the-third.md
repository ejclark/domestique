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

- Small numbers, so wide ranges (95%): held back 45 to 89% of the missed, the exact trouble 11 to 55%, fine ones held 0 to 37%.
- The method is a tie: one or two more held back, the same trouble named, and two runs of one version already differ by one. On the 12 pushes used for drafting, two shorter ones named 4 and 4 of 8 against 3 for the plain question: also too close to call.
- Reading the code of that day as well (8 pushes): neither reader named any of the 6, at two to three times the tokens.
- No skill, then. The gain is in asking at all, and that is what a script can hold.
- Known methods looked at: imagining it already failed and saying why (a "premortem") was the core of two drafts. It read well and
  didn't measure better here.

## Decision
- `tools/kit/done.mjs --ask` prints that plain question, in the wording tested (only the app's own description is brought up to date), with the hand-back. One fresh reader a job answers for all its pushes.
- `close.mjs` refuses a push that adds or removes 60 or more lines in what he loads until the answer is logged, and a "not yet" until it is
  settled or named as his to settle. 60 lines takes in 20 of the 22 misses and 2 of the 12 fine ones. It covers every commit of the push.
- It sits after the push, so a rollback or an urgent fix is always live first; the refusal prints the one command that closes it. One switch,
  `ON` in `done.mjs`, turns off the question, the refusal and the line in the brief. The third-time count has its own, `on` in `metrics/repeats.json`.
- Every asking leaves a line in the private folder (`loop/done.jsonl`): held or closed, why, the push that fixed it, and `back` when he had to come
  back about it (`signal.mjs`, by the sha he reacted to). `done.mjs --trend` adds them up by week: the trend is what tells whether this earns its keep.
- When the hand-back itself says it was tried on a stand-in (a pretend phone, a headless browser), the close-out says to tell him so.
  That is how the coach's lag and the Stop button got through, and the plain question missed both.
- The third miss of a kind since its last fix starts a fix (`tools/loop/repeats.mjs`): a script, a question, a skill that must beat no skill, or
  taking out the fix that isn't holding. One at a time. Counted by code from rows logged with each correction.

## What it can't do
- It reads the hand-back. What only shows on a real phone, in a loud room or in his taste stays unseen: a control under the coach's strip, a note that never appears.
- A session can still tell him "done" in the chat without closing the push. No script sees that.
- Most holds don't name his exact trouble (4 of 14), so settling one can fix the wrong thing.
- "None of the fine ones held back" says little about false alarms at the gate: only 2 of the 12 fine pushes were large enough to be asked about.
- Reader and grader are the same model family, and one person's keys were used. The pushes were chosen, not drawn at random, and the fine ones are
  mostly small, so the 60-line mark is a starting point.

## Keep it or remove it
By Jan 14, or after 20 readings if sooner, read `done.mjs --trend`: how many "held" led to a fix, and how many we called done that he came back
about. Fewer than 1 in 5 readings leading to a fix: switch it off.

## Added Dec 27: said twice, it reaches the next job by itself
**Seen:** nothing was logged from Dec 23 to 27, and the count reported as if all were well. Sorted afterwards from our notes, 94 remarks in
those days were about 46 things: about half were said more than once. The plain question had been answered five times, on pushes only; pictures and messages never got it.

**Tried first, with no method:** a fresh helper turned 20 real remarks into lessons, and another judged 26 later pieces of work described in
words (16 with a real miss, 10 fine). It stopped 15 of 16 (95%: 70 to 100%) and none of the 10 fine ones (0 to 31%), with and without the lessons. So no skill: what
was missing is the asking and the logging. Weak spots: one run each, the helper could see our notes, and words show a fault plainer than a
picture does. The lesson maker also turned two of four passing thoughts into lessons.

**Decision**
- Every brief now asks for the plain question on a picture, clip, screen or message too, from someone who didn't make it. That is what the
  trial supports. Builders often can't start a helper: they then report that nobody has looked, and whoever shows it to him looks first.
- **A bet, not shown by the trial:** each kind of miss has one `ask` in `metrics/repeats.json`. Brought up on two occasions in two days, it goes
  into every brief by itself (`brief.mjs`), three at most. Remarks less than half an hour apart are one occasion. Said once it's a note, which
  makes it less likely, not impossible, that a joke or a passing thought becomes a rule. The lines are our questions about a kind of miss, not his words.
- `repeats.mjs`, and every brief on its error line, say so when nothing was logged for two days, when nothing is logged at all, or when a logged kind isn't registered.
- On the record so far (245 remarks) the line for the right kind would have been in the brief for 62, an hour or more before he said it again.
  That shows it would have been there, not that it would have helped, and the two days were picked on that same record.
- What gets harder: someone has to log each remark the same day, and briefs carry up to three more lines. To hold the brief's length, some other lines were shortened.

**Judged on Jan 14**, with `repeats.mjs --told`: each brief logs which kinds it carried (`loop/briefs.jsonl`, private). Before briefs carried any,
12 of 16 such spikes came back within two days. With 15 or more counted, keep the lines if at most half came back; otherwise take them out.
With fewer, say so and give it two more weeks. A spike also fades by itself, so this compares spikes with spikes, not with quiet kinds. Briefs written by hand don't count.
