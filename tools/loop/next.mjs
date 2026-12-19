#!/usr/bin/env node
/**
 * The decide step of the learning loop (docs/loop.md): read every evidence
 * source the repo and the private project folder hold, say where the bar
 * stands, and rank what the next round should work on.
 *
 *   node tools/loop/next.mjs                 lap card for an agent (text)
 *   node tools/loop/next.mjs --json          the same, as JSON
 *   node tools/loop/next.mjs --owner         five plain lines for the owner
 *   node tools/loop/next.mjs --headroom 0.6  scale fan-out width to usage left (0-1)
 *   node tools/loop/next.mjs --promote       record the next bar rung if earned
 *
 * Sources: docs/ux-scores.csv (tuned tasks; held-out rows are task ids ho-*),
 * docs/eyes-off-scores.csv, metrics/bar.json, metrics/findings.jsonl,
 * metrics/incidents.jsonl, metrics/variants.jsonl, docs/ideas.md, and the
 * owner's signals in $LOOP_PRIVATE_DIR/owner-signals.jsonl (default
 * /mnt/project-files/domestique/loop; absent in CI, which is fine).
 * Dependency-free; every function below is pure except load() and main().
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const ROOT = new URL('../../', import.meta.url);
export const PRIVATE_DIR = process.env.LOOP_PRIVATE_DIR || '/mnt/project-files/domestique/loop';

/** Weight of an owner signal by how he formed it: on the bike beats a screenshot. */
export const BASIS_WEIGHT = { ride: 3, tried: 2, shots: 1, none: 0.5 };

/** Parse JSON lines, skipping blanks and broken lines. */
export function jsonl(text = '') {
  return text.split('\n').filter((l) => l.trim()).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
}

/** Parse a simple CSV with a header row into objects. */
export function csv(text = '') {
  const [head, ...lines] = text.trim().split('\n');
  if (!head) return [];
  const cols = head.split(',');
  return lines.filter(Boolean).map((l) => Object.fromEntries(l.split(',').map((v, i) => [cols[i], v])));
}

/**
 * Group score rows into rounds (date|commit|method), in file order, keeping
 * only rows that pass the filter. Each round: pass rate, mean ease, n.
 * @param {object[]} rows score rows
 * @param {(r: object) => boolean} keep
 */
export function roundsOf(rows, keep) {
  const groups = new Map();
  for (const r of rows.filter(keep)) {
    const k = `${r.date}|${r.commit}|${r.method}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  return [...groups].map(([key, rs]) => {
    const eases = rs.map((r) => Number(r.ease)).filter((n) => n > 0);
    return {
      key, commit: rs[0].commit, n: rs.length,
      pass: rs.reduce((s, r) => s + (Number(r.pass) || 0), 0) / rs.length,
      seq: eases.length ? eases.reduce((a, b) => a + b, 0) / eases.length : null,
    };
  });
}

const isHeldOut = (r) => /^ho-/.test(r.task);

/** Latest row per id wins (append-only ledgers update by appending). */
export function latestById(rows) {
  const m = new Map();
  for (const r of rows) if (r.id) m.set(r.id, { ...(m.get(r.id) || {}), ...r });
  return [...m.values()];
}

/**
 * Ideas from docs/ideas.md headers: "### I-3: Name  (date, status, phase, stream, issue)"
 * and the "rank <n>" on their Score line.
 */
export function parseIdeas(md = '') {
  const out = [];
  for (const block of md.split(/\n(?=### )/)) {
    const h = block.match(/^### ([IO]-\d+): (.+?)\s+\(([^)]*)\)/);
    if (!h) continue;
    const [, id, name, meta] = h;
    const status = (meta.split(',')[1] || '').trim();
    const rank = Number((block.match(/rank (\d+(?:\.\d+)?)/) || [])[1]) || null;
    out.push({ id, name, status, rank, owner: id.startsWith('I-') });
  }
  return out;
}

/**
 * Every measure the bar can name, now and at the previous round.
 * @param {object} s state from load()
 */
export function measures(s) {
  const tuned = roundsOf(s.scores, (r) => r.method === 'blind' && !isHeldOut(r));
  const held = roundsOf(s.scores, (r) => r.method === 'blind' && isHeldOut(r));
  const eyes = roundsOf(s.eyesOff, () => true);
  const findings = latestById(s.findings);
  const open = (sev) => (s.findings.length ? findings.filter((f) => f.status === 'open' && Number(f.severity) >= sev).length : null);
  const open34 = open(3);
  const open2 = open(2);
  const sigs = ownerSignals(s.signals);
  const judged = sigs.filter((g) => ['rating', 'ride', 'demo'].includes(g.kind) && g.basis !== 'none' && g.verdict).slice(-5);
  const notWorse = judged.length ? judged.filter((g) => g.verdict !== 'worse').length / judged.length : null;
  const at = (rs, i, f) => (rs.at(i) ? rs.at(i)[f] : null);
  return {
    now: {
      'tuned.pass': at(tuned, -1, 'pass'), 'tuned.seq': at(tuned, -1, 'seq'),
      'heldout.pass': at(held, -1, 'pass'), 'heldout.seq': at(held, -1, 'seq'),
      'eyesoff.pass': at(eyes, -1, 'pass'),
      'sev34.open': open34, 'sev2.open': open2,
      'owner.notWorse': notWorse, 'owner.rides': sigs.filter((g) => g.kind === 'ride').length,
    },
    prev: {
      'tuned.pass': at(tuned, -2, 'pass'), 'tuned.seq': at(tuned, -2, 'seq'),
      'heldout.pass': at(held, -2, 'pass'), 'heldout.seq': at(held, -2, 'seq'),
      'eyesoff.pass': at(eyes, -2, 'pass'),
    },
    rounds: { tuned: tuned.length, heldout: held.length, eyesoff: eyes.length },
  };
}

/** Owner signals with resolve rows folded in (append-only file). */
export function ownerSignals(rows = []) {
  const resolved = new Map(rows.filter((r) => r.kind === 'resolve').map((r) => [r.ref, r.by]));
  return rows.filter((r) => r.kind !== 'resolve').map((r) => ({ ...r, resolvedBy: resolved.get(r.id) || null }));
}

/** Does a value meet a criterion? null (no data yet) never meets. */
export function meets(value, op, target) {
  if (value === null || value === undefined || Number.isNaN(value)) return false;
  return op === '<=' ? value <= target : value >= target;
}

/** Criteria of rung i, cumulative: rung 3 carries rungs 1-2's checks, later rungs overriding a measure. */
export function criteriaOf(bar, i) {
  const m = new Map();
  for (const r of bar.rungs.slice(0, i + 1)) for (const c of r.criteria) m.set(c.measure, c);
  return [...m.values()];
}

/**
 * Where the bar stands: the rung we hold ourselves to (one past the last
 * reached, capped), each check now, and whether the next rung is earned
 * (met now and at the previous round for round-based measures).
 */
export function barStatus(bar, m) {
  const reached = bar.reached?.length || 0;
  const top = reached >= bar.rungs.length;
  const idx = Math.min(reached, bar.rungs.length - 1);
  const checks = criteriaOf(bar, idx).map((c) => {
    const value = m.now[c.measure];
    const met = meets(value, c.op, c.target);
    const prevMet = c.measure in m.prev ? meets(m.prev[c.measure], c.op, c.target) : met;
    return { ...c, value, met, prevMet };
  });
  const earned = !top && checks.every((c) => c.met && c.prevMet);
  return { rung: bar.rungs[idx], index: idx, reached, top, checks, earned };
}

/** Owner verdicts against what the blind panel shipped: does the panel judge like he does? */
export function calibration(signals, variants) {
  const shipped = new Set(variants.filter((v) => v.status === 'shipped' && v.sha).map((v) => String(v.sha).slice(0, 7)));
  const rated = ownerSignals(signals).filter((g) => g.verdict && g.change && shipped.has(String(g.change).slice(0, 7)));
  const disagree = rated.filter((g) => g.verdict === 'worse');
  return { compared: rated.length, agree: rated.length - disagree.length, disagree };
}

/** Fan-out width per open design question from usage headroom (0-1), or null if unknown. */
export function width(headroom) {
  if (headroom === null || headroom === undefined || Number.isNaN(headroom)) return null;
  return headroom > 0.5 ? 5 : headroom > 0.2 ? 3 : 1;
}

/**
 * The ranked queue for the next round. Order is the loop's priority rule:
 * unguarded incidents, open severity 4-3, owner reactions not yet answered,
 * gaps in the current rung, then ideas (his and ours competing by rank).
 */
export function queue(s, m, status) {
  const q = [];
  for (const i of s.incidents.filter((x) => !x.guard)) q.push({ why: 'incident without a guard', what: i.cause, plain: i.cause, kind: 'incident' });
  const open = latestById(s.findings).filter((f) => f.status === 'open' && Number(f.severity) >= 3)
    .sort((a, b) => b.severity - a.severity);
  for (const f of open) q.push({ why: `severity ${f.severity} open (blocks ship)`, what: `${f.id} ${f.where}${f.task ? ` [${f.task}]` : ''}`, stream: f.stream, plain: f.where, kind: 'finding' });
  for (const g of ownerSignals(s.signals).filter((x) => !x.resolvedBy && ['worse', 'mixed'].includes(x.verdict)))
    q.push({ why: `owner said ${g.verdict} (${g.basis})`, what: `${g.id} ${g.change || ''} ${g.note || ''}`.trim(), plain: g.note || 'your last reaction', kind: 'owner' });
  for (const c of status.checks.filter((x) => !x.met))
    q.push({ why: `bar gap: ${c.label}`, what: `${c.measure} is ${fmt(c.value)}, needs ${c.op} ${c.target}`, plain: c.label, kind: 'bar' });
  const ideas = parseIdeas(s.ideas).filter((x) => ['new', 'shaped', 'queued'].includes(x.status))
    .sort((a, b) => (b.rank ?? -1) - (a.rank ?? -1));
  for (const x of ideas) q.push({ why: `${x.owner ? "owner's" : 'our'} idea, rank ${x.rank ?? 'not scored'}`, what: `${x.id} ${x.name}`, plain: x.name, kind: 'idea' });
  return q;
}

const fmt = (v) => (v === null || v === undefined ? 'no data' : Number.isInteger(v) ? String(v) : v.toFixed(2));

/** Read every source; missing files read as empty. */
export function load(root = ROOT, privateDir = PRIVATE_DIR) {
  const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
  const r = (p) => read(new URL(p, root));
  return {
    scores: csv(r('docs/ux-scores.csv')),
    eyesOff: csv(r('docs/eyes-off-scores.csv')),
    bar: JSON.parse(r('metrics/bar.json') || '{"rungs":[]}'),
    findings: jsonl(r('metrics/findings.jsonl')),
    incidents: jsonl(r('metrics/incidents.jsonl')),
    variants: jsonl(r('metrics/variants.jsonl')),
    ideas: r('docs/ideas.md'),
    signals: jsonl(read(`${privateDir}/owner-signals.jsonl`)),
    hasPrivate: existsSync(privateDir),
  };
}

/** Assemble the lap: measures, bar, queue, calibration, width. */
export function lap(s, headroom = null) {
  const m = measures(s);
  const status = barStatus(s.bar, m);
  return { measures: m, bar: status, queue: queue(s, m, status), calibration: calibration(s.signals, s.variants), width: width(headroom), hasPrivate: s.hasPrivate, findingsLogged: s.findings.length };
}

/** Lap card for agents. */
export function text(l) {
  const b = l.bar;
  const out = [`Bar: rung ${b.index + 1}, ${b.rung?.name ?? '?'} (${b.reached} reached)${b.top ? '; top rung held: add a harder one (retro)' : ''}`];
  for (const c of b.checks) out.push(`  ${c.met ? '✓' : '✗'} ${c.label}: ${fmt(c.value)} (${c.op} ${c.target})${c.met && !c.prevMet ? ' (needs a second round)' : ''}`);
  if (b.earned) out.push('  Earned: run --promote to raise the bar.');
  if (!l.findingsLogged) out.push('  Note: metrics/findings.jsonl is empty, so open severity is unknown, not zero.');
  if (!l.hasPrivate) out.push('  Note: no private folder here, so owner signals are not counted.');
  out.push('', 'Next (in order):');
  l.queue.slice(0, 8).forEach((x, i) => out.push(`  ${i + 1}. ${x.what}  ← ${x.why}${x.stream ? `, ${x.stream}` : ''}`));
  const c = l.calibration;
  out.push('', `Panel vs owner: ${c.compared ? `${c.agree} of ${c.compared} agree` : 'nothing compared yet'}${c.disagree.length ? `; disagree on ${c.disagree.map((d) => d.change).join(', ')} (re-brief personas or keys)` : ''}`);
  out.push(`Fan-out: ${l.width ? `${l.width} variants per open design question` : 'pass --headroom 0-1 to size it'}`);
  return out.join('\n');
}

/** First clause of a line, for the owner's glance. */
const short = (t = '') => t.split(/[:;]/)[0].trim();

/** Five plain lines for the owner: where the climb stands and what's next. */
export function ownerText(l) {
  const b = l.bar;
  const met = b.checks.filter((c) => c.met).length;
  const gap = b.checks.find((c) => !c.met);
  const top = l.queue.slice(0, 3).map((x) => short(x.plain)).join('; ');
  return [
    `Climb: step ${b.index + 1} (${b.rung?.name ?? '?'}), ${met} of ${b.checks.length} checks held.`,
    gap ? `Biggest gap: ${gap.label} (${fmt(gap.value)}, aiming for ${gap.target}).` : 'Every check held. Next round proves it twice, then the bar goes up.',
    `Next up: ${top || 'nothing queued'}.`,
    `Your reactions: ${l.calibration.compared ? `the test riders agreed with you on ${l.calibration.agree} of ${l.calibration.compared} changes` : 'none matched to a change yet'}.`,
  ].join('\n');
}

function main(argv) {
  const has = (f) => argv.includes(f);
  const hv = argv[argv.indexOf('--headroom') + 1];
  const s = load();
  const l = lap(s, has('--headroom') ? Number(hv) : null);
  if (has('--promote')) {
    if (!l.bar.earned) { console.log('Not earned yet:\n' + text(l)); return 1; }
    const bar = s.bar;
    bar.reached = [...(bar.reached || []), { rung: l.bar.rung.id, at: new Date().toISOString().slice(0, 10), evidence: Object.fromEntries(l.bar.checks.map((c) => [c.measure, c.value])) }];
    writeFileSync(new URL('metrics/bar.json', ROOT), JSON.stringify(bar, null, 2) + '\n');
    console.log(`Reached ${l.bar.rung.name}. The next rung is now the bar.`);
    return 0;
  }
  console.log(has('--json') ? JSON.stringify(l, null, 2) : has('--owner') ? ownerText(l) : text(l));
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.argv.slice(2));
