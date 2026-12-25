/**
 * Put in front of every page the big screen shows inside itself, before the page's own code (screen.js reads this file as text).
 * It gives the page a clock that can be slowed, stopped and moved, so any clip or animation can be, without knowing about it; and
 * mock(), a few lines that make a mock-up with buttons and a slider to pull along (docs/picks/README.md).
 */
(() => {
  const real = { now: performance.now.bind(performance), raf: requestAnimationFrame.bind(window), every: setInterval.bind(window), Date };
  const born = real.now();
  const wall = Date.now();
  let speed = 1;
  let playing = true;
  let base = 0; // seconds of the page's own time are ms here, from 0 when it opened
  let mark = born;
  const rate = () => (playing ? speed : 0);
  const now = () => base + (real.now() - mark) * rate();
  const settle = () => { base = now(); mark = real.now(); };

  performance.now = () => now();
  window.Date = class extends real.Date {
    constructor(...a) { if (a.length) super(...a); else super(wall + now()); }
    static now() { return wall + now(); }
  };
  let asked = new Map();
  let id = 0;
  window.requestAnimationFrame = (fn) => { asked.set(id += 1, fn); return id; };
  window.cancelAnimationFrame = (n) => asked.delete(n);
  const waits = new Map();
  const wait = (again) => (fn, ms = 0, ...a) => {
    const gap = Math.max(again ? 4 : 0, Number(ms) || 0);
    waits.set(id += 1, { due: now() + gap, gap: again ? gap : null, run: () => (typeof fn === 'function' ? fn(...a) : null) });
    return id;
  };
  window.setTimeout = wait(false);
  window.setInterval = wait(true);
  window.clearTimeout = window.clearInterval = (n) => waits.delete(n);

  const moving = () => document.getAnimations?.() ?? [];
  const films = () => [...document.querySelectorAll('video')];
  const known = new WeakSet();
  const turn = (v) => { v.playbackRate = Math.min(16, Math.max(0.0625, speed)); if (playing) v.play().catch(() => {}); else v.pause(); };
  function pace(all) {
    for (const a of moving()) if (all || !known.has(a)) { known.add(a); if (all || rate() !== 1) a.updatePlaybackRate(rate()); }
    for (const v of films()) if (all || !known.has(v)) { known.add(v); if (all || rate() !== 1) turn(v); }
  }
  const tick = () => {
    const t = now();
    for (const [n, w] of [...waits]) if (w.due <= t && waits.has(n)) { if (w.gap === null) waits.delete(n); else w.due = Math.max(w.due + w.gap, t); try { w.run(); } catch (e) { real.raf(() => { throw e; }); } }
    const run = asked;
    asked = new Map();
    for (const fn of run.values()) try { fn(t); } catch (e) { real.raf(() => { throw e; }); }
    pace(false);
    real.raf(tick);
  };
  real.raf(tick);

  const at = () => { const v = films()[0]; return v ? v.currentTime : now() / 1000; };
  let extra = () => ({});
  const tell = () => parent.postMessage({ tv: 'mock', state: { speed, playing, t: Math.round(at() * 100) / 100, ...extra() } }, '*');
  let turned = () => {};
  function go(o) {
    if (Number(o.speed) > 0) { settle(); speed = Math.min(8, Math.max(0.05, Number(o.speed))); }
    if (typeof o.play === 'boolean') { settle(); playing = o.play; }
    if (Number.isFinite(o.t)) {
      settle();
      const jump = o.t * 1000 - base;
      base = o.t * 1000;
      for (const a of moving()) a.currentTime = Math.max(0, Number(a.currentTime ?? 0) + jump);
      for (const v of films()) v.currentTime = Math.max(0, Math.min(o.t, v.duration || o.t));
    }
    pace(true);
    turned(o);
    tell();
  }
  addEventListener('message', (e) => { if (e.source === parent && e.data?.tv === 'do') go(e.data.do); });
  const step = { ' ': () => go({ play: !playing }), ',': () => go({ speed: speed / 2 }), '.': () => go({ speed: Math.min(4, speed * 2) }) };
  window.tvKey = (k) => { step[k]?.(); return k in step; };
  addEventListener('keydown', (e) => { // a click in here takes the keys away from the big page: give it back the ones that are its own
    const own = e.target.closest?.('input, select, textarea');
    if (e.metaKey || e.ctrlKey || e.altKey || (own && (own.type !== 'range' || /^(Arrow|Page|Home|End)/.test(e.key)))) return; // a slider keeps only the keys that move it
    if (e.key in step && !(e.key === ' ' && e.target.closest?.('button'))) { e.preventDefault(); step[e.key](); } else parent.postMessage({ tv: 'key', key: e.key }, '*');
  });
  addEventListener('message', (e) => { if (e.source === parent && e.data?.tv === 'key') step[e.data.key]?.(); });
  addEventListener('load', () => { pace(true); tell(); });

  /**
   * @param {{length?: number, knobs?: Record<string, {label?: string, of?: (string|number)[], from?: number, to?: number, step?: number, on?: boolean, value?: any}>, draw: (t: number, knobs: object, el: HTMLElement) => void}} o
   *   length: seconds of one time round, which gives the slider; draw is called for every frame with the second it is at
   */
  window.mock = (o) => { if (document.body) build(o); else addEventListener('DOMContentLoaded', () => build(o), { once: true }); };
  const build = ({ length = 0, knobs = {}, draw }) => {
    const css = document.createElement('style');
    css.textContent = `body{margin:0;height:100vh;display:flex;place-items:stretch;flex-direction:column;background:#12172a;color:#eef2fb;font:600 2.4vw/1.2 Manrope,system-ui,sans-serif;overflow:hidden}
#mock{flex:1;min-height:0;position:relative}#knobs{display:flex;flex-wrap:wrap;align-items:center;gap:1vw 2vw;padding:1.2vw 1.6vw;background:#0b1020}
#knobs button{font:inherit;color:inherit;background:#1d2640;border:.2vw solid #44547c;border-radius:1vw;padding:.7vw 1.4vw;cursor:pointer}
#knobs button[aria-pressed=true]{background:#a9da38;border-color:#a9da38;color:#12172a}#knobs span{color:#b9c3dc;margin-right:.3vw}
#knobs :focus-visible{outline:.3vw solid #22d3ee;outline-offset:.2vw}#knobs div{display:flex;align-items:center;gap:.6vw}
#knobs input{accent-color:#a9da38;height:2.4vw;width:16vw}#knobs .t{flex:1 1 34vw}#knobs .t input{width:100%}`;
    const el = document.getElementById('mock') ?? document.body.appendChild(Object.assign(document.createElement('div'), { id: 'mock' }));
    const bar = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'knobs' }));
    document.head.append(css);
    const v = Object.fromEntries(Object.entries(knobs).map(([k, o]) => [k, o.value ?? o.of?.[0] ?? o.on ?? o.from ?? 0]));
    const paint = [];
    const group = (label, ...kids) => { const d = document.createElement('div'); if (label) d.append(Object.assign(document.createElement('span'), { textContent: label })); d.append(...kids); bar.append(d); return d; };
    const press = (text, on, fn) => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick: fn }); paint.push(() => { b.setAttribute('aria-pressed', String(on())); }); return b; };
    const slide = (label, from, to, by, get, set) => { const i = Object.assign(document.createElement('input'), { type: 'range', min: from, max: to, step: by, oninput: () => set(Number(i.value)) }); i.setAttribute('aria-label', label); paint.push(() => { i.value = get(); }); return i; };
    const second = () => (length ? ((now() / 1000) % length + length) % length : now() / 1000);
    if (length) {
      const b = press('', () => false, () => go({ play: !playing }));
      paint.push(() => { b.textContent = playing ? 'Pause' : 'Play'; b.removeAttribute('aria-pressed'); });
      group('', b);
      group('', slide('Where in the clip', 0, length, 0.01, second, (t) => go({ play: false, t }))).className = 't';
    }
    group('Speed', ...[0.25, 0.5, 1].map((s) => press(`${s}×`, () => speed === s, () => go({ speed: s }))));
    for (const [k, o] of Object.entries(knobs)) {
      const name = o.label ?? k;
      if (o.of) group(name, ...o.of.map((x) => press(String(x), () => v[k] === x, () => go({ [k]: x }))));
      else if ('on' in o) group('', press(name, () => v[k] === true, () => go({ [k]: !v[k] })));
      else group(name, slide(name, o.from, o.to, o.step ?? 'any', () => v[k], (x) => go({ [k]: x })));
    }
    const allowed = (k, x) => { const o = knobs[k]; return o.of ? o.of.includes(x) : 'on' in o ? typeof x === 'boolean' : Number.isFinite(x) && x >= o.from && x <= o.to; };
    turned = (o) => { for (const k of Object.keys(v)) if (k in o && allowed(k, o[k])) v[k] = o[k]; paint.forEach((p) => p()); };
    extra = () => ({ ...v, ...(length && { t: Math.round(second() * 100) / 100 }) });
    const frame = () => { draw(second(), v, el); if (length && playing) paint[2]?.(); requestAnimationFrame(frame); };
    turned({});
    frame();
    tell();
  };
})();
