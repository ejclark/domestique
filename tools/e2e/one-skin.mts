/** The 3D lifter is one man in one skin, measured on the drawn picture (ADR 0096): the work changes no color on him, face, arms, chest and legs match, and no view makes him another man. */
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const TOOL = fileURLToPath(new URL('../lifter3d/skin.mts', import.meta.url));
/** Two halves, each a check of its own: all six in one took 168 to 286 s and was cut off at 280 with nothing wrong (Dec 31). Each half looks at its three from every side and draws the other three once, so his usual skin is the same six pictures in both. */
export const HALVES = [['standing and on the bench', ['bodyweight-squat', 'db-bench', 'row']], ['leaning, curling and on the floor', ['incline-press', 'curl', 'push-up']]] as const;

export const oneSkinScenarios = HALVES.map(([how, lifts], at) => ({
  name: `one skin on the lifter, working or not, from every side: ${how}`,
  here: true, // it draws this checkout, in a browser of its own that can draw in 3D: the one the other checks share sees the flat figure
  long: true,
  apart: 'long', // on one machine the two draw against each other and take as long as the whole did: 167 s (Dec 31)
  async run() { // a process of its own, as release-shots.mts: the drawing tool reads the e2e runner, which is reading this
    const dir = mkdtempSync(join(tmpdir(), 'skin-')), out = join(dir, 'skin.json');
    try {
      await promisify(execFile)(process.execPath, [TOOL, out, lifts.join(), HALVES[1 - at][1].join()]).catch((e) => { throw new Error(e.stderr?.split('\n').find((l) => /Error/.test(l)) ?? e.message); });
      const { wrong, lifts: seen, beside } = JSON.parse(readFileSync(out, 'utf8'));
      if (wrong.length || seen.length !== lifts.length || beside.length !== lifts.length) throw new Error(wrong.join('; ') || `${seen.length} and ${beside.length} lifts drawn, not ${lifts.length} of each`);
      return Object.fromEntries(seen.map((l) => [l.id, l.lit.map((v) => Math.round(v)).join()]));
    } finally { rmSync(dir, { recursive: true, force: true }); }
  },
}));
