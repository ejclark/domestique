# shadcn/ui recipes: adopt, adapt or skip

Dec 20, 2026, after the owner saw shadcn/ui as a full-stack example of AI as
the development engine. shadcn/ui is MIT licensed (its README: "Licensed under
the MIT license"), so its formats can be used as-is with credit. Pattern:
`docs/ai-engine.md`; decision: ADR 0022; research: project folder
`domestique/research/shadcn/`.

**Adopt** = use their format or convention directly. **Adapt** = same
mechanic, built our way (no build, no dependencies, Wind Tunnel). **Skip** =
doesn't fit, with the reason.

| Recipe | What it is there | Call | Ours | When |
|---|---|---|---|---|
| Registry format | `registry.json` index + one `registry-item.json` per item (files, dependencies, cssVars, docs) | Adopt | `npm run parts:registry` emits it (generated, not committed) | Done Dec 20 (no cssVars: our names would overwrite a host's); before serving `r/` (P-257), strip source comments, which quote the owner |
| Project info for agents | `components.json` + `info --json` the skill runs first | Adapt | `npm run info` (picture + rules with their checks) | Done |
| Agent skill and rules | short checkable rules, which component for which need, its own evals | Adapt | `docs/parts.md` (was a skill until Dec 25), `forNeed` in `info` | Done; skill evals queued (P-256) |
| Per-component docs + llms.txt | markdown page per component, one-line index | Adopt (llms.txt convention) | `npm run parts:docs` on demand, static `llms.txt` | Done; committed pages cut Dec 20 |
| Composition trees | "what wraps what" per component | Adapt | catalogue `uses` / `usedIn`, `--tree` | Done |
| data-slot / variant names | every element named for styling and selection | Adapt | `data-part`, `data-variant`, `data-state` on every part | Done |
| Token pairs | surface + foreground, one radius base, dark overrides same names | Adapt | `src/tokens.js` jobs and pairs | Done; their token names skipped (below) |
| Their token names | `primary`, `muted`, `accent`... | Skip | Our names carry jobs (`ok` = on target); renaming would blur one colour, one job | - |
| Behavior contracts | each primitive names its W3C APG pattern and keyboard table | Adapt | Given / When / Then cases in headless Chrome | After demo (P-253) |
| Dialog / sheet / drawer | focus trap and return, Escape, back gesture, swipe | Adapt | one native `<dialog>` sheet | After demo (P-246) |
| Blocks with fixture data | whole screens installed with `data.json` | Adapt | screens from parts on `part-mock.js`; demo path already sensor-free | After demo, with screen migration |
| Empty / loading / toast | Empty, Skeleton, Spinner, Sonner details | Adapt | states kit: empty, loading, stale, sensor-lost | After demo (P-254) |
| Presets | short code that sets a whole look | Skip for now | the gallery's picks line already records choices | - |
| MCP server | search/browse/install tools over the registry | Skip | agents here run the CLIs directly; it would wrap them | Revisit if outside tools need it |
| React, Tailwind, Radix | the stack | Skip | breaks ADR 0008 (no build, no dependencies) | - |
| Default grey look | neutral palette its defaults ship | Skip | its own author says apps "started looking the same"; Wind Tunnel stays | - |

## Measured (Dec 20): do the agent tools earn their place?
Same task (add a draft water gauge to Fuel today), 3 agents with `npm run info`,
part doc pages, llms.txt and the parts skill, 3 without, run side by side.
All 6 passed with equivalent results. With the tools: about 193k tokens each
(same as without), 16.7 tool calls vs 13.3, 287 s vs 219 s; the extra time was
mostly regenerating the committed doc pages. n = 3 a side and token counts are
dominated by fixed context, so this is a weak signal, but it points one way.
Decision: stop committing per-part pages (print them on demand instead) so a
catalogue change carries no regenerate step; keep `info` and the skill until a
harder task shows whether they help. Every agent also hit the wrong test-time
claim in CLAUDE.md (said 5 s, took 30-130 s), now fixed.
