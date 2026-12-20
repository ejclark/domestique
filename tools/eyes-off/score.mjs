/**
 * Grade eyes-off answers (riders who only heard the coach) with the bank's
 * own keys, log them to docs/eyes-off-scores.csv (method eyes-off), and set
 * each task beside its latest blind screen-and-voice result from
 * docs/ux-scores.csv, so the round says two things:
 *   - voice alone answers it: the screen may get simpler there;
 *   - screen answers it, voice doesn't: a gap for the voice stream (W4).
 *
 *   node tools/eyes-off/score.mjs answers.json [--bank tasks.json] [--commit sha] [--date YYYY-MM-DD] [--dry]
 *
 * Grading is tools/ux-eval/score.mjs's own (imported, unchanged), so a pass
 * here means the same as a pass there. Method: docs/eyes-off.md.
 */
import { readFileSync, writeFileSync, existsSync, appendFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { scoreRound, csvLines, CSV_HEADER } from '../ux-eval/score.mjs';
import { bankPath, loadBank, positionals } from '../ux-eval/bank.mjs';
import { isBlind } from '../ux-eval/method.mjs';

export const METHOD = 'eyes-off';

/**
 * The latest blind row (blind or blind-panel) per task in a ux-scores.csv text (later rows win).
 * @param {string} csv
 * @returns {Map<string, {pass: boolean, ease: number|null, commit: string}>}
 */
export function latestBlind(csv) {
  const out = new Map();
  for (const line of csv.split('\n').slice(1)) {
    const [, commit, task, , pass, ease, method] = line.split(',');
    if (!isBlind(method?.trim())) continue; // panel riders (blind-panel) are blind too
    out.set(task, { pass: pass === '1', ease: ease === '' ? null : Number(ease), commit });
  }
  return out;
}

/**
 * Each task's verdict, eyes-off against screen-and-voice.
 * @param {{task: string, pass: boolean}[]} rows graded eyes-off rows
 * @param {Map<string, {pass: boolean}>} blind
 * @returns {{task: string, verdict: 'voice enough'|'voice gap'|'both miss'|'voice only'|'no screen result'}[]}
 */
export function compare(rows, blind) {
  return rows.map((r) => {
    const b = blind.get(r.task);
    if (!b) return { task: r.task, verdict: 'no screen result' };
    if (r.pass && b.pass) return { task: r.task, verdict: 'voice enough' };
    if (!r.pass && b.pass) return { task: r.task, verdict: 'voice gap' };
    if (r.pass && !b.pass) return { task: r.task, verdict: 'voice only' };
    return { task: r.task, verdict: 'both miss' };
  });
}

function main(argv) {
  const file = positionals(argv)[0];
  if (!file) {
    console.error('usage: node tools/eyes-off/score.mjs answers.json [--bank tasks.json] [--commit sha] [--date YYYY-MM-DD] [--dry]');
    process.exit(2);
  }
  const opt = (k) => argv[argv.indexOf(`--${k}`) + 1];
  const root = new URL('../../', import.meta.url);
  const bank = loadBank(bankPath(argv));
  const answers = JSON.parse(readFileSync(file, 'utf8'));
  const ids = new Set(answers.map((a) => a.id));
  const r = scoreRound(bank.tasks.filter((t) => ids.has(t.id)), answers);
  const commit = argv.includes('--commit') ? opt('commit') : execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim();
  const date = argv.includes('--date') ? opt('date') : new Date().toISOString().slice(0, 10);
  console.log(`Eyes-off task success ${r.successPct}% (${r.rows.filter((x) => x.pass).length}/${r.rows.length}), ease ${r.ease ?? '-'} / 7`);
  const ux = new URL('docs/ux-scores.csv', root);
  const verdicts = compare(r.rows, latestBlind(existsSync(ux) ? readFileSync(ux, 'utf8') : ''));
  for (const v of ['voice enough', 'voice gap', 'voice only', 'both miss', 'no screen result']) {
    const list = verdicts.filter((x) => x.verdict === v).map((x) => x.task);
    if (list.length) console.log(`${v}: ${list.join(', ')}`);
  }
  for (const x of r.rows.filter((x) => !x.pass)) {
    console.log(`- ${x.task} FAIL ease ${x.ease ?? '-'}${x.missing.length ? ` · missing ${x.missing.map((g) => g[0]).join(' / ')}` : ''}${x.forbidden.length ? ` · said ${x.forbidden.join(' / ')}` : ''}\n    "${String(x.answer).slice(0, 200)}"`);
  }
  if (argv.includes('--dry')) return;
  const csv = new URL('docs/eyes-off-scores.csv', root);
  if (!existsSync(csv)) writeFileSync(csv, `${CSV_HEADER}\n`);
  appendFileSync(csv, `${csvLines(r.rows, date, commit, METHOD).join('\n')}\n`);
  console.log(`Logged ${r.rows.length} rows to docs/eyes-off-scores.csv`);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
