#!/usr/bin/env node
/** Is "he stands after 20 s" the page or the machine? Before each visit a fixed piece of work is timed, so runs from different machines compare. node tools/look/ask.mjs run tools/rehearse/lifter-speed.mjs --camera --ref <page commit> --from <this branch> [n] */
import { cpus } from 'node:os';
import { visit } from '../lifter3d/phone.mjs';

/** ms for a fixed piece of work, the best of five */
const yard = () => Math.min(...Array.from({ length: 5 }, () => { const t = performance.now(); let x = 1; for (let i = 0; i < 6e7; i++) x = (x * 1103515245 + 12345) & 0x7fffffff; return performance.now() - t + (x === 7 ? 1 : 0); }));
console.log(JSON.stringify({ cpu: cpus()[0].model, cores: cpus().length }));
for (const cpu of [4, 4, 4, 4, 1, 1]) {
  const work = Math.round(yard()), r = await visit({ net: 'slow', day: '', change: true, cpu });
  console.log(JSON.stringify({ cpu, work, page: r.page, there: r.there, afterTap: r.afterTap, longest: r.longest, loadMs: r.loadMs, kb: r.kb, files: r.files, froze: r.froze }));
}
process.exit(0);
