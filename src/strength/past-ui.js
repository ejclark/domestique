/**
 * Past workouts (strength.html#past): every finished one, newest first. Open one and it reads like a meeting's papers: notes, then what was said.
 * Words: past.js. Nothing is worked out for a workout until it is opened.
 */
import { REPO } from '../send-note.js';
import { pastList, pastView } from './past.js';
import { el } from './week-ui.js';

const $ = (id) => document.getElementById(id);
const SURE = 'Tap again: the words go from this device and from online';
/** Shown at first; the rest is a tap away. */
const FIRST = 20;

const line = (x) => {
  const words = x.words?.length ? el('details', {}, el('summary', { textContent: 'What you said' }), el('p', { textContent: x.words.join(' ') })) : null;
  const what = x.issue ? el('a', { href: `https://github.com/${REPO}/issues/${x.issue}`, target: '_blank', rel: 'noopener', textContent: `${x.text}: issue ${x.issue} ›` }) : el('span', { textContent: x.text });
  const li = el('li', {}, el('span', { className: 'st-papers-at', textContent: x.at }), el('div', {}, x.who ? el('b', { textContent: x.who }) : null, what, words));
  li.dataset.tone = x.tone;
  return li;
};
const list = (items) => el('ul', { className: 'st-papers-did' }, ...items.map((d) => el('li', {}, el('b', { textContent: d.name }), el('span', { textContent: d.text }))));

/** One workout, opened. @param {ReturnType<typeof pastView>} v @param {() => Promise<void>} wipe */
function papers(v, wipe) {
  const drop = v.canDelete ? el('button', { type: 'button', className: 'st-ghost', textContent: 'Delete what was said' }) : null;
  drop?.addEventListener('click', () => {
    if (drop.textContent !== SURE) return void (drop.textContent = SURE);
    drop.disabled = true;
    wipe();
  });
  return [
    el('h2', { textContent: 'Notes' }), v.did.length ? list(v.did) : el('p', { className: 'st-sub', textContent: 'No sets were kept for this one.' }),
    ...(v.up.length ? [el('h3', { textContent: 'Heavier next time' }), list(v.up)] : []),
    el('h2', { textContent: 'What was said' }), el('p', { className: 'st-sub', textContent: v.said }),
    ...v.talk.flatMap((g) => [el('h3', { textContent: g.head }), el('ul', { className: 'st-papers-talk' }, ...g.items.map(line))]), drop,
  ].filter(Boolean);
}

/**
 * @param {{rows: ReturnType<typeof import('../saved.js').records>, forget: (row: object) => Promise<unknown>, any: () => boolean}} o any: is there a finished one? forget: takes the words of one out, everywhere
 * @returns {{draw: () => Promise<void>, count: () => void, close: () => void}}
 */
export function wirePast({ rows, forget, any }) {
  let turn = 0;
  let all = false;
  let reading = null; // the one opened last: it stays open when the list is drawn again
  const read = async () => pastList((await rows?.readable().catch(() => null))?.rows ?? []);

  function item(row, open) {
    const v = pastView(row);
    const box = el('details', { className: 'st-papers' }, el('summary', {}, el('b', { textContent: v.title }), el('span', { textContent: v.day }), el('span', { textContent: [v.sub, v.ideas].filter(Boolean).join(' · ') })));
    let drawn = false;
    const fill = () => {
      if (box.open) reading = row.id;
      if (drawn || !box.open) return;
      drawn = true;
      box.append(...papers(v, async () => { await forget(row); draw(row.id); }));
    };
    box.addEventListener('toggle', fill);
    box.open = open;
    fill();
    return box;
  }

  /** @param {number|null} [keep] which one stays open; none: the newest */
  async function draw(keep = reading) {
    const mine = ++turn;
    const got = await read();
    if (mine !== turn) return;
    const seen = all ? got : got.slice(0, FIRST);
    const more = got.length > seen.length ? el('button', { type: 'button', textContent: `Show all ${got.length}` }) : null;
    more?.addEventListener('click', () => { all = true; draw(keep); });
    $('past-list').replaceChildren(...(seen.length ? seen.map((r, i) => item(r, keep === null ? i === 0 : r.id === keep)) : [el('p', { textContent: 'None yet. Your first finished workout shows here.' })]), ...(more ? [more] : []));
  }

  /** The row on the start screen: there once a workout is saved. */
  function count() {
    $('past-row').hidden = !any();
    $('past-sub').textContent = 'Notes, and what was said';
  }
  return { draw, count, close: () => { reading = null; all = false; } };
}
