#!/usr/bin/env node
/**
 * What goes to the laptop's own branch: the app as plain JavaScript, every script under the name it has in the browser (ADR 0153). A gym window that is
 * open there was started on an older version: it finds scripts by their .js names, and starts itself over by the .mjs name it began with. TypeScript files
 * under it would empty the page in the middle of a lift. So the laptop also runs on a Node that reads no TypeScript (20 and newer).
 *   node tools/local/for-laptop.mts <a checkout>      in place; then commit it on top of the laptop's branch and push (docs/gym-laptop.md)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { emit } from '../ts/js.mts';

/** @param dir a checkout with nothing of value in it that isn't committed: its .ts files go @returns how many scripts were written */
export function forLaptop(dir: string): number {
  const n = emit(dir);
  const file = join(dir, 'package.json');
  writeFileSync(file, readFileSync(file, 'utf8').replaceAll('.mts', '.mjs').replace('">=22.18"', '">=20"'));
  return n;
}

if (import.meta.main) console.log(`${forLaptop(process.argv[2])} scripts, plain`);
