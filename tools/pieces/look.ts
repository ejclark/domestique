/**
 * Every piece a person meets on the screen that is open, whoever drew it (ADR 0135). Page code for the walks of the release check: it reads the running page, never our source, so a
 * one-off counts the same as a part of the library. The level is what somebody would point at:
 *   control   anything to press, pick or fill in
 *   number    a number with its unit, alone on its line
 *   card      a box with a ground, an edge or a shadow of its own, and words in it
 *   picture   a drawing, from 32 px on
 *   part      something the library drew (data-part): one piece, whatever is in it
 * Left out, because nobody would build them as a part of their own: plain words and headings, boxes that only hold others, bars and lines with no words, what is inside a button, a
 * number inside a sentence or one the drawing it is in gives no name, and the window's own ground.
 * Each: { sort, tag, cls, id, up (who holds it, nearest first), look (how it is drawn, in rough steps), say, box }, a control, and a part that is one itself (atom.action), also { name, act }: what a screen reader calls it, and what tells two of them apart.
 */
export const THINGS = `(() => {
  if (/\\/docs\\//.test(location.pathname)) return []; /* a page of ours for looking at pictures, not the app */
  const CTL = 'button, a[href], summary, select, textarea, input:not([type=hidden]), [role=button], [role=tab], [role=switch], [role=slider]';
  const flat = (t) => (t ?? '').replace(/\\s+/g, ' ').trim();
  const seen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const hushed = (e) => { for (let n = e; n && n !== document.body; n = n.parentElement) if (/inset\\((50|100)%/.test(getComputedStyle(n).clipPath)) return true; return false; };
  const alpha = (c) => { const m = /\\(([^)]*)\\)/.exec(c); if (!m) return c === 'none' || c === 'transparent' ? 0 : 1; const p = m[1].split(/[ ,/]+/).filter(Boolean); return p.length > 3 ? parseFloat(p.at(-1)) : 1; };
  const part = (e) => { const n = e.closest('[data-part]:not([role=button])'); return n && n.dataset.part.includes('.') ? n : null; }; /* gauge.power: a name with a dot is the library's, other marks use data-part too */
  const theirs = (e) => Boolean(e.closest('#google')); /* Google draws its own button; in a walk something stands in for it */
  const cls = (e) => [...e.classList];
  const up = (e) => { const out = []; for (let n = e.parentElement; n && n !== document.body && out.length < 4; n = n.parentElement) { const data = Object.keys(n.dataset).map((k) => 'data-' + k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())); if (n.localName.includes('-')) data.unshift(n.localName); /* an element of our own names itself */ if (n.classList.length || n.id || data.length) out.push({ id: n.id, cls: cls(n), data }); } return out; };
  const step = (n, marks) => marks.filter((m) => n >= m).length;
  const paint = (e) => { const s = getComputedStyle(e), sides = ['Top', 'Right', 'Bottom', 'Left'].filter((d) => parseFloat(s['border' + d + 'Width']) > 0 && s['border' + d + 'Style'] !== 'none' && alpha(s['border' + d + 'Color']) > 0.05).length;
    return { fill: alpha(s.backgroundColor) > 0.04 || /gradient|url/.test(s.backgroundImage), edge: sides >= 3, line: sides, shade: s.boxShadow !== 'none', round: parseFloat(s.borderTopLeftRadius) || 0 }; };
  const looks = (e, r) => { const p = paint(e), h = Math.min(r.width, r.height); return [p.fill ? 'filled' : p.edge ? 'edged' : 'plain', p.round >= h / 2 - 1 && p.round > 0 ? 'pill' : p.round >= 4 ? 'rounded' : 'square']; };
  const name = (e) => { const by = (e.getAttribute('aria-labelledby') ?? '').split(' ').map((i) => i && document.getElementById(i)?.textContent).filter(Boolean).join(' ');
    const inner = (n) => n.nodeType === 3 ? n.data : n.nodeType !== 1 || n.getAttribute('aria-hidden') === 'true' || getComputedStyle(n).display === 'none' || getComputedStyle(n).visibility === 'hidden' ? '' : n.getAttribute('aria-label') ?? (n.matches('img') ? n.alt : n.matches('svg') ? n.querySelector(':scope > title')?.textContent ?? '' : [...n.childNodes].map(inner).join(getComputedStyle(n).display === 'inline' ? '' : ' '));
    return flat(by) || flat(e.getAttribute('aria-label')) || flat([...(e.labels ?? [])].map(inner).join(' ')) || (e.matches('input, select, textarea') ? '' : flat([...e.childNodes].map(inner).join(''))) || flat(e.title); };
  const act = (e) => e.matches('a') ? e.getAttribute('href') : e.id ? '#' + e.id : JSON.stringify({ ...e.dataset, part: undefined, does: undefined, ...(e.type === 'radio' && { value: e.value }) });
  const out = [], took = new Set();
  const put = (sort, e, more) => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return; took.add(e); out.push({ sort, tag: e.tagName.toLowerCase(), cls: cls(e), id: e.id, up: up(e), say: flat(e.innerText ?? e.textContent).slice(0, 60), box: [r.x, r.y, r.width, r.height].map(Math.round), ...more(e, r) }); };
  for (const e of document.querySelectorAll('[data-part]:not([role=button])')) if (part(e) === e && !part(e.parentElement) && seen(e)) put('part', e, (n) => ({ part: n.dataset.part, ...(n.matches(CTL) && { name: name(n), act: act(n) }) }));
  for (const e of document.querySelectorAll(CTL)) if (!part(e) && !theirs(e) && seen(e) && !hushed(e)) put('control', e, (n, r) => ({ look: [...looks(n, r), ['small', 'low', 'tall', 'big'][step(r.height, [24, 44, 72])], ...(n.querySelector('svg, img, canvas') ? ['drawn'] : [])].join(' '), role: n.getAttribute('role') ?? '', name: name(n), act: act(n), ...(n.disabled && { dead: 1 }) }));
  const inCtl = (e) => e.closest(CTL + ', label.opt'); /* the face of a pick (src/kit/pick) is its input's */
  const NUM = /^[\\u2212+~\\u2248<>\\u00b1-]?\\s?\\d[\\d.,:]*(\\s?[\\u2013/\\u00d7-]\\s?\\d[\\d.,:]*)?\\s?(W|[a-z%\\u00b0]{1,5})?$/;
  const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = words.nextNode(); n; n = words.nextNode()) {
    let e = n.parentElement; if (!/\\d/.test(n.data) || !e || e.closest('script, style, template, option, title, desc') || inCtl(e) || part(e) || !seen(e) || hushed(e) || !NUM.test(flat(e.textContent))) continue;
    for (let u = e.parentElement; u && u !== document.body && !u.matches('svg, g') && NUM.test(flat(u.innerText ?? u.textContent)); u = u.parentElement) e = u;
    if (took.has(e) || e instanceof SVGElement && !e.classList.length && !e.id) continue; /* a number inside a drawing, with no name of its own, is part of the drawing */
    put('number', e, (x, r) => { const lead = [x, ...x.querySelectorAll('*')].map((y) => { const m = y instanceof SVGElement ? y.getScreenCTM?.() : null; return parseFloat(getComputedStyle(y).fontSize) * (m ? Math.hypot(m.a, m.b) : 1); }); return { look: ['small', 'middle', 'big', 'huge'][step(Math.max(...lead), [18, 32, 64])] + (/[a-z%]/i.test(flat(x.textContent)) ? ' with unit' : /:/.test(x.textContent) ? ' clock' : ' bare') }; });
  }
  for (const e of document.querySelectorAll('body *')) {
    if (took.has(e) || e.matches('main, script, style') || inCtl(e) || part(e)) continue;
    const r = e.getBoundingClientRect(); if (r.width < 32 || r.height < 32 || !seen(e)) continue;
    if (e.matches('svg, canvas, img, video')) { if (!e.parentElement.closest('svg')) put('picture', e, () => ({ look: e.tagName.toLowerCase() + ' ' + ['small', 'middle', 'big'][step(Math.max(r.width, r.height), [96, 300])] })); continue; }
    if (e instanceof SVGElement || r.width >= innerWidth - 2 && r.height >= innerHeight * 0.9 || !flat(e.innerText)) continue;
    const p = paint(e); if (e.matches('dialog, [role=dialog]') || p.fill || p.edge || p.shade) put('card', e, () => ({ look: [...looks(e, r), ...(p.shade ? ['raised'] : [])].join(' ') }));
  }
  return out;
})()`;
