/**
 * Open every door of a page, as somebody with time on their hands would: press each button, switch and fold once, from the fewest taps
 * away, and write down what stands behind it: the words, what can be pressed, the pictures and what is said out loud. It knows no names or
 * ids, so it reads an old version and a new one the same way (compare.mjs holds the two side by side). No AI in it.
 */
import { Cdp, launch } from '../e2e/run.mjs';
import { SIZES, WALKS, open } from '../critic/states.mjs';

/** How far from the opening page it goes, and how many doors one visitor opens at most: what stays shut is named (shut). */
const DEEP = 4;
const MOST = 100;
/** Of a row of doors that look alike (seven days, a list of lifts) it opens this many; the others are named too. */
const ALIKE = 2;

/** Who comes in: somebody new, and somebody five weeks in, on a phone and at a laptop. */
const saved = (name) => { const w = WALKS.find((x) => x.name === name); return { now: w.now, saved: w.saved, path: w.path }; };
export const VISITORS = [
  { who: 'new, on a phone', size: 'phone', ...saved('first-voice'), path: 'strength.html' },
  { who: 'weeks in, on a phone', size: 'phone', ...saved('weeks-in') },
  { who: 'weeks in, at a laptop', size: 'laptop', ...saved('weeks-in') },
];

/** In the page: what can be seen and pressed right now. A sheet that lies over the page is all there is. */
function here() {
  const seen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getClientRects().length > 0;
  const flat = (s) => (s ?? '').replace(/\s+/g, ' ').trim();
  const over = [...document.querySelectorAll('[role="dialog"],[role="alertdialog"]')].filter(seen).at(-1) ?? document.body;
  const bare = (e) => { const out = []; const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) if (!n.parentElement.closest('svg') && n.parentElement.checkVisibility()) out.push(n.data); return flat(out.join(' ')); }; // a drawing's own words are its picture's, not the button's
  const name = (e) => flat([...(e.labels ?? [])].map(bare).join(' ') || bare(e) || e.getAttribute('aria-label') || e.placeholder || e.title || e.id);
  const kind = (e) => (e.tagName === 'A' ? 'link' : e.tagName === 'SUMMARY' ? 'fold' : e.type === 'checkbox' ? 'switch' : /^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) ? 'field' : 'button');
  const press = [...over.querySelectorAll('button,a[href],summary,input,select,textarea,[role="button"]')].filter((e) => (seen(e) || (e.type === 'checkbox' && [...(e.labels ?? [])].some(seen))) && !e.disabled);
  window.goneDoors = press;
  const pics = [...over.querySelectorAll('svg,img,canvas,[role="img"]')].filter((e) => seen(e) && !e.parentElement?.closest('svg,[role="img"]'));
  return {
    words: window.looker.lines().map((l) => l.replace(/ \((below the screen|off to the side)\)$/, '')),
    press: press.map((e) => ({ kind: kind(e), name: name(e), like: `${e.tagName}.${e.className} in ${e.parentElement?.closest('[id]')?.id ?? ''}`, away: e.tagName === 'A' && !(e.getAttribute('href') ?? '').startsWith('#') })),
    pictures: pics.map((e) => flat(e.getAttribute('aria-label') || e.alt || e.querySelector?.('title')?.textContent) || `(no name) in ${e.closest('[id]')?.id ?? '?'}`),
    drawn: [...new Set(pics.flatMap((e) => [...e.querySelectorAll('text')].filter(seen).map((t) => flat(t.textContent))))],
    says: window.rehearsal.says.map((s) => s.text),
  };
}

/** The same button on another day: numbers don't make it a new one. */
export const doorKey = (d) => `${d.kind}: ${d.name.replace(/\d+([.:]\d+)*/g, '0').slice(0, 70)}`;

/** @returns {Promise<{who: string, places: object[], shut: string[]}>} places: { way: the names pressed to get there, ...here() } */
async function visit(cdp, base, v, log) {
  const met = new Set();
  const places = [];
  const shut = new Set();
  const alike = new Map();
  const queue = [[]];
  while (queue.length) {
    const way = queue.shift();
    if (places.length >= MOST) { shut.add(way.map((w) => w.name.slice(0, 50)).join(' > ')); continue; }
    const p = await open(cdp, base, { device: SIZES[v.size], now: v.now, saved: v.saved, path: v.path ?? 'strength.html' });
    try {
      let got = await p.evaluate(`(${here})()`);
      let lost = false;
      for (const step of way) {
        const i = got.press.findIndex((d) => doorKey(d) === step.key);
        if (i < 0) { lost = true; break; }
        await p.evaluate(`(goneDoors[${i}].scrollIntoView({ block: 'center' }), goneDoors[${i}].click())`, { userGesture: true });
        await new Promise((r) => setTimeout(r, 60)); // the browser's own Back and address
        await p.evaluate('rehearsal.run(1500)');
        if (!await p.evaluate(`Boolean(window.looker) && document.documentElement.dataset.ready === 'strength'`)) { lost = true; break; } // it left the page
        got = await p.evaluate(`(${here})()`);
      }
      if (lost) { shut.add(way.map((w) => w.name.slice(0, 50)).join(' > ')); continue; }
      places.push({ way: way.map((w) => w.name), ...got });
      if (way.length < DEEP) for (const d of got.press) { const key = doorKey(d); if (!met.has(key) && !d.away && d.kind !== 'field') { met.add(key); const n = (alike.get(d.like) ?? 0) + 1; alike.set(d.like, n); if (n > ALIKE) shut.add(`like one that was opened: ${d.name.slice(0, 60)}`); else queue.push([...way, { key, name: d.name }]); } }
    } catch (e) { shut.add(`${way.map((w) => w.name).join(' > ')}: ${e.message}`); } finally { await p.close(); }
  }
  log?.(`${v.who}: ${places.length} places`);
  return { who: v.who, places, shut: [...shut] };
}

/** @param {{url: string, chrome: string, visitors?: object[], log?: (line: string) => void}} o */
export async function doors({ url, chrome, visitors = VISITORS, log }) {
  return Promise.all(visitors.map(async (v) => {
    const browser = await launch(chrome);
    try { return await visit(await Cdp.open(browser.ws), url, v, log); } finally { await browser.stop(); }
  }));
}
