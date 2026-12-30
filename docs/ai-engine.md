# AI as the development engine: a reference pattern

Outcome: a system that AI agents build well, quickly and safely, with people
judging outcomes. Generic enough to reuse on any build; the Domestique column
says where this repo stands today. Drawn from why shadcn/ui leads UI kits for
AI-built apps, and why AI app builders (v0, Lovable) ship good apps
(research: project folder `domestique/research/shadcn/`;
decision: ADR 0022). shadcn/ui's lead isn't published research or accessibility
claims; it's these layers working together.

## The layers

| # | Layer | What it means | How you prove it |
|---|---|---|---|
| 0 | Owned code | Every line is in the repo, readable and editable by the agent; no hidden package API that drifts from what the model learned | No runtime dependencies; one source per fact |
| 1 | Defaults models already know | Familiar shapes and one consistent interface, so an agent's first try is right; good-looking defaults, so a first screen needs no designer | A fresh agent builds a new piece from the docs alone and it passes the checks first time |
| 2 | Agent-facing docs and index | One call gives the project's current picture; a page per piece loaded on demand; an index (llms.txt); composition trees; short rules, each tied to the check that enforces it | Docs print from code on demand (nothing to keep in step); context evals show agents do better with them than without |
| 3 | Behavior contracts | Each piece states how it behaves (keyboard, touch, focus, dismiss, states) against a public spec (W3C ARIA Authoring Practices, WCAG), written as Given / When / Then; accessibility is a behavior, not a claim | Behavior cases run in a real browser on every push |
| 4 | Whole screens with realistic data | Ship finished screens (blocks), not only parts, each drawing from fixture data, so the first view looks real and demos never depend on live sensors | Every screen renders populated from fixtures, in every theme, in the gallery and end-to-end runs |
| 2b | Repair pass | After every agent write, cheap checks fix or refuse what models get wrong (unknown ids, raw colour values, broken links) before a commit, as v0 and Lovable do | The pass runs in the push tool; an agent can't commit around it |
| 3b | Run it and look | Inside the build turn, an agent opens each changed screen headless at phone size, reads console errors, presses every control and checks something changed, then returns screenshots | Pass/fail per screen, attached to the push |
| 5 | The loop that learns | Measure blind, ship small and safe, bank lessons, and treat an unexplained leader as a signal to study | Ratcheting bar, deploy shots, LESSONS, learn triggers |

## Domestique today

| # | Meets it with | Gap | Check that proves it |
|---|---|---|---|
| 0 | Static site, no build, no dependencies (ADR 0008; only a release is bundled, 0124); every part, token and tool is ours | none | `npm test` on a clean checkout (ADR 0019) |
| 1 | Parts library with one contract (data in, HTML out, every state with words, ADR 0011), scored per variant and state in the gallery's Health grid (`npm run parts:health`); Wind Tunnel tokens with declared jobs | Defaults are ours, so models haven't seen them: layer 2 has to carry more | `test/parts/contract.test.js`, `test/parts/health.test.js`, `test/parts/tokens.test.js` |
| 2 | `npm run info` (picture + enforced rules), `npm run parts:docs` and `llms.txt`, `--tree` composition, `data-part` on every part, CLAUDE.md and skills | Dec 20 check (3 agents each arm): no gain yet on a small task, committed pages cut; retest on a harder task (P-256); llms.txt not served on the site (P-257) | `test/info.test.js`, `test/parts/docs.test.js`, `test/parts/tree.test.js` |
| 3 | Coaching behavior as Given / When / Then evals (ADR 0020); 48 px targets audited | Controls and sheets have no stated keyboard or touch contract (P-253); settings sheets aren't one tested primitive (P-246) | Planned: APG cases in headless Chrome (`npm run e2e`) |
| 4 | "Show me a ride" demo path with no sensors (docs/demo.md); gallery mock states; `?mock=icu` fixtures | No empty, loading, stale or sensor-lost kit per part (P-254); screens aren't yet assembled from parts | `npm run e2e` demo scenario; deploy shots |
| 2b | Push tool tests a clean checkout; part health map (every part, variant and state); token and docs checks | No per-write repair pass naming the fix (P-266) | `npm run parts:health`, `tools/ci/push.mjs` |
| 3b | Deploy smoke rides the demo after deploy; deploy shots compare screens | Not inside the build turn, and controls aren't pressed one by one (P-267) | `tools/smoke/check.mjs`, deploy shots |
| 5 | Blind riders and a ratcheting bar (ADR 0005, 0010), deploy shots, LESSONS, absorb step 0 | Context evals for the kit itself (P-256) | `metrics/bar.json` |

## Using it on another build
1. Start at layer 0: if agents can't read and change every line, fix that first.
2. Add layer 2 early and cheaply: an `info --json` command, a page per
   component printed from code on demand, an llms.txt, and rules that each name a
   check; then measure them with and without, and cut what doesn't pay.
3. Write behavior before visuals (layer 3): pick the public pattern for each
   control and turn its keyboard and touch table into Given / When / Then cases.
4. Ship whole screens on fixtures (layer 4) so every demo and screenshot is real.
5. Score yourself per layer with the "proves it" column, and treat a layer with
   no check as not done.
6. Avoid what AI-built apps get wrong (research: `ai-builders.md`): checks that
   test presence instead of behavior (a policy that exists but blocks no one),
   polish that hides unwired features, sameness after many revisions, and
   rules that fade in long sessions (keep them in a short file agents reload).
