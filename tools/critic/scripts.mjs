/**
 * What the made-up lifter does on a walk (walk.mjs); the rider is in ride-walk.mjs. Ordinary people: they look before they start, open the help
 * once, ask one question, forget to say they are done once, and go off to do something in a rest.
 */
const text = (id) => `(document.getElementById('${id}')?.textContent ?? '').replace(/\\s+/g, ' ').trim()`;
const shown = (id) => `Boolean(document.getElementById('${id}')?.getClientRects().length)`;
const quiet = '!speechSynthesis.speaking';

/** Four pictures a second apart in one strip: a drawing that moves can't be judged from one. */
async function motion({ p, pass, take }, why, n = 4) {
  for (let i = 0; i < n; i += 1) { await take(`${why}, ${i + 1} of ${n}, a second apart`); await pass(1); }
}

/** A lifting workout by voice. @param {object} w the walk's own tools */
export async function LIFT(w) {
  const { p, url, pass, take, add, sec, settle, minutes, onLaptop } = w;
  const say = async (line) => { await p.evaluate(`rehearsal.ear.say(${JSON.stringify(onLaptop ? `coach, ${line}` : line)})`); await pass(2); };
  /** Only what a person could tap: the driver would press a hidden button too, and the readers then report a fault nobody can have. */
  const tap = async (id, what) => {
    if (!await p.evaluate(shown(id))) return false;
    add({ s: await sec(), who: 'I TAP', what: what ?? await p.evaluate(text(id)) });
    await p.tap(`#${id}`);
    return true;
  };
  await p.go(`${url}strength.html?day=easy`);
  await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page');
  await settle();
  const from = await sec();
  await pass(2);
  await take('the page as it opens');
  if (!await tap('start')) throw new Error('the walk found no Start button (tools/critic/scripts.mjs)');
  await pass(3);
  await take('after Start');
  const end = from + minutes * 60;
  const seen = new Set();
  let sets = 0;
  let key = '';
  while ((await sec()) < end && await p.evaluate(shown('live'))) {
    const at = await p.evaluate(`document.getElementById('live').dataset.screen`);
    const now = await p.evaluate(`document.getElementById('live').dataset.screen + '|' + ${text('exercise')} + '|' + ${text('label')} + '|' + ${text('next')}`);
    if (now === key) { await pass(5, { until: `document.getElementById('live').dataset.screen !== '${at}'` }); if (at === 'ready' || /ready/.test(await p.evaluate(text('wait')))) await say('ready'); continue; }
    key = now;
    if (at === 'ready') { await pass(20); await say('ready'); await pass(1); continue; }
    if (at === 'set') {
      sets += 1;
      const lift = await p.evaluate(text('exercise'));
      const was = await p.evaluate(`document.getElementById('live').dataset.screen + ${text('label')} + ${text('exercise')}`);
      await pass(1);
      const first = !seen.has(lift);
      seen.add(lift);
      if (sets === 1) {
        await motion(w, 'the set, moving');
        if (!await tap('how')) throw new Error('the walk found no way to look up how a lift is done (tools/critic/scripts.mjs)');
        await pass(2);
        if (!await p.evaluate(shown('tech'))) { await take('after asking how'); await pass(8); await tap('how'); await pass(2); } // shown in place first, the whole sheet on the second tap
        if (await p.evaluate(shown('tech'))) {
          const size = await p.evaluate(`(() => { const s = document.getElementById('tech'); const c = document.getElementById('tech-cards'); return { down: Math.round(10 * Math.max(s.scrollHeight, document.documentElement.scrollHeight) / innerHeight) / 10, across: Math.round(10 * c.scrollWidth / c.clientWidth) / 10, words: s.innerText.split(/\\s+/).length }; })()`);
          await take('the whole page on how to do it');
          add({ s: await sec(), who: 'NOTE', what: `This page is ${size.down} screens tall, its row of cards is ${size.across} screens wide, and it holds ${size.words} words.` });
          await pass(15);
          await tap('tech-done');
          await pass(1);
        }
      } else if (first || sets < 4) await take('the set');
      const reps = Number(/\d+/.exec(await p.evaluate(text('target')))?.[0] ?? 10);
      if (sets === 3) { await pass(150); await take('still in the set: I finished a while ago and forgot to say so'); }
      else await pass(reps * 3.5);
      await say('done');
      await pass(3);
      for (let again = 0; again < 2 && await p.evaluate(`document.getElementById('live').dataset.screen + ${text('label')} + ${text('exercise')}`) === was; again += 1) { await pass(5); await say('done'); } // nobody answers: say it once more, as anyone would
      continue;
    }
    if (at === 'rest' || at === 'checkin') {
      await pass(3);
      await take(`the ${at === 'rest' ? 'rest' : 'last question'}`, { spoilt: sets === 1 });
      await pass(25, { until: `/left|tank|many more/.test(rehearsal.says.at(-1)?.text ?? '') && ${quiet}` });
      await say('two left');
      if (sets === 1) { await pass(4); await say("what's next and why"); await pass(3); await take("just after the coach's answer"); await pass(6); await take('six seconds later'); }
      await pass(12);
      if (/ready/i.test(await p.evaluate(text('wait')))) { await pass(15); await take('ready to start'); await say('ready'); }
      else await pass(90, { until: `document.getElementById('live').dataset.screen !== 'rest'` });
    }
  }
  await take('where I stopped');
}

export { RIDE } from './ride-walk.mjs';
