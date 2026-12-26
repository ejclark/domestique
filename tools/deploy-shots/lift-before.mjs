#!/usr/bin/env node
/** Take this checkout's workout pictures and keep none: exit 1 with the ones that can't be taken. The gate's (tools/e2e/release-shots.mjs). */
import { fileURLToPath } from 'node:url';
import { findChrome } from '../e2e/run.mjs';
import { LIFT_SCREENS } from './lift.mjs';
import { shootCheckouts } from './shots.mjs';

const { after } = await shootCheckouts({ roots: { after: fileURLToPath(new URL('../..', import.meta.url)) }, screens: LIFT_SCREENS, themes: ['night'], chrome: findChrome() });
const missing = LIFT_SCREENS.filter((s) => !after[`${s}|night`]?.png);
if (missing.length) {
  console.error(`not taken: ${missing.join(', ')}: ${after[`${missing[0]}|night`]?.error ?? 'the walk never came by it'}`);
  process.exit(1);
}
console.log(JSON.stringify({ pictures: LIFT_SCREENS.length }));
process.exit(0);
