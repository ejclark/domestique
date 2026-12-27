#!/usr/bin/env node
/** For a moment only: one check over and over in several browsers at once, as in the full run, where the machine is shared. busy.mjs <browsers> <times> <check> */
import { spawn } from 'node:child_process';

const [n, times, only] = process.argv.slice(2);
await Promise.all(Array.from({ length: Number(n) }, (_, k) => new Promise((ok) => { let s = ''; const c = spawn(process.execPath, ['tools/e2e/again.mjs', '--only', only, '--times', times]); c.stdout.on('data', (d) => { s += d; }); c.on('close', () => { console.log(s.split('\n').filter((l) => /^FAIL|went wrong/.test(l)).map((l) => `${k}: ${l}`).join('\n')); ok(); }); })));
