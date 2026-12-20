/**
 * One answer to "how many tasks does this bank hold, and has it ever run in
 * full?" for every reader of the score ledgers (rounds.mjs, next.mjs,
 * round.mjs prep). Review 8104a0e: each reader guessed a bank's size from
 * the most tasks any round of it scored, so when a new held-out bank's first
 * round was a slice, the slice read as the full set.
 *
 * Sizes are recorded, not guessed: the tuned bank's size is its tasks.json;
 * a held-out bank's is the `bank_size` that `round.mjs report --log` writes
 * on its rows in metrics/rounds.jsonl (with an explicit `slice` true or
 * false). Only banks that predate the field fall back to the old guess
 * (legacy: each of those ran in full before slices existed).
 * Dependency-free; pure except tunedSize() and loadSizes().
 */
import { readFileSync, existsSync } from 'node:fs';

const ROOT = new URL('../../', import.meta.url);

/** The held-out bank a task id belongs to (`heldout-vN` for hvN-*, `heldout` for ho-*), else 'tuned'. */
export function bankOf(task = '') {
  const s = String(task);
  const v = /^hv(\d+)-/.exec(s);
  return v ? `heldout-v${v[1]}` : s.startsWith('ho-') ? 'heldout' : 'tuned';
}

/** Tasks in the tuned bank (test/ux/tasks.json), or null where it can't be read. */
export function tunedSize(root = ROOT) {
  try { return JSON.parse(readFileSync(new URL('test/ux/tasks.json', root), 'utf8')).tasks.length; } catch { return null; }
}

/**
 * Recorded bank sizes: tuned from tasks.json, each held-out bank from the
 * last rounds.jsonl row that carries `bank_size`.
 * @param {object[]} rounds metrics/rounds.jsonl rows
 * @param {number|null} tuned the tuned bank's size
 * @returns {Map<string, number>}
 */
export function sizes(rounds = [], tuned = null) {
  const m = new Map();
  if (tuned) m.set('tuned', tuned);
  for (const r of rounds) if (r.bank && r.bank !== 'tuned' && Number(r.bank_size) > 0) m.set(r.bank, Number(r.bank_size));
  return m;
}

/**
 * Has a bank ever run in full? A recorded row says so (`slice: false`), or,
 * for a bank that predates the explicit field (no row of it carries
 * `bank_size`), any row of it at all (legacy banks ran in full first).
 */
export function ranFull(bank, rounds = []) {
  const rows = rounds.filter((r) => (r.bank || 'tuned') === bank);
  if (rows.some((r) => 'bank_size' in r)) return rows.some((r) => 'bank_size' in r && r.slice === false);
  return rows.length > 0;
}

/**
 * A bank's size: the recorded one, else the legacy guess (the most distinct
 * tasks any round of it scored), else null.
 * @param {string} bank
 * @param {Map<string, number>} known sizes()
 * @param {number} [mostSeen] legacy guess
 */
export const sizeOf = (bank, known, mostSeen = null) => known.get(bank) ?? mostSeen ?? null;

/** Read metrics/rounds.jsonl and tasks.json under a root: {rounds, sizes}. */
export function loadSizes(root = ROOT) {
  const f = new URL('metrics/rounds.jsonl', root);
  const rounds = existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter((l) => l.trim()).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : [];
  return { rounds, sizes: sizes(rounds, tunedSize(root)) };
}
