/**
 * Versions of a calmer Lifting start page, drawn as plain pages from the app's own plan (days.mts). A draft to look at and press; nothing of it is live.
 *   wall   the phone's own first screen carried over to the laptop: every lift a picture, one word a day on top
 *   doors  the week is the page: a picture a day side by side, and the day that is looked at stands open with its lifts
 *   one    today's page with fewer words: him large in the middle, the lifts as a short list, a small body over each day
 *   rail   the week as a list down the side, one line a day, and the day beside it
 */
import type { Day, Lift } from './days.mts';

export type Version = 'wall'|'doors'|'one'|'rail';
type World = { days: Day[], extras: Day[] };
const still = (id: string, big = false) => `/src/lifter3d/stills/${big ? 'big/' : ''}${id}-far.webp`;
const pic = (id: string, big = false) => `<img src="${still(id, big)}" alt="">`;
const TICK = '<svg class="tick" viewBox="0 0 16 16" role="img" aria-label="done"><path d="M3 8.5l3.4 3.4L13 4.8"/></svg>';

/** A body with the half that works filled: told apart by where the light is, not by detail. */
const body = (d: Day) => {
  const low = ['l4a', 'l4b'].includes(d.id ?? ''), all = d.id === 'easy', on = (x: boolean) => (x || all ? 'class="on"' : '');
  return `<svg class="body" viewBox="0 0 30 44" aria-hidden="true"><circle cx="15" cy="5" r="4"/><path ${on(!low && Boolean(d.id))} d="M6 11h18l4 13-3.500 1-3-8v8H8.500v-8l-3 8L2 24z"/><path ${on(low)} d="M8.500 26h13L21 43h-4.500L15 31l-1.500 12H9z"/></svg>`;
};

const lead = (d: Day) => d.lifts[0]?.id;
/** One day of the week. The weekday always keeps its name: the mark round it says it is today's. */
function dayCell(d: Day, n: number, shown: number, v: Version) {
  const inside = v === 'doors' ? (d.id ? pic(lead(d)) : '') : v === 'one' ? body(d) : '';
  const say = `${d.wd}${n ? '' : ', today'}: ${d.name}${d.state === 'done' ? ', done' : ''}`;
  return `<button class="day" data-day="${n}" data-today="${!n}" data-free="${!d.id}" aria-pressed="${n === shown}" aria-label="${say}">${inside}<span class="wd">${d.wd}</span><b class="what">${d.word}${d.state === 'done' ? TICK : ''}</b></button>`;
}
const weight = (l: Lift, steps: boolean) => {
  if (!l.n) return `<span class="lb none">${l.of}</span>`;
  const n = `<span class="n"><b>${l.n}</b> lb</span>`;
  return steps ? `<span class="lb steps"><button aria-label="Lighter: ${l.name}">−</button>${n}<button aria-label="Heavier: ${l.name}">+</button></span>` : `<span class="lb">${n}</span>`;
};
/** A lift: the whole picture is the button, so it needs no arrow. */
const tile = (l: Lift, steps = true) => `<li class="lift"><button class="open" data-open="${l.id}" aria-label="${l.name}, ${l.sets}: see how">${pic(l.id, true)}<span class="nm"><b>${l.name}</b><i>${l.sets}</i></span></button>${weight(l, steps)}</li>`;
const row = (l: Lift) => `<li class="row"><button class="open" data-open="${l.id}" aria-label="${l.name}, ${l.sets}: see how">${pic(l.id)}<b>${l.name}</b></button>${weight(l, false)}</li>`;

const MIC = '<button class="mic" aria-label="Gym buddy is on"><svg viewBox="0 0 24 24"><path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4"/></svg></button>';
/** What Start does on the day that is looked at. */
function act(w: World, n: number) {
  const d = w.days[n], today = w.days[0];
  if (!d.id || d.state === 'done') return '';
  const go = (cls: string, a: string, b = '') => `<div class="go"><button class="${cls}" data-start><b>${a}</b>${b && `<i>${b}</i>`}</button>${MIC}</div>`;
  return n ? go('ghost', `Do it ${today.wd === 'Sun' || n > 0 ? 'today' : 'now'}`, `${d.minutes} min`) : go('start', 'Start', `${d.minutes} min`);
}
/** A free or finished day: three workouts that can be pulled in, as pictures. */
const pull = (w: World, n: number) => `<div class="pull"><h2>${w.days[n].state === 'done' ? 'Want more?' : 'Add a workout'}</h2><ul>${w.extras.map((e) => `<li><button data-pull="${e.id}" aria-label="Add ${e.name}, ${e.minutes} minutes">${pic(e.id === 'easy' ? 'row' : lead(e), true)}<span class="nm"><b>${e.word}</b><i>${e.minutes} min</i></span></button></li>`).join('')}</ul></div>`;
const DOORS = `<nav class="ways">${['Progress', 'Body map', 'Plan'].map((x) => `<button>${x}</button>`).join('')}</nav>`;
const logo = '<a class="logo" href="#" aria-label="Domestique"><svg viewBox="0 0 24 24"><path d="M10 5h9l-2 3H8zM7 10h9l-2 3H5zM4 15h9l-2 3H2z"/></svg></a>';

/** The page with one day looked at. */
export function view(v: Version, w: World, shown: number) {
  const d = w.days[shown], rest = !d.id, done = d.state === 'done';
  const title = `<h1>${done ? `${d.word} ${TICK}` : d.word}</h1>`;
  const week = `<div class="week" role="group" aria-label="Your week">${w.days.map((x, n) => dayCell(x, n, shown, v)).join('')}</div>`;
  const lifts = rest || done ? pull(w, shown) : `<ol class="lifts" data-n="${d.lifts.length}">${d.lifts.map((l) => (v === 'one' ? row(l) : tile(l))).join('')}</ol>`;
  const hero = v === 'one' ? `<div class="hero">${pic(done || rest ? 'curl' : lead(d), true)}</div>` : '';
  if (v === 'doors') {
    const open = `<section class="openday" data-today="${!shown}"><header><span class="wd">${d.wd}</span>${title}${act(w, shown)}</header>${lifts}</section>`;
    return `${logo}${DOORS}<div class="week doors" role="group" aria-label="Your week">${w.days.map((x, n) => (n === shown ? open : dayCell(x, n, shown, v))).join('')}</div>`;
  }
  return `${logo}${week}<header>${title}${act(w, shown)}</header>${hero}${lifts}${DOORS}`;
}

/** A whole page; every day it can show is in it, so a press works with no server. */
export function pageOf(v: Version, w: World) {
  const all = w.days.map((_, n) => view(v, w, n));
  return `<!doctype html><html lang="en" data-room="garage" data-v="${v}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Lifting, ${v}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;700;800&family=Space+Grotesk:wght@500;600;700&display=swap"><link rel="stylesheet" href="/theme.css"><link rel="stylesheet" href="/tools/lifting-calm/calm.css"></head>
<body><main>${all[0]}</main><script>const all = ${JSON.stringify(all)}; document.addEventListener('click', (e) => { const b = e.target.closest('[data-day]'); if (b) document.querySelector('main').innerHTML = all[b.dataset.day]; });</script></body></html>`;
}
