#!/usr/bin/env node
/**
 * One version of the lifter beside another, drawn the way a graphics card draws him: the card's own shader bends the skin (quality "laptop"
 * in stage.js), where our films and still pictures bend it in the page. For a change to his body or skin. It opens a browser, so in a cloud
 * job GitHub runs it (docs/look.md):
 *   node tools/look/ask.mjs run tools/lifter3d/card-pair.mjs "{out}" <sha before> [lift,lift]
 * Writes <lift>-<old|new>-<0..3>.png: the start of a rep, on the way, the far end, on the way back.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '../e2e/run.mjs';
import { open } from './film.mjs';

const SIZE = 420;
const repo = fileURLToPath(new URL('../..', import.meta.url));
const [out, before, which = 'bodyweight-squat,db-bench,row,incline-press,curl'] = process.argv.slice(2);
if (!/^[0-9a-f]{40}$/.test(before ?? '')) throw new Error('which version before? its whole sha');

const old = mkdtempSync(join(tmpdir(), 'domestique-before-'));
try {
  try {
    execFileSync('git', ['-C', repo, 'cat-file', '-e', `${before}^{commit}`], { stdio: 'ignore' });
  } catch { // GitHub's own machines hold only the newest version
    execFileSync('git', ['-C', repo, 'fetch', '-q', '--depth', '1', 'origin', before], { stdio: 'ignore' });
  }
  execFileSync('tar', ['-x', '-C', old], { input: execFileSync('git', ['-C', repo, 'archive', '--format=tar', before], { maxBuffer: 1 << 28 }) });
  await Promise.all([['old', old], ['new', repo]].map(async ([name, root]) => {
    const site = await serve(root);
    try {
      for (const lift of which.split(',')) {
        const tab = await open(`${site.url}tools/lifter3d/swing.html?lift=${lift}&words=0&bells=fixed&lb=20&quality=laptop`, SIZE, SIZE);
        try {
          for (const [k, at] of ['0', 'lift.when.far / 2', 'lift.when.far', '(lift.when.far + lift.rep) / 2'].entries()) {
            const url = await tab.run(`(plain(${at}, [0.04, 0.04, 0.05, 0.05]), document.querySelector('#c').toDataURL('image/png'))`);
            writeFileSync(join(out, `${lift}-${name}-${k}.png`), Buffer.from(url.split(',')[1], 'base64'));
          }
        } finally { await tab.close(); }
      }
    } finally { site.close(); }
  }));
} finally { rmSync(old, { recursive: true, force: true }); }
