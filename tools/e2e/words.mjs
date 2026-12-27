/** Every word on a screen, read in the browser with its real letters: is it whole, and is it alone in its place? */

/** Page code: the words in q that are cut, or that lie over one another. A line's box is higher than its letters, so a sixth of it is air. */
export const CUT = (q) => `(() => {
  const root = document.querySelector(${JSON.stringify(q)}), bad = [], words = [];
  const drawn = (e) => { for (let n = e; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (s.visibility === 'hidden' || s.opacity === '0' || s.clipPath === 'inset(50%)' || s.display === 'none') return false; } return true; };
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let t = walk.nextNode(); t; t = walk.nextNode()) {
    const e = t.parentElement, said = t.textContent.trim();
    if (!said || !e.getClientRects().length || !drawn(e) || e.closest('details:not([open]) > :not(summary)')) continue;
    const pic = e.closest('svg'), range = document.createRange(); range.selectNodeContents(t);
    for (const r of range.getClientRects()) {
      if (r.width < 1) continue;
      const box = { said, x: r.left, r: r.right, y: r.top + r.height / 6, b: r.bottom - r.height / 6, e };
      words.push(box);
      if (box.x < -1 || box.r > innerWidth + 1) bad.push('"' + said + '" runs off the screen, to ' + Math.round(box.r) + ' of ' + innerWidth);
      if (pic) { const s = pic.getBoundingClientRect(); if (box.x < s.left - 1 || box.r > s.right + 1 || box.y < s.top - 1 || box.b > s.bottom + 1) bad.push('"' + said + '" is cut by its picture, by ' + Math.round(Math.max(s.left - box.x, box.r - s.right, s.top - box.y, box.b - s.bottom)) + ' px'); }
      for (let n = pic ? pic.parentElement : e; n && n !== document.documentElement; n = n.parentElement) {
        const o = getComputedStyle(n), s = n.getBoundingClientRect();
        if (o.overflowX !== 'visible' && (box.x < s.left - 1 || box.r > s.right + 1)) bad.push('"' + said + '" is cut at the side by ' + (n.id || n.className));
        if (['hidden', 'clip'].includes(o.overflowY) && n !== document.body && (box.y < s.top - 1 || box.b > s.bottom + 1)) bad.push('"' + said + '" is cut in its height by ' + (n.id || n.className));
      }
    }
  }
  words.forEach((a, i) => { for (const b of words.slice(i + 1)) if (a.e !== b.e && Math.min(a.r, b.r) - Math.max(a.x, b.x) > 1 && Math.min(a.b, b.b) - Math.max(a.y, b.y) > 1) bad.push('"' + a.said + '" lies over "' + b.said + '"'); });
  return [...new Set(bad)];
})()`;
