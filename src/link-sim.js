/**
 * Group ride in Simulate: a pretend friend, Sam, links with this phone the
 * way a real phone would, so the whole host, join and ride experience can
 * be tried and tested with one phone and no Wi-Fi partner.
 *
 * It has the same shape as the real link (link.js): host, join, finish,
 * send, close, open, onMessage, onState. The codes it makes are real
 * codes (they draw as QR codes and pass expand), so the sheet shows
 * exactly what a rider would see. What it fakes is the other phone:
 *
 *   friendCode  the code on Sam's screen: Sam's reply when you host, the
 *               host code when you join, for the sheet to show in place
 *               of the camera and "scan" after a moment
 *   open        once Sam has scanned your code (join) or you've scanned
 *               Sam's (finish)
 *   send        each packet you send gets Sam's packet back: Sam rides
 *               your share of FTP with a drifting bias (partner.js)
 *
 * Pure apart from timers; tests pass delay 0.
 */

import { expand } from './link-code.js';
import { createPartner, stepPartner } from './partner.js';
import { VERSION } from './duo.js';
import { ran } from './kit/time/clock.js';

/** The simulated friend. */
export const FRIEND = { id: 'sam', name: 'Sam', ftp: 230, maxHr: 188, restHr: 60 };

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const pick = (n, rand) => Array.from({ length: n }, () => B64[Math.floor(rand() * 64)]).join('');
const hex = (n, rand) => Array.from({ length: n }, () => Math.floor(rand() * 16).toString(16)).join('');

/**
 * A code like a phone's, for a pretend phone. 'o' host, 'a' reply.
 * @param {'o'|'a'} type
 * @param {() => number} [rand]
 */
export function fakeCode(type, rand = Math.random) {
  const fp = `${pick(42, rand)}A`; // 32 bytes as base64, last char keeps it whole
  const port = 50000 + Math.floor(rand() * 9999);
  return ['D1', type, pick(4, rand), pick(22, rand), fp, type === 'o' ? 'x' : 'a', `${hex(8, rand)}-${hex(4, rand)}-${hex(4, rand)}-${hex(4, rand)}-${hex(12, rand)}.local@${port}`].join('~');
}

/**
 * A simulated phone link.
 * @param {{delay?: number, rand?: () => number}} [opts] delay: how long Sam
 *   takes to scan a code, in ms
 */
export function createSimLink({ delay = 2500, rand = Math.random } = {}) {
  let isOpen = false;
  let timer = null;
  let sam = null;
  let last = 0;
  const self = {
    sim: true,
    friend: FRIEND,
    /** @type {(raw: string) => void} */ onMessage: () => {},
    /** @type {(state: 'open'|'closed'|'failed') => void} */ onState: () => {},
    get open() { return isOpen; },
    /** The code on Sam's screen: Sam's reply when you host, Sam's host code when you join. */
    friendCode: null,
    host, join, finish, send, close,
  };

  const openSoon = (ms) => {
    clearTimeout(timer);
    timer = setTimeout(() => { isOpen = true; sam = createPartner(rand, FRIEND); self.onState('open'); }, ms);
  };

  async function host() {
    close();
    self.friendCode = fakeCode('a', rand);
    return fakeCode('o', rand);
  }

  async function join(code) {
    if (expand(code)?.type !== 'offer') throw new Error('That is not a host code');
    openSoon(delay);
    return fakeCode('a', rand);
  }

  async function finish(code) {
    if (expand(code)?.type !== 'answer') throw new Error('That is not a reply code');
    openSoon(Math.min(delay, 800));
  }

  /** Your packet in, Sam's packet back, as a real phone's would arrive. */
  function send(text) {
    if (!isOpen) return;
    let you;
    try { you = JSON.parse(text); } catch { return; }
    const now = you.t || Date.now();
    const dt = last ? ran(now, last) / 1000 : 1;
    last = now;
    stepPartner(sam, you.p ?? null, dt, you.c ?? null, FRIEND);
    const on = Boolean(you.p);
    self.onMessage(JSON.stringify({
      v: VERSION, id: FRIEND.id, n: FRIEND.name, t: now,
      p: on ? Math.round(sam.pct * 100) / 100 : null, w: on ? sam.watts : null,
      h: Math.round((sam.hr / FRIEND.maxHr) * 100) / 100, b: Math.round(sam.hr), c: sam.rpm || null,
    }));
  }

  function close() {
    clearTimeout(timer);
    const was = isOpen;
    isOpen = false;
    last = 0;
    if (was) self.onState('closed');
  }

  return self;
}

/** Sam: the simulated friend this page links with while Simulate is on. */
export const simPeer = createSimLink();

/** Is this page simulating? Simulate's switch on the start screen. */
export const simulating = () => globalThis.document?.body?.dataset?.sim === 'true';
