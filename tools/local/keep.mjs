/**
 * A second copy of each lift, as a file on the laptop (ADR 0075): what a browser saves can be cleared by the browser.
 * One file a lift, named by when it started, and nothing is ever deleted: a copy that says something else than the last is
 * written beside it, never over it. A row is as the apps keep it (records('lift'), ADR 0065), so any page can take it in.
 * What was said in a workout is kept beside it ("said …"), so notes reach whoever builds the app with nothing to copy.
 */
import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const stamp = (ms) => new Date(ms).toISOString().slice(0, 19).replace(/:/g, '-');
const whole = async (file, text) => {
  await writeFile(`${file}.part`, text);
  if (await readFile(`${file}.part`, 'utf8') !== text) throw new Error('it did not read back');
  await rename(`${file}.part`, file); // whole or not at all
};

/** @param {string} dir @returns {{save: (o: {lifts?: object[], open?: object|null, notes?: object[]}) => Promise<{kept: number[], open: boolean}>}} */
export function createKeeper(dir) {
  let line = Promise.resolve();
  const save = async ({ lifts = [], open = null, notes = [] } = {}) => {
    await mkdir(dir, { recursive: true });
    const there = await readdir(dir);
    const kept = [];
    for (const row of Array.isArray(lifts) ? lifts : []) {
      const id = Number(row?.id);
      if (!Number.isSafeInteger(id) || id <= 0 || id > 8.64e15) continue;
      const text = `${JSON.stringify(row, null, 1)}\n`;
      const name = `lift ${stamp(id)} ${id}`;
      const versions = there.filter((f) => f.startsWith(name) && f.endsWith('.json')).length;
      const file = (n) => join(dir, `${name}${n ? ` v${n + 1}` : ''}.json`);
      if (versions && (await readFile(file(versions - 1), 'utf8').catch(() => '')) === text) { kept.push(id); continue; }
      await whole(file(versions), text);
      there.push(`${name}${versions ? ` v${versions + 1}` : ''}.json`);
      kept.push(id);
    }
    if (open && typeof open === 'object') await whole(join(dir, 'under way.json'), `${JSON.stringify(open)}\n`);
    // what they said while lifting (buddy-log.js), a file a workout, written over as it grows; never by one with fewer of their notes in it
    for (const w of Array.isArray(notes) ? notes : []) {
      const id = Number(w?.at);
      if (!Number.isSafeInteger(id) || id <= 0 || id > 8.64e15 || !Array.isArray(w.lines)) continue;
      const file = join(dir, `said ${stamp(id)} ${id}.json`);
      const text = `${JSON.stringify(w, null, 1)}\n`;
      const was = await readFile(file, 'utf8').catch(() => '');
      if (was !== text && (w.feedback?.length ?? 0) >= (was ? JSON.parse(was).feedback?.length ?? 0 : 0)) await whole(file, text);
    }
    return { kept, open: Boolean(open) };
  };
  return { save: (o) => (line = line.catch(() => {}).then(() => save(o))) };
}
