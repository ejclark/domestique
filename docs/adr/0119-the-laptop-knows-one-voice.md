# 0119 The laptop knows one voice, as a trial that is off until it is switched on

- Status: proposed, a trial on the laptop only (the owner asked on Dec 29, 2026, that voice recognition filter what the coach hears, with no further safeguards until a need shows)
- Date: 2026-12-29
- Structural: the first model that runs on the lifter's own computer, two files fetched from their makers' release pages, one mic shared by Chrome's words and our own ear
- Extends: 0075 (lifting from the laptop), 0038 (the lifting coach), 0116 (what is called out is kept). Changes nothing on the public site

## Context
Whatever the microphone picks up works the coach and can be kept as a note: a song, a film, someone else in the room. Lists of words and "are you sure?" treat
each case by itself. The need behind all of them is one: act on what the lifter says, let the rest pass.
Chrome on a phone gives a page the words and never the sound, so whose voice it was can't be told there. On a computer, from version 135, speech
recognition takes a microphone the page opened itself, and the page can listen to the same one.

## Decision
- **One question, asked of every line: is it theirs?** Another voice is not acted on and not kept, and doesn't stop the coach talking. No list of words, no list of cases.
- **Too short to tell (under 0.4 s of voice), or no answer, goes through as before the trial.** A coach that goes deaf is the worse mistake.
- **The model is NVIDIA's TitaNet small** (40 MB), run by Microsoft's onnxruntime-web (15 MB) in the page. `tools/local/whose.mjs` names both release pages and
  each file's checksum; they come when the switch is pressed, and a file that isn't the one tested is thrown away. Not in the repository, not on the public site.
- **The sample is 10 seconds of voice, three lines read out loud, once,** before the first workout with the trial on. What is kept is 192 numbers and the day, in that
  browser: not synced, not in the diagnostics. The sound is thrown away. "Forget my voice" removes the numbers.
- **The app knows only `src/strength/whose-line.js`:** given an ear it asks, given none it passes every line on. The laptop's server puts the ear in the page (`tools/local/whose/`).

## Measured before it was built
70 people played the owner, on public recordings; the cuts were chosen on 20 of them and tried on the other 50 (40 for words, 10 for remarks). A quiet room, a sample of 10 seconds:

| Kind of line | theirs, ignored | a stranger's, let in |
|---|---|---|
| one word, about a second | 3 in 100 | 4 in 100 |
| two words | 0 | 4 to 5 in 100 |
| six words | 0 | 3 in 100 |
| a remark, 2 seconds or more | 0 | 1 to 2 in 100 |

With an exercise bike close by one word in four is ignored, and still no remark. A beat we made ourselves costs 7 to 9 one-word commands in 100. Samples of 20 and 30 seconds did no better.
It flatters: sample and line were mostly recorded in one sitting, and the model was trained on the remarks' collection. **Not measured: songs, the owner, out of breath, his microphone.** The trial is for those.

## Rejected
- Lists of words, a key word before each note, "was that you?": each is a case or a thing to remember.
- Keeping lines in another voice, marked as such: they aren't his to look through.
- Other models: this was the only one the owner agreed to.

## What it costs
- A line waits about 0.15 s longer. 55 MB once, on the laptop.
- It does nothing on the phone. There it would take our own speech reader in place of Chrome's, in the page or in an app of our own.
