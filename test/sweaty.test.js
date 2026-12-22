/**
 * Sweaty-hand criteria (tools/ux-eval/sweaty.mjs): the expert riders apply
 * them every round, and `npm run audit` measures what a render can show:
 * tap targets on the ride controls (tools/audit/targets.mjs), one
 * instruction at a glance (page.mjs instructionChecks), and line moods kept
 * off the colour jobs (run.mjs moodChecks). Each check is shown to fail on a
 * planted bug before its pass is trusted.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SWEATY, SWEATY_PRIMER } from '../tools/ux-eval/sweaty.mjs';
import { EXPERT_PRIMER, batchHead, BATCH_HEAD, promptFor } from '../tools/ux-eval/render.mjs';
import { buttons, cascade, targetChecks } from '../tools/audit/targets.mjs';
import { instructionChecks } from '../tools/audit/page.mjs';
import { moodChecks, audit } from '../tools/audit/run.mjs';
import { traceSvg } from '../src/trace.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const html = read('index.html');
const sheets = [...html.matchAll(/<link rel="stylesheet" href="(?!https?:)([^"?]+)/g)].map((m) => read(m[1]));
const theme = read('theme.css');
/** theme.css with one mood token set, in the night (:root) or day block. */
const setMood = (src, mode, name, hex) => {
  const at = src.indexOf(':root[data-theme="day"]');
  const re = new RegExp(`--mood-${name}: #[0-9a-f]{6}`, 'i');
  return mode === 'day' ? src.slice(0, at) + src.slice(at).replace(re, `--mood-${name}: ${hex}`) : src.slice(0, at).replace(re, `--mood-${name}: ${hex}`) + src.slice(at);
};

test('five sweaty-hand criteria, each with a bar and a named source', () => {
  assert.deepEqual(SWEATY.map((s) => s.id), ['S1', 'S2', 'S3', 'S4', 'S5']);
  for (const s of SWEATY) assert.ok(s.bar.length > 30 && s.source.length > 10, s.id);
  assert.match(SWEATY[0].source, /WCAG 2\.2 SC 2\.5\.8/);
  assert.match(SWEATY[0].bar, /48 CSS px/);
});

test('every expert round carries them; plain rounds and the old batch head do not change', () => {
  for (const s of SWEATY) assert.ok(EXPERT_PRIMER.includes(`${s.id} ${s.name}`), s.id);
  assert.ok(batchHead({ mode: 'expert' }).includes(SWEATY_PRIMER));
  assert.equal(batchHead(), BATCH_HEAD);
  assert.doesNotMatch(batchHead({ riders: true, ask: true }), /Sweaty-hand/);
  const bank = JSON.parse(read('test/ux/tasks.json'));
  assert.doesNotMatch(promptFor(bank.tasks[0], bank.personas), /Sweaty-hand/);
  assert.match(promptFor(bank.tasks[0], bank.personas, { mode: 'expert' }), /S4 glance under a second/);
});

test('the markup reader finds the ride controls with their ancestors and names', () => {
  const ride = buttons(html, { 'data-riding': 'true' });
  const pause = ride.find((b) => b.chain.at(-1).id === 'pause');
  assert.equal(pause.label, 'Pause');
  assert.ok(pause.chain.some((n) => n.tag === 'body' && n.attrs['data-riding'] === 'true'));
  assert.ok(pause.chain.some((n) => n.classes.includes('controls')));
});

test('the cascade picks by specificity before source order and skips state-only rules', () => {
  const down = buttons(html, { 'data-riding': 'true' }).find((b) => b.chain.at(-1).id === 'effort-down');
  assert.equal(cascade(['.effort-bar .effort-btn { min-height: 64px; }', '.effort-btn { min-height: 96px; }'], down.chain, 'min-height').value, '64px');
  assert.equal(cascade(['.effort-btn { min-height: 64px; }', '.effort-btn { min-height: 70px; }'], down.chain, 'min-height').value, '70px');
  assert.equal(cascade(['.effort-btn { min-height: 64px; }', '.effort-btn:active { min-height: 10px; }'], down.chain, 'min-height').value, '64px');
  assert.equal(cascade(['body:not([data-riding="true"]) .effort-btn { min-height: 10px; }', '.effort-btn { min-height: 64px; }'], down.chain, 'min-height').value, '64px');
});

test('"Can I hit it with a sweaty thumb?" Every mid-ride control is at least 48 px tall while riding', () => {
  const rows = targetChecks(html, sheets);
  assert.ok(rows.filter((r) => r.what.startsWith('tap target')).length >= 10, 'ride controls found');
  for (const r of rows) assert.ok(r.ok, `${r.what}: ${r.value}`);
});

test('tap targets fail on a shrunk ride control (sev 3 under 44 px) and on a button under the WCAG floor', () => {
  const pause = targetChecks(html, [...sheets, 'body[data-riding="true"] .controls .lap { min-height: 40px; }']).find((r) => r.what === 'tap target: Pause');
  assert.equal(pause.ok, false);
  assert.equal(pause.sev, 3);
  const pivot = targetChecks(html, [...sheets, 'body[data-riding="true"] .pivot button { min-height: 46px; }']).find((r) => r.what.includes('pivot-a'));
  assert.deepEqual([pivot.ok, pivot.sev], [false, 2]);
  const tiny = targetChecks(html, [...sheets, '.wk-numbers { min-height: 12px; }']).find((r) => r.what.includes('WCAG 2.5.8'));
  assert.equal(tiny.ok, false);
  assert.match(tiny.value, /Set my numbers 12 px/);
});

test('"What do I do right now?" The lines that say act agree, and a planted contradiction fails', () => {
  const svg = traceSvg({ live: { watts: 198, hr: 176, rpm: 96 }, history: [], now: 0, ftp: 200, maxHr: 190, ahead: { power: [{ s0: 0, s1: 60, lo: 212, hi: 240 }] }, lead: 'power' }).svg;
  assert.ok(instructionChecks(svg)[0].ok, instructionChecks(svg)[0].value);
  const bad = svg.replace('</svg>', '<text class="tr-state" data-dir="down" data-coached="true" x="10" y="10" font-size="12">▼ ease 20 W</text><text class="tr-dir" data-dir="up" x="10" y="30" font-size="12">go harder</text></svg>');
  const row = instructionChecks(bad)[0];
  assert.deepEqual([row.ok, row.sev], [false, 3]);
  assert.match(row.value, /up: go harder/);
});

test('"Is that pink title telling me something?" Line moods stay 20 dE off every colour job; a mood set to lime fails', () => {
  for (const r of moodChecks(theme).filter((x) => !x.persona.startsWith('color:'))) assert.ok(r.ok, `${r.persona} ${r.value}`);
  const lime = setMood(theme, 'night', 'fuel', '#a8d936');
  assert.equal(moodChecks(lime).find((r) => r.persona === 'night').ok, false);
});

test('the colour-blind mood check fails on a planted clash and passes on the shipped set', () => {
  const clash = setMood(theme, 'day', 'fuel', '#3a6e00');
  const bad = moodChecks(clash).find((r) => r.persona === 'color:deutan' && r.what.startsWith('day'));
  assert.deepEqual([bad.ok, bad.sev], [false, 3]);
  for (const r of moodChecks(theme)) assert.ok(r.ok, `${r.persona} ${r.what}: ${r.value}`);
});

test('"Which line is this?" for colour-blind riders: the 10 dE set no longer passes the 15 dE bar, and two moods that merge fail', () => {
  // the first searched set, tuned to 10 dE (brand rubric, first reading): night recovery and strength sit 14 apart for deutan riders
  const set = { night: { recovery: '#7fb7a4', strength: '#f86090', fuel: '#d4b06a' }, day: { recovery: '#285048', strength: '#b83060', fuel: '#786830' } };
  const old = Object.entries(set).reduce((src, [mode, m]) => Object.entries(m).reduce((t, [n, c]) => setMood(t, mode, n, c), src), theme);
  assert.ok(moodChecks(old).some((r) => r.persona.startsWith('color:') && !r.ok));
  const twins = setMood(theme, 'night', 'strength', '#88c8b8');
  assert.equal(moodChecks(twins).find((r) => r.persona === 'night' && r.what.includes('each other')).ok, false);
});

test('a mood colours title text, so a planted pale mood by day fails 4.5:1', () => {
  const pale = setMood(theme, 'day', 'fuel', '#c8b070');
  const row = moodChecks(pale).find((r) => r.persona === 'day' && r.what.startsWith('line mood titles read'));
  assert.deepEqual([row.ok, row.sev], [false, 3]);
});

test('npm run audit has no severity 3 or 4 open', () => {
  const fails = audit().filter((r) => !r.ok && r.sev >= 3);
  assert.deepEqual(fails.map((r) => `${r.persona} ${r.what}: ${r.value}`), []);
});
