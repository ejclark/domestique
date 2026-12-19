# Parts inventory: every display, and where it could go (Dec 19)

Four parallel sweeps over `src/`, `index.html`, `strength.html`, `pulse.html`,
`layouts.html` and the root style sheets. About 90 displays; none outside
`parts.html` draws from the parts library yet. Opportunities are logged in
`metrics/findings.jsonl` (ids in brackets); owners by stream.

## What repeats (one picture: /mnt/project-files/parts-shots/inventory/)
| Pattern | Copies | Where |
|---|---|---|
| Chip / pill styles | 11 | parts, story (2), styles (3, one redefined twice), output, trace, strength, start (2) |
| Number + unit styles | 8 | styles (3), output, story, pulse, strength, parts |
| State vocabularies | 7 | gauges, trace, zone-bars, panels, story, preflight, intervals.icu, readiness |
| Date builders | 6+ | history, last-time, summary (2, no time zone), power-curve, app |
| Length labels | 5 | summary, power-curve, parts, records, icu-history-view (+ icu-status) |
| FTP / max HR "guess" wording | 6 | start-steps, preflight (2), icu-status, baseline, weight |
| arcPath | 4 | gauge, layouts, ring, stroke |
| Zone colour sources | 3 | ring.js hex, gauge.js palette, CSS data-z |
| Adopt-a-new-FTP flows | 3 | FIT files, intervals.icu, comeback |

## Ranked opportunities
1. **One state vocabulary** (P-92, W2/W4/W0/W3): the rider reads "on target",
   "go up", "go harder", "Under your band" for one state. Route all through
   `stateWords` and `atom.state`.
2. **Zone colours from tokens only** (P-93, W7/W2): four canvases skip day mode.
3. **One formatter module** (P-94, W6/W0): includes two dates without a time zone.
4. **Anchors part** (P-95, W3) and **adopt-a-number part** (P-96, W0).
5. **Live numbers under 32 px** (P-97, W2): 14 places.
6. **First adopters** (P-101, P-19, P-13, P-17): pulse → `cluster.ship` (now
   complete, reverts added); strength live set → `cluster.strength-set` +
   `gauge.rest`; readiness glance → `cluster.recovery-today`; power curve page
   → `cluster.bests`; Focus tiles → `cluster.effort-now`.
7. **Style dedupe** (P-98, W7): chips, numbers, tracks, card surface.
8. **Dead and doubled code** (P-99, W2) and **class collisions** with
   strength.css (P-100).
9. **Retire layouts.html** after porting its meaning test to parts (P-102).

## Fixed in this pass (parts' own drift)
- The parts curve dashed "last 6 weeks" while the app's curve dashes "last
  ride": parts now draw the 6 weeks faint, never dashed.
- `gauge.hrv` claimed "last night"; readiness.js judges a 7-day average. Now
  titled and described as the 7-day average.
- `recovery.sleepNeed` claimed a setting that doesn't exist and
  `recovery.restingNormal` a band readiness.js doesn't compute: both say so.
- `cluster.ship` lacked auto-reverts, the one pulse tile it couldn't draw.
