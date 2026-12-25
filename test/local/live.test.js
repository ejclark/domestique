/** A live scene: the app's own screen, running at one moment, changed while it runs (docs/picks/README.md, "A live scene"). */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { test } from 'node:test';
import { asCode, livePage, modulesOf, moduleText, momentOf } from '../../tools/local/live.mjs';
import { broken } from '../../tools/local/settled.mjs';
import { Cdp, findChrome, launch } from '../../tools/e2e/run.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;

test('a moment is said in words: the screen, the lift, how far in', () => {
  const { screen, lift, left } = momentOf('rest, goblet squat, 0:58');
  assert.deepEqual([screen, lift, left], ['rest', 'goblet squat', 58]);
  assert.deepEqual([momentOf('set, bench press, set 2, 5').set, momentOf('set, bench press, set 2, 5').rep], [2, 5]);
  assert.deepEqual(momentOf('gym, goblet squat, 3'), { screen: 'gym', lift: 'goblet squat', sec: 3 });
  assert.deepEqual(momentOf('plates, 25, 52.5'), { screen: 'plates', from: 25, to: 52.5 });
  assert.throws(() => momentOf('the bit with the squat'), /--at is/);
  assert.throws(() => momentOf('set, goblet squat, 0:58'), /a set takes a rep/);
});

test('a number the app names in capitals can be turned from outside, and only that', () => {
  const m = moduleText('src/strength/x.js', "import { a } from './y.js';\nexport const STEP_SEC = 1.5;\nconst W = 2, H = 3;\n// const OLD = 4;\nexport const get = () => STEP_SEC;");
  assert.deepEqual(m.uses, ['src/strength/y.js']);
  assert.match(m.text, /from 'app\/src\/strength\/y\.js'/);
  assert.match(m.text, /export let STEP_SEC = 1\.5;/);
  assert.match(m.text, /'x\.STEP_SEC'/);
  assert.match(m.text, /const W = 2, H = 3;/);
  assert.doesNotMatch(m.text, /'x\.OLD'/);
});

test('every module the screen takes is in the file, and the file asks nothing of any other place', async () => {
  const all = modulesOf(ROOT, 'src/strength/main.js');
  const asked = Object.values(all).flatMap((t) => [...t.matchAll(/from 'app\/([^']+)'/g)].map((m) => m[1]));
  assert.deepEqual(asked.filter((p) => !(p in all)), []);
  const page = await livePage({ root: ROOT, at: momentOf('rest, goblet squat, 0:58') });
  if (!existsSync(join(ROOT, 'src/lifter3d/swing.js'))) await assert.rejects(livePage({ root: ROOT, at: momentOf('gym, goblet squat') }), /has no 3D lifter/);
  else assert.doesNotMatch(await livePage({ root: ROOT, at: momentOf('gym, goblet squat') }), /<(link|script|img)[^>]+(href|src)=/i);
  assert.doesNotMatch(page, /<(link|script|img)[^>]+(href|src)=/i, 'nothing is loaded by address');
});

test('the settled rules say what is wrong in words, and nothing about a screen that keeps them', () => {
  const good = { screen: 'rest', base: 0.04, figure: 12, beside: 8, lines: ['Weight stays on your chest'], buttons: [], faint: [], covered: [], cut: 0 };
  assert.deepEqual(broken(good), []);
  assert.match(broken({ ...good, screen: 'set', lines: ['Feet about shoulder width', 'Weight stays on your chest'] })[0], /^2 lines of text/);
  assert.match(broken({ ...good, beside: 20 })[0], /the lifter takes 12%/);
  assert.match(broken({ ...good, covered: ['13'] })[0], /in front of words: 13/);
  assert.match(broken({ ...good, cut: 24 })[0], /cut off at an edge/);
  assert.match(broken({ ...good, faint: [['#clock', 1.1]] })[0], /too faint .* #clock/);
  assert.match(broken({ ...good, left: 11, steps: 1 })[0], /^1 of the 3 short steps show under NEXT/);
  assert.deepEqual([{ steps: 3 }, { steps: null }, { screen: 'set', steps: 0 }, { left: 10, steps: 0 }].flatMap((o) => broken({ ...good, left: 58, ...o })), []);
  assert.match(broken({ ...good, base: 0.9 })[0], /light base/);
  assert.match(broken({ ...good, buttons: ['Skip'] })[0], /1 buttons? while the microphone works/);
});

test('the tweak list turns into what to change in the app, each with its file', () => {
  const said = asCode({ clock: { size: 0.7 }, line: { text: 'Chest tall' }, step: 3, colors: { green: '#ff7a00' }, pace: 0.8 }, ROOT);
  assert.match(said, /#clock \{ size: 0\.7 \}/);
  assert.match(said, /the words of #steps: "Chest tall"/);
  assert.match(said, /LOOK_SEC = 3;/);
  assert.match(said, /theme\.css: --mark-lime: #ff7a00;/);
  assert.match(said, /0\.8 times the speed/);
  assert.match(asCode({ camera: { round: 60 }, hold: 3 }, ROOT), /camera: \{"round":60\} {2}src\/lifter3d\/spots\.js[\s\S]*PACE\.hold/);
});

/** The big screen, for a test: one closed frame, and what it answers. */
const outside = (page) => `<!doctype html><body style="margin:0;background:#000"><script>
window.told = [];
addEventListener('message', (e) => { if (e.data?.tv === 'mock') told.push(e.data.state); });
const f = document.createElement('iframe'); f.sandbox = 'allow-scripts'; f.style = 'border:0;width:100vw;height:100vh'; f.srcdoc = ${JSON.stringify(page).replace(/</g, '\\u003c')}; document.body.append(f);
window.say = async (o) => { const n = told.length; f.contentWindow.postMessage({ tv: 'do', do: o }, '*'); while (told.length === n) await new Promise((r) => setTimeout(r, 20)); return told.at(-1); };
</script>`;

test('running in a closed frame: a change shows at once, one step back restores it, and one that breaks a settled rule never shows', { skip: findChrome() ? false : 'no Chrome on this machine' }, async () => {
  const faint = { next: { color: '#0a1020' } }; // worn from the start, so there is a broken rule to find whatever the app looks like that day
  const page = outside(await livePage({ root: ROOT, at: momentOf('rest, goblet squat, 0:50'), tweaks: faint }));
  const server = createServer((_, res) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(page); });
  await new Promise((ok) => { server.listen(0, '127.0.0.1', ok); });
  const browser = await launch(findChrome());
  try {
    const p = await (await Cdp.open(browser.ws)).page(null);
    await p.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: "for (const k of ['AudioContext', 'webkitAudioContext']) window[k] = class { constructor() { parent.postMessage({ sound: k }, '*'); } }; HTMLMediaElement.prototype.play = () => { parent.postMessage({ sound: 'play' }, '*'); return Promise.resolve(); }; addEventListener('message', (e) => { if (e.data?.sound) (window.heard ??= []).push(e.data.sound); });" });
    await p.go(`http://127.0.0.1:${server.address().port}/`);
    await p.waitFor('window.told?.some((s) => s.ready || s.failed)', 'the moment');
    const first = await p.evaluate('told.find((s) => s.ready || s.failed)');
    assert.equal(first.failed, undefined);
    assert.equal(first.screen, 'rest');
    const say = (o) => p.evaluate(`say(${JSON.stringify(o)})`);
    const smaller = await say({ tweak: { clock: { size: 0.8 } } });
    assert.deepEqual(smaller.tweaks, { ...faint, clock: { size: 0.8 } });
    const dim = await say({ tweak: { clock: { color: '#0a1020' } } });
    assert.match(dim.refused[0], /too faint/);
    assert.deepEqual(dim.tweaks, smaller.tweaks, 'what was there stays');
    assert.match((await say({ tweak: { nosuchthing: { size: 2 } } })).refused[0], /nothing here is called nosuchthing/);
    const worded = await say({ tweak: { name: { text: 'Squat' } } });
    assert.equal(worded.version, 2);
    assert.deepEqual((await say({ flip: true })).tweaks, smaller.tweaks);
    assert.deepEqual((await say({ flip: true })).tweaks, worded.tweaks);
    assert.equal((await say({ undo: true })).version, 1);
    assert.equal((await say({ left: 30 })).left, 30, 'on to where the scene before it was');
    assert.match(first.rules.join(), /too faint/, 'asked once the screen shows, not while it is still dark');
    assert.equal((await say({ tweak: { headband: false } })).refused, undefined);
    assert.match((await say({ tweak: { lines: 'sideways' } })).refused[0], /nothing here is called lines/);
    assert.equal(await p.evaluate('window.heard ?? null'), null, 'not a sound from it');
  } finally { await browser.stop(); server.close(); server.closeAllConnections(); }
});

test('a picture that does not belong is told from the one that settles, and an empty one from a dark one', async () => {
  const { blank, strangers } = await import('../../tools/local/live-check.mjs');
  const him = Array.from({ length: 100 }, (_, i) => (i > 40 && i < 60 ? 200 : 10));
  const bench = him.map((v, i) => (i > 70 && i < 80 ? 160 : v));
  assert.deepEqual(strangers([{ at: 1, grey: him }, { at: 2, grey: bench }, { at: 3, grey: him.map((v) => v + 4) }, { at: 4, grey: him }]), [2]);
  assert.deepEqual([blank(him), blank(him.map(() => 10))], [false, true]);
});
