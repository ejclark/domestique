/**
 * Page audit: checks on what the ride page really draws (rebuild step 4,
 * replacing the dial-era persona audit). It renders the Focus trace with the
 * same code the live page runs, in the ride situations that matter, and
 * measures the result: size from the saddle, layout, repeats, zone colours
 * by night and day and for colour-blind riders.
 *
 *   node tools/audit/run.mjs        markdown report; exits 1 on a severity 3 or 4 fail
 *
 * Failures carry a heuristic severity (0 to 4); 3 and 4 fail the run (exit 1),
 * lower ones stay listed as open findings.
 * Opacity, blinking and anything CSS layout decides are still checked by
 * eye in the deploy screenshots.
 */
import { readFileSync } from 'node:fs';
import { traceSvg, bandsAhead, bandsNow, bandsNext } from '../../src/trace.js';
import { zoneBarsSvg, heading } from '../../src/zone-bars.js';
import { Plan, PLANS } from '../../src/plan.js';
import { deltaE, simulate } from './vision.mjs';
import { sizeChecks, layoutChecks, zoneContrast } from './page.mjs';

const css = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const coach = (over = {}) => ({ mode: 'power', low: 212, high: 240, anchors: { power: 200, hr: 190 }, ...over });
const now = 1e6;
const hist = (w, h, r) => Array.from({ length: 91 }, (_, k) => ({ t: now - (90 - k) * 1000, watts: w + 12 * Math.sin(k / 4), hr: h - (90 - k) / 9, rpm: r }));
const planAt = (key, ms) => { const p = new Plan(PLANS[key].steps); p.tick(ms, true); return p; };

/** The ride situations a rider meets, drawn as the live page draws them. */
export const SITUATIONS = [
  { name: 'VO2 interval, under target', live: { watts: 198, hr: 176, rpm: 96, mph: 19.6, speedSource: 'power' }, plan: planAt('vo2', 660000), c: coach() },
  { name: 'rest, heart rate still high', live: { watts: 100, hr: 168, rpm: 85 }, plan: planAt('vo2', 790000), c: coach({ low: 80, high: 110 }) },
  { name: 'steady ride coached by heart rate', live: { watts: 165, hr: 152, rpm: 88, mph: 17.8, speedSource: 'wheel' }, plan: null, c: coach({ mode: 'hr', low: 140, high: 155 }) },
  { name: 'free ride, heart rate creeping (Lab tip on)', live: { watts: 180, hr: 160, rpm: 90 }, plan: null, c: coach({ low: 170, high: 190 }), drift: 6.4 },
  { name: 'interval ending, rest in 10 s', live: { watts: 228, hr: 178, rpm: 97 }, plan: planAt('vo2', 770000), c: coach() },
  { name: 'sensors not sending yet', live: { watts: null, hr: null, rpm: null }, plan: planAt('threshold', 60000), c: coach({ low: 112, high: 150 }) },
];

export function audit() {
  const rows = [];
  for (const s of SITUATIONS) {
    const { svg } = traceSvg({ live: s.live, history: s.live.watts == null ? [] : hist(s.live.watts, s.live.hr, s.live.rpm), now, ftp: 200, maxHr: 190, ahead: bandsAhead({ plan: s.plan, coach: s.c }), drift: s.drift ?? null });
    for (const r of [...sizeChecks(svg), ...layoutChecks(svg, { power: s.live.watts, hr: s.live.hr, rpm: s.live.rpm })]) rows.push({ ...r, where: s.name });
    // the Lab zone-bars layout, measured the same way, so the two can be compared
    const h = s.live.watts == null ? [] : hist(s.live.watts, s.live.hr, s.live.rpm);
    const ahead = bandsAhead({ plan: s.plan, coach: s.c });
    const bars = zoneBarsSvg({ live: s.live, ftp: 200, maxHr: 190, band: bandsNow(ahead), lead: s.c.mode, hrHeading: heading(h), zoneMs: { power: [0, 0, 0, 600000, 240000, 0, 0], hr: [0, 0, 0, 0, 0] }, drift: s.drift ?? null, next: bandsNext(ahead), nextIn: ahead[s.c.mode]?.[0]?.s1 ?? null }).svg;
    for (const r of [...sizeChecks(bars), ...layoutChecks(bars, { power: s.live.watts, hr: s.live.hr, rpm: s.live.rpm })]) rows.push({ ...r, persona: `bars ${r.persona}`, where: s.name });
  }
  for (const r of zoneContrast(css('story.css'), css('theme.css'))) rows.push({ ...r, where: 'zone words' });
  // neighbouring zones must stay apart for each kind of colour vision (ΔE ≥ 10)
  const palette = [...css('story.css').matchAll(/\[data-z="(\d)"\] \{ --zc: (#[0-9a-f]{6}); \}/gi)].map((m) => m[2]);
  for (const kind of ['protan', 'deutan', 'tritan']) {
    const ds = palette.slice(1).map((c, i) => deltaE(simulate(palette[i], kind), simulate(c, kind)));
    const worst = Math.min(...ds);
    const at = ds.indexOf(worst) + 1;
    rows.push({ persona: `color:${kind}`, what: `zones ${at}↔${at + 1} stay apart`, value: worst.toFixed(0), need: '10', ok: worst >= 10, sev: 2, where: 'zone palette' });
  }
  // one row per check and reading: a situation only adds a row when it differs
  const merged = new Map();
  for (const r of rows) {
    const k = `${r.persona}|${r.what}`;
    const had = merged.get(k);
    if (!had) merged.set(k, { ...r, wheres: [r.where] });
    else if (had.ok && !r.ok) merged.set(k, { ...r, wheres: [r.where] });
    else if (had.ok === r.ok) had.wheres.push(r.where);
  }
  return [...merged.values()];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rows = audit();
  const fails = rows.filter((r) => !r.ok).sort((a, b) => b.sev - a.sev);
  console.log(`# Page audit: ${rows.length - fails.length} of ${rows.length} pass\n`);
  if (fails.length) {
    console.log('## Open findings, worst first\n');
    for (const r of fails) console.log(`- sev ${r.sev} · ${r.persona} · ${r.what}: ${r.value}, needs ${r.need} (${r.wheres[0]})`);
    console.log('');
  }
  console.log('| Persona | Check | Measured | Needs | |\n|---|---|---|---|---|');
  for (const r of rows) console.log(`| ${r.persona} | ${r.what} | ${r.value} | ${r.need} | ${r.ok ? 'pass' : `**fail, sev ${r.sev}**`} |`);
  process.exitCode = fails.some((r) => r.sev >= 3) ? 1 : 0;
}
