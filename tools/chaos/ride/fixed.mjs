#!/usr/bin/env node
/**
 * The small fixed set (ADR 0098): a handful of short rides, each made of the trouble that once broke the page, ridden at every
 * push where there is a Chrome (test/acceptance/chaos-ride.test.ts). And the proof that they catch: each of PLANTS puts a bug
 * we already fixed back into a copy, and its ride has to raise the rule it broke.
 *
 *   node tools/chaos/ride/fixed.mts            the set: silent and 0 when every ride holds
 *   node tools/chaos/ride/fixed.mts --plants   the proof: 1 when an old bug gets through
 */
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stable } from './run.mjs';
import { said } from './seed.mjs';

const ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const ride = (name, o) => ({ name, seed: 1, mode: 'power', plan: 'threshold', sec: 150, says: [], ...o, trouble: (o.trouble ?? []).map((t, id) => ({ id, of: null, ...t })) });
const ASK = { text: 'should I ease off a little now', want: 'ANSWER' };
const POWER = { text: "how's my power", want: 'watts' };

export const FIXED = [
  ride('nothing goes wrong', { says: [{ at: 70, ...POWER }] }),
  ride('he asks just before the coach has a cue of its own', { sec: 110, says: [{ at: 35, ...ASK }] }),
  ride('the strap goes quiet but stays linked', { mode: 'hr', sec: 110, trouble: [{ at: 30, kind: 'quiet', of: 'hr', sec: 40 }] }),
  ride('the page is closed and comes back mid-interval', { trouble: [{ at: 80, kind: 'reload', of: 'closed', sec: 10 }] }),
  ride('the phone runs out of room for a while', { trouble: [{ at: 30, kind: 'full', of: 'small', sec: 70 }] }),
  ride('the pedals send impossible numbers', { sec: 90, trouble: [{ at: 30, kind: 'spikes', of: 'power', sec: 12 }] }),
  ride('the voice never starts, and he asks something', { trouble: [{ at: 60, kind: 'voice', of: 'drops', sec: 60 }], says: [{ at: 68, ...POWER }] }),
  ride('the phone is out of room when he saves', { sec: 90, trouble: [{ at: 30, kind: 'full', of: 'small', sec: 900 }] }),
  ride('no room anywhere when he saves', { sec: 90, trouble: [{ at: 30, kind: 'full', of: 'all', sec: 900 }] }),
  ride('he pauses for a while and goes on', { sec: 100, trouble: [{ at: 30, kind: 'pause', of: 'tap', sec: 30 }] }),
  ride('his power is gone as the interval starts', { sec: 80, trouble: [{ at: 38, kind: 'quiet', of: 'power', sec: 30 }] }),
  ride('he pauses, and the pedals stay on their last number', { mode: 'hr', sec: 100, trouble: [{ at: 25, kind: 'frozen', of: 'power', sec: 60 }, { at: 30, kind: 'pause', of: 'tap', sec: 50 }] }),
  ride('the page is closed in a pause and comes back', { trouble: [{ at: 80, kind: 'reload', of: 'paused', sec: 20 }] }),
  ride('the page is closed after Finish, before Save', { sec: 165, trouble: [{ at: 165, kind: 'endload', of: 'unsaved', sec: 20 }] }),
  ride('the page is gone the moment he taps Save', { sec: 165, trouble: [{ at: 165, kind: 'endload', of: 'saving', sec: 20 }] }),
  ride('the page is closed in the pause before Finish', { sec: 165, trouble: [{ at: 165, kind: 'endload', of: 'paused', sec: 20 }] }),
];

/** Old bugs, put back: where, what the fix reads, what it was, and the rule that has to go off on which ride. */
export const PLANTS = [
  { bug: 'a quiet strap leaves its last number up', file: 'src/app.js', fix: /if \(sensors\.watch\.lost\('hr', now\)\) live\.hr = null;/, was: '', ride: 2, rule: 'old-number' },
  { bug: 'a strap that is back is never shown again', file: 'src/app.js', fix: /if \(sensors\.watch\.lost\('hr', now\)\) live\.hr = null;/, was: "if (globalThis.gone ||= sensors.watch.lost('hr', now)) live.hr = null;", ride: 2, rule: 'not-back' },
  { bug: 'an answer the coach talks over is gone (Dec 24)', file: 'src/talk-session.js', fix: /this\.guard\(line\);/, was: '', ride: 1, rule: 'unheard-claude' },
  { bug: 'Resume starts the workout over (Dec 22)', file: 'src/app.js', fix: /place: workout\.coach \? placeOf\(workout\) : log\.data\.place \?\? null, /, was: '', ride: 3, rule: 'step-wrong' },
  { bug: 'a ride that is not written down, and no word of it (Dec 24)', file: 'src/app.js', fix: /health\.set\('room', [^;]*;/, was: ';', ride: 4, rule: 'unsaved' },
  { bug: 'an answer the voice never got out is gone (Dec 24)', file: 'src/talk-ui.js', fix: /talk\.voiceless\(e\.text\)/, was: 'void 0', ride: 6, rule: 'unheard' },
  { bug: 'an impossible reading is shown as his (Dec 24)', file: 'src/sensor-ui.js', fix: /if \(impossible\(kind, d\)\)/, was: 'if (false)', ride: 5, rule: 'absurd' },
  { bug: 'Save does nothing on a full phone (Dec 24)', file: 'src/ride-log.js', fix: /return false; \/\/ no room, even for a word more/, was: "throw new DOMException('full', 'QuotaExceededError');", ride: 7, rule: 'lost-ride' },
  { bug: 'the ride clock runs on through a pause (Dec 23)', file: 'src/app.js', fix: /barClock\(s\.snap\)/, was: 'clock(s.snap.elapsedMs)', ride: 9, rule: 'clock-wrong' },
  { bug: 'the coach asks for watts while the power is gone (Dec 26)', file: 'src/app.js', fix: /lost: \(step\) => \(sensors[^\n]*/, was: 'lost: () => null,', ride: 10, rule: 'target-wrong' },
  { bug: 'stuck pedals end a pause and give him the time as ridden (Dec 26)', file: 'src/auto-resume.js', fix: /if \(!this\.stopped && Number\.isFinite[^\n]*/, was: '', ride: 11, rule: 'clock-wrong' },
  { bug: 'a ride saved after the page was closed loses its workout (Dec 26)', file: 'src/ride-keep.js', fix: /const ran = workoutOf\(data, ftp\);/, was: 'const ran = null;', ride: 13, rule: 'wrong-record' },
];

/** Every fixed ride, twice at most: a real break shows again. @returns what broke */
export async function hold({ root = ROOT, jobs = 3 }                                = {})                    {
  const pool = await stable({ root, jobs });
  const bad = [];
  try {
    await Promise.all(FIXED.map(async (f) => {
      let r = await pool.play(f);
      if (r.broke || r.found.length) r = await pool.play(f);
      if (r.broke) bad.push(`${f.name}: ${r.broke}`);
      for (const x of r.found) bad.push(`${f.name} (${said(f)}): ${x.rule} at ${x.sec} s, ${x.why}`);
    }));
  } finally {
    await pool.stop();
  }
  return bad;
}

/** Put each old bug back in a copy and ride its ride. */
export async function prove({ root = ROOT }                 = {})                                                         {
  return Promise.all(PLANTS.map(async (p) => {
    const copy = mkdtempSync(join(tmpdir(), 'chaos-plant-'));
    cpSync(root, copy, { recursive: true, filter: (f) => !/[\\/](\.git|node_modules|test|docs|metrics|\.claude|tools)([\\/]|$)/.test(f.slice(root.length)) });
    const at = join(copy, p.file);
    const text = readFileSync(at, 'utf8');
    if (!p.fix.test(text)) return { bug: p.bug, caught: false, why: `${p.file} no longer reads ${p.fix}: point the plant at the fix as it is now` };
    writeFileSync(at, text.replace(p.fix, p.was));
    const pool = await stable({ root: copy, jobs: 1 });
    try {
      const r = await pool.play(FIXED[p.ride]);
      const hit = r.found.find((f) => f.rule === p.rule);
      return { bug: p.bug, caught: Boolean(hit), why: hit?.why ?? r.broke ?? `raised ${r.found.map((f) => f.rule).join() || 'nothing'}, not ${p.rule}` };
    } finally {
      await pool.stop();
      rmSync(copy, { recursive: true, force: true });
    }
  }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--plants')) {
    const rows = await prove();
    for (const r of rows) console.log(`${r.caught ? 'caught' : 'MISSED'}: ${r.bug}. ${r.why}`);
    if (rows.some((r) => !r.caught)) process.exitCode = 1;
  } else {
    const bad = await hold();
    for (const b of bad) console.log(b);
    if (bad.length) process.exitCode = 1;
  }
}
