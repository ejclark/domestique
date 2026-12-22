/**
 * What a thumb does and what counts as a pass, apart from the device plumbing in run.mjs so it can be tested
 * without one.
 */

/**
 * The presses. `drift` is how far the thumb rolls while it is down, in CSS px (a sweaty thumb never lands and lifts
 * on one point); `paused`: the ride is paused first, since that is when Finish shows; `key`: the phone holds a (made-up)
 * Claude key, since that is when the coach's strip shows; `hold` is how
 * long it stays down. `want` is what must have happened by the end: the ride stopped, it paused, or nothing changed.
 */
export const CASES = [
  { id: 'stop-still', name: 'hold Finish, thumb still', button: 'start', paused: true, hold: 1500, drift: 0, want: 'stopped' },
  { id: 'stop-roll', name: 'hold Finish, thumb rolls 14 px', button: 'start', paused: true, hold: 1500, drift: 14, want: 'stopped' },
  { id: 'stop-brush', name: 'brush Finish', button: 'start', paused: true, hold: 80, drift: 0, want: 'nothing' },
  { id: 'stop-slip', name: 'hold Finish, thumb slides onto Resume', button: 'start', paused: true, hold: 1500, drift: -190, want: 'nothing' },
  { id: 'pause-roll', name: 'hold Pause, thumb rolls 14 px', button: 'pause', hold: 1500, drift: 14, want: 'paused' },
  { id: 'pause-tap', name: 'tap Pause', button: 'pause', hold: 80, drift: 0, want: 'paused' },
  { id: 'strip-roll', name: "hold the coach's strip, thumb rolls 14 px", button: 'talk-go', key: true, hold: 1500, drift: 14, want: 'nothing' },
];

/** The thumb lands, settles past Android's long-press time (about 500 ms), then rolls in this many small moves. */
const SETTLE_MS = 600;
const STEPS = 4;

/**
 * The device shell line for one press: finger down, small moves sideways once it has settled, finger up.
 * @param {{x: number, y: number}} at screen px
 * @param {{hold: number, drift: number}} c @param {number} dpr screen px per CSS px
 */
export function pressScript(at, { hold, drift }, dpr) {
  const line = [`input motionevent DOWN ${at.x} ${at.y}`];
  if (!drift) line.push(`sleep ${hold / 1000}`);
  else {
    line.push(`sleep ${SETTLE_MS / 1000}`);
    for (let i = 1; i <= STEPS; i++) line.push(`input motionevent MOVE ${Math.round(at.x + (drift * dpr * i) / STEPS)} ${at.y}`);
    line.push(`sleep ${(hold - SETTLE_MS) / 1000}`);
  }
  const end = Math.round(at.x + drift * dpr);
  return [...line, `input motionevent UP ${end} ${at.y}`].join('; ');
}

/**
 * Did the press do its job? Any selected words fail, whichever button it was.
 * @param {{want: string}} c
 * @param {{events: {ev: string, text?: string}[], selection: string, riding: boolean, pausedChanged: boolean}} seen
 * @returns {{pass: boolean, why: string}}
 */
export function verdict(c, seen) {
  const why = [];
  if (!seen.events.some((e) => e.ev === 'pointerdown')) why.push('the press never reached the page');
  const words = seen.events.find((e) => e.ev === 'selected')?.text ?? seen.selection;
  if (words) why.push(`it selected "${words}"`);
  if (c.want === 'stopped' && seen.riding) why.push(`the ride didn't stop${seen.events.some((e) => e.ev === 'pointercancel') ? ' (Android cancelled the press)' : ''}`);
  if (c.want !== 'stopped' && !seen.riding) why.push('the ride stopped');
  if (c.want === 'paused' && !seen.pausedChanged) why.push("the ride didn't pause");
  if (c.want === 'nothing' && seen.pausedChanged) why.push('the ride paused');
  return { pass: !why.length, why: why.join('; ') };
}
