/**
 * A lift that teaches itself (Eric, Dec 31, 2026: "an animation looping through technique", "no need for the how to button", then "showing good form followed by showing bad form"; docs/adr/0141).
 * One lifter, one film, one camera: he does the rep well, turns into the mistake in the same frame, shows the way in on a lift that has one, and does it well again. After TIMES rounds he just lifts,
 * so a lift somebody knows stays calm. Under him one line, always about what he does at that moment.
 *
 *   <lift-lesson lift="curl"></lift-lesson>     node.words = { right, wrong, cue, way }, node.ways = [picture, ...] before it is put on the page
 *   node.hold()                                 a tap: he stands still, or goes on
 *   node.next()                                 a swipe: on to the next part, and from the calm end back to the mistake
 *   partAt(...)                                 what shows at a second of the round
 *
 * The film is the pair's (lift-pair.ts): both men in it, the right one left. They are alike as the rep starts, so there the one can turn into the other and nobody sees a cut. Without the film his
 * still stands there, doing it well; a device that asks for less motion has that too, and a tap plays it.
 */
import { file, hasLoop } from './lift-loop.ts';
import { paintHalf } from './lift-pair.ts';
import { HOW } from './lifter3d/how/index.ts';

/** Seconds one takes to turn into the other, and the way in; how many rounds show the mistake; how far into the film's still moment he begins, so he moves at once. */
export const TURN = 0.7, IN = 2.8, TIMES = 2, EARLY = 0.4;
/** All of him, a share of the film's picture. */
const WHOLE = [0.03, 0.02, 0.97, 0.98];
const ease = (v) => { const x = Math.max(0, Math.min(1, v)); return x * x * (3 - 2 * x); };

/**
 * What shows c seconds into a round: a rep done well, then one with the mistake. @param sec one rep @param o clean: nothing of the last
 * round's mistake is still there; left: rounds that show the mistake @returns much: how much of the mistake's look is there, 0..1
 */
export function partAt(c: number, sec: number, { clean = true, left = TIMES }: {clean?: boolean, left?: number} = {}): {part: 'rep'|'wrong'|'calm', much: number} {
  if (left > 0 && c >= sec) return { part: 'wrong', much: ease((c - sec) / TURN) };
  return { part: left > 0 ? 'rep' : 'calm', much: clean ? 0 : 1 - ease(c / TURN) };
}
/** The second of the film where the two are alike, in the middle of it: he stands at the start of the rep. @param fold how wrong the wrong one is, over the film */
export function alikeAt(fold: number[], sec: number) {
  const n = fold.length, from = fold.findIndex((v, i) => v === 0 && fold[(i + n - 1) % n] !== 0); if (from < 0) return 0;
  let long = 0; while (long < n && fold[(from + long) % n] === 0) long += 1;
  return (((from + long / 2) / n) % 1) * sec;
}
/** The place the mistake is in, in a frame as wide as his whole picture: both arms where it is in both, else moved toward the middle of him as far as there is room. @returns l, t, r, b */
export function closeBox([l, t, r, b], both, ratio): number[] {
  if (both) return [Math.min(l, 1 - r), t, Math.max(r, 1 - l), b];
  const room = Math.max(0, ((b - t) * ratio - (r - l)) / 2), by = Math.max(-room, Math.min(room, 0.5 - (l + r) / 2));
  return [l + by, t, r + by, b];
}
/** Has this lift all it takes? */
export const hasLesson = (lift) => hasLoop(lift, { view: 'pair' });

const calm = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
const el = (tag, className) => Object.assign(document.createElement(tag), { className });

class LiftLesson extends ((globalThis.HTMLElement ?? Object) as typeof HTMLElement) {
  declare lift: any; declare round: any; declare was: number; declare left: number; declare clean: boolean; declare much: number;
  declare turn: any; declare inAt: number; declare skip: boolean; declare held: any; declare ticks: boolean;
  declare shown: any; declare pic: any; declare canvas: any; declare line: any; declare still: any; declare way: any;
  declare red: string; declare fits: any; declare down: any; declare up: any; declare host: any; declare eye: any;
  declare seen: boolean; declare film: any; declare coming: any; declare blob: string; declare lines: any;
  declare alike: number; declare asked: boolean; declare heldAt: number;
  words: {right?: string, wrong?: string, cue?: string, way?: string} = {}; ways = [];
  connectedCallback() {
    this.lift = this.getAttribute('lift'); if (!hasLesson(this.lift) || this.pic) return;
    Object.assign(this, { round: 0, was: 0, left: TIMES, clean: true, much: 0, turn: 0, inAt: 0, skip: false, held: false, ticks: false, shown: '' });
    this.pic = el('div', 'll-pic'); this.canvas = document.createElement('canvas'); this.line = el('p', 'll-line'); this.still = Object.assign(new Image(), { alt: '', decoding: 'async', src: file(`${this.lift}-pair`, 'webp') });
    this.way = this.ways.length ? el('div', 'll-way') : null; this.way?.append(...this.ways.map((src) => Object.assign(new Image(), { src, alt: '', decoding: 'async' })));
    this.pic.append(this.canvas, ...(this.way ? [this.way] : [])); this.replaceChildren(this.pic, this.line); this.red = getComputedStyle(this).getPropertyValue('--warn').trim() || '#ff5a76';
    this.still.addEventListener('load', () => this.draw()); (this.fits = new ResizeObserver(() => this.draw())).observe(this.pic); this.tell('rep'); this.dataset.state = 'still';
    let ox = 0, oy = 0; const host = this.closest('.st-lift-card') ?? this; // the clear button over him takes the finger
    this.down = (e) => { [ox, oy] = [e.clientX, e.clientY]; }; this.up = (e) => { const dx = e.clientX - ox; if (this.isConnected && dx < -40 && Math.abs(dx) > 2 * Math.abs(e.clientY - oy)) this.next(); };
    host.addEventListener('pointerdown', this.down); host.addEventListener('pointerup', this.up); this.host = host;
    (this.eye = new IntersectionObserver((l) => { this.seen = l.at(-1).isIntersecting; if (this.seen) this.go(); else this.film?.pause(); })).observe(this.pic);
    if (!calm()) this.go();
  }
  disconnectedCallback() {
    this.eye?.disconnect(); this.fits?.disconnect(); this.host?.removeEventListener('pointerdown', this.down); this.host?.removeEventListener('pointerup', this.up); this.film?.pause(); if (this.blob) URL.revokeObjectURL(this.blob);
    this.pic = this.film = this.coming = this.blob = null;
  }
  /** The whole film before he moves, as every film here (lift-loop.ts): it never waits halfway, and can be wound to any second. */
  load() {
    const get = (end, as) => fetch(file(`${this.lift}-pair`, end)).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r[as](); });
    const place = this.pic, off = () => this.pic !== place; // taken off the page, or put back anew, while it came
    return (this.coming ??= Promise.all([get('mp4', 'blob'), get('json', 'json')]).then(([b, lines]) => new Promise<void>((ok, no) => {
      if (off()) return no(new Error('gone')); this.lines = lines; this.alike = alikeAt(lines.fold, lines.sec); this.blob = URL.createObjectURL(b);
      const v = Object.assign(document.createElement('video'), { muted: true, playsInline: true, loop: true, src: this.blob, disablePictureInPicture: true }); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
      v.addEventListener('error', no, { once: true }); v.addEventListener('loadeddata', () => { if (off()) return no(new Error('gone')); this.film = v; this.pic.prepend(v); this.wind(0, EARLY); ok(); }, { once: true });
    })).catch(() => { if (!off()) this.coming = null; })); // no film: his still stays
  }
  async go() {
    if (this.held || (calm() && !this.asked)) return; await this.load(); if (!this.film || this.held || this.seen === false) return;
    if (!this.inAt) await this.film.play().catch(() => {}); this.dataset.state = 'plays'; if (!this.ticks) { this.ticks = true; this.tick(); }
  }
  /** To a rep's own start, the nth of the round. */
  wind(n, early = 0) { this.round = n; this.film.currentTime = this.was = this.alike + early; }
  get at() { return Math.max(0, this.round * this.lines.sec + this.film.currentTime - this.alike); }
  hold(on = !this.held) {
    if (calm() && !this.asked) on = false; this.asked = true; this.held = on; this.dataset.held = String(on);
    if (on) { this.heldAt = performance.now(); this.film?.pause(); this.dataset.state = 'held'; } else { if (this.inAt) this.inAt += performance.now() - (this.heldAt ?? performance.now()); this.go(); }
  }
  next() { this.skip = true; if (this.held) this.hold(false); }
  tell(part) {
    if (part === this.shown) return; this.shown = part; this.dataset.part = part; const { right, wrong, cue, way } = this.words, kind = { wrong: 'no', in: 'way' }[part] ?? (part === 'rep' && this.turn % 2 && cue ? 'way' : 'yes');
    if (part === 'rep') this.turn += 1; this.line.dataset.kind = kind; const s = document.createElement('span'); s.textContent = { no: wrong, yes: right, way: part === 'in' ? way : cue }[kind] ?? ''; this.line.style.setProperty('--c', String(s.textContent.length + 2)); this.line.replaceChildren(s); // how long it is, its mark too: on a wide screen a long one is set smaller (lift-lesson.css)
  }
  tick = () => {
    if (!this.isConnected || !this.film) { this.ticks = false; return; } requestAnimationFrame(this.tick); if (this.held || (this.film.paused && !this.inAt)) return; const now = performance.now(), sec = this.lines.sec;
    if (this.inAt) {
      if (!this.skip && now - this.inAt < IN * 1000) { if (now - this.inAt > 600) this.much = 0; return this.draw(); } // under the pictures of the way in he turns back
      this.inAt = 0; this.skip = false; this.clean = true; this.way.dataset.on = 'false'; this.film.play().catch(() => {});
    }
    if (this.film.currentTime < this.was - 1) this.round += 1; this.was = this.film.currentTime;
    if (this.skip) { this.skip = false; if (this.left <= 0) this.left = 1; this.wind(this.at < sec ? 1 : 2); }
    if (this.at >= 2 * sec) { this.round = 0; this.left -= 1; this.clean = false; if (this.way) { this.film.pause(); this.wind(0); this.inAt = now; this.way.dataset.on = 'true'; this.tell('in'); return; } }
    if (this.left <= 0 && this.at >= sec) { this.round = 0; this.clean = true; }
    const { part, much } = partAt(this.at, sec, this); this.much = much; this.tell(part); this.draw();
  };
  draw() {
    const from = this.film ?? this.still, FW = from.videoWidth || from.naturalWidth, FH = from.videoHeight || from.naturalHeight; if (!FW || !this.pic) return; const { canvas, much } = this, k = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k); if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    const lines = this.film ? this.lines : null, close = closeBox(HOW[this.lift].pair.box, lines?.right[0].length > 1, w / h), side = much > 0.001 ? 1 : 0, box = WHOLE.map((v, i) => v + (close[i] - v) * much);
    this.dataset.drawn = 'true'; paintHalf(canvas.getContext('2d'), { from, one: FW / 2, FH, side, kind: side ? 'wrong' : 'right', box, w, h, t: this.film?.currentTime ?? 0, lines, red: this.red, marks: much }); this.pic.style.setProperty('--much', String(Math.round(much * 100) / 100));
  }
}
if (globalThis.customElements && !customElements.get('lift-lesson')) customElements.define('lift-lesson', LiftLesson);
