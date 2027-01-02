/**
 * Every hold on the ride does what it says (src/kit/hold, ADR 0143): the button is pressed and held for real, and what happened is compared with what the part has written on it.
 * A pair that steps says which way (its name and data-by) and what shows it (aria-controls); one that ends something says how long, and "press it twice" for who can't hold.
 *   node tools/look/ask.mts run tools/e2e/run.mts --only "holds do"        node tools/look/ask.mts run tools/e2e/holds-plants.mts puts lies in: each has to be seen
 */
import { TURNS } from '../../src/kit/hold/repeat.ts';

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

/** In-page: every hold in sight with what it says, and the number it says it changes. */
const EYES = `window.__holds = {
  list: () => [...document.querySelectorAll('[data-hold]')].filter((b) => { const r = b.getBoundingClientRect(); return b.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }).map((b) => b.id),
  of: (id) => { const b = document.getElementById(id), r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, below: r.bottom + 60, above: r.top - 60, hold: b.dataset.hold ?? '', by: Number(b.dataset.by), name: b.getAttribute('aria-label') ?? b.innerText.replace(/\\s+/g, ' '), says: b.getAttribute('aria-description') ?? '', fills: parseFloat(b.style.getPropertyValue('--hold')) }; },
  shows: (id) => { const s = document.getElementById(document.getElementById(id).getAttribute('aria-controls')); const v = (s?.matches('[aria-valuenow]') ? s : s?.querySelector('[aria-valuenow]'))?.getAttribute('aria-valuenow') ?? /-?\\d+(\\.\\d+)?/.exec(s?.textContent ?? '')?.[0]; return v === undefined ? null : Number(v); },
}`;

export const holdsScenario = {
  name: 'the holds do what they say',
  async run(p, base, device) {
    if (device && !device.metrics.mobile) return { skipped: 'fingers only' };
    const bad = [], no = (ok, why) => { if (!ok) bad.push(why); };
    const touch = (type, ...at) => p.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(({ x, y }) => ({ x, y, id: 0 })) });
    /** Down and off in one go: with a wait between the two, a machine that stood still left the finger there as long as a real hold (issue 209; again on Jan 1). */
    const slid = (at, y: number) => Promise.all([touch('touchStart', at), touch('touchMove', { x: at.x, y })]);
    const tap = ({ x, y }, ms = 60) => p.send('Input.synthesizeTapGesture', { x, y, duration: ms, tapCount: 1, gestureSourceType: 'touch' });
    const of = (id) => p.evaluate(`window.__holds.of('${id}')`), shows = (id) => p.evaluate(`window.__holds.shows('${id}')`), list = () => p.evaluate('window.__holds.list()');
    const riding = () => p.evaluate(`document.body.dataset.riding === 'true'`);
    /** A steady ride: a workout moves its target by itself, and on a full machine a new step came while a button was held (82 became 88 under "easier"). */
    const ride = async () => { await p.evaluate(`document.getElementById('demo').click()`); await p.waitFor(`document.body.dataset.riding === 'true'`, 'the practice ride'); };
    await p.go(`${base}ride.html`);
    await p.waitFor(`document.readyState === 'complete' && Boolean(document.getElementById('demo'))`, 'the page');
    await p.evaluate(EYES); await ride();

    /** The button has heard that the finger is gone, and what it changed is drawn: a busy page hears late. One that never hears it is left to what follows. */
    const gone = async (id) => { for (let i = 0; i < 30 && await p.evaluate(`document.getElementById('${id}').dataset.holding === 'true'`); i += 1) await wait(50); await wait(200); };
    /** One of a pair: a tap, a hold, a hold that slides off. Only what a slow machine can't change is asked: which way, that it ran on, that it stopped. */
    const steps = async (id) => {
      const s = await of(id), was = await shows(id), side = s.by < 0 ? 0 : 1, turned = (n) => Math.sign(n) === s.by;
      p.doing = `"${s.name}"`;
      no(Math.abs(s.by) === 1 && Object.values(TURNS).some((w) => s.name.toLowerCase().includes(w[side])) && !Object.values(TURNS).some((w) => s.name.toLowerCase().includes(w[1 - side])), `"${s.name}" (${id}) says ${s.by < 0 ? 'less' : 'more'} in data-by, and its name doesn't`);
      if (was === null) return no(false, `"${s.name}" (${id}) says it changes something that shows no number`);
      await tap(s); await gone(id);
      const one = await shows(id); no(turned(one - was), `"${s.name}" (${id}), tapped: ${was} became ${one}`);
      await touch('touchStart', s); await wait(1000); await touch('touchEnd'); await gone(id);
      const ran = await shows(id); no(turned(ran - one) && Math.abs(ran - one) >= 3 * Math.abs(one - was), `"${s.name}" (${id}), held for a second: ${one} became ${ran}`);
      await wait(700); const after = await shows(id); no(after === ran, `"${s.name}" (${id}) runs on after the finger lifted: ${ran} became ${after}`);
      await slid(s, s.above > 0 ? s.above : s.below); await gone(id);
      const off = await shows(id); await wait(900); const still = await shows(id); await touch('touchEnd');
      no(off === still, `"${s.name}" (${id}) runs on after the finger slid off: ${off} became ${still}`);
    };
    const found = [];
    const pairs = async () => { const ids = (await list()).filter(Boolean); const all = await Promise.all(ids.map(async (id) => ({ id, ...(await of(id)) }))); for (const { id } of all.filter((x) => x.hold === 'repeat' && !found.includes(x.id)).sort((a, b) => b.by - a.by)) { found.push(id); await steps(id); } }; // more before less: a band may stand at its narrowest
    const open = `document.body.dataset.effort === 'open'`; // it shows itself as a ride starts, and tucks away; a tap keeps it up
    const effort = async () => { if (!(await p.evaluate(open))) await p.evaluate(`(document.querySelector('#cluster-view .ov-pm') ?? document.getElementById('effort-tap')).dispatchEvent(new MouseEvent('click', { bubbles: true }))`); await p.waitFor(open, 'the step\'s target'); await wait(350); };
    await effort(); await pairs();
    await effort(); await p.evaluate(`document.getElementById('effort-open').click()`); await p.waitFor(`document.getElementById('adjust').open`, 'Adjust'); await wait(400);
    await p.evaluate(`document.getElementById('adj-narrow').scrollIntoView({ block: 'center' })`); await wait(200); await pairs();
    await p.evaluate(`document.getElementById('sheet-up').scrollIntoView({ block: 'center' })`); await wait(200); await pairs();
    await p.evaluate(`document.getElementById('adjust-done').click()`); await wait(400);

    /** The one that ends something, on a paused ride. */
    const paused = async () => { await p.evaluate(`document.getElementById('pause').click()`); await p.waitFor(`document.body.dataset.paused === 'true'`, 'the pause'); await wait(500); const [id] = (await Promise.all((await list()).map(async (x) => [x, (await of(x)).hold]))).find(([, h]) => h === 'end') ?? []; if (!id) throw new Error('nothing on a paused ride says that it ends it'); found.push(id); return id; };
    const id = await paused(), end = await of(id), sec = Number(/Hold (\d+) seconds?/.exec(end.name)?.[1]);
    p.doing = `"${end.name}"`;
    no(sec > 0, `"${end.name}" (${id}) is held, and doesn't say for how long`); no(/^Ends .+ twice\.$/.test(end.says), `"${end.name}" (${id}) doesn't say what it ends, and how without holding`);
    no(Math.round(end.fills / 1000) === sec, `"${end.name}" (${id}) fills in ${end.fills} ms`);
    await tap(end); await wait(300); no(await riding(), `"${end.name}" (${id}) ended it at a tap`);
    if (await riding()) {
      await slid(end, end.above); await wait(1000 * sec + 500); await touch('touchEnd'); no(await riding(), `"${end.name}" (${id}) ended it after the finger slid off`);
    }
    if (await riding()) { await touch('touchStart', end); await wait(1000 * sec + 400); await touch('touchEnd'); await wait(200); no(!(await riding()), `"${end.name}" (${id}), held as long as it says, ends nothing`); }
    if (await riding()) await p.evaluate(`document.getElementById('pause').click()`); else { no((await of(id)).hold === '', `"${end.name}" (${id}) still says that it ends something, with nothing to end`); await wait(1100); await ride(); await wait(500); }
    await p.evaluate(`document.getElementById('${await paused()}').click()`); await wait(200); no(await riding(), `"${end.name}" (${id}) ends it at one press of a screen reader`);
    if (await riding()) { await p.evaluate(`document.getElementById('${id}').click()`); await wait(300); no(!(await riding()), `"${end.name}" (${id}) says "press it twice", and a second press ends nothing`); }
    if (new Set(found).size < 7) bad.push(`only ${[...new Set(found)].join(', ')} were held: is one gone, or no longer from src/kit/hold?`);
    if (bad.length) throw Object.assign(new Error(bad.join('\n')), { found: bad });
    return { held: [...new Set(found)] };
  },
};
