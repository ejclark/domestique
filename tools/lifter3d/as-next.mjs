#!/usr/bin/env node
/**
 * Draws a lift the way it will be. A changed pose and its films go up in one commit, or a test finds films that show something else; and the films are made on GitHub, from a commit. So the
 * new pose goes up first as tools/lifter3d/next/<lift>.js, and this puts it in the lift's place there, for one run of a drawing tool:
 *   node tools/look/ask.mjs run tools/lifter3d/as-next.mjs how.mjs lateral-raise --films --out "{out}"
 * Here the pose then moves to src/lifter3d/lifts/ together with what was drawn, and next/ is left empty.
 */
import { copyFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const [tool, ...words] = process.argv.slice(2), at = (p) => fileURLToPath(new URL(p, import.meta.url));
if (!process.env.GITHUB_ACTIONS) { console.error('On GitHub\'s machine only: it writes over the lifts of the checkout it runs in.'); process.exit(2); }
for (const f of readdirSync(at('next/'))) copyFileSync(at(`next/${f}`), at(`../../src/lifter3d/lifts/${f}`));
process.exit(spawnSync('node', [at(tool), ...words], { stdio: 'inherit' }).status ?? 1);
