/**
 * The laptop's real page while the phone lifts (ADR 0128), on the test's page with the real server. "I sign out while it follows: what is on the screen?" and
 * "Somebody else signs in on that laptop: do they see my workout?" Before: it stood still for ever, and the next person had it in front of them.
 */
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { byId, storage } from './page-dom.ts';
import { KEY, memoryStorage, StrengthStore } from '../../src/strength/store.ts';
import { K } from '../../src/saved-keys.ts';
import { WHERE } from '../../src/home/where.ts';
import { asker } from '../../src/home/sync.ts';
import { LiveOut } from '../../src/strength/second-screen.ts';
import { WarmUp } from '../../src/strength/warm-up.ts';
import { Pace } from '../../src/strength/pace.ts';
import { Session } from '../../src/strength/session.ts';
import { buildSteps } from '../../src/strength/planner.ts';
import { dayPlan } from '../../src/strength/build-up.ts';
import { home } from '../../tools/home/stand-in.mts';
import { madeUp } from '../../tools/types/made-up.mts';

const T = Date.UTC(2026, 11, 28, 15);
const real = { wait: globalThis.setTimeout };
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: T }); // before the pages load: a clock of theirs left going keeps this file from ending
document.querySelector ??= () => null; // the theme asks for its color as it loads
await import('../../src/theme.ts');
delete document.querySelector;
const { takeCard } = await import('../../src/home/signin.ts');
const h = home();
const signIn = async (email) => { const s = memoryStorage(); await takeCard(h.card(email), { home: WHERE.home, storage: s, get: h.fetch }); return s.getItem(K.homeSignIn); };
const settle = () => new Promise((ok) => { real.wait(ok, 3); }); // squeezing takes real time, whatever the page's clock says
const go = async (sec) => { for (let i = 0; i < sec * 4; i += 1) { mock.timers.tick(250); await settle(); } };
/** The page's clock goes on until it is so, 30 s at most. */
const until = async (so) => { for (let i = 0; i < 120 && !so(); i += 1) await go(0.25); };
const up = () => ({ workout: !byId.live.hidden, plan: !byId.pick.hidden, says: byId.follow.hidden ? '' : byId['follow-say'].textContent });

test('the workout of the phone comes up by itself, goes when they sign out, and is nobody else’s', async () => {
  AbortSignal.timeout = () => undefined;
  const { fetch } = globalThis;
  globalThis.fetch = madeUp(async (u: (string | URL | Request) & { url?: string }, o) => (String(u.url ?? u).startsWith('data:') ? fetch(u, o) : String(u).startsWith(WHERE.home) ? h.fetch(u, o) : { ok: false }));
  Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'test' }, configurable: true });
  (document as { visibilityState: string }).visibilityState = 'visible';
  storage.set(KEY, JSON.stringify({ startAt: 1, buddy: false, gearSeen: true, usual: { at: 0, weights: {} } }));
  storage.set(K.homeSignIn, await signIn('rider@example.com'));
  const s = new StrengthStore(memoryStorage(), T), plan = dayPlan('u4a', { ...s.data, kit: s.kit, lifts: {}, sessions: [], now: T });
  const w: { workout: typeof plan, dayId: string, session: Session, count: null, hurt?: WarmUp, pace?: Pace } = { workout: plan, dayId: 'u4a', session: new Session(buildSteps(plan, { superset: true, kit: s.kit })), count: null };
  const out = new LiveOut({ ask: asker(WHERE.home, JSON.parse(await signIn('rider@example.com')).token, h.fetch) });
  await import('../../src/strength/main.ts');
  await settle();
  await go(2);
  w.hurt = new WarmUp({ kit: s.kit }); // the two minutes before it: he shows them there as well
  w.hurt.tap('go');
  await out.tick(w, Date.now());
  await until(() => byId.exercise.textContent === 'Arm swings');
  assert.deepEqual([up().workout, byId.live.dataset.screen, byId.exercise.textContent], [true, 'warm', 'Arm swings']);
  assert.match(byId.label.textContent, /^1:5\d left, then slow squats$/);
  w.hurt.tap('skip');
  w.session.start(Date.now());
  await out.tick(w, Date.now());
  await until(() => byId.live.dataset.screen !== 'warm');
  assert.notEqual(byId.live.dataset.screen, 'warm');
  assert.deepEqual(up(), { workout: true, plan: false, says: 'Following your phone' });
  const clock = (t) => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/ [AP]M/, '');
  assert.notEqual(byId.left.textContent, `Done by ${clock(Date.now())}`, 'done by now, with a whole workout to come (Dec 30)');
  w.pace = new Pace(w.session.steps, Date.now() + 7 * 60000); // the phone runs late
  await out.tick(w, Date.now());
  await until(() => byId.left.textContent === `Done by ${clock(w.pace.shown)}`);
  assert.equal(byId.left.textContent, `Done by ${clock(w.pace.shown)}`, 'the time the phone has');
  w.session.done(Date.now()); // the rest ran out, and the phone waits for "ready": its clock stands, so nothing else tells this screen (Dec 31: 0:00 on the TV, and nobody began)
  await out.tick(w, Date.now(), true);
  await until(() => byId.live.dataset.screen === 'rest');
  assert.equal(byId.live.dataset.held, 'false', 'it rests, whatever comes after');
  await out.tick(w, Date.now() + 1000, true, 'Say “ready”');
  await until(() => byId.live.dataset.held === 'true');
  assert.deepEqual([byId.live.dataset.held, byId.clock.textContent], ['true', 'Say “ready”'], 'the word that stands on the phone');
  await out.tick(w, Date.now() + 1000, false);
  await until(() => byId.live.dataset.held !== 'true');
  assert.match(byId.clock.textContent, /^\d+:\d\d$/);
  const kept = storage.get(KEY);

  storage.delete(K.homeSignIn); // in another tab
  await until(() => up().plan);
  assert.deepEqual(up(), { workout: false, plan: true, says: '' });

  storage.set(K.homeSignIn, await signIn('partner@example.com'));
  w.session.start(Date.now());
  await out.tick(w, Date.now());
  await go(8);
  assert.deepEqual(up(), { workout: false, plan: true, says: '' });
  assert.deepEqual(JSON.parse(storage.get(KEY)).lifts, JSON.parse(kept).lifts, 'it left something of the workout here');
});
