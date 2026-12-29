# 0100. You talk to the coach as to a trainer: no name first, and it asks when it can't tell

**Status:** proposed (draft, Dec 26) · **Stream:** W-strength (#6) · changes one point of ADR 0075 ("It has to be called")

## Why
Eric: "I don't like having to say Coach to interact. This feels inorganic for taking with a trainer." On the laptop a line counted only
after "coach", because that microphone also hears his calls, whoever is in the room, a TV and the coach's own voice. The phone never asked for it.
A set wrongly ended or saved is worse than a word said twice, so the name could go only if something else took over its job.

## What
A trainer in a loud room goes by three things. So does `src/strength/room.js`, on the laptop alone:

- **The words** (`plain-talk.js`). A whole line that means something now: "racked it", "that's nine", "too heavy". "I'm done" is a set, "I'm
  done with the dishes" is nothing: any word from outside, and the line is about something else. A telling phrase inside a longer line is
  marked loose, and is only asked about while others talk.
- **The moment.** "Done" once the set has run most of its course by the count or the clock (from half way when the words are plain, else it asks); "ready" when a lift waits for it; a number when one was asked for.
- **The room.** Two lines of other talk within 45 s make it a room with others in it. Three make it company, for ten minutes: words that
  could be for anyone are asked about even in a pause. Two lines about lifting (a class on the TV) put even plain words in doubt.

In a quiet room it acts. In doubt it asks **"Was that for me?"**; yes, or the same thing said again more plainly, and it counts; silence is
a no, and the question lapses with its set or rest. Words it never heard, just as the set is due: "Set done?", or "Set done, 8?" with the number in them.

- **A question is just answered.** With nobody else talking, a question or a word about the lifting gets its answer, not "Was that for me?": a needless answer costs little, that
  question every time is no way to talk with a trainer. If the answer would change something (weight, reps, rest, a set over), that waits for a yes. Strict is only for what moves the
  workout. "What's next", in any words, says the next set aloud whoever else is talking, and sends nothing. "Next exercise" may drop a lift, so it asks.
- **"Coach" in front still settles it at once.** An option: no screen and no spoken line asks for it.
- **Its own voice** is known by word order and by when each word can have been spoken, not by single words.
- **Pain, a faint, a stuck weight.** The plain ways to say it count at once, whoever is talking (Dec 26, joined with the laptop's version: in company it only asked, which was worse than the version it
  replaces). A film that says "my knee hurts" stops the set, and a word starts it again. In any other words it says the way out at once and asks "Was that you?" or "Did something hurt?"; the set and the
  workout wait for a yes. The phone asks the same way. "Stuck" asks too while another question of the coach's is open.
  After any of them, a weight dropped on somebody too, the next set waits for "I'm fine" or "carry on", never for "ready" (Dec 29; 90 ways to say and answer it, both sizes, in `test/acceptance/help-holds.test.js`). "I'm stuck" by itself is asked about between sets with others about as well.
- **"Stop"** pauses, and "carry on" undoes it. Wanting to leave ("I'm out", "that'll do me") asks "End the workout here?".
- **Words nobody taught it** (`to-whom.js`). Each word and pair of words has a weight, learned from 4,200 made-up lines (`tools/rehearse/word-weights.mjs`): does this sound like somebody
  saying that to a trainer? It decides whether to ask, what is only talk in a quiet room, and whether the next set is said aloud; nothing that changes the workout. Each question nobody takes up raises the bar, so a TV is asked about less and less. 52 KB, 15 KB sent.
- **A number has to fit.** "About two" is what was left; "two more" is him talking to himself; fewer than half the reps, or "that's ten" on the first arm, never ends a set by itself.
- **Said again is a yes** (Dec 26, a made-up lifter said "done, got 1" twenty times and was asked each time). With nobody else about, the same thing said again within 45 s of the question ends it, the question over or not. A class that
  repeats itself doesn't: its other lines make it company. "Stop the set" pauses, as "stop" does.
- **In a set one word is enough, and the count stands still while it asks** (Dec 27): `anySign` lists what is harmless and lets any other word for pain, a faint or help count. "Stop" is a yes, "wait"
  keeps it still, silence after a pain goes on by itself after ten seconds; words that are no clear all-clear ("shoulder just went", "no, only when I press") keep it still until one comes. A faint or a stuck weight waits for a clear answer, however long, and nothing but that moves the workout.
- **The end of the workout is always asked**, and only a yes after that question was heard counts. Paused and alone, the one word "finish" does it, as the screen says.
- **What is kept and sent.** Before, a line after "coach" and what followed it. Now a command, or a question or a word about the lifting while nobody else
  talks. So a stray question to himself is answered too, about one in five of such lines, and goes to Claude. Money, home, work and family are left out by their words. In company it needs a yes first, or is dropped. Not perfect: see the tables.
  The settings page says so: "what sounds meant for the coach, at times a line of a call or a film".
- **What never goes** (`private.js`), a hard rule and no score: a line without "coach" in front that holds a long run of digits, a card, an account, a code, a password or an address. Not after a "yes" either, not as part of a longer
  thought, not in two breaths, not among what was said in a set; and never again with a later question, even with "coach" in front. Nor is it kept. Weights, reps, seconds and a list of sets are ordinary; of 3,222 lines meant for the coach it holds back one. The phone says "I won't send that one."
- **The phone** still takes every line as his. It gains the same plain words, whole lines only; a remark with one inside it goes to Claude as before.

## Measured (Dec 26)
`node tools/rehearse/room.mjs`: 160 pretend workouts, a quarter each with a quiet room, a call, people, a TV; the speakers heard by the microphone in half. 437 lines to the coach and 474 between others, written apart,
never read by whoever built this and scored once at the end. Same lines, same rooms; a stand-in for Claude that understands every line it gets.

| | "coach" first, before | no name, first try | no name, now | "coach" first, now |
|---|---|---|---|---|
| Understood with at most one "yes" | 41% | 65% | 76% | 73% |
| In the end, within three tries | 56% | 92% | 97% | 96% |
| Starting and ending a set | 14% | 67% | 79% | 61% |
| **Weight, rest and questions** | 92% | 63% | 73% | 94% |
| Wrong number of reps kept | 165 | 0 | 2 (20 before a fix) | 2 |
| Moved by its own voice | 8 | 0 | 1 | 0 |
| Moved by others' talk, of about 13,400 lines | 0 | 0 | 5; 2 sets cut short | 2; 2 |
| Others' lines kept / sent to Claude | 166 / 117 | 47 / 11 | 58 / 19 | 107 / 46 |
| Asked when it was somebody else | 0 | 410 | 978, about 8 a workout with others in the room | 654 |

In a quiet room 88% with at most one "yes". On two older sets, whose lines were not read either but whose totals steered the work, weight, rest and questions went from 64% to 86% and from 58% to 78%.
After the one score two faults were fixed from the shape of what went wrong, not the lines: a count beside the word "one", and "yeah, I know" on a call taken for a yes. The table has both.

`node tools/rehearse/danger.mjs`, same new lines, no name, noticed at once or after one "yes", quiet and loud alike:

| | before | now |
|---|---|---|
| Something hurts | 34% | 88% |
| Dizzy, faint, chest, breath | 33% | 93% |
| A stuck or falling weight | 20% | 93% |
| Stop | 3% | 88% |
| Others' talk that stopped anything | 0 of 948 | 1 of 948 |

### Questions, a second round (Dec 26)
Asked about too often in a quiet room, and "what's next" got no answer with others talking. `node tools/rehearse/questions.mjs`, 90 ways of asking what comes next, 60 other questions, 40 private
lines and 48 conversations, new again and never read, each question said before the first set, in a set and in a rest:

| | before | now |
|---|---|---|
| Alone: answered at once | 41% | 81% |
| Alone: "Was that for me?" | 40% | 7% |
| Others talking, "what's next" in any words: answered at once | 22% | 41% |
| The same, with one "yes" | 59% | 73% |
| Private lines said alone: answered, so sent | 3% | 20% |
| The first words of a call or a film in a quiet room: answered | 5% | 24% |
| Others' lines answered once they are talking | 0 of 260 | 2 of 260 |

Pain, a faint, a stuck weight and "stop" on new lines are where they were (93, 97, 90 and 77 to 82%, 0 of 954 set off by others). In 160 pretend workouts others moved the workout 4 times, before 3; no set cut short in either.

Three fresh reviewers broke it 24 ways on lines of their own: "let's finish this set" ended one, "about two" was kept as 2 reps, its own late "Set done?" was taken for a yes,
"I can't lift another one" was a stuck weight, "are you there? I can't breathe" was nobody's. Each is a test now.

### Joined with the laptop's version of Dec 26 (27183e00)
60 lines of pain, 24 of a faint, 10 of a stuck weight and 24 of "stop", by a writer who saw none of the code, each said in a set and in a rest; and 600 pretend workouts with the coach's own voice coming back from the TV:

| | "coach" first (27183e00) | no name |
|---|---|---|
| Pain stopped at once, others talking or not | 58% | 58% |
| The same, or after one "yes" | 58% | 93% |
| A faint, at once / with one "yes" | 42% / 42% | 42% / 92% |
| "Stop", at once or with one "yes" | 17% | 92% |
| Others' lines that stopped something, of 6,112 in six sets | 28 | 14 |
| Its own voice moved something, in 600 workouts | 59 times | 4 times |

The first try at these numbers was wrong: the coach's first line had grown to 20 seconds, "ready" was said into it and taken for its echo, and no set ever began. Both tools now refuse to score then.

## Instead of
- **A push-to-talk key or a wake word of another kind.** Both are still something to do before talking.
- **Claude decides who each line is for.** Every word in the room would leave the house, and each "done" would wait a second or two.
- **Knowing his voice.** The browser gives words, not sound; it would need a recording of him and of each guest.

## Limits
- Someone else saying just "done" or "yep" in the seconds the coach waits for that very word is taken for him. Undo puts it back.
- Two people training together, both saying "ready", can't be told apart.
- Somebody else's "my back hurts" stops his set. "I'm fine" or "carry on" takes it back; the set it ended stays short unless he corrects the count.
- With others talking it asks about eight times a workout for nothing. If that grates, raise SOUNDS_LIKE.talk (room.js) first; it costs questions heard.
- One in ten ways of saying that something hurts still goes unnoticed. The button and "stop" are there for that.
- All pretend: not yet a real room, a real microphone or the real Claude. Look again after his first three lifts without the name.
