/**
 * What the made-up lifter does on a walk (walk.mts); the rider is in ride-walk.mts. Ordinary people: they look before they start, open the help
 * once, ask one question, forget to say they are done once, and go off to do something in a rest.
 */
import type { Cdp } from '../e2e/run.mts';

const text = (id) => `(document.getElementById('${id}')?.textContent ?? '').replace(/\\s+/g, ' ').trim()`;
const shown = (id) => `Boolean(document.getElementById('${id}')?.getClientRects().length)`;
const quiet = '!speechSynthesis.speaking';

/** What the walk hands whoever goes through a page (walk.mts). */
type Walks = { p: Awaited<ReturnType<Cdp['page']>>, url: string, pass: (sec: number, more?: { until?: string }) => Promise<boolean>, take: (why: string, more?: { spoilt?: boolean }) => Promise<unknown>, add: (row: object) => object, sec: () => Promise<number>, settle: () => Promise<unknown>, minutes: number, onLaptop?: boolean, solid?: boolean, day?: string, count: () => number };
/** Four pictures a second apart in one strip: a drawing that moves can't be judged from one. */
async function motion({ p, pass, take }: Pick<Walks, 'p' | 'pass' | 'take'>, why: string, n = 4) {
  for (let i = 0; i < n; i += 1) { await take(`${why}, ${i + 1} of ${n}, a second apart`); await pass(1); }
}

/** What stands on the page, for the line that says why a walk stopped: the place in the address, the sheets that are open, and which of these rows show. */
const standing = (by: string) => `(() => { const up = (e) => Boolean(e?.getClientRects().length); return 'at ' + (location.hash || 'the front') + ', open: ' + ([...document.querySelectorAll('[role=dialog]')].filter(up).map((e) => e.id).join(' ') || 'nothing') + ', rows: ' + ${by}.slice(0, 4).map((e) => (e ? (e.id || 'a lift') + (up(e) ? ' shown' : ' hidden') : 'none')).join(', '); })()`;

/**
 * Press one row after the other until the sheet is open. Back and the address move in the browser's own time, not in the walk's: a row that is on the page
 * and not shown yet is waited for, each in its turn, or the second waits for a sheet that the first was never pressed to open.
 */
async function opening({ p, pass, count, opens, by }: { p: Loose, pass: (sec: number) => Promise<unknown>, count: () => unknown, opens: string, by: string }): Promise<{ named: string, m: unknown }> {
  let named = '', m, at = 0;
  for (let i = 0; i < 80 && !await p.evaluate(shown(opens)); i += 1) {
    const now = await p.evaluate(`(() => { const b = ${by}[${at}]; if (!b?.getClientRects().length) return b || ${at} > 0 ? '' : null; b.scrollIntoView({ block: 'center' }); const said = (b.getAttribute('aria-label') ?? b.textContent).replace(/\\s+/g, ' ').trim().slice(0, 60); b.click(); return said; })()`);
    if (now) { named = now; m = count(); await pass(1); }
    if (now !== '') at += 1; else await new Promise((ok) => setTimeout(ok, 50));
  }
  if (!await p.evaluate(shown(opens))) throw new Error(`the walk could not open "${opens}" (tools/critic/scripts.mts): pressed ${at}, ${await p.evaluate(standing(by))}`);
  return { named, m };
}

/** A lifting workout by voice. @param w the walk's own tools */
export async function LIFT(w: Walks) {
  const { p, url, pass, take, add, sec, settle, minutes, solid = false, day = 'easy' } = w;
  const say = async (line) => { await p.evaluate(`rehearsal.ear.say(${JSON.stringify(line)})`); await pass(2); };
  /** Only what a person could tap: the driver would press a hidden button too, and the readers then report a fault nobody can have. */
  const tap = async (id, what?) => {
    if (!await p.evaluate(shown(id))) return false;
    add({ s: await sec(), who: 'I TAP', what: what ?? await p.evaluate(text(id)) });
    await p.tap(`#${id}`);
    return true;
  };
  await p.go(`${url}strength.html?look=${day}${solid ? '&lifter=3d-any' : ''}`);
  await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page');
  await settle();
  const from = await sec();
  await pass(2);
  await take('the page as it opens');
  if (await tap('day-do')) { await pass(1); await take('the workout of another day, taken into today'); } // the workout of this walk isn't today's
  // looking round before the first workout, as anyone would: how a lift is done, what the plan asks
  for (const [row, opens, why, closes] of [['settings-row', 'settings-panel', 'how the plan is set up', 'settings-close']]) {
    if (!await tap(row)) throw new Error(`the walk found no way to "${opens}" (tools/critic/scripts.mts)`);
    await pass(2);
    await take(why);
    await pass(3);
    await tap(closes);
    await pass(1);
  }
  for (const [opens, by, closes, why] of [['front-back', "[...document.querySelectorAll('#plan .st-tile-go')]", 'front-back', 'the first lift, large: he shows how it is done'], ['usual', "[document.getElementById('settings-row'), document.getElementById('usual-row')]", 'usual-close', 'the weights it asks about']]) {
    const { named, m } = await opening({ p, pass, count: () => w.count(), opens, by });
    add({ s: await sec(), who: 'I TAP', what: named, m });
    await pass(2);
    await take(why);
    await pass(4);
    await tap(closes);
    await pass(1);
  }
  if (await p.evaluate(shown('settings-panel')) && !await tap('settings-close')) await tap('settings-row');
  await p.evaluate('scrollTo(0, 0)');
  await pass(1);
  if (!await tap('start')) throw new Error('the walk found no Start button (tools/critic/scripts.mts)');
  if (solid) { // his body and his lifts are a few MB: a person waits for them on the start screen
    const up = () => p.evaluate(`import('/src/strength/in3d.js').then((m) => m.state().ready)`);
    for (let i = 0; i < 120 && !await up(); i += 1) { await p.evaluate('rehearsal.run(50)'); await new Promise((ok) => setTimeout(ok, 500)); }
    if (!await up()) throw new Error('the 3D lifter never came (tools/critic/scripts.mts)');
  }
  await pass(3);
  await take('after Start');
  const end = from + minutes * 60;
  const on = (what) => p.evaluate(`[...document.querySelectorAll('#live button, #live p, #live h2')].some((e) => e.getClientRects().length && e.checkVisibility() && ${what}.test(e.textContent))`);
  const go = `/ready/i.test(${text('wait')}) || [...document.querySelectorAll('#live button')].some((e) => e.textContent.trim() === "I'm ready" && e.getClientRects().length)`; // it waits for my word
  let heard = 0;
  /** Answer what the coach asked just now, as anyone would: nothing hurts, no idea what I usually lift, yes to two easy minutes, yes I did them all. */
  const answer = async () => {
    const said = await p.evaluate(`rehearsal.says.slice(${heard}).map((x) => x.text).join(' ')`);
    heard = await p.evaluate('rehearsal.says.length');
    for (const [ask, reply] of [[/hurting/i, 'no'], [/warm-up first/i, 'go'], [/usually lift/i, 'start light'], [/\bAll \d+\?|did you (get|do) (them )?all/i, 'yes'], [/minutes behind/i, 'keep going']] as const) if (ask.test(said)) { await take('the coach asks something'); await pass(25, { until: quiet }); await pass(1); await say(reply); return true; }
    return false;
  };
  const seen = new Set();
  let sets = 0;
  let rests = 0;
  let key = '';
  while ((await sec()) < end && await p.evaluate(shown('live'))) {
    if (await answer()) continue;
    const at = await p.evaluate(`document.getElementById('live').dataset.screen`);
    const now = await p.evaluate(`document.getElementById('live').dataset.screen + '|' + ${text('exercise')} + '|' + ${text('label')} + '|' + ${text('next')}`);
    if (at === 'warm') { const move = await p.evaluate(text('exercise')); if (move !== key && !/first/.test(move)) { await pass(6); await take('the warm-up'); } key = move; if (await pass(5, { until: `document.getElementById('live').dataset.screen !== 'warm'` })) await pass(4); continue; } // over: what the coach says next is heard first
    if (now === key) { await pass(5, { until: `document.getElementById('live').dataset.screen !== '${at}'` }); if (at === 'ready' || await p.evaluate(go)) await say('ready'); continue; }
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
        const button = await tap('how');
        if (!button) await say('show me'); // hands free, no buttons on a set: he asks
        await pass(2);
        if (!await p.evaluate(shown('tech'))) { await take('after asking how'); await pass(8); if (button) await tap('how'); await pass(2); } // shown in place first, the whole sheet on the second tap
        if (await p.evaluate(shown('tech'))) {
          const size = await p.evaluate(`(() => { const s = document.getElementById('tech'); return { down: Math.round(10 * Math.max(s.scrollHeight, document.documentElement.scrollHeight) / innerHeight) / 10, words: s.innerText.split(/\\s+/).length }; })()`);
          await take('the whole page on how to do it');
          add({ s: await sec(), who: 'NOTE', what: `This page is ${size.down} screens tall and holds ${size.words} words.` });
          await pass(15);
          await tap('tech-done');
          await pass(1);
        }
      } else if (first || sets < 4) await take('the set');
      // "0 / 13 reps": the goal, not the count
      const reps = Number(/(\d+) rep/.exec(await p.evaluate(text('target')))?.[1] ?? 10);
      if (sets === 3) { await pass(150); await take('still in the set: I finished a while ago and forgot to say so'); }
      else await pass(reps * 3.5);
      await say('done');
      await pass(3);
      for (let again = 0; again < 2 && await p.evaluate(`document.getElementById('live').dataset.screen + ${text('label')} + ${text('exercise')}`) === was; again += 1) { await pass(5); await say('done'); } // nobody answers: say it once more, as anyone would
      continue;
    }
    if (at === 'rest' || at === 'checkin') {
      rests += 1;
      await pass(3);
      await take(`the ${at === 'rest' ? 'rest' : 'last question'}`, { spoilt: rests === 1 }); // by the rests: a set whose label changes under way is met twice
      await pass(25, { until: `/left|tank|many more/.test(rehearsal.says.at(-1)?.text ?? '') && ${quiet}` });
      if (await on(/left in the tank|many more/i) || await p.evaluate(`/left in|tank|many more/.test(rehearsal.says.at(-1)?.text ?? '')`)) await say('two left'); // only when asked: said into the blue it would go to the stand-in brain
      if (rests === 1) { await pass(4); await say("what's next and why"); await pass(3); await take("just after the coach's answer"); await pass(6); await take('six seconds later'); }
      await pass(12);
      const move = `document.getElementById('live').dataset.move === 'true'`;
      if (at === 'rest' && !seen.has('a gentle move')) { await pass(40, { until: `${move} || document.getElementById('live').dataset.screen !== 'rest' || (${go})` }); if (await p.evaluate(move)) { seen.add('a gentle move'); await pass(3); await take('something to do in the rest'); await pass(9); await take('and close by'); } }
      if (await answer()) continue;
      if (at === 'rest') await pass(110, { until: `(${go}) || document.getElementById('live').dataset.screen !== 'rest'` });
      if (await p.evaluate(go)) { await pass(6); await take('ready to start'); await pass(25, { until: quiet }); await pass(1); await say('ready'); }
      else await pass(90, { until: `document.getElementById('live').dataset.screen !== 'rest'` });
    }
  }
  await take('where I stopped');
  // enough for today: end it, read what it says about the workout, and go back to where it began
  const asks = `/end the workout here/i.test(rehearsal.says.at(-1)?.text ?? '')`;
  for (let again = 0; again < 3 && await p.evaluate(`${shown('live')} && !(${asks})`); again += 1) { await say('end workout'); await pass(6, { until: asks }); } // nothing comes back: say it once more, as anyone would (it can fall between two sessions of the microphone)
  if (await p.evaluate(shown('live'))) { await say('yes'); await pass(8, { until: shown('summary') }); }
  if (!await p.evaluate(shown('summary'))) { await take('could not end it'); throw new Error(`the walk could not end the workout (tools/critic/scripts.mts). The microphone was closed for: ${await p.evaluate(`rehearsal.ear.lost.slice(-4).join(' / ')`)}. The coach's last lines: ${await p.evaluate(`rehearsal.says.slice(-6).map((x) => x.text).join(' / ')`)}`); }
  await pass(3);
  await take('the workout is over');
  await pass(10);
  await tap('again');
  await pass(2);
  await take('back at the start page, one workout done');
  if (await tap('left-later')) { await pass(2); await take('the lifts left kept for later'); } // what is left of a workout stopped early has the first screen to itself (visits-ui.ts)
  if (!await tap('progress-row')) throw new Error('the walk found no way to Your progress (tools/critic/scripts.mts)');
  await pass(3);
  await take('my progress after one workout');
  await pass(4);
  await tap('progress-close');
}

export { RIDE } from './ride-walk.mts';
