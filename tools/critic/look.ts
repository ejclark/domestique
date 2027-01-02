/**
 * What a person could see on this page right now, as words, and what changed since the last look. Runs in the page
 * (walk.mts hands it over as text), so it imports nothing. Only what is on the screen counts: a line below the fold is
 * marked, a covered one is left out.
 */
export function looker() {
  /** A clock ticking is not news: 1:23 and "42 s" and "12 min" read as the same line all along. */
  const still = (text) => {
    const m = mask(text);
    return ticks.get(m) > 2 ? m : text.replace(/\d+:\d\d/g, '0:00').replace(/\b\d+(?= ?(s|sec|min|seconds)\b)/g, '0');
  };
  /** A live reading: the same line but for its numbers, changed on the spot three times. From then on it stands for one line. */
  const mask = (text) => text.replace(/[−+-]?\d+(\.\d+)?/g, '0').replace(/\bZ0\b ?/g, '');
  const ticks = new Map();
  /** Written for a screen reader only (clipped away to nothing): nobody sees it, so no critic may count it as shown. */
  const hushed = (e) => { for (let x = e; x && x !== document.body; x = x.parentElement) { const c = getComputedStyle(x); if (/inset\((50|100)%/.test(c.clipPath) || /^rect\(0/.test(c.clip)) return true; } return false; };
  const lines = () => {
    const got = [];
    const over = document.querySelector('[role="dialog"]:not([hidden])');
    const walker = document.createTreeWalker(over?.getClientRects().length ? over : document.body, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let last = null;
    for (let n = walker.nextNode() as Text; n; n = walker.nextNode() as Text) {
      const text = n.data.replace(/\s+/g, ' ').trim();
      const e = n.parentElement;
      if (!text || !e || /^(SCRIPT|STYLE|NOSCRIPT|TITLE)$/.test(e.tagName) || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || hushed(e)) continue;
      range.selectNodeContents(n);
      const r = range.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const block = (window.lookerByText && e.closest('svg text')) || (e.closest('button,p,h1,h2,h3,li,summary,label,a,td,th,div') ?? e); // the ride page draws whole screens as one picture: there each piece of text is a line
      const where = r.top >= innerHeight ? 'below' : r.right <= 0 || r.left >= innerWidth ? 'aside' : '';
      const kind = e.closest('button,a,summary') ? 'button' : '';
      if (last && last.block === block) last.text += ` ${text}`;
      else got.push((last = { block, text, where, kind }));
    }
    return got.map(({ text, where, kind }) => `${kind ? `[${text}]` : text}${where === 'below' ? ' (below the screen)' : where ? ' (off to the side)' : ''}`);
  };
  /** Who takes how much of the screen: each button, block of words and drawing, in per cent of the window, biggest first; and what stands empty. */
  const sizes = () => {
    const all = [...document.querySelectorAll('button,p,h1,h2,h3,b,svg,[role="img"],li')].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
    const drawn = (e) => { // a drawing is as big as its ink, not its frame
      if (e.tagName !== 'svg') return e.getBoundingClientRect();
      try { const b = e.getBBox(), m = e.getScreenCTM(); return new DOMRect(m.e + b.x * m.a, m.f + b.y * m.d, b.width * m.a, b.height * m.d); } catch { return e.getBoundingClientRect(); }
    };
    const got = [];
    for (const e of all) {
      if (e.tagName !== 'BUTTON' && e.closest('button') || e.parentElement?.closest('svg') || (e.tagName === 'B' && e.parentElement.closest('p,h1,h2,h3')?.innerText === e.innerText)) continue;
      const r = drawn(e);
      const x0 = Math.max(0, r.left), x1 = Math.min(innerWidth, r.right), y0 = Math.max(0, r.top), y1 = Math.min(innerHeight, r.bottom);
      if (x1 - x0 < 4 || y1 - y0 < 4) continue;
      const words = e.tagName === 'svg' ? 'the drawing' : e.innerText.replace(/\s+/g, ' ').trim();
      if (!words) continue;
      got.push({ what: `${e.tagName === 'BUTTON' ? 'button ' : ''}${words.slice(0, 60)}`, share: Math.round((1000 * (x1 - x0) * (y1 - y0)) / (innerWidth * innerHeight)) / 10, letters: e.tagName === 'svg' ? 0 : Math.round(parseFloat(getComputedStyle(e).fontSize) * (r.height && e.offsetHeight ? r.height / e.offsetHeight : 1)), box: [x0, y0, x1, y1].map(Math.round), cut: r.right > innerWidth + 2 || r.left < -2 });
    }
    let free = 0;
    for (let i = 0; i < 40; i += 1) for (let j = 0; j < 24; j += 1) { const x = ((i + 0.5) * innerWidth) / 40, y = ((j + 0.5) * innerHeight) / 24; if (!got.some(({ box: b }) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3])) free += 1; }
    return { parts: got.sort((a, b) => b.share - a.share).slice(0, 14), empty: Math.round((100 * free) / 960) };
  };
  /** Seconds since the walk's day began (walk.mts). */
  const DAY = Date.UTC(2035, 0, 1, 15);
  const exact = (t) => Math.round((t - DAY) / 10) / 100;
  const at = (t) => Math.round((t - DAY) / 1000);
  let up = new Map(); // line -> since when
  let heardAt = 0;
  let saidAt = 0;
  const news = (rows) => {
    const r = window.rehearsal;
    for (; saidAt < r.says.length; saidAt++) rows.push({ s: at(r.says[saidAt].at), who: 'IT SAYS', t: exact(r.says[saidAt].at), what: r.says[saidAt].text, now: window.walkNow?.() });
    for (; heardAt < r.heard.length; heardAt++) rows.push({ s: at(r.now()), who: 'I SAY', t: exact(r.now()), what: r.heard[heardAt].text });
    const now = lines();
    const were = new Set([...up.values()].map((v) => mask(v.line)));
    for (const l of now) if (!up.has(still(l)) && /\d/.test(l) && were.has(mask(l))) ticks.set(mask(l), (ticks.get(mask(l)) ?? 0) + 1);
    for (const [k, v] of [...up]) if (still(v.line) !== k) { up.delete(k); up.set(still(v.line), v); }
    const keys = new Set(now.map(still));
    const fresh = now.filter((l) => !up.has(still(l)));
    const gone = [...up].filter(([k]) => !keys.has(k)).map(([, v]) => ({ line: v.line, sec: Math.round((r.now() - v.at) / 100) / 10 }));
    if (fresh.length || gone.length) rows.push({ s: at(r.now()), who: 'SCREEN', shows: fresh, gone, left: now.length - fresh.length });
    const next = new Map();
    for (const l of now) next.set(still(l), up.get(still(l)) ?? { line: l, at: r.now() });
    up = next;
    window.seer?.();
    return fresh.length + gone.length;
  };
  /**
   * All that decides what is drawn, as text: every box on screen, its place to the pixel, its paint and its shapes. Two runs of
   * the same page give the same text; the pixels themselves don't (an edge comes out one shade lighter now and then).
   */
  const PAINT = ['color', 'backgroundColor', 'backgroundImage', 'borderTopWidth', 'borderTopColor', 'borderRadius', 'boxShadow', 'fontFamily', 'fontSize', 'fontWeight', 'textDecorationLine', 'opacity', 'filter', 'fill', 'stroke', 'strokeWidth', 'strokeDasharray', 'content', 'maskImage'];
  const drawnAs = () => [...document.querySelectorAll('body, body *')].map((e) => {
    if (e.closest('#critic-code, #critic-cover, script, style') || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return '';
    const r = e.getBoundingClientRect();
    if (r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) return '';
    const paint = (pseudo) => { const c = getComputedStyle(e, pseudo); return pseudo && c.content === 'none' ? '' : PAINT.map((k) => c[k]).join(';'); };
    const own = e.closest('svg') ? [...e.attributes].filter((a) => !/^(id|class|aria-|data-)/.test(a.name)).map((a) => `${a.name}=${a.value}`).join(' ') : (e as Element as HTMLImageElement).currentSrc ?? '';
    return [e.tagName, ...[r.left, r.top, r.width, r.height].map(Math.round), paint(null), e.closest('svg') ? '' : paint('::before') + paint('::after'), own].join('|');
  }).filter(Boolean).join('\n').replaceAll(location.origin, ''); // our own server takes another port every time
  window.looker = {
    lines,
    drawnAs,
    sizes,
    /** The page's own sections on screen, by id: what the coverage list is checked against (gate.mts). */
    sections: () => [...document.querySelectorAll('section[id],[role="dialog"][id],.st-goflash')].filter((e) => e.checkVisibility()).map((e) => e.id),
    /** A small code in the corner for the length of one picture. */
    mark(code) {
      document.getElementById('critic-code')?.remove();
      if (!code) return;
      const n = Object.assign(document.createElement('span'), { id: 'critic-code', textContent: code });
      n.style.cssText = 'position:fixed;left:2px;bottom:2px;z-index:2147483647;font:700 11px/1 monospace;color:#000;background:#fff;padding:1px 3px;border-radius:2px;zoom:1';
      document.documentElement.append(n);
    },
    /** The planted fault: a grey box over the middle of the screen, in one picture. A glance reader who doesn't report it wasn't looking (critic.mts). */
    cover(on) {
      document.getElementById('critic-cover')?.remove();
      if (!on) return;
      const n = Object.assign(document.createElement('div'), { id: 'critic-cover' });
      n.style.cssText = 'position:fixed;left:12%;top:16%;width:76%;height:56%;z-index:2147483646;background:#8a8f98';
      document.documentElement.append(n);
    },
    /** Every picture and font this page asked for is in: a drawing half loaded is not what a person sees. */
    async loaded() {
      await document.fonts.ready;
      await Promise.all([...document.images].filter((i) => i.checkVisibility()).map((i) => (i.loading = 'eager', i.decode().catch(() => 0))));
      // a style's own motion runs on the real clock, not on ours: show where it ends, or where an endless one begins
      window.steady?.rest();
      for (const a of document.getAnimations()) {
        const end = a.effect?.getComputedTiming().endTime;
        if (a.playState !== 'running') continue;
        if (Number.isFinite(end)) a.finish();
        else { a.pause(); a.currentTime = 0; }
      }
      await new Promise((done) => { const c = new MessageChannel(); c.port1.onmessage = done; c.port2.postMessage(0); });
    },
    async pass(ms, until): Promise<{rows: Loose[], stopped: boolean}> {
      const rows = [];
      const r = window.rehearsal;
      r.held = true;
      const end = r.now() + ms;
      news(rows);
      let stopped = Boolean(until());
      while (!stopped && r.now() < end) {
        await r.run(250);
        news(rows);
        stopped = Boolean(until());
      }
      return { rows, stopped };
    },
  };
}
