#!/usr/bin/env node
/** Probe (issue 277), taken out again: the two checks on a sound page and on planted faults, with our lettering on time and late. */
import { spawn } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
const DOOR = 'front door', TOP = 'nothing lies over', TIPS = 'the tips on', LEFT = 'a workout left';
const PLANTS = [
  ['sound', DOOR], ['sound', TOP], ['sound', TIPS], ['sound', LEFT],
  ['the second tip stands 6 px lower', TIPS, 'strength.css', (s) => `${s}\n.st-tips:has(.st-tips-dots > :nth-child(2)[data-on="true"]) { margin-top: 6px !important; }`],
  ['the names in larger type', LEFT, 'strength.css', (s) => `${s}\n#left-menu .st-tile-name b { font-size: 23px !important; }`],
  ['doors 26 px lower', DOOR, 'front.css', (s) => `${s}\n.ap .ap-lead { margin-bottom: 26px; }`],
  ['room for the words cut by 30 px', DOOR, 'front.css', (s) => s.replace('--rest: 616px', '--rest: 586px')],
  ['the tag 40 px to the right', TOP, 'lift-mic.css', (s) => s.replace('max-width: 162px; margin-right: 0;', 'max-width: 202px; margin-right: 0;')],
  ['the strip 30 px to the left', TOP, 'lift-mic.css', (s) => s.replace('.st-lift #live > .st-track { left: 338px; }', '.st-lift #live > .st-track { left: 338px; }\n  .st-lift #live#live > .st-bar:has(> .st-tag:not([hidden])) ~ .st-track { left: 360px; }')],
];
const jobs = PLANTS.flatMap((x) => [0, 1500].map((late) => [...x.slice(0, 2), late, x[2], x[3]]));
const one = ([what, only, late, file, change]) => new Promise((ok) => {
  const site = join(mkdtempSync(join(tmpdir(), 'plant-')), 'site');
  cpSync(root, site, { recursive: true, filter: (f) => !/\/(\.git|node_modules)(\/|$)/.test(f) });
  if (file) { const was = readFileSync(join(site, file), 'utf8'), now = change(was); if (now === was) return ok(console.log(`NOT PLANTED ${what}`)); writeFileSync(join(site, file), now); }
  const p = spawn(process.execPath, [join(root, 'tools/e2e/run.mjs'), '--require', '--only', only, '--root', site, ...(late ? ['--letters-late', `${late}`] : [])]); let out = '';
  p.stdout.on('data', (d) => { out += d; }); p.on('exit', () => ok(console.log(`${what}, letters ${late || 'on time'}: ${out.split('\n').find((l) => /^(pass|FAIL)/.test(l))?.slice(0, 420)}`)));
});
await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await one(jobs.shift()); }));
