/**
 * A lift going round for ever: one contained part, the same wherever a lift is shown. He does the rep at a set's own pace and it ends exactly where it began, so nobody
 * can say where the round starts.
 *
 *   <lift-loop lift="row" view="angles"></lift-loop>      attributes: view="front", or "angles": a rep from the front, then one from the side, or "close": a rep seen from close by (lifter3d/close/), or "rep": one rep from the lift's own side (lifter3d/how/), or "in": getting into it (lifter3d/way-in/), or "pair": the rep right and wrong at the same time (lift-pair.ts); plain: no light; lead: the one that matters on this page (today's first lift)
 *   loop.waitAt = 2.25; loop.hurry()                            he stands still a beat longer at that second of every round (null: nowhere), and gets there fast this once
 *   hasLoop('row', { view: 'angles' })                          is there one? Without one the page shows its still picture (strength/stills.ts)
 *
 * The rules, the same everywhere:
 *   - Always a square (seen from close by: upright), as wide as its place. The page gives it room, never another crop.
 *   - A still picture first: the far end of the rep, light and all. It is the round's own first picture, so it starts and stops without a jump.
 *   - One at a time on a page: the one touched, else the lead, else the only one there. The others stand still in their best pose.
 *   - It plays while it is in view. Sent to rest, it finishes its round first. A tap on the one that plays rests it, a tap on another plays that one.
 *   - Every round is the same: the same marks at the same moments, nothing kept for a first time. Who missed it watches four seconds more.
 *   - A device that asks for less motion gets the still; a tap still plays it.
 *   - The words of the light stand on the page, not in the film: sharp at any size, and gone where they'd be too small to read (lift-loop.css).
 * The films are drawn from the live 3D lifter beforehand (tools/lifter3d/loops.mts; why a film: docs/adr/0114).
 */
import { LOOPS } from './lifter3d/loops/index.ts';
import { CLOSE } from './lifter3d/close/index.ts';
import { HOW } from './lifter3d/how/index.ts';
import { makePair } from './lift-pair.ts';
import { wears } from './strength/wears.ts';

/** A lift's rep, one side, no words of its own: the films of the how-to pages (tools/lifter3d/how.mts). */
const REPS = Object.fromEntries(Object.entries(HOW).filter(([, h]) => h.film).map(([id, h]) => [`${id}-rep`, { mp4: id, webp: h.steps.start, words: [], says: '' }]));
/** A lift right and wrong together: one film from the far end of the rep round to it again, so its still is the moment that shows the difference. */
const PAIRS = Object.fromEntries(Object.entries(HOW).filter(([, h]) => h.pair).map(([id, h]) => [`${id}-pair`, { mp4: `${id}-pair`, webp: `${id}-pair`, json: `${id}-pair`, pair: h.pair, words: [], says: '' }]));
/** The way into a lift, as a film of its own (tools/lifter3d/way-in.mts): its still is the how-to page's picture of that step. */
const WAYS = { 'db-bench-in': { mp4: 'db-bench', webp: HOW['db-bench'].steps['setup-2'], words: [], says: '' } };
/* any of them can be asked for: by the lift he is on */ const ALL = { ...LOOPS, ...CLOSE, ...REPS, ...PAIRS, ...WAYS };
export const loopKey = ({ lift, view = null, plain = false }) => // view: 'angles': a rep from each side, and the camera's way between them
  [lift, view, plain && 'plain'].filter(Boolean).join('-');
export const hasLoop = (lift, o = {}) => Boolean(ALL[loopKey({ lift, ...o })]);
/** Do words stand on the film itself? Then the page puts none under it. */
export const saysItself = (lift, o = {}) => ALL[loopKey({ lift, ...o })]?.words.length > 0;
/** Where a film or its still lies: of him in the tank, or bare if that was chosen, so only that one is ever fetched. */
export const file = (key, end) => new URL((REPS[key] ?? PAIRS[key] ?? WAYS[key]) ? `./lifter3d/${WAYS[key] && end === 'mp4' ? 'way-in' : 'how'}/${wears() === 'bare' && end !== 'json' ? 'bare/' : ''}${ALL[key][end]}.${end}` : CLOSE[key] ? `./lifter3d/close/${CLOSE[key].file}.${end}` : `./lifter3d/loops/${wears() === 'bare' ? 'bare/' : ''}${key}.${end}`, import.meta.url).href;

/** The still of a lift's film from that view. */
export const stillOf = (lift, view) => file(loopKey({ lift, view }), 'webp');

/**
 * Which one plays. @param all in the page's own order; touched: when he last asked for it, 0 never
 * @param calm the device asks for less motion @returns its place in the list, or -1
 */
export function whoPlays(all: {seen: boolean, lead: boolean, touched: number, rested: boolean}[], calm: boolean = false): number {
  const there = all.map((x, i) => ({ ...x, i })).filter((x) => x.seen && !x.rested), asked = there.filter((x) => x.touched).sort((a, b) => b.touched - a.touched)[0];
  if (asked) return asked.i; if (calm) return -1;
  return (there.find((x) => x.lead) ?? (all.length === 1 ? there[0] : null))?.i ?? -1;
}
/** How much of a word shows at t seconds into the round, 0..1. Its time may run over the end into the next round. */
export function wordAt({ from, to }, t, sec, ease = 0.25) {
  const long = (((to - from) % sec) + sec) % sec, into = (((t - from) % sec) + sec) % sec;
  return into > long ? 0 : Math.min(1, into / ease, (long - into) / ease);
}

/** How long he waits at the second a page asked for, ms, and how fast he gets there when it has just asked. */
export const WAIT = 1200, HURRY = 2.5;
/** Did the film just pass that second? A picture may come late, and the round begin again in between. */
export const passed = (at, was, t) => at != null && (t >= was ? was < at && at <= t : was < at || at <= t);

const page = { all: new Set<LiftLoop>(), eye: null };
const calm = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
const inOrder = () => [...page.all].sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
function settle() { const all = inOrder(), who = whoPlays(all.map((x) => x.asks), calm()); all.forEach((x, i) => (i === who ? x.go() : x.rest())); }
const eye = () => (page.eye ??= new IntersectionObserver((list) => { for (const e of list) for (const l of page.all) if ((l.frame ?? l) === e.target) l.asks.seen = e.isIntersecting; settle(); }, { threshold: 0.5 }));

class LiftLoop extends ((globalThis.HTMLElement ?? Object) as typeof HTMLElement) {
  declare is_: any; declare key: string; declare still: any; declare words: any; declare wired: boolean; declare frame: any;
  declare pair: any; declare fits: any; declare stands: ReturnType<typeof setTimeout>|null; declare film: any; declare blob: string;
  declare coming: any; declare ticks: any;
  asks = { seen: false, lead: false, touched: 0, rested: false };
  connectedCallback() {
    const key = loopKey({ lift: this.getAttribute('lift'), view: this.getAttribute('view'), plain: this.hasAttribute('plain') }); this.is_ = ALL[key]; this.key = key; if (!this.is_) return;
    this.asks.lead = this.hasAttribute('lead');
    this.still = Object.assign(new Image(...(this.is_.size ?? [1080, 1080])), { src: file(key, 'webp'), alt: this.is_.says, decoding: 'async' });
    this.words = this.is_.words.map((w) => { const n = Object.assign(document.createElement('span'), { textContent: w.text }); n.setAttribute('aria-hidden', 'true'); n.style.cssText = `left:${w.x * 100}%;top:${w.y * 100}%`; return n; });
    this.replaceChildren(this.still, ...this.words); if (this.is_.pair) this.twice(key);
    this.say(0); this.dataset.state = 'still';
    if (!this.wired) {
      this.wired = true; const touch = (on) => { Object.assign(this.asks, { touched: on ? performance.now() : 0, rested: false }); settle(); };
      this.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && touch(true)); this.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && touch(false));
      this.addEventListener('click', () => { if (this.dataset.state !== 'plays') return touch(true); Object.assign(this.asks, { touched: 0, rested: true }); settle(); });
    }
    page.all.add(this); this.frame = this.closest('.st-rep') ?? this; eye().observe(this.frame); // in a frame smaller than the film it is the frame that is seen
  }
  /** Both at once: the film and its still are only looked at, the page sees what is drawn from them. */
  twice(key) {
    const pair = (this.pair = makePair(this, this.is_.pair)), again = () => this.say(this.film?.currentTime ?? 0); this.still.addEventListener('load', again);
    fetch(file(key, 'json')).then((r) => (r.ok ? r.json() : null)).then((lines) => { pair.lines = lines; again(); }, () => {});
    (this.fits = new ResizeObserver(() => pair.sizes())).observe(this);
  }
  waitAt = null;
  hurry() { this.on(); if (this.film) this.film.playbackRate = this.waitAt == null || calm() ? 1 : HURRY; }
  /** He stands here a beat, then goes on. */
  stand(v) { v.pause(); v.playbackRate = 1; this.stands = setTimeout(() => this.on(), WAIT); }
  on() { if (!this.stands) return; clearTimeout(this.stands); this.stands = null; const v = this.film; if (!v || this.dataset.state === 'still') return; v.play().then(() => this.watch(v), () => {}); }
  /** Something else moves on the page: this one ends its round and rests, or may go on. */
  hold(on) { Object.assign(this.asks, { touched: 0, rested: on }); settle(); }
  disconnectedCallback() { page.all.delete(this); this.fits?.disconnect(); this.pair = this.fits = null; page.eye?.unobserve(this.frame ?? this); this.film?.pause(); clearTimeout(this.stands); this.stands = null; if (this.blob) URL.revokeObjectURL(this.blob); this.film = this.blob = this.coming = null; this.asks.seen = false; settle(); }
  say(t) { this.pair?.draw(this.film?.readyState > 1 ? this.film : this.still, t); this.is_.words.forEach((w, i) => { this.words[i].style.opacity = wordAt(w, t, this.is_.sec); }); }
  /** The whole film before the first picture moves: it never waits halfway round, and it is kept for a gym with no signal (sw.ts). */
  load() {
    return (this.coming ??= fetch(file(this.key, 'mp4')).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.blob(); }).then((b) => {
      if (!this.isConnected) return; this.blob = URL.createObjectURL(b);
      const v = Object.assign(document.createElement('video'), { muted: true, playsInline: true, loop: true, src: this.blob, disablePictureInPicture: true }); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
      v.addEventListener('ended', () => { v.currentTime = 0; v.loop = true; this.say(0); this.dataset.state = 'still'; });
      this.film = v; this.still.after(v);
    }).catch(() => { this.coming = null; })); // no film: the still picture stays
  }
  async go() {
    if (this.dataset.state === 'plays') { if (this.film) this.film.loop = true; return; }
    this.dataset.state = 'plays'; await this.load(); const v = this.film; if (!v) { this.dataset.state = 'still'; return; } if (this.dataset.state !== 'plays') return;
    v.loop = true; try { await v.play(); } catch { this.dataset.state = 'still'; return; }
    this.watch(v);
  }
  /** The words follow the picture that is on the screen, not the film's clock: a slow device shows a picture late, and a word for one side would stand on the other. */
  watch(v) {
    const mine = (this.ticks = {}), next = (f) => (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(f) : requestAnimationFrame(f)); let was = v.currentTime;
    const tick = (_?, shown?) => {
      if (v !== this.film || v.paused || mine !== this.ticks) return; const t = shown?.mediaTime ?? v.currentTime, here = passed(this.waitAt, was, t);
      was = t; this.say(t); if (here) this.stand(v); else next(tick);
    }; tick();
  }
  rest() {
    if (this.dataset.state !== 'plays') return; const v = this.film; if (this.asks.seen) this.on(); else { clearTimeout(this.stands); this.stands = null; }
    if (v && this.asks.seen && !v.paused) { v.loop = false; this.dataset.state = 'ends'; return; } // it finishes its round: 'ended' puts it back
    v?.pause(); if (v) v.currentTime = 0; this.say(0); this.dataset.state = 'still';
  }
}
if (globalThis.customElements && !customElements.get('lift-loop')) customElements.define('lift-loop', LiftLoop);
