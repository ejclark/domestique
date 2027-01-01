#!/usr/bin/env node
/**
 * Deploy shots, the ears: ride simulated riders through one checkout's
 * coach (tools/replay) and print every spoken line as JSON, so a deploy's
 * before and after can be compared line by line (plan.mts voiceDiff).
 *
 *   node tools/deploy-shots/voice.mts --root <checkout> [--rides vo2/power/steady,...]
 *
 * This checkout's replay harness is copied into <checkout>/tools/replay-ds/
 * (same depth, so its ../../src imports load that checkout's coach), so old
 * and new are ridden the same way. If the old coach can't run the new
 * harness, the checkout's own tools/replay is used instead. Prints
 * {harness, rides: [{ride, lines: [{t, text}]}]}.
 */
import { cpSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { onDisk } from '../ts/js.mjs';

const TOOLS_ROOT = fileURLToPath(new URL('../..', import.meta.url));

/** The rides: two plans, both coaching modes, riders that settle, go hot, fade and ignore. */
export const RIDES = [
  ...['steady', 'eager', 'fader', 'ignorer'].flatMap((p) => ['power', 'hr'].map((m) => `vo2/${m}/${p}`)),
  'threshold/power/eager',
  ...['steady', 'eager', 'fader', 'lagger', 'stopper', 'noisy', 'ignorer'].map((p) => `steady/power/${p}`),
];

/**
 * Ride each ride through a replay module and keep the spoken lines.
 * @param rides "plan/mode/persona"
 */
export function rideAll(mod                    , rides          ) {
  return rides.map((ride) => {
    const [plan, mode, persona] = ride.split('/');
    const r = mod.replay({ plan, mode, persona, seed: 7 });
    return { ride, lines: r.lines.filter((l) => l.spoken).map((l) => ({ t: l.t, text: l.text })) };
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
  const root = opt('--root');
  const rides = opt('--rides')?.split(',') ?? RIDES;
  const dest = join(root, 'tools', 'replay-ds');
  cpSync(join(TOOLS_ROOT, 'tools', 'replay'), dest, { recursive: true });
  let out;
  try {
    out = { harness: 'current', rides: rideAll(await import(pathToFileURL(join(dest, 'replay.mjs')).href), rides) };
  } catch (err) {
    const own = onDisk(join(root, 'tools', 'replay', 'replay.mjs')); // a version from before the move has it as .mjs
    if (!own) throw err;
    out = { harness: `own (current failed: ${String(err.message).slice(0, 120)})`, rides: rideAll(await import(pathToFileURL(own).href), rides) };
  }
  process.stdout.write(JSON.stringify(out));
}
