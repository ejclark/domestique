# 0075 One plug for the coach's mind: the API, or Claude Code on the owner's laptop

- Status: proposed (a draft pull request; the owner asked for a local demo on Dec 24, 2026)
- Date: 2026-12-24
- Structural: a local server with a helper behind it (`tools/local/`), and who may answer for the coach
- Extends: ADR 0038 (the phone runs the workout, Claude only talks), 0008 (static site, no dependencies), 0065 (rows)

## Context
The owner wants to lift with the coach from his laptop and a TV, bring changes in between sets, and use his Claude plan while the app is being shaped.
The hosted app stays on API keys. The trap he was warned of: a coach that leans on what only a laptop can do has no way back to a hosted app.

## Decision
- **One plug** (`src/strength/mind.js`). In goes a turn: what was said, the workout as lines, the talk so far. Out comes the text `readBuddy()` checks, or an error. The API and the laptop fill the same plug;
  the prompt and the answer's fields are one copy (`buddy-claude.js`). Commands, pain and the clock never go through it.
- **The laptop answers only when the page is marked by its own server.** The public page has no mark and no code that looks for one elsewhere.
- **Claude Code gets words and gives words.** No tools, plugins, settings, memory or saved sessions, and an empty folder. The page can't send a prompt, a model or a setting.
- **His own `claude`, signed in by himself.** Nothing here asks for, reads or stores a login, and API keys are taken out of what it inherits: with `claude -p` a key in the shell is used before the plan.
  Anthropic allows a plan for one's own, ordinary use of Claude Code, and not as the login of an app for others ([legal and compliance][l], read Dec 24, 2026). So this never becomes a way for others to use the coach.
- **Only this machine.** It listens on 127.0.0.1, answers to one host name, and takes a question only from the page it served (origin, a fresh mark each start). It serves the app's own files, nothing hidden.
- **One fixed address** (`http://localhost:8765`). A browser keeps what it saves by address, port and all, so a second port would look like lost lifts. A taken port stops it with the reason.
- **A change comes in at a rest.** New looks go in with nothing loaded again. Anything else waits for a rest with nobody talking and for the workout to be written down, then the page loads and presses its own Resume (ADR 0052).
  A script with a typing mistake is held back. The rest goes on where it was, with at least 10 s left; after a real break (over 8 s) it starts at 30 s, as before.
- **A real workout keeps its code, not its looks** (Dec 26, the owner wants fixes while he lifts). Whatever counts, times, hears or saves is the version the workout began with. Style sheets alone come in at a rest, when no code
  waits with them. The old sheets stay on the page, switched off, so the way back asks nobody: one press, or O. What the rest needs is looked for before and after, and at the first set; gone means the old look comes back by itself.
  Words are left out: they live in the code that runs the workout. A new picture shows when it is next drawn, as it always did.
- **It has to be called** (Dec 24, the owner lifts while on a call with his Claude). The laptop hears that call, so a line counts only after "coach" (`buddy-name.js`); other talk isn't acted on, sent or kept. Pain and faintness need no name.
  M turns the microphone off, also across a change. The coach never says its own name, so its voice from the TV can't call it.
- **Each lift is also a file** in `~/Domestique lifts`, never written over.

## Measured (Dec 24, a cloud machine, a stand-in for Anthropic's servers that answers at once)
| How `claude` is held | What Claude Code adds to an answer |
|---|---|
| One started ahead, one turn each (chosen) | about 0.05 s |
| One session kept open | about 0.03 s |
| Started for each answer | about 0.2 s |

Kept ahead wins over kept open: the same speed to the eye, and each answer depends only on its turn, as with the API. `npm run gym:measure` gives the real times on a laptop; Claude's own time
isn't known there yet. Before anyone is asked, 1.5 s goes on being sure the lifter is done (0.6 s settling, 0.8 s of quiet, the next look), the same on both paths.

## Options weighed
- `--bare`, the documented fast start: it never uses a plan login.
- The Agent SDK: the same program behind a package; the app has no dependencies.
- The page asks for a helper on any address: that is how a public site ends up reaching into someone's laptop.

## Consequences
- `npm run gym` follows its branch, and the helper reads the coach's prompt from it: whoever can push to that branch can run code on the laptop. Today that is the owner and his own Claude.
- Lifts done here reach the phone once the laptop is signed in (ADR 0104); without that they stay here, and the files are the rows the app already knows.
- The laptop starts with the program's own weights, not the phone's.
- A prompt or a field changes for both paths at once, so a change tried on the laptop is a change to the hosted coach.

[l]: https://code.claude.com/docs/en/legal-and-compliance
