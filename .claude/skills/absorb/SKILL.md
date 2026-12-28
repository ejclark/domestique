---
name: absorb
description: Learn from an example or reference the owner gives (screenshot, another app's feature, video, article) by reverse engineering what it achieves and rebuilding that outcome Domestique's way. Outputs rider jobs and acceptance criteria, a working theory of the black box, a Domestique-native design, and task-bank tests. Use before idea-intake whenever an idea arrives as a reference.
---

# Absorb

Outcome: we can do what the reference does for its user, in our own design,
proven by a test, without copying it. Worked example:
`docs/absorb/trainerroad-progression-levels.md`.

## 0. Why does it lead? (when it's a leader or a respected pick)
A field leader, or a pick from someone the owner respects, is a signal before
it is a reference. Before judging it, list why it leads in five lenses:
adoption loop (how people start and spread it), tooling for agents, behavior
it guarantees, craft of its defaults, community. Fan out one researcher per
lens. If its lead isn't explained by what you found, the gap is the finding:
keep digging (LESSONS, Dec 20, shadcn/ui).

## 1. Outcome (what it achieves, not what it looks like)
2-4 rider jobs ("When <situation>, I want <capability>, so I can <result>")
and acceptance criteria a blind rider could check. Write one line on what it
*shows* versus what it *achieves*; the design must hit the second.

## 2. Working theory of the black box
A table: part, how it seems to work, **known** (cite) or **guessed** (how we'd
test it). Inputs, rule or model, outputs and timing, feedback loop. Read
primary sources (their docs, help pages, talks). No single page has the whole
story: note per source what it said and what it did *not* say. Mark the
**proprietary** parts (unpublished formulas, scales, models).

## 3. Map to Domestique
`grep` src/ and `docs/feature-map.md` first: most mechanics are partly built.
What our data can't honestly support (a single rider, on-device history, no
server, no ERG control). Where our riders differ (voice-led, mid-ride glance).
Name the smallest slice that proves the outcome with today's code and data,
and the owning streams by file, flagging files no stream owns.

## 4. Domestique-native design
- Rebuild the outcome from our principles: words on every mark, voice and
  screen agree, Wind Tunnel colors one job each, simple not bland. Say what it
  displaces and which brand rubric criterion it raises.
- Where the reference is proprietary or unsourced, **don't imitate its output**:
  state a transparent rule we can source, or show the raw fact ("last ridden
  2 weeks ago" beats an invented decay). Visible rules are our edge (R6 Proof).
- Never copy their art, copy, brand, characters, feature and label names,
  scales, formulas or code. Absorb the mechanic, express it ours.

## 5. Test that proves the outcome
New task-bank tasks (new ids; never edit old ones). Phrase questions as rider
jobs ("Which workout should I do today?"), never as the feature ("What's my
level?"), so a design can't pass by naming itself. Each with persona, screen
state, answer key, `evidence`. Plus answer-key unit tests on both sides of
every edge. Pass: blind riders 90%+, ease 6+, no severity 3-4.

## 6. File and hand off
`docs/absorb/<name>.md` with sections 1-5, what the run taught (update this
skill if it taught something general), and sources. Phase: explore. Then
`idea-intake` scores and slots it; link the file from the idea row.
