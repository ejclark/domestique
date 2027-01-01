#!/usr/bin/env node
/**
 * A whole workout on the phone's page by voice alone, from Start to saved, once in a quiet room and then as a gym is: words the
 * microphone misses, writes down wrong or writes twice, and music it takes for words. Between the sets the made-up lifter changes a
 * weight, a rep and their mind. What was saved in the quiet room is what must be saved in each of the others. PRETEND: the odds are made up.
 *
 *   node tools/look/ask.mts run tools/rehearse/practice.mts --out "{out}"     (needs a browser)
 *   ... --at "strength.html?lifter=3d-any&man=film": with that man beside the words (what the graphics card would draw is left out; the poses are real)
 *   ... --as quiet,mic,music,both    --seeds 1,2,3    --days 28: how long the lifter has been at it    --root <checkout> | --url <the live site>
 *
 * <who>-walk.txt reads it, result.json has the sets. It fails when a workout didn't end by itself, or was saved with other sets than the quiet one.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mts';
import { PIXEL_6, PAGE_HEIGHT } from '../e2e/devices.mts';
import { seedOf } from '../finish/seed.mts';
import { finishOn } from '../finish/open.mts';
import { lifter } from './lifter.ts';
import { worldSource } from './world.ts';

/** What the lifter says beside "ready", "done" and "two left", by the working set it follows. After each, the workout has to stand where a person would think it does. */
export const PLAN = {
  '1:rest': ['take a rep off'],
  '2:rest': ['five pounds lighter'],
  '3:rest': ['five pounds heavier', 'go back'],
  '4:set': ['pause'],
  '5:set': ['how many more'],
  '6:rest': ["what's next"],
  '7:rest': ['I got eight'],
  '8:rest': ['more time'],
  '9:rest': ['stop'],
  '10:rest': ['how long is left in the workout'],
};
/** How likely each trouble is, a line. */
const ROOMS = {
  quiet: {},
  mic: { lose: 0.12, twist: 0.2, twice: 0.1 },
  music: { music: 0.3 },
  both: { lose: 0.12, twist: 0.2, twice: 0.1, music: 0.3 },
};

/** Page code: the made-up phone's ear in such a room. */
function room(o: {lose?: number, twist?: number, twice?: number, music?: number, seed: number}) {
  const TWIST = { ready: ['reddy', 'red e', "I'm ready"], done: ['dun', 'done done', "I'm done"], 'two left': ['to left', 'too left'], 'take a rep off': ['take a wrap off', 'take a rap off'], 'five pounds lighter': ['5 lb lighter', 'five pound lighter'], 'I got eight': ['I got 8'] };
  const SUNG = ['yeah yeah', 'come on now', "let's go", 'one more time', 'here we go again', 'all night', 'stop', 'ready or not', 'take it back', 'oh no no no', 'turn it up', "I'm not done with you"]; // made up, not from any song
  let n = o.seed * 7919;
  const rnd = () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const { ear } = window.rehearsal, say = ear.say.bind(ear), noise = [];
  const note = (what, text) => noise.push([window.rehearsal.sec(), what, text]);
  ear.say = (text) => {
    const x = rnd();
    if (x < (o.lose ?? 0)) {
      ear.lost.push(text);
      note('the microphone missed', text);
      if (!['ready', 'done'].includes(text)) window.setTimeout(() => ear.say(text), 6000); // nothing happened, so they say it again
      return undefined;
    }
    const heard = x < (o.lose ?? 0) + (o.twist ?? 0) && TWIST[text] ? TWIST[text][Math.floor(rnd() * TWIST[text].length)] : text;
    if (heard !== text) note(`"${text}" was written down as`, heard);
    if (rnd() < (o.twice ?? 0)) { note('written down twice', heard); window.setTimeout(() => say(heard), heard.split(' ').length * 330 + 400); }
    return say(heard);
  };
  const sing = () => {
    window.setTimeout(sing, 15000 + rnd() * 20000);
    if (rnd() < (o.music ?? 0)) { const s = SUNG[Math.floor(rnd() * SUNG.length)]; note('the music', s); say(s); }
  };
  if (o.music) sing();
  window.roomNoise = noise;
}

/** Page code: the graphics card draws nothing here, in no time. */
const NO_DRAWING = `for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'readPixels']) WebGL2RenderingContext.prototype[f] = () => {};`;
const stateOf = async (p) => JSON.parse(await p.evaluate(`import('/src/strength/in3d.js').then((m) => JSON.stringify(m.state()))`));
/** Which man stands there, once he does. */
async function him(p) {
  for (let i = 0; i < 240; i++) { const s = await stateOf(p); if (s.man) return s.man; if (s.why) return `none: ${s.why}`; await new Promise((ok) => setTimeout(ok, 250)); }
  return 'none: a minute gone';
}

const a = process.argv.slice(2), opt = (f, d?) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
const out = resolve(opt('--out', 'practice')), seeds = opt('--seeds', '1,2,3').split(',').map(Number);
mkdirSync(out, { recursive: true });
const SETS = `(async () => { const { records } = await import(new URL('src/saved.js', document.baseURI).href); return (await records('lift').all()).map((r) => ({ id: r.id, name: r.name, log: (r.log ?? r.sets ?? []).filter((x) => x.kind === 'work').map((x) => [x.ex, x.reps, x.weight].join(' ')) })); })()`;

const at = opt('--at', 'strength.html'), solid = /lifter=3d-any/.test(at);
const site = await serve(a.includes('--root') ? resolve(opt('--root')) : undefined), browser = await launch(findChrome(), { solid }), cdp = await Cdp.open(browser.ws);
const base = opt('--url', site.url), t0 = Date.now(), all: Loose = {};
let quiet = null;
try {
  for (const who of opt('--as', 'quiet,mic,music,both').split(',')) for (const seed of who === 'quiet' ? [0] : seeds) {
    const name = who === 'quiet' ? who : `${who}-${seed}`;
    const p = await cdp.page({ ...PIXEL_6, metrics: { ...PIXEL_6.metrics, height: PAGE_HEIGHT, deviceScaleFactor: 1 } });
    await finishOn(p, base, seedOf({ days: Number(opt('--days', 28)) }), { size: 'phone', open: true });
    await p.evaluate(`(async () => { const { K } = await import(new URL('src/saved-keys.js', document.baseURI).href); localStorage.removeItem(K.liftOpen); })()`);
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.addEventListener('beforeunload', (e) => e.stopImmediatePropagation(), true); ${worldSource({})};${solid ? NO_DRAWING : ''}` });
    await p.go(`${base}apps.html`);
    await p.go(`${base}${at}`);
    await p.waitFor(`document.documentElement.dataset.ready === 'strength' && window.rehearsal`, 'the lifting page');
    await p.evaluate('rehearsal.run(1500)');
    if (await p.evaluate(`/off/i.test(document.getElementById('buddy-title')?.textContent ?? '')`)) await p.tap('#buddy-row');
    const before = new Set((await p.evaluate(SETS)).map((r) => r.id));
    await p.evaluate(`(${room})(${JSON.stringify({ ...ROOMS[who], seed })})`);
    const man = solid ? await him(p) : null;
    await p.tap('#start'); // the last touch
    await p.evaluate(`window.practice = (${lifter})(${JSON.stringify({ plan: PLAN, maxMin: 100, again: true, setSec: [4.1, 18] })}).then((r) => { window.practiced = r; }, (e) => { window.practiced = { error: String(e?.stack ?? e) }; }); 0`);
    for (let k = 0; k < (solid ? 3000 : 600) && !(await p.evaluate('Boolean(window.practiced)')); k += 1) await new Promise((r) => setTimeout(r, 250));
    const lived = (await p.evaluate('window.practiced')) ?? { error: 'it never ended' };
    await p.evaluate('rehearsal.run(20000)');
    const saved = (await p.evaluate(SETS)).filter((r) => !before.has(r.id)), noise = await p.evaluate('window.roomNoise'), end = await p.evaluate(`document.getElementById('sum-title')?.innerText ?? ''`);
    const lines = [...(lived.log ?? []), ...noise].sort((x, y) => x[0] - y[0]).map(([s, what, text]) => `${String(Math.floor(s / 60)).padStart(3)}:${String(Math.floor(s % 60)).padStart(2, '0')}  ${what.toUpperCase().padEnd(12)} ${text}`);
    const sets = saved.at(-1)?.log ?? [];
    quiet ??= sets;
    const other = Array.from({ length: Math.max(sets.length, quiet.length) }, (_, i) => (sets[i] === quiet[i] ? null : `set ${i + 1}: ${sets[i] ?? 'none'}, not ${quiet[i] ?? 'one at all'}`)).filter(Boolean);
    all[name] = { man, stayed: solid ? (await stateOf(p)).man : null, over: Boolean(lived.over), timedOut: Boolean(lived.timedOut), error: lived.error ?? null, minutes: Math.round(((lived.log ?? []).at(-1)?.[0] ?? 0) / 60), saved: saved.length, sets, other, errors: p.errors, end };
    writeFileSync(join(out, `${name}-walk.txt`), `${lines.join('\n')}\n`);
    writeFileSync(join(out, `${name}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
    console.log(`${name}${solid ? ` (${man}, at the end ${all[name].stayed})` : ''}: ${all[name].over ? 'ended by itself' : `NOT ENDED ${lived.error ?? ''}`}, ${all[name].minutes} min, ${sets.length} sets saved, ${other.length} unlike the quiet one  (${Math.round((Date.now() - t0) / 1000)} s)${other.length ? `\n   ${other.join('\n   ')}` : ''}`);
    writeFileSync(join(out, 'result.json'), `${JSON.stringify(all, null, 1)}\n`);
    await p.go(`${base}apps.html`);
  }
} finally {
  await browser.stop();
  site.close();
}
process.exit(Object.values(all).some((r) => !r.over || r.other.length || r.saved !== 1) ? 1 : 0);
