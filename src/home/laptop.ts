/**
 * Signing in Lifting on the owner's own laptop (ADR 0104). Google signs people in at the public address only, and that page runs
 * at http://localhost:8765 (tools/local/serve.mts). So it opens a small window of the public page You, which swaps Google's card
 * for a sign-in, hands it to that one address and keeps nothing. From then on the laptop copies like any other device.
 */
import { cardEmail, giveBack, keepSignIn, swapCard } from './signin.ts';

const SIGN_IN = 'sign-in';
const ANSWER = 'sign-in-answer';
/** The page that opened the window answers at once: later than this, nobody is there. */
const ANSWER_MS = 5000;

/**
 * In the small window: Google's card for a sign-in, to the laptop's page and nobody else. The browser delivers it only if the page that opened
 * this window is at that address. Without an answer from there the sign-in is given back.
 * @param {{home: string, laptop: string, opener: Window, get?: typeof fetch, win?: Window, waitMs?: number}} o
 * @returns '' when the laptop has it, else what to say
 */
export async function handOver(credential, { home, laptop, opener, get, win = globalThis, waitMs = ANSWER_MS }: {home: string, laptop: string, opener: Pick<Window, 'postMessage'>, get?: typeof fetch, win?: Pick<Window, 'addEventListener'|'removeEventListener'>, waitMs?: number}): Promise<string> {
  const got = await swapCard(credential, { home, get });
  if (got.said) return got.said;
  const said = await new Promise<string|null>((ok) => {
    let timer;
    const end = (answer) => {
      clearTimeout(timer);
      win.removeEventListener('message', hear);
      ok(answer);
    };
    const hear = (e) => { if (e.origin === laptop && e.source === opener && e.data?.domestique === ANSWER) end(String(e.data.said ?? '')); };
    win.addEventListener('message', hear);
    timer = setTimeout(() => end(null), waitMs);
    opener.postMessage({ domestique: SIGN_IN, ...got, email: cardEmail(credential) }, laptop);
  });
  if (said !== null) return said;
  await giveBack(got.token, { home, get });
  return 'Lifting on your laptop didn’t answer. Close this window and press Sign in there again.';
}

/** The lifts here went to another account before: it isn't mixed, and there is a way over. */
const THEIRS = 'The lifts on this laptop are in another account. Sign in with that one, then press “Use another account”.';

/** Is this what the window hands over? */
const isSignIn = (d) => d?.domestique === SIGN_IN && /^\w{20,200}$/.test(typeof d.token === 'string' ? d.token : '') && Number.isSafeInteger(d.person) && typeof d.who === 'string' && (d.email === undefined || (typeof d.email === 'string' && d.email.length <= 320));

/**
 * On the laptop's page: open that window and keep what it hands over. Call it in the tap itself, or the browser blocks the window.
 * @returns '' when signed in, null when the window was closed first, else what to say
 */
export function signInByWindow({ where, storage, win = globalThis, get, every = 500 }: {where: {home: string, door: string}, storage: ReadsShelf, win?: Pick<Window, 'addEventListener'|'removeEventListener'> & {open?: Window['open']}, get?: typeof fetch, every?: number}): Promise<string|null> {
  const from = new URL(where.door).origin;
  const small = win.open(where.door, 'domestique-sign-in', 'popup,width=500,height=720');
  if (!small) return Promise.resolve('Chrome blocked the window. Allow pop-ups for this page, at the right of the address, and press it again.');
  return new Promise((ok) => {
    let timer;
    const end = (said) => {
      clearInterval(timer);
      win.removeEventListener('message', hear);
      ok(said);
    };
    const hear = async (e) => {
      if (e.origin !== from || e.source !== small || !isSignIn(e.data)) return;
      clearInterval(timer);
      win.removeEventListener('message', hear);
      const { token, person, who, email } = e.data;
      const said = await keepSignIn({ token, person, who, email }, { home: where.home, storage, get, theirs: THEIRS }).catch(async () => {
        await giveBack(token, { home: where.home, get });
        return 'There was no room to keep the sign-in on this laptop.';
      });
      small.postMessage({ domestique: ANSWER, said }, from);
      end(said);
    };
    win.addEventListener('message', hear);
    timer = setInterval(() => { if (small.closed) end(null); }, every);
  });
}
