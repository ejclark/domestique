/** For a look on GitHub's machine only, never released: the work in next.patch laid over this checkout, then the tool that was asked for, with its arguments.   node tools/lifter3d/next/run.mjs <tool.mjs> ... */
import { execFileSync, spawnSync } from 'node:child_process';
execFileSync('git', ['apply', '--whitespace=nowarn', 'tools/lifter3d/next/next.patch'], { stdio: 'inherit' });
process.exit(spawnSync(process.execPath, process.argv.slice(2), { stdio: 'inherit' }).status ?? 1);
