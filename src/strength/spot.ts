/**
 * Back puts you where you were (Eric, Dec 30: "when I hit back, it basically takes me to the top of the screen each time instead of
 * preserving the spot that I've scrolled at"). Every lifting screen is one page with the others hidden, so when Chrome puts the scroll
 * back by itself the first screen isn't there yet, the page is short, and it lands at the top. So places.ts keeps the spot with the step
 * that is left, and once the screen is up again it is put back here, for every screen alike.
 *
 * The spot is how far down, and which piece stood in the middle: with something above it gone or grown meanwhile, the piece counts.
 */
const PIECE = '.st-lift-card[data-ex], [id]';
/** It is held this long, ms, while pictures come in and push things about; longer where the page is still too short to get there. A touch ends it. */
const HOLD_MS = 1200;
const SHORT_MS = 5000;
/** One frame counts for no more than this, ms: a slow phone that stands still for two seconds has held nothing meanwhile. */
const FRAME_MS = 100;
const win = globalThis;
const now = () => win.performance?.now?.() ?? Date.now();

const find = (piece) => (piece.ex ? document.querySelector(`.st-lift-card[data-ex="${piece.ex}"]`) : document.getElementById(piece.id));
/** Does it stay put while the page scrolls? Then it says nothing about how far down we are. */
function stuck(node) {
  for (let n = node; n && n !== document.body; n = n.parentElement) if (/fixed|sticky/.test(getComputedStyle(n).position)) return true;
  return false;
}

/** Where the page stands now. */
export function spotNow(): {y: number, piece?: {id?: string, ex?: string, at: number}} {
  const y = Math.round(win.scrollY ?? 0);
  if (!y || !document.elementFromPoint) return { y };
  const node = document.elementFromPoint(win.innerWidth / 2, win.innerHeight / 2)?.closest(PIECE);
  if (!node || node === document.body || stuck(node)) return { y };
  return { y, piece: { ...(node.dataset.ex ? { ex: node.dataset.ex } : { id: node.id }), at: Math.round(node.getBoundingClientRect().top) } };
}

let tapped = null; // the spot at the last tap, taken before anything it does hides the screen
win.addEventListener?.('click', () => { tapped = { ...spotNow(), when: now() }; }, true);
/** The spot of the screen being left: as it was at the tap that leaves it, or now. */
export function spotLeft() {
  const { when, ...spot } = tapped && now() - tapped.when < 1000 ? tapped : spotNow();
  tapped = null;
  return spot;
}

let held = null;
export const letGo = () => { held = null; };
for (const type of ['pointerdown', 'touchstart', 'wheel', 'keydown']) win.addEventListener?.(type, letGo, { capture: true, passive: true });

/** One step towards the spot. @returns there */
function step({ y, piece }: ReturnType<typeof spotNow>): boolean {
  const node = piece ? find(piece) : null, seen = node?.getClientRects?.().length;
  const want = Math.max(0, seen ? win.scrollY + node.getBoundingClientRect().top - piece.at : y);
  if (Math.abs(want - (win.scrollY ?? 0)) > 1) win.scrollTo?.({ top: want, behavior: 'instant' });
  return Math.abs(want - (win.scrollY ?? 0)) <= 1;
}

/** To this spot, and held there while the page settles. */
export function backTo(spot: ReturnType<typeof spotNow>) {
  const mine = (held = spot);
  let spent = 0, last = now();
  const turn = () => {
    if (held !== mine) return;
    const there = step(mine);
    if (!mine.y) return void (held = null); // nothing above the top can push it about
    spent += Math.min(now() - last, FRAME_MS); last = now();
    if (spent < (there ? HOLD_MS : SHORT_MS)) win.requestAnimationFrame?.(turn);
    else held = null;
  };
  turn();
}
