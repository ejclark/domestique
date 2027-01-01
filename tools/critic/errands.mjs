/**
 * The same page, by somebody who doesn't do as planned (walk.mjs --errands): on a phone held upright he tries every switch, opens the page again to see whether they stuck, wants more rest, stops for a
 * while, takes a number back, goes a step back. The questions are the same (questions.mjs); only the places are new. Of 24 faults hidden by somebody else, 22 stood where the tidy walk never goes (Dec 31).
 * No reader is given this walk.
 */

/** In the page: every switch and choice of Plan settings that can be seen, and how each is told apart from the others. */
const ALL = `[...document.querySelectorAll('#settings-panel :is(input:is([type=checkbox],[type=radio]),[role=radio],[role=switch])')].filter((e) => (e.closest('label') ?? e).getClientRects().length && !e.disabled)`;
const CHOICES = `${ALL}.map((e) => [((e.closest('label') ?? e).innerText || e.getAttribute('aria-label') || e.id).split('\\n')[0].trim().slice(0, 40), String(e.checked ?? e.getAttribute('aria-checked') === 'true'), e.matches('[role=radio], [type=radio]')])`;
const press = (i) => `(async () => { ${ALL}[${i}].click(); await rehearsal.run(400); })()`;

const text = (id) => `(document.getElementById('${id}')?.textContent ?? '').replace(/\\s+/g, ' ').trim()`;
const shown = (id) => `Boolean(document.getElementById('${id}')?.getClientRects().length)`;

/** @param {object} w the walk's own tools (walk.mjs) */
export async function MESSY_LIFT(w) {
  const { p, url, pass, take, add, sec, settle, day, count } = w;
  const say = async (line) => { await p.evaluate(`rehearsal.ear.say(${JSON.stringify(line)})`); await pass(2); };
  const tap = async (id) => { if (!await p.evaluate(shown(id))) return false; add({ s: await sec(), who: 'I TAP', what: await p.evaluate(text(id)) }); await p.tap(`#${id}`); return true; };
  const open = async (at) => { await p.go(`${url}strength.html${at}`); await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page'); await settle(); await pass(1); };
  await open('#settings');
  const n = (await p.evaluate(CHOICES)).length;
  if (n < 5) throw new Error(`only ${n} choices in Plan settings (tools/critic/errands.mjs)`);
  for (let i = 0; i < n; i += 1) {
    const before = await p.evaluate(CHOICES), [name, was, one] = before[i];
    if (one && was === 'true') continue; // one of several, and chosen already
    const m = count();
    await p.evaluate(press(i));
    const now = await p.evaluate(CHOICES);
    add({ s: await sec(), who: 'I CHOOSE', what: name, was, is: now[i]?.[1] ?? '', m });
    await pass(6);
    if (i === n - 1) break; // the last one stays as it was put, and so do the rest
    const back = one ? before.findIndex(([, on, o], k) => o && on === 'true' && now[k]?.[1] === 'false') : i; // and back, so that the next one starts where a new lifter does
    if (back >= 0) await p.evaluate(press(back));
    await pass(1);
  }
  const left = await p.evaluate(CHOICES);
  await open('#settings');
  const after = await p.evaluate(CHOICES);
  add({ s: await sec(), who: 'I COME BACK', what: 'the page opened again', lost: left.filter(([name, on], i) => after[i]?.[0] === name && after[i][1] !== on).map(([name]) => name) });

  await open(`?look=${day}`);
  await pass(3);
  for (let i = 0; i < 5; i += 1) { await p.evaluate(`[document.scrollingElement, ...document.querySelectorAll('main, main *')].filter((e) => e.scrollHeight > e.clientHeight + 40 && (e === document.scrollingElement || /auto|scroll/.test(getComputedStyle(e).overflowY))).forEach((e) => e.scrollTo({ top: ${i} * e.clientHeight * 0.8, behavior: 'instant' }))`); add({ s: await sec(), who: 'I LOOK', what: 'further down' }); await pass(2); }
  await p.evaluate(`[document.scrollingElement, ...document.querySelectorAll('main, main *')].forEach((e) => { if (e.scrollTop) e.scrollTop = 0; })`);
  if (!await tap('start')) throw new Error('no Start button (tools/critic/errands.mjs)');
  const screen = () => p.evaluate(`document.getElementById('live').dataset.screen`);
  const until = async (s, what) => { for (let i = 0; i < 40 && await screen() !== s; i += 1) { if (await p.evaluate(`/hurting/i.test(rehearsal.says.at(-1)?.text ?? '')`)) await say('no'); else if (await p.evaluate(`/usually lift/i.test(rehearsal.says.at(-1)?.text ?? '')`)) await say('start light'); else if (s === 'set') await say('ready'); await pass(4, { until: `document.getElementById('live').dataset.screen === '${s}'` }); } if (await screen() !== s) throw new Error(`never came to ${what} (tools/critic/errands.mjs)`); };
  const set = async () => { await until('set', 'a set'); await pass(50); await say('done'); await pass(4); if (await screen() === 'set') await say('done'); await until('rest', 'a rest'); };
  await set();
  await say('yes');
  await pass(3);
  await say('more time');
  await pass(4);
  await say('pause');
  await pass(12);
  await say('carry on');
  await pass(4);
  await say('back');
  await pass(5);
  await set();
  await pass(3);
  await say('I got 9');
  await pass(4);
  await say('end workout');
  await pass(12);
  await say('no');
  await pass(40, { until: `document.getElementById('live').dataset.soon === 'true'` });
  await pass(2);
  await take('the rest is nearly over');
  await until('set', 'the next set');
  await pass(15);
  await say('pause');
  await pass(10);
  await say('carry on');
  await pass(40);
  await say('done');
  await pass(6);
  const asks = `/end the workout here/i.test(rehearsal.says.at(-1)?.text ?? '')`;
  for (let again = 0; again < 3 && await p.evaluate(`${shown('live')} && !(${asks})`); again += 1) { await say('end workout'); await pass(6, { until: asks }); }
  await say('yes');
  await pass(8, { until: shown('summary') });
  await pass(5);
}
