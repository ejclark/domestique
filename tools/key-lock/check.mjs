/**
 * Key lock: does each answer key in the task bank still agree with the
 * screen it is graded against? Run at push time (test/key-lock.test.js), so
 * a screen change that makes a key stale fails the builder's own `npm test`,
 * not a judge's review after blind riders have answered.
 *
 *   node tools/key-lock/check.mjs [--bank tasks.json] [--render path/to/render.mjs] [--all]
 *
 * Two checks per task, against the rendered screen plus the voice lines
 * (render.mjs promptFor, the same text riders read):
 * - numbers: every number the key's prose states, and every literal number a
 *   `must` alternative pins (189, "4 ?w", "87 ?%"), is on screen, unit-aware
 *   (188 W is not 188 bpm) with durations compared in seconds (0:30 = 30 s).
 * - anchors: each `must` group has an alternative the screen itself says
 *   (matched at a word start, so "low" doesn't hit "follow"). A group that
 *   nothing on screen says is an inference the rider has to make ("yes",
 *   "should"); that is allowed only when tools/key-lock/known.json names it
 *   with the reason a reader can get there. A group that was anchored and
 *   loses its word fails as stale.
 * - self: the key, read as an answer, passes its own must/mustNot (round 3's
 *   live-10 key failed its own grade).
 *
 * Findings listed in known.json (finding id -> reason) pass; a listed id
 * that no longer occurs fails too, so the list never outlives its reason.
 * Deterministic, no network. Docs: docs/key-lock.md.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { grade } from '../ux-eval/score.mjs';

const KNOWN = fileURLToPath(new URL('./known.json', import.meta.url));
const DEFAULT_RENDER = fileURLToPath(new URL('../ux-eval/render.mjs', import.meta.url));
const DEFAULT_BANK = fileURLToPath(new URL('../../test/ux/tasks.json', import.meta.url));

const UNITS = [
  [/^(w|watts?)$/i, 'W'], [/^bpm$/i, 'bpm'], [/^rpm$/i, 'rpm'], [/^%$/, '%'],
  [/^(s|secs?|seconds?)$/i, 's'], [/^(mins?|minutes?)$/i, 'min'], [/^(h|hrs?|hours?)$/i, 'h'], [/^kj$/i, 'kJ'],
];
const TO_SEC = { s: 1, min: 60, h: 3600 };
// A label before a bare number says its unit ("heart rate 163 to 189" is bpm).
const CUES = [[/\b(heart rate|hr|bpm)\b/gi, 'bpm'], [/\b(power|ftp|watts)\b/gi, 'W'], [/\b(cadence|rpm)\b/gi, 'rpm']];
const NUM = /(?<![\w.:])(\d+:\d{2}(?::\d{2})?|\d+(?:\.\d+)?)(?:\s?(%|w\b|watts?\b|bpm\b|rpm\b|s\b|secs?\b|seconds?\b|mins?\b|minutes?\b|h\b|hrs?\b|hours?\b|kj\b))?/gi;

const unitOf = (u) => (u ? UNITS.find(([re]) => re.test(u))?.[1] ?? null : null);

/**
 * The numbers a text states, each with its unit when it says one.
 * @param {string} text
 * @param {{infer?: boolean}} [opt] infer a bare number's unit from a label just before it (screens)
 * @returns {{raw: string, value: number, unit: string|null, sec: number|null, zone?: boolean}[]}
 */
export function numbers(text, { infer = false } = {}) {
  const out = [];
  for (const line of String(text).split('\n')) {
    const toks = [];
    for (const m of line.matchAll(NUM)) {
      const [raw, n, u] = m;
      if (/\bz(one)?\s?$/i.test(line.slice(0, m.index))) continue; // "zone 5" is a zone, below
      const time = n.includes(':');
      const parts = n.split(':').map(Number);
      const unit = time ? 's' : unitOf(u);
      const value = time ? parts.reduce((a, b) => a * 60 + b, 0) : Number(n);
      toks.push({ raw: raw.trim(), value, unit, at: m.index, end: m.index + raw.length, time });
    }
    // a range shares its unit: "190–210 W", "145 to 160 bpm"
    for (let i = toks.length - 2; i >= 0; i--) {
      const gap = line.slice(toks[i].end, toks[i + 1].at);
      if (!toks[i].unit && toks[i + 1].unit && /^\s*(–|—|-|to|and)\s*$/i.test(gap)) toks[i].unit = toks[i + 1].unit;
    }
    // "1 minute 20 seconds", "1 min 20" is one duration
    for (let i = 0; i < toks.length - 1; i++) {
      const a = toks[i], b = toks[i + 1];
      if (a.unit === 'min' && (b.unit === 's' || !b.unit) && !b.time && b.value < 60 && /^\s*,?\s*(and\s*)?$/i.test(line.slice(a.end, b.at))) {
        toks.splice(i, 2, { ...a, raw: `${a.raw} ${b.raw}`, value: a.value * 60 + b.value, unit: 's', end: b.end });
      }
    }
    for (const t of toks) {
      if (!t.unit && infer) {
        let best = null;
        for (const [re, u] of CUES) for (const m of line.slice(0, t.at).matchAll(re)) if (!best || m.index > best.at) best = { at: m.index, u };
        // only a label close by, with no other number between it and this one
        if (best && t.at - best.at < 24 && !toks.some((o) => o !== t && o.at > best.at && o.at < t.at && o.unit)) t.unit = best.u;
      }
    }
    for (let i = 0; i < toks.length - 1; i++) {
      if (toks[i].unit && !toks[i + 1].unit && /^\s*(–|—|-|to|and)\s*$/i.test(line.slice(toks[i].end, toks[i + 1].at))) toks[i + 1].unit = toks[i].unit;
    }
    for (const t of toks) out.push({ raw: t.raw, value: t.value, unit: t.unit, sec: t.unit in TO_SEC ? t.value * TO_SEC[t.unit] : null });
    for (const m of line.matchAll(/\bz(?:one)?\s?(\d)\b/gi)) out.push({ raw: m[0], value: Number(m[1]), unit: 'zone', sec: null, zone: true });
  }
  return out;
}

/** Is a stated number on screen? Same value; same unit when both say one; durations in seconds. */
export function onScreen(tok, screenNums) {
  return screenNums.some((s) => {
    if (tok.zone || s.zone) return tok.zone && s.zone && tok.value === s.value;
    if (tok.sec != null) return s.sec === tok.sec || (s.sec == null && !s.unit && s.value === tok.value);
    if (s.value !== tok.value) return false;
    // a unit the key states must be the unit the screen states: 189 W is not "heart rate 163 to 189", 4 W is not a "1 2 3 4 5" zone scale
    return !tok.unit || tok.unit === s.unit;
  });
}

/**
 * A plain sample of what a must alternative pins, for its numbers: the
 * first branch of each choice, optional parts dropped. "4 ?w" -> "4 w";
 * "(1|one) min\w*,? (and )?(20|twenty)" -> "1 min 20".
 * @param {string} re
 */
export function sample(re) {
  let s = re.replace(/\\[bB]|\^|\$/g, '').replace(/\\s[*+?]?| \?/g, ' ').replace(/\.\{\d+,?\d*\}|\\[dw][*+?]?/g, ' ')
    // a bounded gap like [\s\S]{0,80} is a span, not a pinned number (start-05 re-key, P-345)
    .replace(/\[[^\]]*\]\{\d+,?\d*\}|\{\d+,?\d*\}/g, ' ');
  for (let k = 0; k < 10; k++) {
    const prev = s;
    s = s.replace(/\((?:\?:)?([^()]*)\)\?/g, '').replace(/\((?:\?:)?([^()]*)\)/g, (m, body) => body.split('|')[0]);
    if (s === prev) break;
  }
  return s.split('|')[0].replace(/\\(.)/g, '$1').replace(/[?*+]/g, '').replace(/\s+/g, ' ').trim();
}

/** Does a must alternative appear on screen, starting at a word start? */
export function said(re, screen) {
  try { return new RegExp(`(?<![a-z0-9])(?:${re})`, 'i').test(screen); } catch { return false; }
}

/** The text a rider has for a task: the screen block, the voice lines and the question itself (a rider can quote it), nothing from the persona or situation. */
export function screenText(prompt) {
  const [body, rest = ''] = prompt.split('Your question:');
  const screen = /```\n([\s\S]*?)\n```/.exec(body)?.[1] ?? '';
  const heard = body.split('```').slice(2).join('```');
  return `${screen}\n${heard}\n${rest.split('\n')[0]}`;
}

/**
 * Check one task against its rendered prompt.
 * @param {object} task a tasks.json task
 * @param {string} prompt render.mjs promptFor(task)
 * @returns {{id: string, task: string, kind: 'self'|'key-number'|'must-number'|'unanchored', detail: string}[]}
 */
export function checkTask(task, prompt) {
  const screen = screenText(prompt);
  const nums = numbers(screen, { infer: true });
  const keyNums = numbers(task.key ?? '');
  const found = [];
  const own = grade(task, task.key ?? '');
  if (!own.pass) found.push({ id: `${task.id} self`, task: task.id, kind: 'self', detail: `the key itself fails its grade: missing ${own.missing.map((g) => g.join(' | ')).join('; ') || 'nothing'}${own.forbidden.length ? `, forbidden ${own.forbidden.join(' | ')}` : ''}` });
  for (const k of keyNums) {
    if (!onScreen(k, nums)) found.push({ id: `${task.id} key ${k.raw}`, task: task.id, kind: 'key-number', detail: `key says "${k.raw}", the screen doesn't` });
  }
  (task.must ?? []).forEach((group, gi) => {
    let anchored = false;
    for (const re of group) {
      const pinned = numbers(sample(re));
      // a word alternative counts if the screen says it; a number alternative only by its numbers, unit-aware
      if (!pinned.length) { anchored ||= said(re, screen); continue; }
      let all = true;
      for (const n of pinned) {
        // a bare pinned number takes the unit the key gives that value ("189" in a key that says "189 W")
        const unit = n.unit ?? (keyNums.filter((k) => k.value === n.value && k.unit && !k.zone).map((k) => k.unit).find(Boolean) || null);
        const tok = { ...n, unit, sec: n.sec ?? (unit in TO_SEC ? n.value * TO_SEC[unit] : null) };
        if (onScreen(tok, nums)) continue;
        all = false;
        found.push({ id: `${task.id} must[${gi}] ${n.raw}`, task: task.id, kind: 'must-number', detail: `must[${gi}] accepts /${re}/ but the screen has no ${n.raw}${unit && !n.unit ? ` ${unit}` : ''}` });
      }
      anchored ||= all;
    }
    if (!anchored) found.push({ id: `${task.id} must[${gi}]`, task: task.id, kind: 'unanchored', detail: `nothing on screen says any of: ${group.join(' | ')}` });
  });
  return found;
}

/**
 * Check a whole bank.
 * @param {{tasks: object[], personas: object}} bank
 * @param {(task: object, personas: object) => string} promptFor
 * @param {Record<string, string>} [known] finding id -> reason it is accepted
 */
export function check(bank, promptFor, known = {}) {
  const rows = bank.tasks.map((t) => {
    const findings = checkTask(t, promptFor(t, bank.personas));
    return { id: t.id, findings, stale: findings.filter((f) => !(f.id in known)), allowed: findings.filter((f) => f.id in known) };
  });
  const seen = new Set(rows.flatMap((r) => r.findings.map((f) => f.id)));
  const unused = Object.keys(known).filter((k) => !k.startsWith('_') && !seen.has(k));
  return { rows, stale: rows.flatMap((r) => r.stale), unused };
}

/** The allowlist. */
export function loadKnown(path = KNOWN) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

async function main(argv) {
  const opt = (k) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : null);
  const bank = JSON.parse(readFileSync(resolve(opt('bank') ?? DEFAULT_BANK), 'utf8'));
  const { promptFor } = await import(pathToFileURL(resolve(opt('render') ?? DEFAULT_RENDER)).href);
  const known = opt('known') === 'none' ? {} : loadKnown(opt('known') ? resolve(opt('known')) : KNOWN);
  const { rows, stale, unused } = check(bank, promptFor, known);
  for (const r of rows) {
    const tag = r.stale.length ? 'STALE ' : 'locked';
    if (!r.stale.length && !argv.includes('--all')) { console.log(`${tag} ${r.id}${r.allowed.length ? ` (${r.allowed.length} known)` : ''}`); continue; }
    console.log(`${tag} ${r.id}`);
    for (const f of r.stale) console.log(`  - ${f.id}: ${f.detail}`);
    if (argv.includes('--all')) for (const f of r.allowed) console.log(`  · known ${f.id}: ${known[f.id]}`);
  }
  for (const k of unused) console.log(`UNUSED known.json entry "${k}": no longer found, remove it`);
  console.log(`\n${rows.length - new Set(stale.map((f) => f.task)).size}/${rows.length} keys locked, ${stale.length} stale finding(s), ${unused.length} unused allow entr${unused.length === 1 ? 'y' : 'ies'}`);
  process.exitCode = stale.length || unused.length ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv.slice(2));
