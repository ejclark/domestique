#!/usr/bin/env node
/** The lifting page before and after the parts gauge came behind him, on one machine, in turns. node tools/look/ask.mjs run tools/rehearse/light-start.mjs --camera --ref <commit> --from <this branch> */
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join } from 'node:path';
import { visit } from '../lifter3d/phone.mjs';

const after = process.cwd(), before = mkdtempSync(join(tmpdir(), 'before-'));
cpSync(after, before, { recursive: true, filter: (f) => !/\/(\.git|node_modules|metrics|test)(\/|$)/.test(f) });
const main = join(before, 'src/strength/main.js'), src = readFileSync(main, 'utf8');
writeFileSync(main, src.replace("import { SetGauge } from './set-gauge.js';", "import '../part-adapt.js';\nimport '../part-picks.js';\nimport { SetGauge } from './set-gauge.js';\nimport '../part-catalog.js';"));
console.log(JSON.stringify({ cpu: cpus()[0].model, changed: readFileSync(main, 'utf8') !== src }));
const got = { before: [], after: [] };
await visit({ net: 'slow', day: '', change: true, root: after }); // the first is the machine warming up
for (let i = 0; i < 10; i++) {
  const which = i % 4 === 0 || i % 4 === 3 ? 'before' : 'after', r = await visit({ net: 'slow', day: '', change: true, root: which === 'before' ? before : after });
  got[which].push(r.there); console.log(JSON.stringify({ which, page: r.page, there: r.there, afterTap: r.afterTap, longest: r.longest, kb: r.kb, files: r.files }));
}
console.log(JSON.stringify(got));
process.exit(0);
