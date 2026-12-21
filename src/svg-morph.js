/**
 * Update a drawn picture in place instead of rebuilding it, so CSS
 * transitions run (the sun gliding up the sky, the rider rounding the
 * track). Rebuilding with innerHTML each second makes new nodes, and a new
 * node has nothing to animate from: the cause of "the animations didn't
 * land" (Eric, Dec 21). When the new markup has the same element tree, only
 * attributes and text change; otherwise it is rebuilt.
 */

/**
 * Same element tree (tags, in order, at every depth)?
 * @param {Element} a @param {Element} b
 */
export function sameShape(a, b) {
  if (a.tagName !== b.tagName || a.children.length !== b.children.length || a.childNodes.length !== b.childNodes.length) return false;
  for (let i = 0; i < a.children.length; i++) if (!sameShape(a.children[i], b.children[i])) return false;
  return true;
}

/** Copy b's attributes and leaf text onto a, touching only what changed. */
function copy(a, b) {
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  // walk every child node, so text beside an element (a time with a "left" tspan) updates too
  for (let i = 0; i < b.childNodes.length; i++) {
    const x = a.childNodes[i];
    const y = b.childNodes[i];
    if (y.nodeType === 1) copy(x, y);
    else if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue;
  }
}

/**
 * Put markup into a container, morphing what's there when the shape matches.
 * @param {Element} el the container @param {string} html one root element
 */
export function morph(el, html) {
  const tpl = el.ownerDocument.createElement('template');
  tpl.innerHTML = html;
  const next = tpl.content.firstElementChild;
  const cur = el.firstElementChild;
  if (!next) { el.innerHTML = ''; return; }
  if (!cur || el.children.length !== 1 || !sameShape(cur, next)) { el.replaceChildren(next); return; }
  copy(cur, next);
}
