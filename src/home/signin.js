/**
 * Swapping Google's card for a sign-in of this device's own (ADR 0067), and keeping it. The page You does both; for Lifting on
 * the owner's laptop one window does the first and the page that opened it the second (laptop.js, ADR 0104).
 */
import { K } from '../saved-keys.js';
import { asker } from './sync.js';
import { doubt } from './follow.js';

/** Why a sign-in didn't work, in words. */
export const refusal = (status) => ({ 403: 'That Google account isn’t on the invite list. Ask the person who sent you here.', 401: 'Google’s sign-in didn’t come through. Try once more.' }[status] ?? 'Couldn’t reach the sign-in just now. Try again in a minute.');

const web = globalThis.fetch?.bind(globalThis);

/** @param {string} credential Google's signed card @returns {Promise<{token: string, person: number, who: string}|{said: string}>} */
export async function swapCard(credential, { home, get = web }) {
  let res;
  try {
    res = await get(`${home}/signin`, { method: 'POST', body: JSON.stringify({ credential }), credentials: 'omit', signal: AbortSignal.timeout(20_000) });
  } catch {
    return { said: refusal(0) };
  }
  if (!res.ok) return { said: refusal(res.status) };
  const { token, person, who } = await res.json();
  return { token, person, who };
}

/** Which account a card is for, to show and nothing else: only the home can tell whether it is a true one. @param {string} credential @returns {string} its address, or '' */
export function cardEmail(credential) {
  try {
    const { email } = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
    return typeof email === 'string' ? email : '';
  } catch {
    return '';
  }
}

/** Give a sign-in back that nobody will use. */
export const giveBack = (token, { home, get = web }) => asker(home, token, get)('/signin', { method: 'DELETE' }).catch(() => {});

/**
 * Keep it on this device. What is already here belongs to whoever signed in first: someone else's sign-in would mix the two,
 * so it is turned down. email: kept where the page says which account it is (the laptop); theirs: what is said then. @returns {Promise<string>} '' when signed in, else what to say
 */
export async function keepSignIn({ token, person, who, email }, { home, storage, get = web, theirs = 'The rides and lifts on this device belong to another account. Sign in with that one.' }) {
  const was = storage.getItem(K.homeWas);
  if (was && was !== who) {
    await giveBack(token, { home, get });
    return theirs;
  }
  storage.setItem(K.homeWas, who);
  storage.setItem(K.homeSignIn, JSON.stringify({ token, person, who, ...(email && { email }) }));
  doubt(storage); // what was saved or thrown away while signed out, no note says
  return '';
}

/** Both, on one page. @returns {Promise<string>} '' when signed in, else what to say */
export async function takeCard(credential, { home, storage, get }) {
  const got = await swapCard(credential, { home, get });
  return got.said ?? keepSignIn(got, { home, storage, get });
}
