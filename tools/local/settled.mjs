/**
 * The first gate for a workout screen, before any AI reader: does it break a rule already settled? Plain measuring, no tokens.
 * Run MEASURE inside the page (puppeteer: page.evaluate(MEASURE); the repo's Cdp page: the same), hand the answer to broken().
 *
 *   const v = await page.evaluate(MEASURE);
 *   broken(v)   // [] when nothing settled is broken, else each fault in words with its number
 *
 * It says nothing about taste, or whether a picture is right: a screen that passes still goes to the critics.
 */
export const RULES = {
  dark: 0.2, // the base's lightness, 0 black to 1 white, at most
  figure: 1, // the lifter's box (its marks with it) against all the words' and buttons' boxes added up, at least
  lines: { set: 1, rest: 3 }, // lines of running text (four words or more) at a time; a rest keeps its three short steps (Eric, Dec 25)
  steps: 3, // short steps showing under NEXT in a rest, with the lift's real name (Eric, Dec 25); not in the last ten seconds, when the count takes over
  contrast: { small: 4.5, big: 3 }, // words against what is behind them, 1 to 21 (WCAG 2.2, 1.4.3); big: 24 px and up
  buttons: 0, // showing while the microphone works, the microphone's own icon left out
};

/** Page code: what is on the screen now. */
export const MEASURE = `(() => {
  const W = document.documentElement.clientWidth, H = document.documentElement.clientHeight,
    live = document.getElementById('live');
  const shown = (e) => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && !e.closest('.st-off, .sr-only') && getComputedStyle(e).clipPath !== 'inset(50%)' && (() => { const b = e.getBoundingClientRect(); return b.width > 4 && b.height > 4 && b.bottom > 0 && b.right > 0 && b.top < H && b.left < W; })();
  const share = (bs) => { if (!bs.length) return 0; const l = Math.max(0, Math.min(...bs.map((b) => b.left))), r = Math.min(W, Math.max(...bs.map((b) => b.right))), t = Math.max(0, Math.min(...bs.map((b) => b.top))), m = Math.min(H, Math.max(...bs.map((b) => b.bottom))); return Math.round(1000 * (r - l) * (m - t) / (W * H)) / 10; };
  const light = (c) => { const [r, g, b] = (c.match(/[\\d.]+/g) ?? [0, 0, 0]).map(Number); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
  let base = [document.body, document.documentElement].map((e) => getComputedStyle(e).backgroundColor).find((c) => !/^(transparent|rgba\\(.*, 0\\))$/.test(c)) ?? 'rgb(255,255,255)';
  // the drawing whose shapes reach furthest, its floor line left out; a sign beside the words (a crossed-out dumbbell) is smaller
  const inked = (d) => (d.tagName === 'CANVAS' ? [d.getBoundingClientRect()] : [...d.querySelectorAll('path, circle, ellipse, polygon, polyline')].filter((e) => !e.closest('defs, clipPath, mask') && getComputedStyle(e).visibility !== 'hidden').map((e) => e.getBoundingClientRect()).filter((b) => b.width > 0 && b.height > 3 && !(b.height < H * 0.02 && b.width > W * 0.1)));
  const fig = [...document.querySelectorAll('main svg, main canvas')].filter((e) => !e.closest('[hidden], button') && shown(e)).map(inked).sort((a, b) => share(b) - share(a))[0] ?? [];
  const buttons = [...document.querySelectorAll('button, [role=button], a[href], input, select')].filter((e) => !e.closest('[hidden]') && shown(e) && !/mic/i.test(e.id + e.className + (e.getAttribute('aria-label') ?? '')));
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const seen = new Map(), text = [];
  for (let n = walk.nextNode(); n; n = walk.nextNode()) { const p = n.parentElement; if (!n.textContent.trim() || p.closest('[hidden], button, script, style, svg') || !shown(p)) continue; let b = p; while (b.parentElement && getComputedStyle(b).display.startsWith('inline')) b = b.parentElement; text.push(...(() => { const r = document.createRange(); r.selectNodeContents(n); return r.getClientRects(); })()); seen.set(b, (seen.get(b) ?? '') + ' ' + n.textContent.trim()); }
  const lines = [...seen.values()].map((t) => t.trim()).filter((t) => (t.match(/[A-Za-z’']{2,}/g) ?? []).length >= 4);
  // the short steps in the column under NEXT: a list's items, two words or more each; null with no NEXT on the screen
  const next = [document.getElementById('next'), ...document.querySelectorAll('main *')].find((e) => e && shown(e) && (e.id === 'next' || /^next$/i.test([...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim())))?.getBoundingClientRect();
  const steps = !next ? null : new Set([...document.querySelectorAll('li')].filter((e) => shown(e) && /\\S+\\s+\\S+/.test(e.textContent.trim()) && (() => { const b = e.getBoundingClientRect(); return b.top >= next.top && b.left < next.right && b.right > next.left; })()).map((e) => e.textContent.trim())).size;
  const time = (t) => { const m = /^(\\d):(\\d\\d)$/.exec(t.trim()); return m ? m[1] * 60 + Number(m[2]) : null; }, own = document.getElementById('clock'); // the rest's clock: the app's own, else the biggest time on the screen; null once it counts or asks instead
  const left = own ? time(own.textContent) : [...document.querySelectorAll('main *')].filter((e) => !e.children.length && time(e.textContent) !== null && shown(e)).sort((a, b) => parseFloat(getComputedStyle(b).fontSize) - parseFloat(getComputedStyle(a).fontSize)).map((e) => time(e.textContent))[0] ?? null;
  const area = (bs) => Math.round(1000 * bs.reduce((n, b) => n + Math.max(0, Math.min(W, b.right) - Math.max(0, b.left)) * Math.max(0, Math.min(H, b.bottom) - Math.max(0, b.top)), 0) / (W * H)) / 10;
  // words that are hard to tell from what is behind them, by the part they are in
  const rgb = (c) => (c.match(/[\\d.]+/g) ?? []).map(Number), lum = (c) => { const [r, g, b] = c.map((x) => { const s = x / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const behind = (e) => { for (let p = e; p; p = p.parentElement) { const c = rgb(getComputedStyle(p).backgroundColor); if (c.length === 3 || c[3] > 0.9) return c.slice(0, 3); } return rgb(base).slice(0, 3); };
  const faint = [], told = new Set(); const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = words.nextNode(); n; n = words.nextNode()) {
    const p = n.parentElement; if (!/[A-Za-z0-9]/.test(n.textContent) || p.closest('[hidden], script, style, svg, [aria-hidden=true]') || !shown(p)) continue;
    const st = getComputedStyle(p), part = '#' + (p.closest('[id]')?.id ?? 'page') + (p.id || !p.classList[0] ? '' : ' .' + p.classList[0]); let see = 1; for (let q = p; q && q !== document.body; q = q.parentElement) see *= Number(getComputedStyle(q).opacity);
    const back = behind(p), ink = rgb(st.webkitTextFillColor || st.color), a = (ink[3] ?? 1) * see, l = [lum(ink.slice(0, 3).map((x, i) => x * a + back[i] * (1 - a))), lum(back)].sort((x, y) => y - x);
    const ratio = Math.round(10 * (l[0] + 0.05) / (l[1] + 0.05)) / 10; if (a > 0.05 && !told.has(part) && ratio < (parseFloat(st.fontSize) >= 24 ? 3 : 4.5)) { told.add(part); faint.push([part, ratio]); }
  }
  // words the lifter stands in front of, and a lifter cut off by the edge of its place
  const covered = new Set(); let cut = 0;
  if (fig.length) {
    const host = [...document.querySelectorAll('main svg, main canvas')].filter((e) => !e.closest('[hidden], button') && shown(e)).sort((a, b) => share(inked(b)) - share(inked(a)))[0];
    const words2 = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = words2.nextNode(); n; n = words2.nextNode()) {
      const p = n.parentElement; if (!n.textContent.trim() || p.closest('[hidden], button, script, style, svg') || host.contains(p) || !shown(p)) continue;
      const g = document.createRange(); g.selectNodeContents(n); const t = g.getBoundingClientRect();
      const most = Math.max(0, ...fig.map((b) => Math.max(0, Math.min(t.right, b.right) - Math.max(t.left, b.left)) * Math.max(0, Math.min(t.bottom, b.bottom) - Math.max(t.top, b.top)))) / (t.width * t.height || 1);
      if (most > 0.1) covered.add(n.textContent.trim().slice(0, 30));
    }
    let edge = { left: 0, top: 0, right: W, bottom: H };
    for (let p = host; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflow !== 'visible') { const b = p.getBoundingClientRect(); edge = { left: Math.max(edge.left, b.left), top: Math.max(edge.top, b.top), right: Math.min(edge.right, b.right), bottom: Math.min(edge.bottom, b.bottom) }; }
    const all = { left: Math.min(...fig.map((b) => b.left)), top: Math.min(...fig.map((b) => b.top)), right: Math.max(...fig.map((b) => b.right)), bottom: Math.max(...fig.map((b) => b.bottom)) };
    cut = Math.round(Math.max(edge.left - all.left, edge.top - all.top, all.right - edge.right, all.bottom - edge.bottom, 0));
  }
  return { steps, left, covered: [...covered], cut, faint, screen: live && shown(live) ? live.dataset.screen : 'other', base: Math.round(light(base) * 100) / 100, figure: share(fig), beside: area([...text, ...buttons.map((e) => e.getBoundingClientRect())]), lines, buttons: buttons.map((e) => e.getAttribute('aria-label') || e.textContent.trim().slice(0, 24)) };
})()`;

/** Which settled rules a screen breaks, in words. @returns {string[]} */
export function broken(v, { mic = true } = {}) {
  const out = [];
  if (v.base > RULES.dark) out.push(`light base: ${v.base} (at most ${RULES.dark})`);
  if (v.screen !== 'set' && v.screen !== 'rest') return out;
  if (!v.figure) out.push('no lifter on the screen');
  else if (v.figure < RULES.figure * v.beside) out.push(`the lifter takes ${v.figure}% of the screen, the words and buttons ${v.beside}%`);
  if (v.covered?.length) out.push(`the lifter stands in front of words: ${v.covered.join(', ')}`);
  if (v.cut > 6) out.push(`the lifter is cut off at an edge, by ${v.cut} pixels`);
  if (v.lines.length > RULES.lines[v.screen]) out.push(`${v.lines.length} lines of text at once: ${v.lines.join(' / ')}`);
  if (v.screen === 'rest' && v.steps != null && v.steps < RULES.steps && v.left > 10) out.push(`${v.steps} of the ${RULES.steps} short steps show under NEXT`);
  for (const [part, ratio] of v.faint ?? []) out.push(`too faint on what is behind it: ${part} (${ratio} to 1)`);
  if (mic && v.buttons.length > RULES.buttons) out.push(`${v.buttons.length} buttons while the microphone works: ${v.buttons.join(', ')}`);
  return out;
}
