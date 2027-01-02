#!/usr/bin/env node
/**
 * Runs one of the drawing tools with a change put in first, so pictures of a new pose can be drawn before that pose is on the page:
 *   node tools/look/ask.mts run tools/lifter3d/with.mts tools/lifter3d/next.patch tools/lifter3d/how.mts rdl --films --out "{out}"
 * Pictures made beforehand must show what he does (four tests say so), and they are drawn from a commit on GitHub. So the change goes up as a patch
 * nobody's page reads, the pictures are drawn with it, and then the change and its pictures come in together, in one commit, and the patch goes.
 * Only for a checkout that is thrown away: it changes the files under it.
 */
import { spawnSync } from 'node:child_process';

const [patch, tool, ...args] = process.argv.slice(2);
if (!process.env.CI) throw new Error('with.mts changes the files it stands on: only on GitHub\'s machine, through tools/look/ask.mts');
if (!/^tools\/lifter3d\/[\w/-]+\.m[jt]s$/.test(tool ?? '')) throw new Error(`which drawing tool? not ${tool}`);
for (const [cmd, a] of [['git', ['apply', '--whitespace=nowarn', patch]], [process.execPath, [tool, ...args]]] as const) { const { status } = spawnSync(cmd, a, { stdio: 'inherit' }); if (status) process.exit(status); }
