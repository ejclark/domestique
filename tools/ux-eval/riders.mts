/**
 * Simulated riders in the release check (test/ux/riders.test.ts): replays every rider
 * persona through the quick VO2 and steady heart-rate rides and compares
 * each one's time in band with the baseline in test/ux/replay-baseline.json,
 * then checks every task's answer is still on screen (evidence.mts).
 * Prints a report; exits 1 when a persona's time in band drops more
 * than DROP points or an answer is not on screen.
 *
 *   node tools/ux-eval/riders.mts            report, exit 1 on a drop
 *   node tools/ux-eval/riders.mts --write    save today's numbers as the baseline
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { replay } from '../replay/replay.mts';
import { PERSONAS } from '../replay/riders.mts';
import { evidence } from './evidence.mts';

/** Points of time in band a persona may lose before it fails. */
export const DROP = 5;
/** The rides replayed. */
export const RIDES = [{ plan: 'vo2', mode: 'power', quick: true }, { plan: 'steady', mode: 'hr', seconds: 900 }] as const;

/** Time in band per ride and persona, e.g. { "vo2/power": { steady: 74, ... } }. */
export function measure() {
  const out: Loose = {};
  for (const r of RIDES) {
    const k = `${r.plan}/${r.mode}`;
    out[k] = {};
    for (const persona of Object.keys(PERSONAS)) out[k][persona] = replay({ ...r, persona }).score.inBandPct;
  }
  return out;
}

/**
 * Drops against the baseline: a persona missing from today, or more than DROP points down.
 * */
export function drops(now, base, drop = DROP): string[] {
  const out = [];
  for (const [ride, riders] of Object.entries(base)) {
    for (const [p, was] of Object.entries(riders)) {
      const is = now[ride]?.[p];
      if (was != null && (is == null || is < was - drop)) out.push(`${ride} ${p}: time in band ${was}% → ${is ?? '-'}%`);
    }
  }
  return out;
}

function main(argv) {
  const root = new URL('../../', import.meta.url);
  const file = new URL('test/ux/replay-baseline.json', root);
  const now = measure();
  if (argv.includes('--write')) {
    writeFileSync(file, `${JSON.stringify(now, null, 2)}\n`);
    console.log('Baseline written');
    return;
  }
  const base = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  const bank = JSON.parse(readFileSync(new URL('test/ux/tasks.json', root), 'utf8'));
  const ev = evidence(bank);
  const fails = drops(now, base);
  const lines = ['## Simulated riders', '', '| ride | rider | in band | baseline |', '|---|---|---|---|'];
  for (const [ride, riders] of Object.entries(now)) for (const [p, v] of Object.entries(riders)) lines.push(`| ${ride} | ${p} | ${v}% | ${base[ride]?.[p] ?? '-'}% |`);
  lines.push('', `Answer on screen: ${ev.filter((e) => e.shown).length}/${ev.length}`, ...ev.filter((e) => !e.shown).map((e) => `- ${e.id} missing`));
  if (fails.length) lines.push('', '**Drops:**', ...fails.map((f) => `- ${f}`));
  console.log(lines.join('\n'));
  if (fails.length || ev.some((e) => !e.shown)) process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
