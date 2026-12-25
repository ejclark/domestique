/**
 * The big screen itself (docs/picks/README.md). tv.js decides what is up; this draws it, takes what it is handed, and keeps
 * what he says in this browser. The session that talks with him drives it from outside with the one object made here, `tv`.
 *
 * What it will show: files of this server's own, and what is put into `tv` or the page's file box by hand. Never an address
 * from anywhere else: a card that names one is refused, and the page's own rule (index.html, Content-Security-Policy) lets
 * nothing inside it load from anywhere else either. What is handed over runs in a closed frame that can't read this page.
 */
import { makeDeck, named, onAt, reaction, title, wrongCard } from './tv.js';

const $ = (id) => document.getElementById(id);
const HERE = new URL('./', location.href);
const el = (tag, o = {}, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const TYPES = { png: 'image/png', svg: 'image/svg+xml', html: 'text/html', mp4: 'video/mp4', webm: 'video/webm', jpg: 'image/jpeg' };
const kind = (name) => name.split('?')[0].split('.').pop().toLowerCase();

/* ---------- kept in this browser: a new practice clears localStorage, not this ---------- */

const db = await new Promise((ok) => {
  const r = indexedDB.open('big-screen', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kept');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => ok(null); // no room, or a private window: it shows all the same and forgets
});
const store = (mode, fn) => new Promise((ok, no) => {
  if (!db) return ok(undefined);
  const t = db.transaction('kept', mode);
  const r = fn(t.objectStore('kept'));
  t.oncomplete = () => ok(r?.result);
  t.onabort = t.onerror = () => no(t.error);
});
const get = (k) => store('readonly', (s) => s.get(k)).catch(() => undefined);
const set = (k, v) => store('readwrite', (s) => (v === undefined ? s.delete(k) : s.put(v, k)));

const was = (await get('deck')) ?? null;
const deck = makeDeck(was ?? {});
/** @type {Map<string, {id: string, card: object, dir?: string, files?: Record<string, Blob>, blobs?: Map<string, Blob>, version?: string, before?: object}>} */
const items = new Map(((await get('handed')) ?? []).map((i) => [i.id, i]));
const shows = (await get('shows')) ?? []; // what went up, and when
const said = (await get('said')) ?? [];
const before = (await get('before')) ?? {};
let round = 0; // the laptop's own, counted as they come
let left = ''; // the strip's words on the left
let mock = null; // what a moving thing says it is at
const urls = [];

const keep = () => Promise.all([
  set('deck', { ...deck.state(), rounds: round }), set('shows', shows.slice(-2000)), set('before', before),
  set('handed', [...items.values()].filter((i) => i.handed).slice(-40).map(({ id, card, files, handed }) => ({ id, card, files, handed }))),
]).catch(() => { left = 'This browser has no room to keep things'; strip(); });

/* ---------- getting a thing ready before anyone looks ---------- */

const hex = async (parts) => {
  const all = await new Blob(parts).arrayBuffer();
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', all))].slice(0, 5).map((b) => b.toString(16).padStart(2, '0')).join('');
};

/** Its files in hand and its version known. A file can land a moment after the card that names it: it waits for them. */
async function ready(item) {
  if (item.version && item.id !== 'map') return item;
  if (item.id === 'map') {
    const [page, data] = await Promise.all(['map/index.html', 'map/map.json'].map(async (p) => (await fetch(new URL(p, HERE), { cache: 'no-store' })).blob()));
    return Object.assign(item, { page: await page.text(), version: await hex([page, data]) });
  }
  item.blobs ??= new Map();
  for (const name of named(item.card)) {
    if (item.files?.[name]) { item.blobs.set(name, item.files[name]); continue; }
    const src = new URL(name, item.dir ?? HERE);
    if (src.origin !== location.origin) throw new Error(`not from another address: ${name}`);
    for (let i = 0; !item.blobs.has(name); i += 1) {
      const res = await fetch(src, { cache: 'no-store' }).catch(() => null);
      if (res?.ok) item.blobs.set(name, new Blob([await res.blob()], { type: TYPES[kind(name)] }));
      else if (!item.dir || i > 120) throw new Error(`there is no ${name} here. Hand it over first, or give its path from the top, like /docs/picks/round-2/5.html`);
      else await wait(500);
    }
  }
  item.version = await hex([JSON.stringify(item.card), ...item.blobs.values()]);
  return item;
}

/* ---------- drawing ---------- */

const CLOCK = await (await fetch(new URL('frame.js', HERE), { cache: 'no-store' })).text();
const inFront = (page, add) => (/<head[^>]*>/i.test(page) ? page.replace(/<head[^>]*>/i, (m) => m + add) : page.replace(/^(\s*<!doctype[^>]*>)?(\s*<html[^>]*>)?/i, (m) => m + add));

/** A page that moves, in a closed frame with a clock of its own. It plays from its start each time it is shown. */
function play(page) {
  const f = el('iframe', { title: 'A moving screen', className: 'closed' });
  f.setAttribute('sandbox', 'allow-scripts');
  const plain = /<(html|body|head)\b/i.test(page) ? '' : '<!doctype html><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#12172a;color:#eef2fb;font:600 2.4vw/1.2 Manrope,system-ui,sans-serif}svg{max-width:100vw;max-height:100vh}</style>'; // a bare drawing sits in the middle
  f.srcdoc = inFront(plain + page, `<script>${CLOCK}<\/script>`);
  return f;
}

async function pic(item, name) {
  if (/^\s*</.test(name)) return play(name);
  const blob = item.blobs.get(name);
  if (kind(name) === 'html') return play(await blob.text());
  const src = URL.createObjectURL(blob);
  urls.push(src);
  if (/^(mp4|webm)$/.test(kind(name))) return el('video', { src, muted: true, loop: true, autoplay: true, playsInline: true });
  return el('img', { src, alt: '' });
}

const loaded = (n) => new Promise((ok) => {
  if (n.tagName === 'IMG' ? n.complete && n.naturalWidth : n.tagName === 'VIDEO' && n.readyState >= 2) return ok();
  for (const e of ['load', 'loadeddata', 'error']) n.addEventListener(e, ok, { once: true });
});

let picked = null;
let timers = [];
let shown = 0;
let big = 0;

/** Draw what is on. @returns {Promise<{painted: boolean}>} once it can be seen */
async function draw() {
  const turn = (shown += 1);
  const item = items.get(deck.on());
  timers.forEach(clearTimeout);
  timers = [];
  mock = null;
  picked = null;
  if (!item) {
    document.body.className = 'big';
    $('q').textContent = 'Ready when you are';
    $('n').textContent = '';
    left = 'The next thing to look at shows up here by itself';
    $('stage').replaceChildren();
    strip();
    return { painted: true };
  }
  await ready(item);
  if (turn !== shown) return { painted: false }; // something else was asked for meanwhile
  const { card } = item;
  const old = urls.splice(0);
  const bare = !(card.html || card.pair || card.both || card.picture || card.open || card.map);
  let stage = [];
  const many = card.pair?.length > 2;
  const one = many && big ? card.pair[big - 1] : null;
  const choice = (letter, ...kids) => { const b = el('button', { type: 'button', onclick: () => tap(letter) }, ...kids); b.dataset.pick = letter; b.setAttribute('aria-label', `Pick ${letter}`); return b; };
  if (card.map) {
    const f = el('iframe', { title: 'The map' });
    f.srcdoc = inFront(item.page, `<base href="${new URL('map/index.html', HERE).href}">`);
    stage = [f];
  } else if (card.html) stage = [el('figure', {}, el('div', {}, play(card.html)))];
  else if (one) stage = [el('figure', {}, el('button', { type: 'button', onclick: () => enlarge(0) }, await pic(item, one)))];
  else if (many) stage = await Promise.all(card.pair.map(async (p, i) => { const b = el('button', { type: 'button', onclick: () => enlarge(i + 1) }, await pic(item, p)); b.setAttribute('aria-label', `Show ${i + 1} big`); return el('figure', {}, b, el('figcaption', { textContent: i + 1 })); }));
  else if (card.pair) stage = await Promise.all(card.pair.map(async (p, i) => { const thing = await pic(item, p); const c = choice('AB'[i]); return thing.tagName === 'IFRAME' ? el('figure', {}, el('div', {}, thing), Object.assign(c, { className: 'name', textContent: 'AB'[i] })) : (c.append(thing), el('figure', {}, c, el('figcaption', { textContent: 'AB'[i] }))); }));
  else if (card.both) stage = [el('div', { className: 'both' }, await pic(item, card.both), choice('A'), choice('B'))];
  else if (card.picture) stage = [el('figure', {}, el('div', {}, await pic(item, card.picture)))];
  else if (card.open) stage = [el('a', { href: new URL(card.open, location.origin).href, target: 'domestique-look', textContent: 'Open it' })];
  if (turn !== shown) return { painted: false };

  document.body.className = card.map ? 'map' : bare ? 'big' : '';
  $('stage').className = many && !one ? 'many' : '';
  $('stage').style.setProperty('--cols', many ? Math.ceil(card.pair.length / (card.pair.length > 3 ? 2 : 1)) : 1);
  $('stage').replaceChildren(...stage);
  for (const f of $('stage').querySelectorAll('figure iframe')) f.parentElement.classList.add('moves');
  const [, r, c] = /^(\d+)-(\d+)$/.exec(item.id) ?? [];
  const of = r ? [...items.keys()].filter((k) => k.startsWith(`${r}-`)).length : 0;
  $('n').textContent = of > 1 ? `${c} of ${of}` : '';
  const ask = card.map ? 'The map' : card.ask;
  const say = card.map ? '' : one ? `Number ${big}` : card.pair || card.both ? 'Say which, and why if you like' : card.open ? '' : 'Say what you think';
  $('q').textContent = ask;
  left = say;
  const hash = card.map ? (/^#map/.test(location.hash) ? location.hash : '#map') : `#${item.id}${one ? `-${big}` : ''}`;
  if (location.hash !== hash) history.replaceState(null, '', hash);
  strip();
  const things = [...$('stage').querySelectorAll('img, iframe, video')];
  await Promise.race([Promise.all(things.map(loaded)), wait(4000)]);
  if (turn !== shown) return { painted: false };
  old.forEach((u) => URL.revokeObjectURL(u));
  const painted = await Promise.race([new Promise((ok) => { requestAnimationFrame(() => requestAnimationFrame(() => ok(true))); }), wait(1500).then(() => false)]);
  if (card.seconds) { // a first look: the picture alone, then the question alone
    $('q').textContent = 'Just look';
    left = '';
    strip();
    timers.push(setTimeout(() => { document.body.className = 'big'; $('q').textContent = ask; left = say; strip(); }, card.seconds * 1000));
  }
  return { painted };
}

/** One of many, big; 0 is all of them again. */
function enlarge(n) {
  const pair = items.get(deck.on())?.card.pair;
  if (!(pair?.length > 2) || n > pair.length) return;
  big = n;
  draw();
}

/** One thin line that says what is new and what is next. The only thing that may change while he looks; not even that, when held. */
let mapNews = false;
function strip(force = true) {
  $('say').textContent = left;
  if (!force && deck.state().held) return;
  const coming = deck.coming().map((id) => items.get(id)?.card).filter(Boolean);
  const { held } = deck.state();
  $('next').replaceChildren(...[
    held && el('span', { className: 'held', textContent: 'Held' }),
    mapNews && deck.on() !== 'map' && el('span', { textContent: 'The map changed' }),
    coming.length && el('span', {}, 'Next: ', el('b', { textContent: title(coming[0]) })),
    coming.length > 1 && el('span', { textContent: `${coming.length - 1} more after that` }),
    !coming.length && el('span', { textContent: 'Nothing new' }),
  ].filter(Boolean));
}

/* ---------- putting things up ---------- */

const now = () => new Date().toISOString();
async function up() {
  const t = performance.now();
  const id = deck.on();
  const { painted } = await draw();
  const item = items.get(id);
  if (id && deck.on() === id && (shows.at(-1)?.id !== id || shows.at(-1).version !== item.version)) shows.push({ id, version: item.version, ask: item.card.map ? 'The map' : item.card.ask, from: now(), first: shows.find((s) => s.id === id && s.version === item.version)?.from });
  if (id === 'map') mapNews = false;
  strip();
  keep();
  return { on: id, ask: item?.card.ask ?? (id === 'map' ? 'The map' : null), version: item?.version, ms: Math.round(performance.now() - t), painted, ...(document.hidden && { hidden: 'another tab is in front of this one' }) };
}

let count = Math.max(0, ...[...items.keys()].map((k) => Number(/^h(\d+)$/.exec(k)?.[1]) || 0), ...shows.map((s) => Number(/^h(\d+)$/.exec(s.id)?.[1]) || 0));
const find = (x) => { const id = String(x); return items.get(id) ?? items.get(`${id}-1`) ?? null; };

/** A card, or the name of one that is here. More: name, id, guess, critics, seconds. */
function take(x, more = {}) {
  const { guess, critics, id, ...rest } = more;
  let item;
  if (typeof x === 'string') {
    item = find(x);
    if (!item && x.startsWith('/')) item = add({ ask: 'What do you see?', picture: x, ...rest }, { id });
    if (!item) throw new Error(`nothing here is called ${x}. Here: ${[...items.keys()].join(', ')}`);
    if (Object.keys(rest).length && x !== 'map' && !x.startsWith('/')) item = add({ ...item.card, ...rest }, { id: id ?? item.id, files: item.files, dir: item.dir });
  } else item = add({ ...x, ...rest }, { id });
  if (guess !== undefined || critics !== undefined) first(item.id, { guess, critics });
  return item;
}
function add(card, { id, files, dir } = {}) {
  const { guess, critics, id: own, ...c } = card;
  const bad = wrongCard(c);
  if (bad) throw new Error(bad);
  const name = id ?? own ?? `h${count += 1}`;
  if (name === 'map' || (/^\d/.test(name) && !items.has(name))) throw new Error('that name is taken: start it with a letter');
  const item = { id: name, card: c, ...(files && { files }), ...(dir && { dir }), handed: !dir };
  items.set(name, item);
  if (shows.some((s) => s.id === name)) delete before[name]; // a new version of a thing he has seen: what was said of the old one stays with it
  if (guess !== undefined || critics !== undefined) first(name, { guess, critics });
  return item;
}

/** What we and the critics said, written down before he has seen it. Afterwards it would be no guess, so it is refused. */
function first(id, { guess, critics }) {
  const item = find(id);
  if (!item) throw new Error(`nothing here is called ${id}`);
  if (shows.some((s) => s.id === item.id && (!item.version || s.version === item.version))) throw new Error('he has already seen it: what is said now came after, so it is not kept as before');
  const line = (v) => (typeof v === 'string' ? { said: v, at: now() } : { ...v, at: now() });
  before[item.id] = { ...before[item.id], ...(guess !== undefined && { guess: line(guess) }), ...(critics !== undefined && { critics: line(critics) }) };
  keep();
  return before[item.id];
}

/** Tapped on the screen: that is a reaction too, with no words. */
function tap(letter) {
  picked = letter;
  for (const b of document.querySelectorAll('[data-pick]')) { b.classList.toggle('on', b.dataset.pick === letter); b.setAttribute('aria-pressed', b.dataset.pick === letter); }
  left = `You picked ${letter}`;
  strip();
  note({ words: null, tapped: letter });
}

async function note({ words, tapped, at = now(), of }) {
  if (Number.isNaN(Date.parse(at))) throw new Error('at is a time, like 2026-01-02T03:04:05Z');
  const show = of ? shows.findLast((s) => s.id === find(of)?.id) : onAt(shows, at);
  const line = reaction({ id: `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, at: new Date(at).toISOString(), words, tapped, show: show && { ...show, mock: show === shows.at(-1) ? mock : show.mock }, before: before[show?.id] });
  said.push({ ...line, kept: false });
  if (db) await set('said', said);
  return line;
}

const frames = () => [...$('stage').querySelectorAll('iframe.closed')];
const pass = (o) => { for (const f of frames()) f.contentWindow.postMessage(o, '*'); };
function move(o) {
  if (!o || typeof o !== 'object') throw new Error('say what to change: { speed: 0.5 }, { play: false }, { t: 1.2 }, or a knob of the mock-up');
  pass({ tv: 'do', do: o });
  for (const v of $('stage').querySelectorAll('video')) {
    if (o.speed > 0) v.playbackRate = Math.min(8, Math.max(0.0625, o.speed));
    if (Number.isFinite(o.t)) v.currentTime = o.t;
    if (o.play === false) v.pause(); else if (o.play) v.play();
    mock = { speed: v.playbackRate, playing: !v.paused, t: Math.round(v.currentTime * 100) / 100 };
  }
}

/** The one thing to drive it with. Every call answers with what is on the screen, or says in words why not. */
const tv = Object.freeze({
  /** Up now, whatever else is going on: a card, or the name of one that is here. */
  show: (x, more) => { deck.show(take(x, more).id); big = 0; return up(); },
  /** In line, made ready, and the screen stays as it is. */
  queue: async (x, more) => { const item = await ready(take(x, more)); if (deck.arrive(item.id)) return up(); strip(false); keep(); return tv.state(); },
  next: () => { big = 0; return deck.next() ? up() : tv.state(); },
  back: () => { big = 0; return deck.back() ? up() : tv.state(); },
  map: () => { deck.show('map'); return up(); },
  /** Nothing takes the screen, and the strip stands still too. */
  hold: (on = true) => { deck.hold(on); strip(); keep(); return tv.state(); },
  drop: (id) => { deck.drop(find(id)?.id ?? id); strip(); keep(); return tv.state(); },
  /** Slow it, stop it, move it, or turn a knob of a mock-up. */
  do: async (o) => { move(o); await wait(80); return mock; },
  before: first,
  /** His words, exactly. at: when he said them, if that was before now; of: what they were about, if not what was on. */
  said: (words, o = {}) => { if (typeof words !== 'string' || !words.trim()) throw new Error('his words, exactly, as text'); return note({ ...o, words, tapped: null }); },
  /** Everything not yet written to disk, a line each; then kept(ids) once it is. */
  unsaved: () => said.filter((s) => !s.kept).map(({ kept, ...s }) => JSON.stringify(s)).join('\n'),
  kept: async (ids) => { for (const s of said) if ([ids].flat().includes(s.id)) s.kept = true; await set('said', said); return said.filter((s) => !s.kept).length; },
  /** His own layer of the map, in this browser only. null forgets it. */
  mine: async (o) => { if (o === null) localStorage.removeItem('map-you'); else localStorage.setItem('map-you', JSON.stringify(o)); await set('mine', o ?? undefined); return 'the map takes it in within 5 seconds'; },
  state: () => { const s = deck.state(); return { on: deck.on(), ask: items.get(deck.on())?.card.ask ?? null, held: s.held, next: deck.coming(), here: [...items.keys()], mock, unsaved: said.filter((x) => !x.kept).length, ...(document.hidden && { hidden: 'another tab is in front of this one' }) }; },
});
Object.defineProperty(window, 'tv', { value: tv });

/** Files put in the page's own box, from the same hand: one made by tools/local/tv.mjs holds a whole card; any other is a picture by its name. */
$('hand').addEventListener('change', async (e) => {
  const files = [...e.target.files];
  e.target.value = '';
  for (const f of files) {
    try {
      let item;
      let go = false;
      if (f.name.endsWith('.tv.json')) {
        const { card, files: inside = {}, now: wants, id } = JSON.parse(await f.text());
        const blobs = {};
        for (const [name, b64] of Object.entries(inside)) blobs[name] = new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: TYPES[kind(name)] });
        item = add(card, { id, files: blobs });
        go = wants === true;
      } else item = add({ ask: 'What do you see?', name: f.name, picture: f.name }, { id: f.name, files: { [f.name]: new Blob([f], { type: TYPES[kind(f.name)] }) } });
      await ready(item);
      if (deck.arrive(item.id, go)) await up(); else { strip(false); keep(); }
    } catch (err) { console.warn(`Not shown: ${f.name}. ${err.message}`); left = `${f.name} could not be read`; strip(); }
  }
});

/* ---------- hands and keys ---------- */

function key(k) {
  const l = k.toLowerCase();
  if (l === 'm') return deck.on() === 'map' ? tv.back() : tv.map();
  if (k === 'ArrowRight') return tv.next();
  if (k === 'ArrowLeft') return tv.back();
  if (l === 'h') return tv.hold(!deck.state().held);
  if (/^[0-9]$/.test(k) || k === 'Escape') return enlarge(Number(k) || 0);
  if (/^[ab]$/.test(l) && document.querySelector(`[data-pick="${l.toUpperCase()}"]`)) return tap(l.toUpperCase());
  if ([' ', ',', '.'].includes(k)) return pass({ tv: 'key', key: k });
}
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || (e.key === ' ' && e.target.closest('button, a'))) return;
  key(e.key);
});
addEventListener('message', (e) => { // only from a frame that is on the screen now, and only as plain facts
  if (!frames().some((f) => f.contentWindow === e.source)) return;
  if (e.data?.tv === 'mock') {
    try { const s = JSON.stringify(e.data.state); if (s.length < 2000) { mock = JSON.parse(s); if (shows.length) shows.at(-1).mock = mock; } } catch { /* not plain facts */ }
    const slow = mock && (mock.playing === false ? 'Stopped' : mock.speed !== 1 ? `${mock.speed}× speed` : '');
    $('pace').textContent = slow || '';
  } else if (e.data?.tv === 'key' && typeof e.data.key === 'string') key(e.data.key);
});
$('next').addEventListener('click', () => tv.next());

/** The address says what is on: #3 is round 3, #3-2 its second card, #3-2-4 that card's picture 4, big; #map. */
function fromAddress() {
  if (/^#map\b/.test(location.hash)) return deck.on() === 'map' ? null : 'map';
  const [, id, n] = /^#([a-z\d][\w.]*(?:-\d+)?)(?:-(\d+))?$/i.exec(decodeURIComponent(location.hash)) ?? [];
  const item = id && find(id);
  if (item) big = Number(n) || 0;
  return item?.id ?? null;
}
addEventListener('hashchange', () => { const id = fromAddress(); if (id) { deck.show(id); up(); } });

/* ---------- what comes from the laptop by itself ---------- */

items.set('map', { id: 'map', card: { map: true } });
/** The next round, if it has come. @returns {Promise<string[]|null>} its cards' names */
async function another() {
  try {
    const res = await fetch(new URL(`${round + 1}/card.json`, HERE), { cache: 'no-store' });
    if (!res.ok) return null;
    const cards = [await res.json()].flat();
    round += 1;
    const dir = new URL(`${round}/`, HERE).href;
    return cards.filter((c) => !wrongCard(c)).map((c, i) => { if (c.map) return c.now ? '!map' : 'map'; const id = `${round}-${i + 1}`; items.set(id, { id, card: c, dir }); return c.now ? `!${id}` : id; });
  } catch { return null; } // the server is off, or the file is half written: ask again
}
const old = [];
for (let got; (got = await another());) old.push(...got.map((x) => x.replace('!', '')).filter((x) => x !== 'map'));
// came while this page was closed: they wait in line. The first time here, the newest is up
if (was) old.filter((id) => Number.parseInt(id, 10) > (was.rounds ?? 0)).forEach((id) => deck.arrive(id));
else if (old.length) deck.show(old.at(-1));
const asked = fromAddress();
if (asked) deck.show(asked);
await up().catch(() => {});
document.documentElement.dataset.ready = 'tv';

let mapWas = '';
async function mapChanged() {
  const res = await fetch(new URL('map/map.json', HERE), { cache: 'no-store' }).catch(() => null);
  if (!res?.ok) return;
  const t = await res.text();
  if (mapWas && t !== mapWas && deck.on() !== 'map') { mapNews = true; strip(false); }
  mapWas = t;
}
async function mineBack() { // a new practice empties localStorage: his layer of the map comes back from here
  try {
    const here = localStorage.getItem('map-you');
    const kept = await get('mine');
    if (here && here !== JSON.stringify(kept)) await set('mine', JSON.parse(here)); else if (!here && kept) localStorage.setItem('map-you', JSON.stringify(kept));
  } catch { /* the map goes without */ }
}
for (let n = 0; ; n += 1) {
  if (n % 5 === 0) { mapChanged(); await mineBack(); }
  await wait(1000);
  const got = await another();
  for (const x of got ?? []) {
    const go = x.startsWith('!');
    const id = x.replace('!', '');
    if (id === 'map') {
      if (go && !deck.state().held) { deck.show('map'); await up(); } else { mapNews = true; strip(false); }
      continue;
    }
    ready(items.get(id)).then(() => (deck.arrive(id, go) ? up() : (strip(false), keep()))).catch((err) => console.warn(err.message));
  }
}
