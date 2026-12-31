# 0133 A made-up voice talks to real Chrome

- Status: proposed
- Date: 2026-12-31
- Structural: a new way of testing

## Context
The microphone crawled and went deaf during a real workout of 36 minutes. Every rehearsal of ours hands the page finished words (`tools/rehearse/world.js`), so Chrome's own
listening had never been tested. Eric: "shouldn't that be something that we should be able to simulate?" and "that experience is the lifeline to the user".

## Decision
- `tools/mic/run.mjs`: a computer voice plays into a sound card made of software, Chrome's own recogniser hears it, and `src/talk-listen.js` makes lines of it.
  It runs on GitHub's machine (ADR 0103). Every word it says is invented; they go to Google's speech service, as they do from any Chrome that listens.
- A look may take up to 60 minutes when asked (`--minutes`), since a workout does.
