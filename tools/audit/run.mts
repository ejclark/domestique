/**
 * Page audit: checks on what the ride page really draws (rebuild step 4,
 * replacing the dial-era persona audit). It renders the Focus trace with the
 * same code the live page runs, in the ride situations that matter, and
 * measures the result: size from the saddle, layout, repeats, zone colours
 * by night and day and for colour-blind riders.
 *
 *   node tools/audit/run.mts        markdown report; exits 1 on a severity 3 or 4 fail
 *
 * Failures carry a heuristic severity (0 to 4); 3 and 4 fail the run (exit 1),
 * lower ones stay listed as open findings.
 * Opacity, blinking and anything CSS layout decides are still checked by
 * eye in the deploy screenshots.
 */
import { readFileSync } from 'node:fs';
import { traceSvg, bandsAhead, bandsNow, bandsNext } from '../../src/trace.ts';
import { zoneBarsSvg, heading } from '../../src/zone-bars.ts';
import { hotHeart } from '../../src/heart-guard.ts';
import { Plan, PLANS } from '../../src/plan.ts';
import { deltaE, simulate, contrast } from './vision.mts';
import { sizeChecks, layoutChecks, zoneContrast, zoneTokens, instructionChecks } from './page.mts';
import { targetChecks } from './targets.mts';

const css = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const coach = (over = {}) => ({ mode: 'power' as 'hr'|'power', low: 212, high: 240, anchors: { power: 200, hr: 190 }, ...over });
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

/** The product-line moods (theme.css --mood-*), identity only: titles and a side rule. */
export const MOODS = ['recovery', 'strength', 'fuel'];

/**
 * Line moods sit with the colour jobs (brand rubric R4, sweaty-hand S2), all
 * severity 3, so a clash fails `npm run audit`:
 * - normal vision: each mood at least 20 dE (CIE76, as every audit colour
 *   check) from every status (lime, amber, red, cyan, and the mark's lime and
 *   cyan), zone (periwinkle fills, and by day the zone ink tones), power
 *   (sand) and heart rate (orchid) colour, night and day; moods 15 apart;
 * - protan, deutan and tritan (Machado 2009, full severity): each mood at
 *   least 15 dE from every colour job and from each other mood;
 * - a mood colours title text, so it reads at 4.5:1 on the solid panel and
 *   on the page background.
 * @param {string} th theme.css
 */
export const MOOD_NEED = { normal: 20, cvd: 15, apart: 15, contrast: 4.5 };
export function moodChecks(th) {
  const rows = [];
  const dayAt = th.indexOf(':root[data-theme="day"]');
  const grab = (s) => Object.fromEntries([...s.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
  const night = grab(th.slice(0, dayAt));
  const day = { ...night, ...grab(th.slice(dayAt, th.indexOf('}', dayAt))) };
  const base = ['ok', 'warn', 'bad', 'accent', 'mark-lime', 'mark-cyan', 'power', 'hr', 'z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7'];
  const inks = [1, 2, 3, 4, 5, 6, 7].map((z) => `z${z}-ink`); // by day the zone words are their own darker tones
  const low = (pairs) => pairs.sort((a, b) => a[1] - b[1])[0] ?? ['no moods found', 0];
  for (const [mode, p] of [['night', night], ['day', day]]) {
    const jobs = [...new Set([...base, ...(mode === 'day' ? inks : [])])].filter((j) => p[j]);
    const moods = MOODS.filter((m) => p[`mood-${m}`]);
    const all = moods.length === MOODS.length;
    for (const kind of ['normal', 'protan', 'deutan', 'tritan']) {
      const sim = (c) => simulate(c, kind);
      const need = kind === 'normal' ? MOOD_NEED.normal : MOOD_NEED.cvd;
      const vsJobs = moods.flatMap((m) => jobs.map((j) => [`${m}↔${j}`, deltaE(sim(p[`mood-${m}`]), sim(p[j]))]));
      const vsMoods = moods.flatMap((m, i) => moods.slice(i + 1).map((o) => [`${m}↔${o}`, deltaE(sim(p[`mood-${m}`]), sim(p[`mood-${o}`]))]));
      const [jw, jd] = low(vsJobs);
      const [mw, md] = low(vsMoods);
      if (kind === 'normal') {
        rows.push({ persona: mode, what: 'line moods stay off the status, zone and metric colours', value: `${jd.toFixed(1)} (${jw})`, need: String(need), ok: all && jd >= need, sev: 3, where: 'theme.css' });
        rows.push({ persona: mode, what: 'line moods stay apart from each other', value: `${md.toFixed(1)} (${mw})`, need: String(MOOD_NEED.apart), ok: all && md >= MOOD_NEED.apart, sev: 3, where: 'theme.css' });
      } else {
        const [w, d, n] = jd - need <= md - MOOD_NEED.apart ? [jw, jd, need] : [mw, md, MOOD_NEED.apart];
        rows.push({ persona: `color:${kind}`, what: `${mode} line moods stay apart from colour jobs and each other`, value: `${d.toFixed(1)} (${w})`, need: String(n), ok: all && jd >= need && md >= MOOD_NEED.apart, sev: 3, where: 'theme.css' });
      }
    }
    const reads = moods.flatMap((m) => [['panel', p['panel-solid']], ['page', p.bg]].map(([on, bg]) => [`${m} on ${on}`, contrast(p[`mood-${m}`], bg)]));
    const [rw, rd] = low(reads);
    rows.push({ persona: mode, what: 'line mood titles read on their panel and page', value: `${rd.toFixed(2)} (${rw})`, need: String(MOOD_NEED.contrast), ok: all && rd >= MOOD_NEED.contrast, sev: 3, where: 'theme.css' });
  }
  return rows;
}

export function audit() {
  const rows = [];
  for (const s of SITUATIONS) {
    const { svg } = traceSvg({ live: s.live, history: s.live.watts == null ? [] : hist(s.live.watts, s.live.hr, s.live.rpm), now, ftp: 200, maxHr: 190, ahead: bandsAhead({ plan: s.plan, coach: s.c }), drift: s.drift ?? null });
    for (const r of [...sizeChecks(svg), ...layoutChecks(svg, { power: s.live.watts, hr: s.live.hr, rpm: s.live.rpm }), ...instructionChecks(svg)]) rows.push({ ...r, where: s.name });
    // the Lab zone-bars layout, measured the same way, so the two can be compared
    const h = s.live.watts == null ? [] : hist(s.live.watts, s.live.hr, s.live.rpm);
    const ahead = bandsAhead({ plan: s.plan, coach: s.c });
    const bars = zoneBarsSvg({ live: s.live, ftp: 200, maxHr: 190, band: bandsNow(ahead), lead: s.c.mode, hrHeading: heading(h), zoneMs: { power: [0, 0, 0, 600000, 240000, 0, 0], hr: [0, 0, 0, 0, 0] }, drift: s.drift ?? null, next: bandsNext(ahead), nextIn: ahead[s.c.mode]?.[0]?.s1 ?? null, nextKind: s.plan?.next?.()?.kind ?? null, stepKind: s.plan?.current?.()?.kind ?? null, hot: s.hot ?? null, lost: s.lost ?? [] }).svg;
    for (const r of [...sizeChecks(bars), ...layoutChecks(bars, { power: s.live.watts, hr: s.live.hr, rpm: s.live.rpm }), ...instructionChecks(bars)]) rows.push({ ...r, persona: `bars ${r.persona}`, where: s.name });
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
    const pairs = jobs.flatMap(([j, c]) => ['ok', 'warn', 'bad', 'accent'].map((st) => [`${j}↔${st}`, c && tk(mode, st) ? deltaE(c, tk(mode, st)) : 0] as const));
    const [what, worst] = pairs.sort((a, b) => a[1] - b[1])[0];
    rows.push({ persona: mode, what: 'zone and metric colours stay off the status colours', value: `${worst.toFixed(0)} (${what})`, need: '20', ok: worst >= 20, sev: 3, where: 'theme.css' });
  }
  for (const r of moodChecks(th)) rows.push(r);
  // sweaty-hand S1: every mid-ride control at least 48 px tall while riding (tools/audit/targets.mts)
  const html = css('ride.html');
  const sheets = [...html.matchAll(/<link rel="stylesheet" href="(?!https?:)([^"?]+)/g)].map((m) => css(m[1]));
  for (const r of targetChecks(html, sheets)) rows.push({ ...r, where: 'ride.html' });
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
