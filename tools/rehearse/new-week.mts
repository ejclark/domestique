#!/usr/bin/env node
/**
 * A made-up lifter's first week of the four short days, on a phone that already lifts: the version that is live saves an easy
 * day, this one opens on it, and every day is walked from Start to saved by buttons, upright and on its side, one by voice.
 * Then the bad moments: they drift off, the phone sleeps, the page closes, a day is missed, they stop early. Each walk looks
 * at every screen for a button off the page. And the week before it, on a laptop: a full-body day put down on the weekend, in an
 * older version, four days picked in the settings, and then the Monday. Not in the gate: run it after a change to the days, the calendar or what is saved.
 *
 *   CHROME=/path/to/chrome node tools/rehearse/new-week.mts [--only <words>] [--shots dir] [--live <sha>] [--monday 2030-01-07]
 *   ... --plant weights|calendar|saved|layout     # break it on purpose in a copy: must come out red
 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { e2e, serve } from '../e2e/run.mts';
import { VIEWPORT } from '../pixel-eval/shoot.mts';
import { PAGE_HEIGHT } from '../e2e/devices.mts';
import { worldSource } from './world.ts';
import { lifter } from './lifter.ts';

const repo = fileURLToPath(new URL('../..', import.meta.url));
const opt = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : undefined);
const check = (ok, why) => { if (!ok) throw new Error(why); };
const temp = [];
const folder = (name) => { const d = mkdtempSync(join(tmpdir(), `domestique-${name}-`)); temp.push(d); return d; };

/** One fault a kind, in a copy of the page. [file, what is there, what it becomes] */
const PLANTS = {
  weights: ['src/strength/program.ts', 'weight: mine.weight ?? base.weight, reps', 'weight: base.weight, reps'],
  calendar: ['src/strength/program.ts', 'on: [0, 1, 3, 4]', 'on: [0, 2, 3, 4]'],
  saved: ['src/strength/store.ts', '{ days: MOVED.to,', '{ sessions: [], days: MOVED.to,'],
  layout: ['strength.css', '', '\n.st-lift .st-done { margin-top: 400px !important; }\n'],
};
function checkout(plant) {
  if (!plant) return repo;
  const [file, was, is] = PLANTS[plant];
  const dir = folder('planted');
  cpSync(repo, dir, { recursive: true, filter: (f) => !/\/(\.git|node_modules|test|docs)(\/|$)/.test(f) });
  const text = readFileSync(join(dir, file), 'utf8');
  check(text.includes(was), `the ${plant} fault no longer fits ${file}`);
  writeFileSync(join(dir, file), was ? text.replace(was, is) : text + is);
  return dir;
}
/** The version that is live, or another, as files. A checkout of one commit (GitHub's) has no main yet, so it is fetched. */
function versionOf(sha) {
  const git = (...a) => execFileSync('git', ['-C', repo, ...a], { stdio: 'ignore' });
  try { git('rev-parse', '--verify', `${sha}^{commit}`); } catch { git('fetch', '--depth', '1', 'origin', sha.replace(/^origin\//, '')); sha = 'FETCH_HEAD'; }
  const dir = folder('live');
  execFileSync('tar', ['-x', '-C', dir], { input: execFileSync('git', ['-C', repo, 'archive', '--format=tar', sha], { maxBuffer: 1 << 28 }) });
  return dir;
}

/** A Monday far off, by the clock of the page; day n of that week at an hour. */
const [Y, M, D] = (opt('--monday') ?? '2030-01-07').split('-').map(Number); // --monday 2031-03-03: another week, never one before today
const MON = new Date(Y, M - 1, D).getTime();
const at = (n, h = 7) => new Date(Y, M - 1, D + n, h).getTime();
const UPRIGHT = { ...VIEWPORT, height: PAGE_HEIGHT };
const SIDEWAYS = { ...VIEWPORT, width: VIEWPORT.height, height: 328, screenOrientation: { type: 'landscapePrimary', angle: 90 } };
const READY = `document.documentElement.dataset.ready === 'strength'`;
const DAYS = [['u4a', 'Bench and rows', 0], ['l4a', 'Thighs and calves', 1], ['bonus', 'Bonus', 2], ['u4b', 'Incline and curls', 3], ['l4b', 'Hips and core', 4]] as const;
const held = (more = {}) => ({ days: 4, planAt: MON, startAt: at(-20), buddy: false, watch: false, gearSeen: true, superset: true, lifts: {}, sessions: [], usual: { at: 1, weights: {} }, ...more });

/** Follows the page by its buttons, in the page. It reads the screen, waits as long as the set takes, and taps what a finger would hit. */
async function byButtons({ stopAt = Infinity, plan = {}, left = 2 }: { stopAt?: any; plan?: any; left?: number } = {}) {
  const r = window.rehearsal;
  const $ = (id) => document.getElementById(id);
  const seen = (id) => Boolean($(id)?.checkVisibility()); // last week's page lacks some
  const bad = new Set();
  const where = () => `${$('exercise').textContent || $('next').textContent} ${$('label').textContent}`.trim();
  /** The button is on the screen, nothing covers it, and the page doesn't scroll. */
  const look = (id) => {
    const b = $(id).getBoundingClientRect();
    const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
    if (b.top < 0 || b.bottom > innerHeight || !(hit === $(id) || $(id).contains(hit))) bad.add(`${id} is out of reach at ${where()}`);
    if (document.documentElement.scrollHeight > innerHeight + 1) bad.add(`the page scrolls at ${where()}`);
  };
  const tap = (id) => { look(id); $(id).click(); };
  let sets = Number(window.lifterSets ?? 0);
  const began = r.now();
  while (r.now() - began < 90 * 60000) {
    if (!seen('live')) return { sets, over: true, bad: [...bad], min: (r.now() - began) / 60000 };
    if (sets >= stopAt) return { sets, over: false, bad: [...bad] };
    if (seen('done')) {
      const reps = Number(/(\d+)\+? reps/.exec($('target').textContent)?.[1] ?? 10);
      const both = /each side|\b(?:right|left) (?:arm|leg|side|hand)\b|\b(?:first|other) side\b/i.test($('target').textContent) ? 2 : 1;
      await r.run(4000 + reps * 3000 * both);
      const n = ++sets;
      window.lifterSets = n;
      if (plan[n]?.drift) await r.run(plan[n].drift);
      tap('done');
      await r.run(800);
      for (let k = 0; k < 6 && !seen('set-was') && !seen('ask'); k += 1) await r.run(800); // a lesson or a new lift may stand there first
      if (seen('set-was')) tap('set-was'); // silence means as planned; this lifter says
      if (seen('ask')) { if (seen('leave')) look('leave'); ($('rir-row').children[left] as HTMLElement).click(); }
      await r.run(700);
      if (plan[n]?.sleep) { r.sleep(plan[n].sleep); await r.run(1500); }
    } else {
      if ($('live').dataset.screen === 'checkin' && seen('ask')) ($('rir-row').children[left] as HTMLElement).click(); // the last set of all
      else if (seen('skip')) look('skip');
      await r.run(1000);
    }
  }
  return { sets, over: false, bad: [...bad] };
}

const scenario = (name, root, run) => ({ name, long: true, async run(p) {
  const link = join(folder('site'), 'at');
  /** Which version the same address gives. */
  const show = (dir) => { try { unlinkSync(link); } catch { /* the first */ } symlinkSync(dir, link); };
  show(root);
  const srv = await serve(link);
  let visit = 0;
  const lift = {
    show, p,
    /** Open the page at a time. */
    async open(time, store = null) {
      await p.go(`${srv.url}version.json?${++visit}`);
      await p.waitFor(`location.search === '?${visit}'`, 'a page of the site');
      await p.evaluate(`(sessionStorage.setItem('rehearsal:clock', '${time}'), ${store ? `localStorage.setItem('domestique:strength:v2', ${JSON.stringify(JSON.stringify(store))})` : '0'})`);
      await p.go(`${srv.url}strength.html?${++visit}`);
      await p.waitFor(`location.pathname === '/strength.html' && window.rehearsal && ${READY}`, 'the lifting page');
      await p.evaluate('rehearsal.run(800)');
    },
    text: (id) => p.evaluate(`document.getElementById('${id}').textContent`),
    saved: () => p.evaluate(`JSON.parse(localStorage.getItem('domestique:strength:v2'))`),
    rows: () => p.evaluate(`import('./src/saved.js').then(({ records }) => records('lift').all()).then((l) => l.sort((a, b) => b.id - a.id))`),
    async walk(o = {}) {
      const w = await p.evaluate(`(${byButtons})(${JSON.stringify(o)})`);
      check(!w.bad.length, w.bad.slice(0, 3).join('; '));
      return w;
    },
    async start() {
      await p.tap('#start');
      await p.evaluate('rehearsal.run(1000)');
      if (await p.evaluate(`document.querySelector('#ask-box')?.checkVisibility() ?? false`)) await p.tap('#ask-box button'); // nothing hurts
      await p.evaluate('rehearsal.run(2500)');
    },
    async shot(file) {
      if (!opt('--shots')) return;
      mkdirSync(opt('--shots'), { recursive: true });
      writeFileSync(join(opt('--shots'), `${file}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
    },
  };
  await p.send('Emulation.setTimezoneOverride', { timezoneId: Intl.DateTimeFormat().resolvedOptions().timeZone });
  await p.send('Emulation.setDeviceMetricsOverride', UPRIGHT);
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({ killed: true }) });
  try {
    const out = await run(lift);
    const { errors, outside } = await p.evaluate('({ errors: rehearsal.errors, outside: rehearsal.outside })');
    check(!errors.length, `page error: ${errors[0]}`);
    check(!outside.length, `it asked ${outside[0]} for something`);
    return out;
  } finally {
    srv.close();
  }
} });

/** Working sets by muscle from what was really saved, by the program's own count. */
const HARD = (rows) => `Promise.all([import('./src/strength/program.js'), import('./src/strength/areas.js')]).then(([{ weeklySets }, { setsIn }]) => weeklySets(${JSON.stringify(rows)}.map((r) => ({ items: [...new Set(r.log.map((l) => l.ex))].map((ex) => ({ ex, sets: r.log.filter((l) => l.kind === 'work' && l.ex === ex).length })) }))))`;

async function week(l, { shots = '' }: { shots?: string } = {}) {
  const took: Loose = {};
  for (const [id, name, n] of DAYS) {
    await l.open(at(n));
    if (id === 'bonus') { const extra = `[...document.querySelectorAll('#day-add-list button')].find((b) => b.dataset.pull === 'bonus')`; check(await l.p.evaluate(`Boolean(${extra}?.checkVisibility())`), 'the spare day does not offer the bonus'); await l.p.evaluate(`${extra}.click()`); }
    const title = await l.text('today-title');
    check(new RegExp(`^Today, \\w+day · ${name} ·`).test(title), `day ${n + 1} should open on ${name}: ${title}`);
    if (shots) await l.shot(`${shots}-${id}-start`);
    await l.start();
    if (shots) await l.shot(`${shots}-${id}-set`);
    const w = await l.walk();
    if (!w.over) await l.shot(`stuck-${id}`);
    check(w.over, `${name} never ended (${w.sets} sets)`);
    const s = (await l.saved()).sessions[0];
    check(s.dayId === id && s.setsDone === s.setsPlanned && s.setsDone > 0, `${name} saved ${s.setsDone} of ${s.setsPlanned} sets as ${s.dayId}`);
    took[name] = `${s.setsDone} sets, ${s.minutes} min`;
  }
  return took;
}

const LAPTOP = { width: 1512, height: 860, deviceScaleFactor: 1, mobile: false };
/** An older version, whose saved workouts this one has to carry on. */
const OLDER = 'd8185f1a7855e28684da69abf1f3b1e93efeeb3b';
/** Saturday, three days a week: a workout put down after its first lifts, in that version. Then this version, at the same address. @returns what was saved */
async function putDown(l) {
  await l.p.send('Emulation.setDeviceMetricsOverride', LAPTOP);
  l.show(versionOf(OLDER));
  await l.open(at(-2, 19), held({ days: 3, planAt: at(-2, 0), startAt: at(-2, 0) }));
  await l.start();
  await l.p.evaluate(`(${byButtons})({ stopAt: 9 })`); // not looked at: it is an old version
  await l.p.evaluate(`(async () => { const press = async (id) => { document.getElementById(id).click(); await rehearsal.run(1500); }; await press('finish'); if (document.getElementById('sure-go')?.checkVisibility()) await press('sure-go'); await rehearsal.run(3000); })()`);
  const was = await l.saved();
  check(was.sessions.length === 1 && was.sessions[0].dayId === 'f3a' && was.sessions[0].setsDone > 3 && was.sessions[0].setsDone < was.sessions[0].setsPlanned, `the Saturday kept ${JSON.stringify(was.sessions).slice(0, 300)}`);
  l.show(page);
  return { store: was, rows: await l.rows() };
}
/** Four days a week, in the plan settings, by their buttons. */
async function pickFour(l) {
  await l.p.evaluate(`document.getElementById('left-later')?.checkVisibility() && document.getElementById('left-later').click()`);
  await l.p.evaluate('rehearsal.run(500)');
  await l.p.tap('#settings-row');
  await l.p.evaluate('rehearsal.run(800)');
  await l.p.evaluate(`[...document.querySelectorAll('#days :is(label, button)')].find((b) => /^4/.test(b.textContent)).click()`);
  await l.p.evaluate('rehearsal.run(800)');
  const next = await l.text('settings-next');
  await l.p.tap('#settings-close');
  await new Promise((ok) => setTimeout(ok, 300));
  await l.p.evaluate('rehearsal.run(800)');
  return next;
}
/** What the first screen offers. */
const offered = (l) => l.p.evaluate(`(() => { const see = (id) => Boolean(document.getElementById(id)?.checkVisibility()), t = (id) => document.getElementById(id).textContent; return { left: see('left-over'), row: see('front-line') && /left/.test(t('front-line')), open: see('open-lift'), easy: see('front-line') && /easy/.test(t('front-line')), start: see('start') && t('start'), title: t('left-title'), moved: t('left-moved'), today: t('today-title'), next: t('day-add') }; })()`);
/** The Monday: it opens on Bench and rows, offers nothing of the Saturday, goes to its end and leaves the Saturday's saved sets as they were. */
async function monday(l, before, shots) {
  const goes = (await l.saved()).sessions, rows = await l.rows();
  await l.open(at(0));
  const o = await offered(l);
  await l.shot(`${shots}-monday`);
  check(/^Today, Monday · Bench and rows/.test(o.today) && o.start, `Monday opens on ${JSON.stringify(o)}`);
  check(!o.left && !o.row && !o.open && !o.easy, `Monday still offers the Saturday's: ${JSON.stringify(o)}`);
  const plan = await l.text('plan'), row = before.store.lifts.row;
  check(row && !row.guess && plan.includes(`${row.weight} lb`), `Monday's row does not start from the ${row?.weight} lb of the Saturday: ${plan.slice(0, 500)}`);
  await l.start();
  await l.shot(`${shots}-monday-set`);
  const w = await l.walk();
  if (!w.over) await l.shot(`${shots}-monday-stuck`);
  check(w.over, `Monday never ended (${w.sets} sets)`);
  await l.p.evaluate('rehearsal.run(3000)');
  await l.shot(`${shots}-monday-end`);
  const now = (await l.saved()).sessions, [s] = now;
  check(s.dayId === 'u4a' && !s.partOf && s.setsDone === s.setsPlanned && s.setsDone > 9, `Monday saved ${s.setsDone} of ${s.setsPlanned} sets as ${s.dayId}, part of ${s.partOf}`);
  check(JSON.stringify(now.slice(1)) === JSON.stringify(goes), 'Monday changed what was saved before it');
  for (const r of rows) check((await l.rows()).some((x) => JSON.stringify(x.log) === JSON.stringify(r.log)), 'Monday changed a saved set');
  check((await l.rows()).length === rows.length + 1, 'Monday has no row of its own');
  await l.open(at(1));
  const next = await offered(l);
  check(/^Today, Tuesday · Thighs and calves/.test(next.today) && !next.left && !next.row, `Tuesday opens on ${JSON.stringify(next)}`);
  return { sets: s.setsDone, minutes: s.minutes, row: row.weight };
}

const page = checkout(opt('--plant'));
const live = () => versionOf(opt('--live') ?? 'origin/main');
const scenarios = [
  scenario('put down on Saturday and left open, four days picked on Sunday, then Monday', page, async (l) => {
    const before = await putDown(l);
    await l.open(at(-1, 10));
    await l.p.waitFor(`document.getElementById('left-over').checkVisibility()`, 'what is left of the Saturday, first on Sunday'); // once the saved sets are read
    const sunday = await offered(l);
    await l.shot('open-sunday');
    check(sunday.left, `on Sunday what is left does not come first: ${JSON.stringify(sunday)}`);
    const next = await pickFour(l);
    await l.shot('open-sunday-four');
    const four = await offered(l);
    check(four.left || four.row, `with four days picked, what is left is gone on Sunday: ${JSON.stringify(four)}`);
    check(/Bench and rows, tomorrow/.test(next) && !/Easy/.test(four.start) && !four.easy, `the day after a lift, Sunday sends him to ${next}: ${JSON.stringify(four)}`);
    check((await l.saved()).days === 4 && (await l.saved()).planAt === at(0, 0), `the plan of four begins ${new Date((await l.saved()).planAt)}`);
    return { sunday: sunday.title, next, four, ...(await monday(l, before, 'open')) };
  }),
  scenario('put down on Saturday, finished on Sunday, four days picked after it, then Monday', page, async (l) => {
    const before = await putDown(l);
    await l.open(at(-1, 10));
    const opened = performance.now(); // the saved sets are read in real time, not in the rehearsal's: until then there is no such button to press
    await l.p.waitFor(`document.getElementById('left-go').checkVisibility()`, 'Carry on, for what is left of the Saturday');
    const shown = Math.round(performance.now() - opened);
    await l.p.tap('#left-go');
    await l.p.evaluate('rehearsal.run(1000)');
    if (await l.p.evaluate(`document.querySelector('#ask-box button')?.checkVisibility() ?? false`)) await l.p.tap('#ask-box button');
    await l.p.evaluate('rehearsal.run(2500)');
    const go = await l.walk();
    check(go.over && go.sets > 0, `the Sunday go ${go.over ? 'never began' : 'never ended'} (${go.sets} sets)`);
    await l.p.evaluate('rehearsal.run(2000)');
    const [second, first] = (await l.saved()).sessions;
    check(second.partOf === first.at && second.setsDone + first.setsDone === first.setsPlanned, `the two goes kept ${first.setsDone} and ${second.setsDone} of ${first.setsPlanned}`);
    await l.open(at(-1, 14));
    await pickFour(l);
    const four = await offered(l);
    check(!four.left && !four.row, `it is all done, and Sunday still offers ${JSON.stringify(four)}`);
    return { shown, goes: [first.setsDone, second.setsDone], ...(await monday(l, before, 'finished')) };
  }),
  scenario('put down on Saturday, four days picked on Monday morning', page, async (l) => {
    const before = await putDown(l);
    await l.open(at(0, 6));
    const three = await offered(l);
    check(!three.left && !three.row, `on Monday it still offers ${JSON.stringify(three)}`);
    await pickFour(l);
    return { three: three.today, ...(await monday(l, before, 'late')) };
  }),
  scenario('last week’s phone, then the whole week by buttons', page, async (l) => {
    l.show(live());
    await l.open(at(-4, 20), { ...held(), days: 3, planAt: undefined, sessions: [], lifts: {}, usual: { at: at(-4, 19), weights: { 'db-bench': 25 } } });
    await l.p.evaluate(`[...document.querySelectorAll('#week button')].find((b) => /Easy day/.test(b.textContent)).click()`);
    await l.start();
    const easy = await l.walk({ left: 4 }); // told what they press, so the weight it leaves is not the program's own
    check(easy.over, 'the easy day never ended on the version before');
    const was = await l.saved();
    const rowWas = await l.rows();
    l.show(page);
    await l.open(at(-4, 22));
    await l.p.waitFor(`document.getElementById('note-title').textContent.includes('four short days')`, 'the note about the new plan');
    const now = await l.saved();
    check(JSON.stringify(now.lifts) === JSON.stringify(was.lifts) && JSON.stringify(now.sessions) === JSON.stringify(was.sessions), 'a saved lift changed');
    check(JSON.stringify(await l.rows()) === JSON.stringify(rowWas), 'the row that is copied online changed');
    check(/^Last: Easy day, /.test(await l.text('last')), `the lift from before does not show: ${await l.text('last')}`);
    check(/^(Today, \w+day|Tonight) · Easy day · done$/.test(await l.text('today-title')) && /^Want more\?Bench/.test(await l.text('day-add')), `on Thursday night it is done, and the next one is Bench: ${await l.text('today-title')} ${await l.text('day-add')}`);
    await l.shot('buttons-first-open');
    await l.p.evaluate(`document.getElementById('note-options').children[0].click()`);
    // Monday starts from what was lifted
    await l.open(at(0));
    check(await l.p.evaluate(`document.getElementById('front-line').hidden`), `the first Monday opens with a question: ${await l.text('note-title')}`);
    const plan = await l.p.evaluate(`document.getElementById('plan').textContent`);
    const bench = was.lifts['db-bench'].weight;
    check(bench !== 20, `the easy day left the bench where the program starts it, so this proves nothing: ${JSON.stringify([was.lifts['db-bench'], rowWas[0]?.log.filter((x) => x.ex === 'db-bench')])}`);
    check(new RegExp(`Dumbbell bench press.*?${String(bench).replace('.', '\\.')} lb each hand`).test(await l.text('plan')), `Monday does not open at the ${bench} lb left on the bench: ${await l.text('plan')}`);
    check(/One-arm dumbbell row.*light on your easy day/.test(plan), 'the light row does not say why it is light');
    const took = await week(l, { shots: 'upright' });
    const rows = (await l.rows()).filter((r) => r.at >= at(0) && r.dayId !== 'bonus');
    check(rows.length === 4, `${rows.length} rows for the four days`);
    const hard = await l.p.evaluate(HARD(rows));
    check(hard.biceps === 7 && hard.glutes === 11, `week 1 came to biceps ${hard.biceps}, glutes ${hard.glutes}: should be 7 and 11`);
    check(rows.every((r) => r.log.every((x) => x.go) && r.log.filter((x) => x.wait).length >= 4), 'a set lost its times');
    if (await l.p.evaluate(`Boolean(document.getElementById('progress-row')?.offsetParent)`)) { // Your progress, on the last day of the first week
      await l.p.tap('#progress-row');
      await l.p.evaluate('rehearsal.run(1500)');
      const sheet = await l.p.evaluate(`document.getElementById('progress-sheet').innerText`);
      check(/Fewer on purpose/.test(sheet) && !/to go/.test(sheet), 'your progress calls a light week short');
      check(/One-arm dumbbell row/.test(sheet), 'your progress has none of the lifts');
      await l.shot('progress');
      await l.p.tap('#progress-close');
    }
    for (const [n, biceps, glutes, line] of [[7, 10, 13, /^Week 2 of 2/], [14, 12, 16, /^$/]] as const) { // 9.5 shows as 10
      if (n === 14) await l.p.evaluate(`(() => { const k = 'domestique:strength:v2', d = JSON.parse(localStorage.getItem(k)); d.sessions = [...d.sessions.filter((s) => s.at >= ${at(0, 0)}).map((s) => ({ ...s, at: s.at + ${7 * 86400000} })), ...d.sessions]; localStorage.setItem(k, JSON.stringify(d)); })()`);
      await l.open(at(n));
      const says = await l.text('weekly');
      check(says.includes(`biceps ${biceps}`) && says.includes(`glutes ${glutes}`), `week ${n / 7 + 1} says ${says}`);
      check(line.test(await l.text('build-up')), `week ${n / 7 + 1} says ${await l.text('build-up')}`);
    }
    return took;
  }),
  scenario('the whole week, phone on its side', page, async (l) => {
    await l.p.send('Emulation.setDeviceMetricsOverride', SIDEWAYS);
    await l.open(at(-1), held());
    return week(l, { shots: 'sideways' });
  }),
  scenario('a day by voice', page, async (l) => {
    await l.open(at(0), held({ buddy: true, usual: { at: at(0), weights: {} } })); // "not sure", said this morning
    await l.p.evaluate(`localStorage.setItem('ride-coach:claude', 'sk-ant-fake-not-real')`);
    await l.open(at(0, 8));
    await l.p.tap('#start');
    const w = await l.p.evaluate(`(${lifter})({ maxMin: 70 })`);
    check(w.over, `never ended (${w.sets} sets)`);
    const s = (await l.saved()).sessions[0];
    check(s.dayId === 'u4a' && s.setsDone === s.setsPlanned, `saved ${s.setsDone} of ${s.setsPlanned}`);
    const [row] = await l.rows();
    check(row.log.some((x) => x.ready), 'no set kept when they said ready');
    check(s.spent?.planned > 0 && s.spent.set.n > 5 && (await l.text('sum-facts')).includes(`${s.spent.planned} planned`), `the plan is kept and shown beside the ${s.minutes} min: ${JSON.stringify(s.spent)}`);
    return { sets: s.setsDone, minutes: s.minutes, planned: s.spent.planned };
  }),
  scenario('the other squat, by voice and back by tap', page, async (l) => {
    await l.open(at(1), held({ buddy: true, usual: { at: at(1), weights: {} }, lifts: { 'goblet-squat': { weight: 30, reps: 10, guess: false } }, sessions: [{ at: at(0), dayId: 'u4a', setsDone: 12, setsPlanned: 12, minutes: 25, lifts: [] }] }));
    await l.p.evaluate(`localStorage.setItem('ride-coach:claude', 'sk-ant-fake-not-real')`);
    await l.open(at(1, 8));
    await l.p.tap('#start');
    const next = `document.getElementById('live').dataset.screen === 'rest' ? document.getElementById('next').textContent : 'a set'`;
    for (let n = 1; n < 9 && !/Dumbbell squat/.test(await l.p.evaluate(next)); n += 1) await l.p.evaluate(`(${lifter})({ maxMin: 70, stopAt: ${n} }).then(() => rehearsal.run(5000))`); // "done" has to land
    check(/Dumbbell squat/.test(await l.p.evaluate(next)), `before the squat the next is ${await l.p.evaluate(next)}`);
    await l.p.evaluate(`(async () => { for (let n = 0; n < 5 && document.querySelector('#ask-box[data-kind="coach"]:not([hidden])'); n += 1) { await rehearsal.run(1500); document.querySelector('#ask-box button').click(); await rehearsal.run(1500); } })()`); // the coach's question comes first, and one tap ends it
    const swap = `(() => { const b = document.getElementById('swap'); if (!b.checkVisibility()) document.getElementById('options').click(); return b.checkVisibility() && (b.click(), true); })()`;
    check(await l.p.evaluate(swap), 'no button swaps it');
    check(/Goblet squat/.test(await l.p.evaluate(next)), `a tap gave ${await l.p.evaluate(next)}`);
    await l.shot('swapped');
    await l.p.evaluate(`(async () => { await rehearsal.run(15000); rehearsal.ear.say('swap back'); await rehearsal.run(12000); })()`);
    check(/Dumbbell squat/.test(await l.p.evaluate(next)), `"swap back" gave ${await l.p.evaluate(next)}`);
    await l.p.evaluate(`(async () => { rehearsal.ear.say('swap it'); await rehearsal.run(12000); })()`);
    const w = await l.p.evaluate(`(${lifter})({ maxMin: 70 })`);
    check(w.over, `never ended (${w.sets} sets)`);
    const { sessions: [s], lifts } = await l.saved();
    check(s.dayId === 'l4a' && s.setsDone === s.setsPlanned, `saved ${s.setsDone} of ${s.setsPlanned} as ${s.dayId}`);
    check(lifts['goblet-squat'].weight >= 27.5 && !lifts['goblet-squat'].guess && s.lifts.some((x) => x.ex === 'goblet-squat'), `kept ${JSON.stringify([lifts['db-squat'], lifts['goblet-squat']])}`);
    return { sets: s.setsDone, minutes: s.minutes, goblet: lifts['goblet-squat'].weight };
  }),
  scenario('two lifts swapped, the page closes, both back again', page, async (l) => {
    await l.open(at(0), held());
    await l.start();
    const tapSwap = `(() => { const b = document.getElementById('swap'); if (!b.checkVisibility()) document.getElementById('options').click(); return b.checkVisibility() && (b.click(), true); })()`;
    const next = `document.getElementById('live').dataset.screen === 'rest' ? document.getElementById('next').textContent : 'no rest'`;
    /** Goes on set by set until the rest before a lift. */
    const until = async (name) => { for (let n = 0; n < 9 && !name.test(await l.p.evaluate(next)); n += 1) { const sofar = Number(await l.p.evaluate('window.lifterSets ?? 0')); await l.walk({ stopAt: sofar + 1 }); } await l.p.evaluate('rehearsal.run(2000)'); return l.p.evaluate(next); };
    check(/One-arm|row/i.test(await until(/row/i)), 'no rest before the row');
    check(await l.p.evaluate(tapSwap) && /Chest-supported/.test(await l.p.evaluate(next)), `the row became ${await l.p.evaluate(next)}`);
    check(/bench press/i.test(await until(/bench press/i)), 'no rest before the bench');
    check(await l.p.evaluate(tapSwap) && /Floor press/i.test(await l.p.evaluate(next)), `the bench became ${await l.p.evaluate(next)}`);
    await l.open(at(0, 7.2));
    await l.p.tap('#open-go');
    await l.p.evaluate('rehearsal.run(1500)');
    check(await l.p.evaluate(tapSwap) && /bench press/i.test(await l.p.evaluate(next)), `back again gave ${await l.p.evaluate(next)}`);
    check(/Chest-supported/.test(await until(/Chest-supported/)), 'the other swap was lost');
    check(await l.p.evaluate(tapSwap) && /Switch lift: Row|: Row,/.test(await l.p.evaluate(next)), `the row came back as ${await l.p.evaluate(next)}`);
    const w = await l.walk();
    check(w.over, `never ended (${w.sets} sets)`);
    const s = (await l.saved()).sessions[0];
    check(s.setsDone === s.setsPlanned && s.lifts.filter((x) => /bench/.test(x.ex)).length === 1, `saved ${s.setsDone} of ${s.setsPlanned}: ${s.lifts.map((x) => x.ex)}`);
    return { sets: s.setsDone, lifts: s.lifts.map((x) => x.ex).join(' ') };
  }),
  scenario('they drift off, the phone sleeps, the page closes', page, async (l) => {
    await l.open(at(0), held({ lifts: { 'db-bench': { weight: 25, reps: 9, guess: false } } }));
    await l.start();
    await l.walk({ stopAt: 8, plan: { 3: { drift: 180000 }, 6: { sleep: 300000 } } });
    await l.open(at(0, 8)); // half an hour on, with no warning
    check(/still open/.test(await l.p.evaluate(`document.getElementById('open-lift').innerText`)), 'the workout under way is gone');
    await l.shot('reopened');
    await l.p.tap('#open-go');
    const w = await l.walk();
    check(w.over, `never ended (${w.sets} sets)`);
    const s = (await l.saved()).sessions[0];
    check(s.setsDone === s.setsPlanned && s.minutes < 60, `saved ${s.setsDone} of ${s.setsPlanned} sets in ${s.minutes} min`);
    return { sets: s.setsDone, minutes: s.minutes };
  }),
  scenario('Monday is missed, then they stop early', page, async (l) => {
    await l.open(at(1), held());
    check(/^Today, \w+day · Bench and rows ·/.test(await l.text('today-title')), `Tuesday opens on ${await l.text('today-title')}`);
    check(/Monday's Bench and rows didn't happen/.test(await l.text('note-title')), 'nobody asked about Monday');
    await l.shot('missed');
    await l.p.evaluate(`document.getElementById('note-options').children[1].click()`);
    check(/^It happens/.test(await l.text('note-sub')), 'one tap got no answer');
    await l.start();
    await l.walk({ stopAt: 6 }); // the first look at the bench, two warm-ups and three of the day's sets
    await l.p.tap('#finish');
    await l.p.evaluate('rehearsal.run(1500)');
    if (!(await l.saved()).sessions.length) { await l.p.tap('#finish'); await l.p.evaluate('rehearsal.run(1500)'); } // it asks once
    const { sessions: [s], misses } = await l.saved();
    check(s?.setsDone === 3 && misses.length === 1, `kept ${s?.setsDone} sets and ${misses.length} reasons`);
    await l.open(at(2));
    check(/^Today, \w+day · Bench and rows ·/.test(await l.text('today-title')), `a day stopped under half is still to do: ${await l.text('today-title')}`);
    return { kept: s.setsDone };
  }),
];

try {
  const report = await e2e({ only: opt('--only'), scenarios });
  if (report.skipped) { console.log(`skipped: ${report.skipped}`); process.exitCode = 1; } else {
    for (const r of report.results) console.log(`${r.ok ? 'pass' : 'FAIL'}  ${r.name}  ${r.ms} ms  ${r.ok ? JSON.stringify(r.detail) : r.why}`);
    process.exitCode = report.ok ? 0 : 1;
  }
} finally {
  for (const d of temp) rmSync(resolve(d), { recursive: true, force: true });
}
