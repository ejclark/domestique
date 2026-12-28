/**
 * A workout read back like a meeting, in a real browser (ADR 0109): the coach's log of a made-up workout is filed as the page opens, read under Past
 * workouts found from the start screen, copied without a word of it, read on a second device, deleted there, and gone from both and from the server.
 * On the way its idea becomes an issue (ADR 0110): a clean line for a made-up GitHub, the words behind it for this person alone.
 */
import { writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { serveHome } from '../home/stand-in.mjs';
import { before } from './home.mjs';
import { findChrome, launch, Cdp } from './run.mjs';

const check = (ok, say) => { if (!ok) throw new Error(say); };
const shot = async (p, name) => { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/${name}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); };
const PANEL = `document.getElementById('past-panel').innerText`;
/** Words nobody may find online. */
const WORDS = /elbow|kettle|button|smaller plates|Nice and slow/;

/** One made-up workout as the phone holds it: its row, the list, and the coach's log. */
function madeUp(at) {
  const set = (ex, name, load, n, weight, reps, t) => ({ kind: 'work', ex, name, load, set: n, of: 2, weight, reps, rir: 2, t });
  const log = [set('db-bench', 'Dumbbell bench press', 'each', 1, 20, 10, at + 45e3), set('db-bench', 'Dumbbell bench press', 'each', 2, 20, 9, at + 200e3), set('row', 'One-arm dumbbell row', 'one', 1, 25, 10, at + 360e3), set('row', 'One-arm dumbbell row', 'one', 2, 25, 7, at + 520e3)];
  const row = { id: at, at, dayId: 'f3a', name: 'Chest and back', coached: true, minutes: 10, setsDone: 4, setsPlanned: 4, reps: 36, upCount: 1, lifts: [], items: [{ ex: 'db-bench', sets: 2 }, { ex: 'row', sets: 2 }], weights: { 'db-bench': { weight: 22.5 }, row: { weight: 25 } }, log, end: at + 520e3 };
  const w = at - 20e3;
  const l = (s, type, d, ...place) => [at + s * 1000 - w, type, d, ...place];
  const talk = { at: w, name: row.name, build: 'made-up', dropped: 0, sets: [], calls: 1, usd: 0, over: true,
    feedback: [{ id: 1, ms: at + 80e3 - w, where: 'after Dumbbell bench press, set 1 of 2', text: 'feedback the start button is hard to hit', lift: 'db-bench', set: null }],
    lines: [l(-12, 'spoke', { kind: 'cue', text: 'Dumbbell bench press first. Say ready.' }), l(-2, 'heard', { text: 'ready', act: 'ready' }), l(0, 'set', { lift: 'Dumbbell bench press' }, 'db-bench', 1), l(20, 'heard', { text: 'the kettle is boiling over', act: 'talk' }, 'db-bench', 1), l(45, 'heard', { text: 'done', act: 'done' }, 'db-bench', 1),
      l(47, 'spoke', { kind: 'reply', text: 'Nice and slow. That is the way.' }, 'db-bench', null), l(80, 'heard', { text: 'feedback the start button is hard to hit', act: 'feedback' }, 'db-bench', null), l(83, 'spoke', { kind: 'reply', text: 'Got it.' }, 'db-bench', null), l(110, 'heard', { text: 'more rest', act: 'more' }, 'db-bench', null),
      l(320, 'set', { lift: 'One-arm dumbbell row' }, 'row', 1), l(500, 'heard', { text: 'my elbow hurts', act: 'pain' }, 'row', 2), l(502, 'spoke', { kind: 'safety', text: 'Stop there. Put it down.' }, 'row', 2), l(540, 'heard', { text: 'could we get smaller plates', act: 'talk' })] };
  return { row, talk };
}

export const pastScenario = {
  name: 'a workout read back on two devices',
  long: true,
  here: true, // its home is a server on this machine
  async run(p, base, device) {
    const { origin } = new URL(base);
    const h = await serveHome(origin);
    const browser = await launch(findChrome());
    const online = () => h.db.prepare("SELECT body FROM rows WHERE kind = 'lift'").all().map((r) => gunzipSync(Buffer.from(r.body)).toString());
    const lifting = async (x, q = '') => { await x.go(`${base}strength.html${q}`); await x.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page'); };
    const signIn = async (x) => {
      await x.go(`${base}devices.html`);
      await x.waitFor(`document.getElementById('google')`, 'Google’s button');
      await x.tap('#google');
      await x.waitFor(`/^Copied online/.test(document.querySelector('.dv-now')?.textContent ?? '')`, 'the page to say copied');
    };
    const wide = async (x, what) => { const over = await x.evaluate('document.documentElement.scrollWidth - innerWidth'); check(over <= 0, `${what} is ${over} px too wide`); };
    try {
      const cdp = await Cdp.open(browser.ws);
      const q = await cdp.page(device);
      for (const x of [p, q]) await x.send('Page.addScriptToEvaluateOnNewDocument', { source: before({ home: h.url, google: 'trial-client', notes: true }, h.card('rider@example.com')) });

      p.doing = 'a workout, filed as the page opens';
      await lifting(p);
      check(await p.evaluate(`document.getElementById('past-row').hidden`), 'nothing done yet, and there is a way to past workouts');
      const { row, talk } = madeUp(Date.now() - 2 * 3600_000);
      await p.evaluate(`(async () => { const { records, phone, K } = await import('./src/saved.js'); const { StrengthStore } = await import('./src/strength/store.js');
        const row = ${JSON.stringify(row)}; const { items, weights, log, end, ...sum } = row; new StrengthStore(phone).addSession(sum, weights, { items, weights, log, end }); phone.setItem(K.buddyLog, ${JSON.stringify(JSON.stringify([talk]))}); })()`);
      await lifting(p, '?done');
      await p.waitFor(`import('./src/saved.js').then(({ records }) => records('lift').get(${row.id})).then((r) => r?.said?.lines.length > 5)`, 'what was said in its row');
      await p.evaluate(`document.getElementById('day-more').offsetParent && document.getElementById('day-more').click()`); // on a laptop the rows wait behind it
      await p.evaluate(`document.getElementById('past-row').scrollIntoView({ block: 'center' })`);
      await shot(p, 'past-way-in');
      await p.tap('#past-row');
      await p.waitFor(`/What was said/i.test(${PANEL})`, 'the newest one, open').catch(async (err) => { throw new Error(`${err.message}: at ${await p.evaluate(`JSON.stringify([location.hash, document.getElementById('past-panel').hidden, ${PANEL}, document.getElementById('past-list').innerHTML.slice(0, 600)])`)}, ${p.errors}`); });
      const mine = await p.evaluate(PANEL);
      for (const w of [/Chest and back/, /20 lb each hand, 10 and 9 reps/, /Heavier next time/i, /22.5 lb each hand/, /Every word, on this device only/, /kettle is boiling/, /my elbow hurts/, /more rest/, /An idea for the app/, /1 idea/]) check(w.test(mine), `past workouts lacks ${w}: ${mine}`);
      check(await p.evaluate(`location.hash === '#past'`), 'it has no address');
      await wide(p, 'past workouts');
      await shot(p, 'past-here');

      p.doing = 'copied, and read on the other device';
      await signIn(p);
      check(online().length === 1 && /"said":/.test(online()[0]), 'the workout isn’t online, or without its transcript');
      check(!WORDS.test(online()[0]), `words went online: ${online()[0].match(WORDS)}`);
      check(!/pain|safety|feedback/.test(online()[0]), 'online it says that something hurt');
      await signIn(q);
      await lifting(q, '#past');
      await q.waitFor(`/You asked for more rest/.test(${PANEL})`, 'the workout on the other device');
      const there = await q.evaluate(PANEL);
      for (const w of [/20 lb each hand, 10 and 9 reps/, /words are on the device you lifted with/, /An idea for the app/]) check(w.test(there), `on the other device: ${there}`);
      check(!WORDS.test(there), 'words came to the other device');
      await wide(q, 'past workouts on the other device');
      await shot(q, 'past-there');

      p.doing = 'its idea made an issue, both halves in view';
      await lifting(p, '?file#past');
      const OFFER = `document.querySelector('.st-papers-offer')`;
      await p.waitFor(`${OFFER}?.querySelector('button')`, 'the button on the idea');
      await p.evaluate(`${OFFER}.querySelector('button').click()`);
      await p.waitFor(`/Everybody can read this/.test(${OFFER}.innerText) && /Only you can read this/.test(${OFFER}.innerText) && !/is writing/.test(${OFFER}.innerText)`, 'both halves');
      const ticks = await p.evaluate(`[...${OFFER}.querySelectorAll('li')].map((l) => [l.innerText, l.querySelector('input').checked])`);
      check(ticks.some(([t, on]) => /start button is hard/.test(t) && on), `the idea’s own words are not ticked: ${JSON.stringify(ticks)}`);
      await p.evaluate(`${OFFER}.scrollIntoView({ block: 'start' })`);
      await wide(p, 'the two halves');
      await p.evaluate(`${OFFER}.querySelector('textarea').value = 'Make the start control larger'`);
      await shot(p, 'idea-two-halves');
      await p.evaluate(`${OFFER}.querySelector('.st-primary').click()`);
      await p.waitFor(`/issue 41/.test(${PANEL})`, 'the link in its place');
      const [issue] = h.github.calls;
      check(h.github.calls.length === 1 && /Make the start control larger/.test(JSON.stringify(issue.body)), 'the issue isn’t the one that was agreed to');
      check(!/hard to hit|kettle|elbow|bench/i.test(JSON.stringify(issue.body)), `everybody reads more than the line: ${JSON.stringify(issue.body)}`);
      await shot(p, 'idea-filed');
      await lifting(q, '?read#past');
      await q.waitFor(`/issue 41/.test(${PANEL})`, 'the link on the other device');
      await q.evaluate(`document.querySelector('.st-papers-talk details').open = true`);
      await q.waitFor(`/start button is hard to hit/.test(${PANEL})`, 'the words behind it, fetched with this person’s own sign-in');
      check(!/elbow/.test(await q.evaluate(PANEL)), 'more came than the idea');
      await shot(q, 'idea-there');
      const [{ ref }] = h.db.prepare('SELECT ref FROM notes').all();
      check((await h.fetch(`${h.url}/note/${ref}`)).status >= 400, 'its words open without a sign-in');

      p.doing = 'deleted on the other device, gone everywhere';
      const DROP = `[...document.querySelectorAll('.st-papers > button')].at(0)`;
      await q.evaluate(`${DROP}.click()`);
      check(/Tap again/.test(await q.evaluate(`${DROP}.textContent`)), 'one tap deletes it');
      await q.evaluate(`${DROP}.click()`);
      await q.waitFor(`/You deleted what was said/.test(${PANEL}) && !/more rest/.test(${PANEL})`, 'it to say so');
      for (let i = 0; i < 100 && !/"off":/.test(online()[0]); i++) await new Promise((r) => setTimeout(r, 200));
      check(/"off":/.test(online()[0]), 'online it is still there');
      await lifting(p, '?later#past');
      await p.waitFor(`/You deleted what was said/.test(${PANEL})`, 'the device lifted with to let go of it');
      check(!WORDS.test(await p.evaluate(`import('./src/saved.js').then(({ records }) => records('lift').get(${row.id})).then((r) => JSON.stringify(r))`)), 'its words are still in the row');
      await lifting(p, '?again#past');
      await p.waitFor(`/You deleted what was said/.test(${PANEL})`, 'it to stay deleted when the page opens again');
      check(/20 lb each hand, 10 and 9 reps/.test(await p.evaluate(PANEL)), 'the notes went with it');
      check(!(await p.evaluate(`import('./src/saved.js').then(({ phone, K }) => phone.getItem(K.buddyLog))`)), 'the report for the chat still has them');
      check(h.db.prepare('SELECT body FROM notes').all().every((n) => !n.body), 'the words behind the issue are still online');
      cdp.ws.close();
      return { online: online()[0].length };
    } finally {
      await browser.stop();
      h.close();
    }
  },
};
