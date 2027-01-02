/**
 * What a person's eye meets, moment by moment, for questions.mts: every line of words on screen with its box, its size, how strongly it stands out
 * from what is behind it, and what lies over it. Runs in the page (walk.mts hands it over as text), so it imports nothing. Taken whenever a line
 * comes or goes, and once a second; the reader's own material (look.ts) is left as it is.
 */
export function seer() {
  /** A mixed colour comes back as color(srgb 0.4 0.5 0.6 / 0.8), its parts from 0 to 1: read as none at all, the faintest words on a page went by unseen. */
  const rgba = (c) => { const m = /(rgba?|color)\((?:srgb )?([^)]*)\)/.exec(c); if (!m) return null; const p = m[2].split(/[ ,/]+/).filter(Boolean).map(Number), k = m[1] === 'color' ? 255 : 1; return p.slice(0, 3).some(Number.isNaN) ? null : { r: p[0] * k, g: p[1] * k, b: p[2] * k, a: p[3] ?? 1 }; };
  const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = (c) => { const v = [c.r, c.g, c.b].map((x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const root = () => { for (const e of [document.body, document.documentElement]) { const c = rgba(getComputedStyle(e).backgroundColor); if (c?.a > 0.5) return c; } return { r: 255, g: 255, b: 255, a: 1 }; };
  /** How strongly words stand out from the ground under them, 1 to 21; null where that ground is a picture. */
  const contrast = (e) => {
    const s = getComputedStyle(e), svg = Boolean(e.closest('svg'));
    let ink = rgba(svg ? s.fill : s.color), faint = 1;
    if (!ink) return null;
    const under = [];
    for (let n = e; n && n !== document.documentElement; n = n.parentElement) {
      const c = getComputedStyle(n);
      faint *= Number(c.opacity);
      if (svg && n.closest('svg')) continue;
      if (c.display === 'contents') continue; // it has no box, so its ground is never painted
      if (/url\(/.test(c.backgroundImage)) return null;
      const g = rgba(c.backgroundColor);
      if (/gradient/.test(c.backgroundImage) && !(g?.a > 0.9)) { const first = rgba(c.backgroundImage); if (first?.a > 0.9) { under.push(first); break; } }
      if (g?.a > 0) under.push(g);
      if (g?.a > 0.98) break;
    }
    if (svg) { // a number drawn on a plate: its ground is the shape under it, not the page
      const t = e.getBoundingClientRect(), [x, y] = [(t.left + t.right) / 2, (t.top + t.bottom) / 2];
      const on = [...e.closest('svg').querySelectorAll('rect, circle, ellipse')].filter((o) => { const q = o.getBoundingClientRect(); return o.compareDocumentPosition(e) & 4 && q.left <= x && q.right >= x && q.top <= y && q.bottom >= y && rgba(getComputedStyle(o).fill)?.a > 0.5; }).at(-1);
      if (on) under.unshift(rgba(getComputedStyle(on).fill));
    }
    const ground = under.reverse().reduce((b, f) => over(f, b), root());
    ink = over({ ...ink, a: ink.a * faint }, ground);
    const [hi, lo] = [lum(ink), lum(ground)].sort((x, y) => y - x);
    return Math.round((10 * (hi + 0.05)) / (lo + 0.05)) / 10;
  };
  /** How strongly a button's own ground stands out from what it lies on: the filled one is the one to press. */
  const fill = (c) => { const g = rgba(getComputedStyle(c).backgroundColor); if (!(g?.a > 0.3)) return 1; let n = c.parentElement, u = null; for (; n && !(u?.a > 0.9); n = n.parentElement) u = rgba(getComputedStyle(n).backgroundColor); u = u?.a > 0.9 ? u : root(); const [hi, lo] = [lum(over(g, u)), lum(u)].sort((x, y) => y - x); return Math.round((10 * (hi + 0.05)) / (lo + 0.05)) / 10; };
  const hushed = (e) => { for (let x = e; x && x !== document.body; x = x.parentElement) { const c = getComputedStyle(x); if (/inset\((50|100)%/.test(c.clipPath) || /^rect\(0/.test(c.clip)) return true; } return false; };
  /** The part of a box its scrollers and the window let through, and whether a box that can't be scrolled cuts it. */
  const through = (e, r) => {
    const b = { l: r.left, t: r.top, r: r.right, b: r.bottom };
    let cut = false;
    for (let n = e.parentElement; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      const c = getComputedStyle(n);
      if (n instanceof SVGElement || (c.overflowX === 'visible' && c.overflowY === 'visible')) continue;
      const q = n.getBoundingClientRect();
      const was = { ...b };
      b.l = Math.max(b.l, q.left); b.r = Math.min(b.r, q.right); b.t = Math.max(b.t, q.top); b.b = Math.min(b.b, q.bottom);
      const slack = Math.max(4, parseFloat(getComputedStyle(e).fontSize) * 0.2); // a hair over the edge cuts no letter
      if ((was.r - b.r > slack || b.l - was.l > slack) && !/auto|scroll/.test(c.overflowX)) cut = true;
      if ((was.b - b.b > slack || b.t - was.t > slack) && !/auto|scroll/.test(c.overflowY)) cut = true;
    }
    if (b.r > innerWidth + 2 || b.l < -2) cut = true;
    return { ...b, cut };
  };
  /** What lies over these words: its name, where two of five points or more are under something painted that isn't theirs. */
  const fixed = (e) => { for (let n = e; n && n !== document.body; n = n.parentElement) if (/fixed|sticky/.test(getComputedStyle(n).position)) return n; return null; };
  const scrolls = (e) => { for (let n = e.parentElement; n; n = n.parentElement) if (n.scrollHeight > n.clientHeight + 4 && (n === document.documentElement || /auto|scroll/.test(getComputedStyle(n).overflowY))) return true; return false; };
  /** A sheet with something to press, over a third of the window or more: what is under it waits, it isn't covered. */
  const sheet = (o) => { for (let n = o; n && n !== document.body; n = n.parentElement) { const r = n.getBoundingClientRect(); if (/fixed|absolute/.test(getComputedStyle(n).position) && r.width * r.height > innerWidth * innerHeight / 3 && n.querySelector('button')) return true; } return false; };
  const lid = (e, b) => {
    const by = new Map();
    for (const fx of [0.08, 0.3, 0.5, 0.7, 0.92]) {
      for (const o of document.elementsFromPoint(b.l + (b.r - b.l) * fx, (b.t + b.b) / 2)) {
        if (o === e || o.contains(e) || e.contains(o)) break;
        if (o instanceof SVGElement && e.closest('svg') === o.closest('svg')) continue;
        const c = getComputedStyle(o);
        if (Number(c.opacity) < 0.3 || o.id === 'critic-code') continue;
        const paints = (rgba(c.backgroundColor)?.a ?? 0) > 0.5 || /url|gradient/.test(c.backgroundImage) || /^(IMG|CANVAS|VIDEO)$/.test(o.tagName);
        if (paints) { by.set(o, (by.get(o) ?? 0) + 1); break; }
      }
    }
    const [o, n] = [...by].sort((x, y) => y[1] - x[1])[0] ?? [];
    if (n > 1 && sheet(o)) return 'sheet';
    if (n > 1 && fixed(o) && !fixed(e) && scrolls(e)) return 'sheet'; // it scrolls out from under it
    return n > 1 ? (o.innerText || o.id || o.className?.baseVal || o.className || o.tagName).toString().replace(/\s+/g, ' ').trim().slice(0, 40) : '';
  };
  let last = '', lastAt = -1e9;
  window.seenRows = [];
  const look = () => {
    const now = window.rehearsal.now();
    const front = document.querySelector('[role="dialog"]:not([hidden])');
    const walker = document.createTreeWalker(front?.getClientRects().length ? front : document.body, NodeFilter.SHOW_TEXT);
    const range = document.createRange(), got = [];
    for (let n = walker.nextNode() as Text; n; n = walker.nextNode() as Text) {
      const t = n.data.replace(/\s+/g, ' ').trim(), e = n.parentElement;
      if (!t || !e || /^(SCRIPT|STYLE|NOSCRIPT|TITLE|OPTION|TEMPLATE)$/.test(e.tagName) || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || hushed(e) || /^Practice: nothing is saved/.test(t)) continue; // the walk's own note, not the page's
      range.selectNodeContents(n);
      const r = range.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      got.push({ n, e, t, r });
    }
    const key = got.map((g) => g.t.replace(/\d/g, '0')).join('|');
    if (key === last && now - lastAt < 1000) return;
    last = key; lastAt = now;
    const solid = Object.assign(document.createElement('style'), { textContent: '*{pointer-events:auto!important}' }); // what a finger goes through still covers, and is still seen
    document.head.append(solid);
    const ids = new Map(), idOf = (x) => { if (!ids.has(x)) ids.set(x, ids.size); return ids.get(x); };
    const lines = got.map(({ e, t, r }) => {
      const b = through(e, r), over = r.width && lid(e, b), on = over !== 'sheet' && b.b > 1 && b.t < innerHeight - 1 && b.r > 1 && b.l < innerWidth - 1 && b.r - b.l > 1 && b.b - b.t > 1;
      const ctl = e.closest('button,a[href],summary,label,input,select,[role=tab],[role=switch]'), s = getComputedStyle(e);
      const HOLDS = 'button,p,h1,h2,h3,li,summary,label,td,th,dt,dd,div', link = e.closest(`a,${HOLDS}`), inLine = link?.tagName === 'A' && getComputedStyle(link).display === 'inline'; // a link in a sentence that wraps: its box reaches over the words around it
      const block = e.closest('svg text') ?? (inLine ? link.closest(HOLDS) : link) ?? e;
      const m = e.closest('svg') ? Math.hypot(e.getScreenCTM?.()?.b ?? 0, e.getScreenCTM?.()?.d ?? 1) : 1;
      return { t, b: [b.l, b.t, b.r, b.b].map(Math.round), k: idOf(block), ...(ctl && { c: idOf(ctl), f: fill(ctl), ...(ctl.tagName === 'BUTTON' && { h: Math.round(ctl.getBoundingClientRect().height) }) }), ...(!on && { off: 1 }), ...(b.cut && on && { cut: 1 }), px: Math.round(parseFloat(s.fontSize) * m * (e.closest('svg') ? 1 : (e.currentCSSZoom ?? 1))), w: Number(s.fontWeight) || 400, con: on ? contrast(e) : null, ...(on && over && { lid: over }), ...(ctl?.disabled && { dead: 1 }) };
    });
    solid.remove();
    /** Controls in the window whose middle belongs to something else. */
    const missed = [...document.querySelectorAll('button, a[href], summary, select')].flatMap((c) => {
      if (front?.getClientRects().length && !front.contains(c)) return [];
      if (!c.getClientRects().length || !c.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || hushed(c)) return [];
      const r = c.getBoundingClientRect(), b = through(c, r);
      if (b.b - b.t < r.height * 0.7 || b.r - b.l < r.width * 0.7 || b.t < 0 || b.b > innerHeight || r.width < 4) return [];
      const hit = document.elementFromPoint((b.l + b.r) / 2, (b.t + b.b) / 2);
      const row = c.closest('li,tr');
      return !hit || c.contains(hit) || hit.contains(c) || hit.id === 'critic-code' || (row && row === hit.closest('li,tr')) || sheet(hit) || (fixed(hit) && !fixed(c) && scrolls(c)) ? [] : [`${(c.innerText || c.getAttribute('aria-label') || c.id).replace(/\s+/g, ' ').trim().slice(0, 40)} under ${(hit.closest('button,a')?.innerText || hit.closest('[id]')?.id || hit.tagName).replace(/\s+/g, ' ').trim().slice(0, 40)}`];
    });
    /** Two things to press whose places run into each other: a thumb at the edge of one gets the other, whichever lies on top. */
    const press = [...document.querySelectorAll('button, a[href], select, [role=switch]')].filter((c) => (!front?.getClientRects().length || front.contains(c)) && c.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !hushed(c)).map((c) => ({ c, b: through(c, c.getBoundingClientRect()) }))
      .filter(({ b }) => b.r - b.l > 8 && b.b - b.t > 8 && b.b > 0 && b.t < innerHeight);
    /** Only where the larger one is filled: a card that opens when it is pressed carries its own buttons, and nobody sees two things there. */
    const filled = (c) => (rgba(getComputedStyle(c).backgroundColor)?.a ?? 0) > 0.5 || /gradient/.test(getComputedStyle(c).backgroundImage);
    const nameOf = (c) => (c.innerText || c.getAttribute('aria-label') || c.id).replace(/\s+/g, ' ').trim().slice(0, 40);
    const laid = press.flatMap(({ c, b }, i) => press.slice(i + 1).flatMap(({ c: d, b: e }) => {
      const w = Math.min(b.r, e.r) - Math.max(b.l, e.l), h = Math.min(b.b, e.b) - Math.max(b.t, e.t), least = Math.min((b.r - b.l) * (b.b - b.t), (e.r - e.l) * (e.b - e.t));
      if (w < 6 || h < 6 || w * h < least * 0.25 || !filled((b.r - b.l) * (b.b - b.t) > (e.r - e.l) * (e.b - e.t) ? c : d) || c.contains(d) || d.contains(c) || c.parentElement === d.parentElement?.closest('button,a') || sheet(c) !== sheet(d) || Boolean(fixed(c)) !== Boolean(fixed(d))) return [];
      return [`${nameOf(c)} and ${nameOf(d)}`];
    }));
    window.seenRows.push({ at: now, missed, laid, state: document.getElementById('live')?.getClientRects().length ? `lift ${document.getElementById('live').dataset.screen ?? ''}` : document.body.dataset.riding === 'true' ? `ride${document.body.dataset.paused === 'true' ? ' paused' : ''} ${document.body.dataset.lens ?? ''}` : '', w: innerWidth, h: innerHeight, lines });
  };
  /** A style's own fading runs on the real clock and ours on another: seen where it ends, and put back at once, or the page takes it for ended and goes on sooner than it did for the readers. */
  window.seer = () => {
    const fading = document.getAnimations().filter((a) => /^CSS/.test(a.constructor.name) && (a.playState === 'running' || (window.steady && a.playState === 'paused')) && Number.isFinite(a.effect?.getComputedTiming().endTime)).map((a) => [a, a.currentTime] as const);
    for (const [a] of fading) a.currentTime = a.effect.getComputedTiming().endTime;
    try { look(); } finally { for (const [a, was] of fading) a.currentTime = was; }
  };
}
