/**
 * A second copy of each lift, as a file on the laptop (ADR 0075): what a browser saves can be cleared by the browser.
 * One file a lift, named by when it started, and nothing is ever deleted: a copy that says something else than the last is
 * written beside it, never over it. A row is as the apps keep it (records('lift'), ADR 0065), so any page can take it in.
 * But for what was said (ADR 0109): that can be deleted, and nothing here ever is.
 */
import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const stamp = (ms) => new Date(ms).toISOString().slice(0, 19).replace(/:/g, '-');
const whole = async (file, text) => {
  await writeFile(`${file}.part`, text);
  if (await readFile(`${file}.part`, 'utf8') !== text) throw new Error('it did not read back');
  await rename(`${file}.part`, file); // whole or not at all
};

/** @param {string} dir @returns {{save: (o: {lifts?: object[], open?: object|null}) => Promise<{kept: number[], open: boolean}>}} */
export function createKeeper(dir) {
  let line = Promise.resolve();
  const save = async ({ lifts = [], open = null } = {}) => {
    await mkdir(dir, { recursive: true });
    const there = await readdir(dir);
    const kept = [];
    for (const row of Array.isArray(lifts) ? lifts : []) {
      const id = Number(row?.id);
      if (!Number.isSafeInteger(id) || id <= 0 || id > 8.64e15) continue;
      const { said, ...lift } = row;
      const text = `${JSON.stringify(lift, null, 1)}\n`;
      const name = `lift ${stamp(id)} ${id}`;
      const versions = there.filter((f) => f.startsWith(name) && f.endsWith('.json')).length;
      const file = (n) => join(dir, `${name}${n ? ` v${n + 1}` : ''}.json`);
      if (versions && (await readFile(file(versions - 1), 'utf8').catch(() => '')) === text) { kept.push(id); continue; }
      await whole(file(versions), text);
      there.push(`${name}${versions ? ` v${versions + 1}` : ''}.json`);
      kept.push(id);
    }
    if (open && typeof open === 'object') await whole(join(dir, 'under way.json'), `${JSON.stringify(open)}\n`);
    return { kept, open: Boolean(open) };
  };
  return { save: (o) => (line = line.catch(() => {}).then(() => save(o))) };
}
