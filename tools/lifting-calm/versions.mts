/**
 * Versions of a calmer Lifting start page, drawn as plain pages from the app's own plan (days.mts). A draft to look at and press; nothing of it is live.
 *   side   when on the left, what on the right: the day, Start and the week as a list; every lift as a picture beside them
 *   stage  the same left side; one lift large, the others small beside it, and a press makes another one large
 * Dropped after round 1: the week as seven tall pictures (men cut in strips, lifts too small), and a strip on top (it takes height from the pictures).
 */
import { repStyle, repUrl } from '../../src/strength/rep-box.ts';
import type { Day, Lift, World } from './days.mts';

export type Version = 'side'|'stage';
/** Him at the far end of the rep, framed by the whole of it (rep-box.ts), so no weight and no head is cut off in a tile of any shape. */
const pic = (id: string) => `<span class="rep" style="${repStyle(id)}"><img src="/${(repUrl(id) ?? '').split('/domestique/').pop()?.replace(/^.*?\/src\//, 'src/')}" alt=""></span>`;
const TICK = '<svg class="tick" viewBox="0 0 16 16" role="img" aria-label="done"><path d="M3 8.5l3.4 3.4L13 4.8"/></svg>';

const LONG: Record<string, string> = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
const lead = (d: Day) => d.lifts[0]?.id;
/** One day of the week. The weekday always keeps its name: the mark round it says it is today's. */
const dayCell = (d: Day, n: number, shown: number) => `<button class="day" data-day="${n}" data-today="${d.today}" data-free="${!d.id}" data-state="${d.state}" aria-pressed="${n === shown}" aria-label="${d.wd}${d.today ? ', today' : ''}: ${d.name}${d.state === 'done' ? ', done' : ''}"><span class="wd">${d.wd}</span><b class="what">${d.word}${d.state === 'done' ? TICK : ''}</b></button>`;
const weight = (l: Lift, steps: boolean) => {
  if (!l.n) return `<span class="lb none">${l.of}</span>`;
  const n = `<span class="n"><b>${l.n}</b> lb${l.of === 'each hand' ? ' each' : ''}</span>`;
  return steps ? `<span class="lb steps"><button aria-label="Lighter: ${l.name}">−</button>${n}<button aria-label="Heavier: ${l.name}">+</button></span>` : `<span class="lb">${n}</span>`;
};
/** A lift: the whole picture is the button, so it needs no arrow. */
const tile = (l: Lift, steps = true) => `<li class="lift"><button class="open" data-open="${l.id}" aria-label="${l.name}, ${l.sets}: see how">${pic(l.id)}<span class="nm"><b>${l.name}</b><i>${l.sets}</i></span></button>${weight(l, steps)}</li>`;
/** One of the others beside the large one. */
const small = (l: Lift, n: number, on: boolean) => `<li class="small"><button class="open" data-large="${n}" aria-pressed="${on}" aria-label="${l.name}, ${l.sets}">${pic(l.id)}<span class="nm"><b>${l.name}</b><i>${l.n ? `${l.n} lb` : l.of}</i></span></button></li>`;

const MIC = '<button class="mic" aria-label="Gym buddy"><svg viewBox="0 0 24 24"><path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4"/></svg></button>';
/** What Start does on the day that is looked at. */
function act(w: World, n: number, pulled: string|null) {
  const d = w.days[n];
  if (!d.id || (d.state === 'done' && d.today)) return '';
  const go = (cls: string, what: string, a: string, more = '') => `<div class="go"><button class="${cls}" ${what}><b>${a}</b><i>${d.minutes} min</i></button>${MIC}</div>${more}`;
  return d.today ? go('start', 'data-start', 'Start', pulled ? '<button class="undo" data-pull="">Undo</button>' : '') : go('ghost', `data-pull="${d.id}"`, 'Do it today');
}
/** A free or finished day: three workouts that can be pulled in, as pictures. */
const pull = (w: World, d: Day) => `<div class="pull"><h2>${d.state === 'done' ? 'Want more?' : 'Add a workout'}</h2><ul>${w.extras.map((e) => `<li class="lift"><button class="open" data-pull="${e.id}" aria-label="Add ${e.name}, ${e.minutes} minutes">${pic(e.id === 'easy' ? 'row' : lead(e))}<span class="nm"><b>${e.word}</b><i>${e.minutes} min</i></span></button></li>`).join('')}</ul></div>`;
const WAYS = `<nav class="ways">${['Progress', 'Body', 'Gear', 'Plan'].map((x) => `<button>${x}</button>`).join('')}</nav>`;
const LOGO = '<a class="logo" href="#" aria-label="Domestique"><svg viewBox="0 0 24 24"><path d="M10 5h9l-2 3H8zM7 10h9l-2 3H5zM4 15h9l-2 3H2z"/></svg></a>';

/** The page with one day looked at. @param large on the stage: the lift that stands large @param line the one quiet line a first screen may have */
export function view(v: Version, w: World, shown: number, { pulled = null, large = 0, line = '' }: { pulled?: string|null, large?: number, line?: string } = {}) {
  const d = w.days[shown], over = d.state === 'done' && d.today;
  const week = `<div class="week" role="group" aria-label="Your week">${w.days.map((x, n) => dayCell(x, n, shown)).join('')}</div>`;
  const groups = [...new Set(d.lifts.map((l) => l.group))].map((g) => d.lifts.filter((l) => l.group === g)); // what is done together stands in one frame, and the frames follow one another
  const all = d.pairs ? `<ol class="rounds" data-n="${groups.length}">${groups.map((g) => `<li><ol class="round">${g.map((l) => tile(l)).join('')}</ol></li>`).join('')}</ol>` : `<ol class="lifts" data-n="${d.lifts.length}">${d.lifts.map((l) => tile(l)).join('')}</ol>`;
  const one = () => `<div class="stage"><ol class="big">${tile(d.lifts[large])}</ol><ol class="others">${d.lifts.map((l, n) => small(l, n, n === large)).join('')}</ol></div>`;
  return `<div class="top">${LOGO}${WAYS}</div><header><p class="whose">${d.today ? 'Today' : LONG[d.wd]}</p><h1>${d.word}${d.state === 'done' ? ` ${TICK}` : ''}</h1>${act(w, shown, pulled)}${line && d.today ? `<button class="line">${line}</button>` : ''}</header>${week}${!d.id || over ? pull(w, d) : v === 'stage' ? one() : all}`;
}

/** A whole page; every day, every lift and every workout pulled into today is in it, so a press works with no server. */
export function pageOf(v: Version, worldFor: (pulled: string|null) => World, line = '') {
  const first = worldFor(null), ids = new Set([...first.days, ...first.extras].flatMap((d) => (d.id ? [d.id] : [])));
  const made: Record<string, string> = {};
  for (const pulled of [null, ...ids]) {
    const w = worldFor(pulled);
    w.days.forEach((d, n) => { for (let large = 0; large < (v === 'stage' ? Math.max(1, d.lifts.length) : 1); large += 1) made[`${pulled ?? ''}/${n}/${large}`] = view(v, w, n, { pulled, large, line }); });
    made[`${pulled ?? ''}/today`] = String(w.today);
  }
  const script = `const made = ${JSON.stringify(made)}; let pulled = '', day = made['/today'], large = 0; const draw = () => { document.querySelector('main').innerHTML = made[pulled + '/' + day + '/' + large]; };
document.addEventListener('click', (e) => { const b = e.target.closest('[data-day], [data-pull], [data-large]'); if (!b) return; large = 0; if (b.dataset.day) day = b.dataset.day; else if (b.dataset.large) large = b.dataset.large; else { pulled = b.dataset.pull; day = made[pulled + '/today']; } draw(); });`;
  return `<!doctype html><html lang="en" data-room="garage" data-v="${v}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Lifting, ${v}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;700;800&family=Space+Grotesk:wght@500;600;700&display=swap"><link rel="stylesheet" href="/theme.css"><link rel="stylesheet" href="/tools/lifting-calm/calm.css"></head>
<body><main>${made[`/${first.today}/0`]}</main><script>${script}</script></body></html>`;
}
