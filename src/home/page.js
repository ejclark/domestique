/**
 * The page "Your devices" (devices.html, ADR 0067). It answers: is this copied, what goes and what stays, how do I stop it?
 * Google's sign-in script loads here and nowhere else, and only while signed out.
 */
import { WHERE } from './where.js';
import { K, phone, records } from '../saved.js';
import { asker, markOf, signedIn } from './sync.js';
import { copyNow, homeLine } from './follow.js';
import { applyTheme } from '../theme.js';
import { setupUpdateNote } from '../update-note.js';

const GOOGLE = 'https://accounts.google.com/gsi/client';

/** What to say after a round. @param {{did: string, sent?: number, got?: number}} r */
export function roundLine({ did, sent = 0, got = 0 }) {
  const n = (x, w) => `${x} ${w}`;
  if (did === 'all') return sent + got ? `Done: ${[sent && n(sent, 'sent'), got && n(got, 'fetched')].filter(Boolean).join(', ')}.` : 'Everything is copied.';
  if (did === 'stopped') return 'A ride or lift is still open. Save or finish it, and copying goes on.';
  if (did === 'signed-out') return 'This device was signed out. Sign in to go on copying; what is here stays here.';
  if (did === 'later') return 'Couldn’t reach the copy just now. Everything is safe on this device, and it tries again by itself.';
  return '';
}

/** Why a sign-in didn't work, in words. */
export const refusal = (status) => ({ 403: 'That Google account isn’t on the invite list. Ask the person who sent you here.', 401: 'Google’s sign-in didn’t come through. Try once more.' }[status] ?? 'Couldn’t reach the sign-in just now. Try again in a minute.');

const GOES = '<p><b>Copied:</b> finished rides (time, power, heart rate, cadence, speed) and finished lifts, with your email so it knows you.</p>'
  + '<p><b>Stays here:</b> your coach and intervals.icu keys, what you say to the coach, and a ride or lift still open.</p>'
  + '<p><b>Who can see it:</b> you, on your devices. The person who runs Domestique and Cloudflare, which stores it, could technically read it too.</p>'
  + (WHERE.notes ? '<p><b>Ride feedback you send</b> goes on a public list on GitHub, without your name, and stays there.</p>' : '');

/** The page's words and buttons. @param {{where: object, me: object|null, mark: object, counts: {ride: number, lift: number}, said: string, sure: boolean}} s */
export function pageHtml({ where, me, mark, counts, said, sure }) {
  const say = `<p id="dv-said" class="dv-said" role="status">${said}</p>`;
  const has = `${counts.ride} ${counts.ride === 1 ? 'ride' : 'rides'} and ${counts.lift} ${counts.lift === 1 ? 'lift' : 'lifts'}`;
  if (!where.home) return '<h1>Not open yet</h1><p>Your rides and lifts are saved on this device only.</p>';
  if (!me) {
    return `<h1>Your rides and lifts on all your devices</h1><p>This device has ${has}. Sign in and they are copied, now and after each one you finish. Do the same on your other device to see them there.</p>
      <p>Signing in is by invite for now. Without one, every app still works on this device.</p>
      <div id="dv-google" class="dv-google"></div>${say}<div class="dv-what">${GOES}</div>`;
  }
  return `<h1>${homeLine(mark)}</h1><p>This device has ${has}.</p>
    <button class="dv-go" data-do="copy" type="button">Copy now</button>${say}<div class="dv-what">${GOES}</div>
    <div class="dv-ends"><button data-do="out" type="button">Sign out on this device</button>
    ${sure ? '<p>This deletes every copy online and your email, and signs out all your devices. What is on each device stays there. It can’t be undone.</p><button class="dv-bad" data-do="delete" type="button">Yes, delete the copies</button><button data-do="keep" type="button">Keep them</button>'
    : '<button data-do="sure" type="button">Delete the copies online</button>'}</div>`;
}

/**
 * Swap Google's card for this device's own sign-in. Rides already here belong to whoever signed in first: someone else's
 * sign-in on the same device would mix the two, so it is turned down.
 * @returns {Promise<string>} '' when signed in, else what to say
 */
export async function takeCard(credential, { home, storage, get = globalThis.fetch.bind(globalThis) }) {
  let res;
  try {
    res = await get(`${home}/signin`, { method: 'POST', body: JSON.stringify({ credential }), credentials: 'omit', signal: AbortSignal.timeout(20_000) });
  } catch {
    return refusal(0);
  }
  if (!res.ok) return refusal(res.status);
  const { token, person, who } = await res.json();
  const was = storage.getItem(K.homeWas);
  if (was && was !== who) {
    await asker(home, token, get)('/signin', { method: 'DELETE' }).catch(() => {});
    return 'The rides and lifts on this device belong to another account. Sign in with that one.';
  }
  storage.setItem(K.homeWas, who);
  storage.setItem(K.homeSignIn, JSON.stringify({ token, person, who }));
  return '';
}

/** Sign out here, or delete it all. What is on the device stays. @returns {Promise<string>} what to say */
export async function leave(how, { home, storage, get }) {
  const me = signedIn(storage);
  if (!me) return '';
  const ask = asker(home, me.token, get);
  if (how === 'delete') {
    try {
      await ask('/me', { method: 'DELETE' });
    } catch {
      return 'Not deleted: couldn’t reach the copy. Try again in a minute.';
    }
    storage.removeItem(K.homeWas);
    storage.removeItem(K.homeMark);
  } else await ask('/signin', { method: 'DELETE' }).catch(() => {}); // signed out here either way
  storage.removeItem(K.homeSignIn);
  return how === 'delete' ? 'Deleted. The backups behind it run out within 7 days. Your rides and lifts are still on this device.' : 'Signed out here. Your rides and lifts are still on this device.';
}

/** Google's button, drawn by Google's own script. */
async function googleButton(at, client, onCard) {
  if (!globalThis.google?.accounts?.id) {
    await new Promise((ok, no) => {
      const s = Object.assign(document.createElement('script'), { src: GOOGLE, async: true, onload: ok, onerror: () => no(new Error('no Google script')) });
      document.head.append(s);
    });
  }
  const { id } = globalThis.google.accounts;
  id.initialize({ client_id: client, callback: ({ credential }) => onCard(credential), auto_select: false });
  id.renderButton(at, { theme: 'outline', size: 'large', text: 'signin_with', width: 280 });
}

const root = globalThis.document?.getElementById?.('devices');
if (root) {
  applyTheme();
  const s = { where: WHERE, said: '', sure: false };
  const count = async (kind) => ((await records(kind)?.all().catch(() => [])) ?? []).filter((r) => !r.discarded).length;
  const draw = async () => {
    const me = signedIn(phone);
    root.innerHTML = pageHtml({ ...s, me, mark: markOf(phone, me?.person), counts: { ride: await count('ride'), lift: await count('lift') } });
    const at = document.getElementById('dv-google');
    if (at) googleButton(at, WHERE.google, async (card) => { s.said = await takeCard(card, { home: WHERE.home, storage: phone }); if (!s.said) return copy(); return draw(); }).catch(() => { document.getElementById('dv-said').textContent = 'Google’s sign-in didn’t load. Check the connection and open this page again.'; });
  };
  const copy = async () => {
    s.said = 'Copying…';
    await draw();
    s.said = roundLine(await copyNow());
    return draw();
  };
  root.addEventListener('click', async (e) => {
    const what = e.target.closest('[data-do]')?.dataset.do;
    if (!what) return;
    s.sure = what === 'sure';
    if (what === 'copy') return void copy();
    if (what === 'out' || what === 'delete') s.said = await leave(what, { home: WHERE.home, storage: phone });
    draw();
  });
  draw();
  setupUpdateNote();
}
