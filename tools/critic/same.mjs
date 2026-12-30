#!/usr/bin/env node
/**
 * Does a page nobody has read show and say just what a read one did? (ADR 0129) GitHub asks this of every pull request, and of main when a merge brought two
 * changes together, so that a finished change needs no new reading, and no push, because another one went in first.
 *
 *   node tools/critic/same.mjs            walks each judged page that has no reading of its own; exit 1 while one is owed
 *   node tools/critic/same.mjs --draft    a draft may owe one: says which, exit 0
 *
 * It decides nothing new: the walk, and what counts as the same, are critic.mjs's own. Same: it stands on that reading, its open points
 * included. Anything else is owed: a page that differs, one that throws, a walk that didn't end. Never by hand in a cloud job: it starts a browser.
 */
import { appendFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { hold, standsOn, unlike } from './critic.mjs';
import { check, load, owed } from './gate.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
/**
 * No two walks fall quite alike, so up to this many are held together against each reading (alikeIn), half a minute each, and it stops at the first that settles it.
 * Measured on walks of one and the same version (Dec 30): lifting settles in one 83 times of 100, in two 98; the ride 31, 63, 81, 91, then 6 of 6 in five.
 */
const WALKS = { lift: 3, ride: 5 };

/**
 * @param {{root?: string, walkOf?: (o: object) => Promise<object>, say?: (line: string) => void}} [o] walkOf: hold() of critic.mjs, or a stand-in
 * @returns {Promise<{owes: string[], bad: {page: string, why: string}[]}>} owes: pages that want a reading; bad: all that keeps this from shipping, those included
 */
export async function same({ root = ROOT, walkOf = hold, say = console.log } = {}) {
  const walked = [];
  const { rows, screens } = load(root);
  for (const page of owed(check(root))) {
    const most = WALKS[screens[page].walk] ?? 3;
    const walks = [];
    let broke = 0;
    for (let n = 1; n <= most && broke < 2; n += 1) {
      try {
        const w = await walkOf({ root, ledger: root, page, dir: mkdtempSync(join(tmpdir(), 'same-')) });
        walks.push(w);
        const of = standsOn(rows, page, walks, w.kept);
        if (of) {
          walked.push({ id: `${of.id}, walked again`, page, kind: 'same', of: of.id, fingerprint: w.now, sections: w.sections });
          say(`${page}: shows and says what it did at ${of.id}, so it stands on that reading (${n} walk${n === 1 ? '' : 's'}).`);
          const { odd } = unlike(w.kept(of.id)?.split('\nROOM ON THE SCREEN')[0] ?? w.text, walks.map((x) => x.text), w.sig.talk !== undefined);
          if (odd.length) say(`::notice title=In some walks only::${page}: ${odd.slice(0, 12).join(' | ')}`);
          break;
        }
        say(`${page}: ${n} of at most ${most} walks, not like any that was read so far.`);
      } catch (e) {
        say(`${page}: walk ${n} failed: ${e.message}`);
        broke += e.page ? WALKS.ride : 1; // a page that threw once is broken, whatever the next walk shows; a machine that did gets one more go
      }
    }
  }
  const bad = check(root, walked);
  return { owes: owed(bad), bad };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const draft = process.argv.includes('--draft');
  const { owes, bad } = await same();
  const stops = draft ? bad.filter((r) => r.unread !== true) : bad;
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `owed=${owes.join(' ')}\n`);
  if (draft && owes.length) console.log(`::notice title=Held::the critics have not read ${owes.join(' ')} yet, and it isn't like any they have. Everything else is tested; it can't merge until they have.`);
  console.log(stops.map((r) => `✗ ${r.why}`).join('\n') || 'Nothing here keeps it from shipping.');
  process.exit(stops.length ? 1 : 0);
}
