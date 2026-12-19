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
import { hotHeart } from '../../src/heart-guard.js';
import { Plan, PLANS } from '../../src/plan.js';
import { deltaE, simulate } from './vision.mjs';
import { sizeChecks, layoutChecks, zoneContrast, zoneTokens } from './page.mjs';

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
  // F-35: heart rate near max on a threshold block: the coached row says where to ease to
  { name: 'threshold block, heart rate near max', live: { watts: 174, hr: 189, rpm: 94 }, plan: planAt('threshold', 1020000), c: coach({ low: 190, high: 210, anchors: { power: 200, hr: 190, lthr: 173 } }), hot: hotHeart({ hr: 189, anchors: { power: 200, hr: 190, lthr: 173 }, watts: 174 }) },
  // F-36: power lost there too: one easy-spin instruction
  { name: 'power lost, heart rate near max', live: { watts: null, hr: 189, rpm: null }, plan: planAt('threshold', 1020000), c: coach({ low: 190, high: 210 }), lost: ['power'], hot: hotHeart({ hr: 189, anchors: { power: 200, hr: 190, lthr: 173 }, watts: null }) },
];

export function audit() {
  const rows = [];
  for (const s of SITUATIONS) {
    const { svg } = traceSvg({ live: s.live, history: s.live.watts == null ? [] : hist(s.live.watts, s.live.hr, s.live.rpm), now, ftp: 200, maxHr: 190, ahead: bandsAhead({ plan: s.plan, coach: s.c }), drift: s.drift ?? null });
    for (const r of [...sizeChecks(svg), ...layoutChecks(svg, { power: s.live.watts, hr: s.live.hr, rpm: s.live.rpm })]) rows.push({ ...r, where: s.name });
    // the Lab zone-bars layout, measured the same way, so the two can be compared
    const h = s.live.watts == null ? [] : hist(s.live.watts, s.live.hr, s.live.rpm);
    const ahead = bandsAhead({ plan: s.plan, coach: s.c });
    const bars = zoneBarsSvg({ live: s.live, ftp: 200, maxHr: 190, band: bandsNow(ahead), lead: s.c.mode, hrHeading: heading(h), zoneMs: { power: [0, 0, 0, 600000, 240000, 0, 0], hr: [0, 0, 0, 0, 0] }, drift: s.drift ?? null, next: bandsNext(ahead), nextIn: ahead[s.c.mode]?.[0]?.s1 ?? null, nextKind: s.plan?.next?.()?.kind ?? null, stepKind: s.plan?.current?.()?.kind ?? null, hot: s.hot ?? null, lost: s.lost ?? [] }).svg;
    for (const r of [...sizeChecks(bars), ...layoutChecks(bars, { power: s.live.watts, hr: s.live.hr, rpm: s.live.rpm })]) rows.push({ ...r, persona: `bars ${r.persona}`, where: s.name });
  }
  for (const r of zoneContrast(css('story.css'), css('theme.css'))) rows.push({ ...r, where: 'zone words' });
  // neighbouring zones must stay apart for each kind of colour vision (ΔE ≥ 10)
  const palette = zoneTokens(css('theme.css')).night.map(([, c]) => c);
  for (const kind of ['protan', 'deutan', 'tritan']) {
    const ds = palette.slice(1).map((c, i) => deltaE(simulate(palette[i], kind), simulate(c, kind)));
    const worst = Math.min(...ds);
    const at = ds.indexOf(worst) + 1;
    rows.push({ persona: `color:${kind}`, what: `zones ${at}↔${at + 1} stay apart`, value: worst.toFixed(0), need: '10', ok: worst >= 10, sev: 2, where: 'zone palette' });
  }
  // one colour, one job (H1): no zone or metric colour sits near a status colour, night or day (ΔE ≥ 20)
  const th = css('theme.css');
  const dayAt = th.indexOf(':root[data-theme="day"]');
  const blk = { night: th.slice(0, dayAt), day: th.slice(dayAt, th.indexOf('}', dayAt)) };
  const tk = (mode, n) => blk[mode].match(new RegExp(`--${n}:\\s*(#[0-9a-f]{6})`, 'i'))?.[1];
  const zt = zoneTokens(th);
  for (const mode of ['night', 'day']) {
    const jobs = [...(mode === 'night' ? zt.night : zt.day).map(([z, c]) => [`Z${z}`, c]), ['power', tk(mode, 'power')], ['heart rate', tk(mode, 'hr')]];
    const pairs = jobs.flatMap(([j, c]) => ['ok', 'warn', 'bad', 'accent'].map((st) => [`${j}↔${st}`, c && tk(mode, st) ? deltaE(c, tk(mode, st)) : 0]));
    const [what, worst] = pairs.sort((a, b) => a[1] - b[1])[0];
    rows.push({ persona: mode, what: 'zone and metric colours stay off the status colours', value: `${worst.toFixed(0)} (${what})`, need: '20', ok: worst >= 20, sev: 3, where: 'theme.css' });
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
