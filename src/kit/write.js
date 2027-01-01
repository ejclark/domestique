/**
 * One drawing, written two ways: as HTML text, and as an element for a screen that builds with elements. The parts where somebody types, sets, switches or picks are made of it.
 * A drawing is [tag, attributes, ...what it holds]. In text, words and values are HTML (whoever calls has made them safe); as an element they are plain text, and a held thing may be an element already.
 */
/** Says itself, or is worked out from the part's values: refused when written by hand. */
const OURS = /^(type|role|data-part|checked|selected|aria-(checked|selected|pressed|invalid|describedby|labelledby|label))$/;
const BARE = new Set(['input']);

/** Its attributes in order: nothing and false leave one out, true is a name alone; data-… and aria-… say true and false in words. @returns {[string, string|number|boolean][]} */
export function marks(part, is, { may = [] } = {}) {
  const out = [];
  for (const [k, v] of Object.entries(is)) {
    if (!/^[a-z][a-z-]*$/.test(k) || (OURS.test(k) && !may.includes(k))) throw new Error(`${part}: ${k} isn't written by hand, it follows from the values, or this is another part`);
    if (v != null && (/^(data|aria)-/.test(k) || v !== false)) out.push([k, v === true && /^(data|aria)-/.test(k) ? 'true' : v]);
  }
  return out;
}

/** @param {any} d a drawing, or words @returns {string} */
export function text(d) {
  if (!Array.isArray(d)) return String(d ?? '');
  const [tag, is, ...held] = d;
  return `<${tag}${is.map(([k, v]) => (v === true ? ` ${k}` : ` ${k}="${String(v).replaceAll('"', '&quot;')}"`)).join('')}>${BARE.has(tag) ? '' : `${held.map(text).join('')}</${tag}>`}`;
}

/** @param {any} d a drawing, words or an element @param {Document} [doc] @returns {any} */
export function node(d, doc = document) {
  if (!Array.isArray(d)) return d;
  const [tag, is, ...held] = d, n = doc.createElement(tag);
  for (const [k, v] of is) {
    if (k.startsWith('data-')) n.dataset[k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = String(v);
    else if (k === 'class') n.className = String(v);
    else n.setAttribute(k, v === true ? '' : String(v));
    if (['checked', 'selected', 'type', 'id', 'value'].includes(k)) n[k] = v === true ? true : String(v);
  }
  n.append(...held.filter((h) => h != null).map((h) => node(h, doc)));
  return n;
}

/** Words round a box: a label that is pressed with it, or the box alone when its name is given. @param {string} part @param {any[]|null} words before and after it @param {any[]} box @param {object} row the label's own attributes @returns {any[]} */
export function boxed(part, words, box, { named, by, row = {} }) {
  const said = (words ?? []).some((w) => typeof w !== 'string' || w.replace(/<[^>]*>/g, '').trim());
  if (!said && !named && !by) throw new Error(`${part}: say its name: words that stay beside it, or named, or by (the id of words that stand on the page). What stands inside it goes as soon as somebody types`);
  box[1] = [...box[1].filter(([k]) => k === 'id'), ...box[1].filter(([k]) => k !== 'id')]; // its id first, so that it is found at a glance
  box[1].push(...(named ? [['aria-label', named]] : []), ...(by ? [['aria-labelledby', by]] : []), ['data-part', part]);
  return words ? ['label', marks(part, row), ...(words[0] ? [words[0]] : []), box, ...words.slice(1)] : box;
}
