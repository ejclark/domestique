# 0159 A test on the phone: one fast listener for phone and laptop

- Status: proposed, a trial (the owner said yes on Jan 1, 2027, to trying a small, fast listener on his phone first; he wants nothing built for one device)
- Date: 2027-01-01
- Structural: hear.html asks a new question and gets a worker of its own beside sw.ts; 1 MB more joins the site while it is built
- Extends: 0119 (its page, answered: the music keeps its sound and a line takes 0.4 s on a Pixel 6), 0140 (the laptop's listener)

## Context
The laptop's listener (0140) needs about 1 GB, several threads and two headers that GitHub Pages can't send. Nobody had tried it on a phone: others measured its tiny size at 0.40 and its small one at 0.72
of real time on a Snapdragon 870, as a native app (github.com/davamix/ondevice-streaming-asr-bench). Most of what a lifter says in a set is a short order.
The reader of the first phone test, NVIDIA's Conformer-CTC Small, is 46 MB, runs on one thread on any page, and reads a 2.6 s line in 0.4 s on the owner's Pixel 6, four times as long as here.

Tried on the made-up workouts of 0140 (tools/mic/orders.mts), 84 orders a room over three of them, each piece of work made four times as long; tuned on the first two, the third came out the same:
| Right of 100 | quiet | breath, iron | music | song with words |
|---|---|---|---|---|
| this one, with the list of orders | 94 | 79 | 79 | 35 |
| Chrome 159, two of the same workouts | 68 | 54 | 66 | 21 |
| Moonshine small, told the orders (0140) | 82 | 69 | 57 | 21 |

It answers 0.4 to 0.6 s after the word and is at work a tenth of the time. Of a computer voice's talk it wrote 4 words in 100 wrong and took none for an order. In Chrome on GitHub's machine the page grew by about 450 MB (0140: about 1 GB). A slowed machine isn't a phone, a computer voice isn't a lifter, and counts this small are a lean.

## Decision
- **A short line is held against the orders a lifter gives** (`hear-worker.ts`, ORDERS): "ten racks" is "ten reps". Where none fits, and in every line over 3.5 s, what the reader wrote stands.
- **Two witnesses for where a line begins and ends:** Silero's finder of speech, and a voice louder than the last two seconds. With the finder alone a song with words never ended, and 1 order in 56 came through.
- **hear.html tries it where it has to live:** beside the 3D lifter, and with the coach talking over the last four of fourteen orders. It shows heard, missed, seconds and how smoothly he moved, and copies a report.
  Where it was is kept on the phone while the page is in front, in a few words, so if the phone closes it for want of memory the next opening and the report say so.
- **Not tested is said as that.** A coach who never spoke, or stayed in the headset, a lifter who came late: neither a yes nor a no. Leaving the page, or another app on the microphone, stops the test.
- **The ear works in a worker and has the sound straight from the microphone's own thread.** hear-worker.ts stands outside the bundle as 0140's does; the build puts src/hear.js beside it. The browser's own walk: 14 of 14 lines beside the lifter, 0.3 s each, on a machine that drew him twice a second, with a coach who made no sound. With his voice in the microphone, half as loud as the lifter, 9 of 10 alone and 0 of 4 over him: the two become one long line, and that is talk.
- **So without a headset the phone takes its own sound out of the microphone** (echo cancelling); with one it is left alone, for the music's sake (0119). Whether that is enough only a real phone can say: the test shows the lines over the coach apart.
- **Nothing in the workout changes.** If it holds on the phone it gets the browser's own clothes (`src/page-ear.ts` shows how), so the coach stays one coach. That is a decision of its own.

## Rejected
- Moonshine tiny: 78 MB, 0.40 of real time as a native app and slower in a page, threads and the two headers.
- Streaming Zipformers: the small one (41 MB) heard 14 of 28 orders in quiet; Kroko's (70 MB) heard 20, but 1.1 to 1.8 s late.
- Chrome's own on the device: computers only.

## Consequences
- hear.html's first test is gone, with its words of the moment and its comparison of microphones.
- Over a song with words nearly one order in four is taken for another one. Before this listens in a workout, it needs the app's own check of who was spoken to.
- It goes the day it is answered: the page, its microphone (src/hear-mic.ts), its worker and its walk. What the worker knows of orders and lines stays if the answer is yes.
