# Review lenses

One section per lens; `node tools/loop/reviewers.mjs --show` prints only the
sections your change needs. Each item is a question; a "no" is a finding
(severity 0-4, the same scale as riders: 1 cosmetic, 2 slows someone, 3 they
could get it wrong or a builder could break something, 4 harm, data loss or
a leak). What to do with one: skill `review`.

**Narrow triggers** (Dec 20 process audit: across 57 reviews, dual-audience,
performance, systems and product raised nothing on broad triggers such as
every doc or every tool). Those four fire only on their own files, named on
each section's "Fires on" line; ux-research, architect, data,
security-privacy and accessibility keep their wider nets. Walk a quiet lens
by hand when you know a change concerns it (`--show` names the section).

## ux-research
Principles: a change is a hypothesis until a measure says so; the method
must not teach to the test; one rider's view is a lead, not a verdict.
- Which task ids (tuned and held-out) measure this, and was the baseline
  scored before the change? New job, new task id; never edit a task's meaning.
- Could a builder or rider have seen the keys (file names, captions, notes)?
- Is the rating the standard one (SEQ wording, `tools/ux-eval/seq.mjs`), and
  does the report give n and a 95% interval, not a bare percentage?
- Does the claim fit the sample (5 riders find problems; 30+ estimate a rate)?
- Is a fix re-tested on the same task before it is called verified?
- Do synthetic riders agree with the owner's reactions here, or is this an
  area they have misjudged before (`judge-his-eye/calls.py count`)?
- Method or scale changed? Old rounds stay comparable or are marked.

## architect
Principles: decisions are recorded where a cold session finds them; one
owner per file; boundaries keep streams from colliding; prefer reversible.
- Structural call (workflow, state, package.json, new page or folder, data
  source, test method, ownership)? An ADR in the same push, numbered after
  the last rebase.
- Does it cross stream boundaries or touch a hotspot (`index.html`,
  `src/app.js`, shared CSS)? Owner asked; smaller seam possible?
- Is there one source of truth per fact (one function computes what both
  voice and screen say; one schema per ledger)?
- Does it keep the no-build, no-dependency static site (ADR 0008)?
- What does it make harder later, and is that in the ADR's consequences?
- Dual audience: is the new surface structured for agents and readable for
  people (ADR 0018)?

## systems
Fires on: `.github/workflows/`, `tools/ci|smoke|rollback`, `sw.js`, `metrics/ci.*`.
Principles: every push is safe to ship; failures are loud and roll back;
data flows one way with a named source of truth (Garmin wins).
- Can this turn main red or break the live page? Which gate, smoke or
  rollback (ADR 0001) catches it, and how fast?
- Does the release check take longer? Docs-only paths still
  skip deploy (ADR 0009)?
- External data: through the live check that prints only pass/fail (ADR
  0002)? Timeouts, retries, offline and partial data handled?
- Does the service worker serve the new file, and can an old cached page
  talk to it (deploys aren't atomic for the phone)?
- Append-only ledgers: appended, never rewritten; CI never writes them?

## data
Principles: the schema is the contract; missing is not zero; state changes
in one place; pick the structure for the access pattern.
- Schema change? `metrics/README.md` (or the module's doc) updated, old rows
  still parse, readers tolerate the new field's absence.
- Missing values read as missing (null, a dash), never as 0.
- Is a shared judgment computed once and passed, not recomputed per reader?
- Ids stable and never reused (F-n, P-n, task ids, ADR numbers)?
- Cost per ride second: is anything O(n) per sample over the whole ride, or
  growing storage without a cap?
- Round trips tested field by field against the format's own spec?

## product
Fires on: `docs/vision*`, any `roadmap` path, `PRODUCT*`, `metrics/bar.json`, a new top-level page.
Principles: the owner gives outcomes, we own the how; every lap serves both
lanes; scope cut before quality cut; one roadmap picture, epics not stories.
- Which outcome or epic does this move, and which number shows it?
- Sequencing: does it wait on, or block, another stream? Said on the issue?
- Scope: what was cut to ship it, and does the pull request say so?
- Does it need the owner (goal change, money, account, principle clash)?
  If not, decide; if so, one short question with canned replies.
- Dual audience: does what the owner sees come with structured data an
  agent can read (and the other way round)?

## information-architecture
Fires on: an added button, heading, fold or switch; the front door's list, Settings and its experiments, view charters; a new page.
Principles: the words and the place do the explaining. You built it, so you know the answers: read the picture as
someone who doesn't. A new page, or a screen laid out anew, also gets one fresh reader (ADR 0069): all its pictures in
one go, two plain facts each, none of the lines below, and only this: "What is wrong with this screen's design for the
person using it? Finding nothing is a good result: many screens are fine as they are."
- Belongs: the group's purpose in one sentence, then each item's kind by what it does, not its label (act, preference,
  reading, page, thing on trial). Two people could both be right with opposite choices? A preference, so settings.
  Evidence would settle it for everyone? It can be on trial. Settled? With its finished siblings.
- Right moment: each item helps decide or do something while this screen is up. A fact that can't change meanwhile
  holds no permanent place.
- The words tell: from what is shown, a newcomer can say what a tap does, and when to pick it over its neighbour.
- Together: what must be held in mind at once sits together, and a control sits by what it changes, once.
- No hidden need: an item that works only when something else is on, linked or set says so, there.
- Agrees with itself: no two statuses, numbers or headings say different things.
- Keeps their place: after choosing one thing, can they still read and use what they need beside it? Lost when it vanishes with the tap.
- Says what happens: would a newcomer expect what the button does? "Close" misleads when nothing lies on top.
- A score helps them act: does it show what to work on? One overall grade alone hides that.
- Findable: a new feature or page has a goal in `tools/loop/doors.mjs`, in the rider's words, and it passes. Then
  someone told only what the rider wants, not where it is, starts at the front door and gets there.

## accessibility
Principles: the rider is sweaty, glancing, one-handed, at 75 cm on a Pixel 6;
anything acted on mid-effort is also spoken (S1-S5, `tools/ux-eval/sweaty.mjs`).
- Text contrast 4.5:1 day and night; colours with different jobs 20 dE apart
  (10 for colour-blind riders); colour is never the only cue.
- Mid-ride controls 48 px tall or more; nothing under 24 px; low in thumb reach.
- One primary instruction; the acted-on number reads at 16 arcmin.
- Every mark has words (what, how much, when); images have alt text that
  doesn't leak a key.
- Spoken lines short, not crowding out an urgent one; screen and voice agree.
- Checked in both coaching modes, day and night (`npm run audit`).

## security-privacy
Principles: the repo is public; nothing personal or secret enters it; keys
stay on the phone or in repo secrets; least data leaves the device.
- Any key, token, account id, name, health number or owner quote in the
  diff, a fixture, a finding, a commit message or an issue? (ADR 0003)
- Fixtures sanitized and synthetic; mock mode, never a real key (`?mock=icu`).
- New network call: which host, what data, and does the user start it?
- Copy-diagnostics and share outputs: no secrets, no raw ids?
- Owner signals and held-out banks stay in the project folder
  (never in the repo)?
- Workflow changes: secrets only where needed; output prints pass/fail.

## performance
Fires on: `sw.js`, ride hot paths (`src/app|ble-parse|coach|director|gauge|chart|fx|zone-bars.js`), the 3D lifter and the workout screen.
Principles: the phone is mid-ride and on battery; start fast, stay smooth,
never drop a sensor packet.
- Weight: every sent file is packed again in each release (`tools/weight/check.mjs`, ADR 0130), so don't judge packing here. Ask what it can't see:
  is it fetched before it's needed, is the picture larger than it is shown, is it needed at all?
- Start: does first paint or the boot guard's 8 s budget get worse?
- Per-packet work (BLE parse, coach tick) constant-time; no layout thrash or
  timers per sample; animation only via `requestAnimationFrame`.
- Wake lock, audio and timers released when the ride stops?
- Measured, not guessed: a number before and after where it matters.

## dual-audience
Fires on: `docs/adr/`, `metrics/README.md`, the CLI cards agents read first (`tools/info.mjs`), `pulse.*`.
Principles (ADR 0018): most of what we build outside the UI is read by
agents first; people still traverse it. Serve both with one artifact.
- Structured data behind every view: a `--json` (or JSONL, CSV) for any
  table or card a person reads; the view renders from it.
- Stable ids and fields (F-n, P-n, task ids, ADR numbers, lens ids), never
  positions or prose an agent must re-parse.
- Plain text that parses: one fact per line, labels before values, no
  colour or emoji as the only carrier of meaning, no wrapped tables.
- Docs lead with the outcome and the command; detail one level down
  (CLAUDE.md, then skill, then doc), within each file's budget.
- Human-first surfaces (owner card, deploy shots, dashboards) keep a
  machine-readable twin; agent-first ones keep a human-readable summary.
