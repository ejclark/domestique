/** The 3D lifter is one man in one skin, measured on the drawn picture (ADR 0096): the work changes no color on him, face, arms, chest and legs match, and no view makes him another man. */
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const TOOL = fileURLToPath(new URL('../lifter3d/skin.mjs', import.meta.url));
export const LIFTS = ['bodyweight-squat', 'db-bench', 'row', 'incline-press', 'curl', 'push-up'];

export const oneSkinScenario = {
  name: 'one skin on the lifter, working or not, from every side',
  here: true, // it draws this checkout, in a browser of its own that can draw in 3D: the one the other checks share sees the flat figure
  long: true,
  async run() { // a process of its own, as release-shots.mjs: the drawing tool reads the e2e runner, which is reading this
    const dir = mkdtempSync(join(tmpdir(), 'skin-')), out = join(dir, 'skin.json');
    try {
      await promisify(execFile)(process.execPath, [TOOL, out, LIFTS.join()]).catch((e) => { throw new Error(e.stderr?.split('\n').find((l) => /Error/.test(l)) ?? e.message); });
      const { wrong, lifts } = JSON.parse(readFileSync(out, 'utf8'));
      if (wrong.length || lifts.length !== LIFTS.length) throw new Error(wrong.join('; ') || `${lifts.length} lifts drawn, not ${LIFTS.length}`);
      return Object.fromEntries(lifts.map((l) => [l.id, l.lit.map((v) => Math.round(v)).join()]));
    } finally { rmSync(dir, { recursive: true, force: true }); }
  },
};
