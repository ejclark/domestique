#!/usr/bin/env node
/**
 * How strongly each muscle part is tinted in each lift, for the 3D lifter: written from the technique job's own count, never by
 * hand. node tools/lifter3d/shades.mts <muscle-parts.json> (that file: node tools/strength/muscles.mjs --json).
 */
import { readFileSync, writeFileSync } from 'node:fs';
const { lifts } = JSON.parse(readFileSync(process.argv[2], 'utf8'));
writeFileSync(new URL('../../src/lifter3d/lifts/shades.ts', import.meta.url), `/** Written by tools/lifter3d/shades.mts, from the sourced count of what each lift works. 1 does the work, 0.5 helps, 0.2 braces (tightens, no tint). */\nexport const SHADES = {\n${Object.entries<{ shades: Record<string, number> }>(lifts).map(([id, l]) => `  '${id}': ${JSON.stringify(l.shades)},`).join('\n')}\n};\n`);
