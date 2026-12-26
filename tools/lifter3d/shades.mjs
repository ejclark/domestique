#!/usr/bin/env node
/**
 * How strongly each muscle part is tinted in each lift, for the 3D lifter: written from the technique job's own count, never by
 * hand. node tools/lifter3d/shades.mjs <muscle-parts.json> (that file: node tools/strength/muscles.mjs --json). What that count has wrong is put right in shade-fixes.mjs.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fixed } from './shade-fixes.mjs';
const lifts = fixed(JSON.parse(readFileSync(process.argv[2], 'utf8')).lifts);
writeFileSync(new URL('../../src/lifter3d/lifts/shades.js', import.meta.url), `/** Written by tools/lifter3d/shades.mjs, from the sourced count of what each lift works. 1 does the work, 0.5 helps, 0.2 braces (tightens, no tint). Wrong here? Put it right in tools/lifter3d/shade-fixes.mjs. */\nexport const SHADES = {\n${Object.entries(lifts).map(([id, l]) => `  '${id}': ${JSON.stringify(l.shades)},`).join('\n')}\n};\n`);
