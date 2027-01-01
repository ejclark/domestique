# 0144 What was heard, beside what was said

- Status: accepted, a trial
- Date: 2026-12-31
- Structural: a page of its own (`how-said.html`), which shares the engine and the helper of 0140
- Extends: 0140 (a recogniser inside the page)

## Context
Eric, Dec 31: a transcript drops what a listener uses to understand a speaker, and that is his first wish for how he and his coach understand each other. Chrome's own
listening hands a page words and never the sound. The engine of 0140 runs in the page, so there the sound is ours to measure.
An earlier trial (shared folder, research/hearing-tone) asked ready-made taggers for laughs, sighs and strain: they miss most of them, and reading a feeling from a voice
holds up badly from one person to the next.

## Decision
- **A mark says what was heard, never a feeling**: a silence and its length, a word leaned on (with what stood out: louder, higher, longer), a faster or slower stretch, a
  word said twice. All of it is measured from the sound (`src/how-said.js`), none of it guessed by a model.
- **Against his own usual in the same talk.** A loud voice isn't loud all the time. A word counts as leaned on only when two of the three stand out.
- **Missing beats false.** The cuts are set on talk with known answers (`tools/hear/said-talks.mjs`) so that a mark is rarely wrong. A kind that can't be told well enough is left out.
- **A second, small reader tells when each word was said.** The engine's own word times are wrong while it streams (Jan 1: twelve words of a line at one moment, a
  silence inside a word), so the reader of 0119 hears the same sound in a second worker (`two-mics-reader.js`), and the engine's words are laid along what it heard
  (`src/word-times.js`). 61 MB more, from our own site, and about 4% of the time of the talk.
- **The page always shows that he is heard**: a bar, the microphone's name, and a banner with two tones when no sound comes for four seconds. He lost six minutes to a
  muted microphone in another app that day.
- **Each mark is in plain words on the screen**, no signs to learn, and one press says that it isn't true.
- **His sound stays in the page's memory** and goes when it closes. Words leave only by his own copy.
- **The microphone is opened without automatic gain**, which would even out the very thing that is measured.
- **The helper of 0140 serves it too**, registered a second time for this page's own address. The store and the helper's start moved to `src/page-store.js`, which both pages use.
- It is reached by its address, and by one line on the page with two microphones.

## Rejected
- Signs of conversation analysis (arrows, degree signs, colons): exact, and nobody reads them without learning them.
- Laughs, sighs and breath for now: see the context.
- A speech-in model of somebody else's: an account, and his voice would leave the laptop.
- A sentence that trails off: found once in four on speech with known answers. "Um": the engine leaves most of them out of its words.

## Consequences
- If an AI doesn't understand him better with the marks, the page goes, and this record says why.
- Pitch and pace need half a minute of talk before "his usual" means anything; a short talk gets fewer marks.
