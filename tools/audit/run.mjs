/**
 * Persona audit for the Focus screen. Each rider type becomes numbers
 * with a pass mark, so design decisions follow measurements, not taste:
 *
 *   glance     riding hard, phone on the bars at 60 cm: primary readings
 *              need 16 arcmin capitals (ISO 9241-303), reference ones 10
 *   peloton    the same at 75 cm, phone on the Peloton screen
 *   night/day  contrast: 4.5 for every reading (WCAG AA), 7 for primary
 *              readings in day mode, read in sun
 *   color      neighbouring zones stay apart (ΔE ≥ 10) for protan,
 *              deutan and tritan vision; the target, which also has
 *              bracket caps, needs ΔE ≥ 6
 *   sweaty     every ride control at least 48 px (Material touch target)
 *   fit        what shares a row with the side readings fits between
 *              them at 412 px, with 8 px either side
 *   repeats    with a page snapshot (node run.mjs snapshot.txt), no
 *              reading's number shows more than once
 *
 * Prints a markdown report; exits 1 if any check fails.
 */

import { readFileSync } from 'node:fs';
import { arcmin, fontFor, contrast, deltaE, simulate } from './vision.mjs';
import { THEMES, ZONES, READINGS, TARGETS, FIT } from './spec.mjs';

const rows = [];
const check = (persona, what, value, need, ok) => rows.push({ persona, what, value, need, ok });
const MIN = { primary: 16, reference: 10, label: 7 };

for (const [persona, mm] of [['glance', 600], ['peloton', 750]]) {
  for (const r of READINGS) {
    const a = arcmin(r.px, mm);
    check(persona, r.name, `${a.toFixed(1)}′ (${r.px.toFixed(0)} px)`, `${MIN[r.role]}′ (${fontFor(MIN[r.role], mm).toFixed(0)} px)`, a >= MIN[r.role]);
  }
}

for (const [mode, t] of Object.entries(THEMES)) {
  for (const r of READINGS) {
    const fgs = r.fg === 'zone' ? ZONES.hr.concat(ZONES.power) : [t[r.fg]];
    const bg = t[r.bg ?? 'panel'];
    const worst = Math.min(...fgs.map((c) => contrast(c, bg)));
    const need = mode === 'day' && r.role === 'primary' ? 7 : 4.5;
    check(mode, `${r.name} contrast`, worst.toFixed(2), need, worst >= need);
  }
}

for (const kind of ['protan', 'deutan', 'tritan']) {
  for (const [k, z] of Object.entries(ZONES)) {
    const ds = z.slice(1).map((c, i) => deltaE(simulate(z[i], kind), simulate(c, kind)));
    const worst = Math.min(...ds);
    const at = ds.indexOf(worst) + 1;
    check(`color:${kind}`, `${k} zones ${at}↔${at + 1}`, worst.toFixed(0), 10, worst >= 10);
  }
  const t = THEMES.night;
  const lime = Math.min(...ZONES.power.map((c) => deltaE(simulate(t.ok, kind), simulate(c, kind))));
  // The target also has a shape cue (bracket caps on the ring), so it
  // passes at a lower color margin than zones, which rely on color alone.
  check(`color:${kind}`, 'target lime vs nearest zone (brackets too)', lime.toFixed(0), 6, lime >= 6);
}

for (const c of TARGETS) check('sweaty', c.name, `${c.px} px`, '48 px', c.px >= 48);

for (const f of FIT) check('fit', f.name, `${f.px.toFixed(0)} px`, `≤ ${(f.room - 16).toFixed(0)} px`, f.px <= f.room - 16);

const snap = process.argv[2];
if (snap) {
  // Numbers of 2+ digits in the snapshot's visible text, minus clock times
  const text = readFileSync(snap, 'utf8').replace(/\d+:\d\d/g, ' ');
  const counts = {};
  for (const n of text.match(/\b\d{2,3}\b/g) ?? []) counts[n] = (counts[n] ?? 0) + 1;
  const dup = Object.entries(counts).filter(([, n]) => n > 1);
  check('repeats', 'numbers shown more than once', dup.map(([v, n]) => `${v}×${n}`).join(', ') || 'none', 'none', !dup.length);
}

const fails = rows.filter((r) => !r.ok);
console.log(`# Persona audit: ${rows.length - fails.length} of ${rows.length} pass\n`);
console.log('| Persona | Check | Measured | Needs | |\n|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.persona} | ${r.what} | ${r.value} | ${r.need} | ${r.ok ? 'pass' : '**fail**'} |`);
process.exitCode = fails.length ? 1 : 0;
