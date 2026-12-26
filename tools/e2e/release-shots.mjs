/**
 * The release's own workout pictures, taken before the release. They are taken for real only once a change is live
 * (docs/deploy-shots.md), so a walk that no longer fits the screens was found out too late, and quietly (lesson 179).
 * The same walk checks that every lift, upright and on its side, fits one screen.
 */
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const WALK = fileURLToPath(new URL('../deploy-shots/lift-before.mjs', import.meta.url));

export const releaseShotsScenario = {
  name: 'the release\'s workout pictures',
  here: true, // it photographs this checkout, in a browser of its own
  long: true,
  async run() { // a process of its own: the picture tool reads the e2e runner, which is reading this
    const { stdout } = await promisify(execFile)(process.execPath, [WALK]).catch((e) => { throw new Error(e.stderr?.split('\n').find((l) => l.startsWith('not taken')) ?? e.message); });
    return JSON.parse(stdout);
  },
};
