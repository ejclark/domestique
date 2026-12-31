/**
 * Does a tap land on what is drawn? Page code for the walks over the Lifting screens (lift-taps.mjs, lift-screens.mjs). Eric, Dec 30: "The 'how to' button is not clickable.. the click area is an
 * invisible area above the link". The words were drawn by the style sheet on a line no finger can touch, and the button they spoke for ended 56 px higher. Every check looked for buttons and
 * pressed them by name, so none of them saw a word that looks like a button and isn't one.
 *   MISSED          every button, link, field and fold-out: a tap in the middle of its own words and pictures has to be its own; and every word that ends in › has to be on one of them. [] when all is well
 *   middleOf(words) where the middle of these words is drawn, also when a style sheet draws them: { x, y }, or null
 */
const HELP = `
  const CTL = 'button, a[href], summary, select, input, textarea, label';
  const gone = (e) => !e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || (() => { for (let n = e; n && n !== document.body; n = n.parentElement) if (/inset\\(50%\\)/.test(getComputedStyle(n).clipPath)) return true; return false; })();
  const join = (all) => ({ l: Math.min(...all.map((b) => b.left)), t: Math.min(...all.map((b) => b.top)), r: Math.max(...all.map((b) => b.right)), b: Math.max(...all.map((b) => b.bottom)) });
  /* the part of it that its scrollers and the window show */
  const shown = (e, box) => { const b = { l: Math.max(0, box.l), t: Math.max(0, box.t), r: Math.min(innerWidth, box.r), b: Math.min(innerHeight, box.b) };
    for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (s.overflowX === 'visible' && s.overflowY === 'visible') continue; const q = n.getBoundingClientRect(); b.l = Math.max(b.l, q.left); b.t = Math.max(b.t, q.top); b.r = Math.min(b.r, q.right); b.b = Math.min(b.b, q.bottom); }
    return b.r - b.l > 1 && b.b - b.t > 1 ? b : null; };
  const inkOf = (n) => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect(); };
  const texts = (root) => { const out = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.data.trim() && !n.parentElement.closest('option, script, style, template') && n.parentElement.getClientRects().length && !gone(n.parentElement)) out.push(n); return out; };
  /* what is seen of a control: its words and pictures, or its own box when it has none */
  const face = (e) => { if (e.matches('.st-tile-go')) return join([e.parentElement.querySelector('.st-rep, .st-tile-pic').getBoundingClientRect()]); /* clear, over the whole tile: what is seen of it is his picture */
    const link = e.getClientRects(); if (link.length > 1 && getComputedStyle(e).display === 'inline') return join([[...link].sort((a, b) => b.width - a.width)[0]]); /* a link on two lines: between them is somebody else's word */
    const all = [...texts(e).map(inkOf), ...[...e.querySelectorAll('svg, img, canvas, video')].filter((x) => x.getClientRects().length && !gone(x)).map((x) => x.getBoundingClientRect())].filter((b) => b.width > 1 && b.height > 1); return join(all.length ? all : [e.getBoundingClientRect()]); };
  /* words a style sheet puts at the end of a line: [the element, its words, where they stand] */
  const added = () => [...document.querySelectorAll('body *')].flatMap((e) => { if (!e.getClientRects().length || gone(e)) return []; const s = getComputedStyle(e, '::after'), say = /^"(.*[a-z].*)"$/i.exec(s.content)?.[1]; if (!say || s.display === 'none' || s.position === 'absolute') return []; const own = texts(e), b = e.getBoundingClientRect(); return [{ e, say, box: { l: own.length ? join(own.map(inkOf)).r + parseFloat(s.marginLeft || 0) : b.left, t: b.top, r: b.right, b: b.bottom } }]; });
  const mid = (b) => b && { x: (b.l + b.r) / 2, y: (b.t + b.b) / 2 };
  /* another screen lies over the whole window, with a ground of its own, and this is part of the one under it */
  const behind = (e, hit) => { for (let n = hit; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).position === 'fixed') { const b = n.getBoundingClientRect(); return b.width >= innerWidth - 1 && b.height >= innerHeight - 1 && !n.contains(e) && !/^(transparent|rgba\\(.*, 0\\))$/.test(getComputedStyle(n).backgroundColor); } return false; };
  /* looked at where it stands; where that is out of the window, or under what is fixed at the foot, brought to the middle first and everything put back after */
  const at = (e, box, ok) => { let b = shown(e, box()); const here = b && look(b); if (here && (ok(here.hit) || behind(e, here.hit))) return { ...here, fine: true }; const was = []; for (let n = e.parentElement; n; n = n.parentElement) was.push([n, n.scrollLeft, n.scrollTop]); e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); b = shown(e, box()); const got = b ? look(b) : null; for (const [n, x, y] of was) { n.scrollLeft = x; n.scrollTop = y; } return got; };
  const look = (b) => ({ ...mid(b), hit: document.elementFromPoint(mid(b).x, mid(b).y) });
  const nameOf = (e) => !e ? 'nothing' : (e.id ? '#' + e.id : e.className?.baseVal ?? (e.className ? '.' + String(e.className).split(' ')[0] : e.tagName.toLowerCase()));
`;

export const MISSED = `(() => { ${HELP}
  const bad = [];
  for (const e of document.querySelectorAll(CTL)) {
    if (e.matches('label') && !e.control || e.matches('input[type="hidden"]') || !e.getClientRects().length || gone(e)) continue;
    const say = (e.innerText || e.getAttribute('aria-label') || e.id || e.tagName).trim().replace(/\\s+/g, ' ').slice(0, 40), mine = (hit) => Boolean(hit) && (e.contains(hit) || hit.closest('label')?.control === (e.control ?? e) || (e.matches('label') && e.control.contains(hit))), got = at(e, () => face(e), mine);
    if (!got) { bad.push('"' + say + '" can\\'t be brought into sight'); continue; }
    if (!got.fine && !mine(got.hit)) bad.push('a tap on "' + say + '" lands on ' + nameOf(got.hit));
  }
  const promise = /\\u203a\\s*$/;
  for (const w of [...texts(document.body).filter((n) => promise.test(n.data)).map((n) => ({ e: n.parentElement, say: n.data.trim(), box: () => { const b = inkOf(n); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; } })), ...added().filter((a) => promise.test(a.say)).map((a) => ({ ...a, box: () => added().find((x) => x.e === a.e).box }))]) {
    const got = at(w.e, w.box, (hit) => hit?.closest(CTL)?.contains(w.e)), on = got?.hit?.closest(CTL); if (got?.fine) continue;
    if (!on) bad.push('"' + w.say + '" looks like a button and a tap on it does nothing (' + nameOf(got?.hit) + ')');
    else if (!on.contains(w.e)) bad.push('"' + w.say + '" is no button itself: a tap on it falls through to ' + nameOf(on));
  }
  return [...new Set(bad)];
})()`;

/** @param {string} words */
export const middleOf = (words) => `(() => { ${HELP}
  const n = texts(document.body).find((x) => x.data.includes(${JSON.stringify(words)})), a = n ? null : added().find((x) => x.say.includes(${JSON.stringify(words)}));
  const b = n ? join([inkOf(n)]) : a?.box; if (!b) return null; const m = mid(b), hit = document.elementFromPoint(m.x, m.y); return { ...m, hit: nameOf(hit), box: [b.l, b.t, b.r, b.b].map(Math.round) };
})()`;
