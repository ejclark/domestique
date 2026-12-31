#!/usr/bin/env node
/**
 * Does the finder (look.js, sort.mjs) see a piece nobody accounted for, and does it keep quiet about everything else? Pieces planted on three running pages, and harmless changes on the same three.
 *   node tools/look/ask.mjs run tools/pieces/plants.mjs       exit 1 when one is missed that isn't called blind, or a harmless change stops
 * The release check tries the front door's own each time (test/screens-today.test.js): a finder that has gone blind says "nothing new" too.
 * The ones it can't see stand here too, with `blind`: what the check doesn't promise.
 */
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PIXEL_6 } from '../e2e/devices.mjs';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mjs';
import { mainNames } from './names.mjs';
import { notebook } from './note.mjs';

const add = (into, html) => `document.querySelector(${JSON.stringify(into)}).insertAdjacentHTML('beforeend', ${JSON.stringify(html)})`;
const PAGES = {
  'index.html': `document.readyState === 'complete' && Boolean(document.querySelector('.ap-tile'))`,
  'strength.html?day=u4a': `document.documentElement.dataset.ready === 'strength'`,
  'ride.html': `document.readyState === 'complete' && Boolean(document.getElementById('demo'))`,
};
const BOX = 'display:block;width:180px;height:60px;padding:6px;', [front, lift, ride] = Object.keys(PAGES);

/** What is put on a page, and the name it has to be called by. */
export const PLANTS = [
  [front, 'a new button', add('body', '<button class="zz-share">Share it</button>'), 'zz-share'],
  [front, 'a new link that looks like a tile', add('body', '<a class="zz-tile ap-big" href="x.html" style="display:block">Swimming</a>'), 'zz-tile'],
  [front, 'a link with no name in a new box', add('body', '<div class="zz-foot"><a href="y.html">More of these</a></div>'), 'zz-foot a'],
  [front, 'a new card', add('body', `<div class="zz-card" style="${BOX}background:#246">A word or two</div>`), 'zz-card'],
  [front, 'a card with a line round it and an id', add('body', `<section id="zz-box" style="${BOX}border:1px solid #888">Three words here</section>`), 'zz-box'],
  [front, 'a drawing', add('body', '<svg class="zz-pic" width="80" height="80"><circle cx="40" cy="40" r="30"/></svg>'), 'zz-pic'],
  [lift, 'a number with its unit', add('main', '<p class="zz-load"><b>45</b> lb</p>'), 'zz-load'],
  [lift, 'a clock', add('main', '<span class="zz-clock">1:30</span>'), 'zz-clock'],
  [lift, 'a field', add('main', '<label>Your height <input class="zz-in" value="70"></label>'), 'zz-in'],
  [lift, 'a list to pick from', add('main', '<label>How often <select class="zz-pick"><option>Daily</option></select></label>'), 'zz-pick'],
  [lift, 'a box that is pressed like a button', add('main', '<div class="zz-press" role="button" tabindex="0">Press here</div>'), 'zz-press'],
  [lift, 'a sheet over the page', add('body', `<div class="zz-sheet" role="dialog" style="${BOX}position:fixed;top:90px">Are you sure of it?</div>`), 'zz-sheet'],
  [lift, 'an old button under a new name', `{ const b = document.querySelector('.st-tile-how'); b.className = b.className.replace('st-tile-how', 'zz-tile-how'); }`, 'zz-tile-how'],
  [lift, 'an old button dressed as a new one', add('main', '<button class="zz-ask st-ghost">Ask a friend</button>'), 'zz-ask'],
  [lift, 'a button with no name where only a link was', add('.st-below > .st-sub:has(> a)', '<button>Hide this line</button>'), 'st-sub button'],
  [ride, 'a part copied by hand', add('body', `<div class="pt-gauge" style="${BOX}background:#246">Power 212 W</div>`), 'pt-gauge'],
  [ride, 'a part under a name the catalog doesn\'t have', add('body', `<div data-part="gauge.powr" style="${BOX}">Power 212 W</div>`), 'gauge.powr'],
  [ride, 'a button a screen reader can\'t name', add('body', '<button class="lap">×</button>'), 'no name a screen reader can say'],
  [ride, 'two buttons that do different things, called the same', add('body', '<button class="lap" id="zz-1">Go on now</button><button class="lap" id="zz-2">Go on now</button>'), 'all called "Go on now"'],
  [lift, 'a new kind of an old button', add('main', '<button class="st-ghost zz-late">Later today</button>'), 'zz-late', 'blind: a variant belongs to its family'],
  [lift, 'one more button with no name where buttons already are', add('.st-lbs', '<button>Reset it</button>'), 'Reset it', 'blind: it looks like its neighbors, in their box'],
];

/** What may change every day without a word from here. */
export const HARMLESS = [
  [front, 'other words on every tile', `for (const e of document.querySelectorAll('.ap-tile b, .ap-tile span')) if (!e.children.length) e.textContent = 'Quite other words';`],
  [front, 'by day', `document.documentElement.dataset.theme = 'day'`],
  [front, 'a tile more, and in another order', `{ const t = document.querySelector('.ap-tile'), c = t.cloneNode(true); c.setAttribute('href', 'other.html'); for (const e of c.querySelectorAll('*')) if (!e.children.length && e.textContent.trim()) { e.textContent = 'One more'; break; } t.parentElement.append(c, t); }`],
  [lift, 'other weights and reps', `for (const n of (() => { const w = document.createTreeWalker(document.querySelector('main'), 4), o = []; while (w.nextNode()) o.push(w.currentNode); return o; })()) if (!n.parentElement.closest('option')) n.data = n.data.replace(/\\d+/g, (d) => String(Number(d) + 105));`],
  [lift, 'kilos for pounds', `for (const e of document.querySelectorAll('main span, main b, main small')) if (e.textContent.trim() === 'lb') e.textContent = 'kg';`],
  [lift, 'a button in another state', `{ const b = document.querySelector('.st-primary'); b.classList.add('zz-busy'); b.disabled = true; b.dataset.zz = '1'; }`],
  [lift, 'a tile less', `document.querySelector('.st-lift-card').remove()`],
  [lift, 'larger letters', `document.documentElement.style.fontSize = '130%'`],
  [ride, 'another workout picked', `document.querySelectorAll('.wk-card')[1]?.click()`],
  [ride, 'a sensor found', `for (const e of document.querySelectorAll('.pf-row')) e.dataset.tone = 'ok';`],
  [ride, 'other words on the buttons', `for (const e of document.querySelectorAll('button')) if (!e.children.length && e.textContent.trim()) e.textContent += ' now';`],
];

/** @param {{main: object, pages?: string[]}} o main: names.mjs, pages: only these @returns {Promise<{missed: string[], wolf: string[], blind: string[], seen: number, of: number, quiet: number, harmless: number}>} */
export async function plant({ main, pages = Object.keys(PAGES) }) {
  const missed = [], wolf = [], blind = []; let seen = 0, of = 0, quiet = 0;
  const here = (list, page) => list.filter(([at]) => at === page), log = () => {};
  const site = await serve(), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws);
  /** One page, opened afresh, for a list of things to do to it. */
  const open = async (page, use) => { const p = await cdp.page(PIXEL_6); try { await p.go(`${site.url}${page}`); await p.waitFor(PAGES[page], page); await p.evaluate('new Promise((ok) => setTimeout(ok, 300))'); await use(p); } finally { await p.close(); } };
  const does = (p, code) => p.evaluate(`(() => { ${code}; return true; })()`), look = async (p, page) => { const book = notebook({ main, log }); await book.look(p, page); return book.judge(); };
  try {
    await Promise.all(pages.flatMap((page) => [open(page, async (p) => {
      const mine = here(PLANTS, page); for (const [, , code] of mine) await does(p, code);
      const { list, stops } = await look(p, page), named = (s) => mine.some(([, , , name]) => s.includes(name)); of += mine.length;
      for (const [, what, , name, why] of mine) if (list.some((x) => x.fresh && x.name === name) || stops.some((s) => s.includes(name))) seen += 1; else if (why) blind.push(`${what} (${why})`); else missed.push(`${what}${list.some((x) => x.name === name) ? '' : ': it never came on the screen, so mend the plant'}`);
      wolf.push(...stops.filter((s) => !named(s)));
    }), open(page, async (p) => {
      for (const [, what, code] of here(HARMLESS, page)) { await does(p, code); const [no] = (await look(p, page)).stops; if (no) wolf.push(`${what}: ${no}`); else quiet += 1; }
    })]));
  } finally { cdp.ws.close(); await browser.stop(); site.close(); }
  return { missed, wolf, blind, seen, of, quiet, harmless: pages.flatMap((page) => here(HARMLESS, page)).length };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const t = Date.now(), r = await plant({ main: mainNames(fileURLToPath(new URL('../../', import.meta.url))) });
  console.log(`${r.seen} of ${r.of} planted pieces seen; ${r.quiet} of ${r.harmless} harmless changes let through; ${Date.now() - t} ms`);
  for (const [k, l] of Object.entries({ missed: r.missed, 'cried wolf': r.wolf, 'cannot see': r.blind })) for (const x of l) console.log(`${k}: ${x}`);
  process.exitCode = r.missed.length || r.wolf.length ? 1 : 0;
}
