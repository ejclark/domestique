/**
 * Past workouts (strength.html#past): every finished one, newest first. Open one and it reads like a meeting's papers: notes, then what was said.
 * Words: past.js. Nothing is worked out for a workout until it is opened.
 */
import { LINE_MAX, REPO, cleanLine, issueUrl } from '../send-note.js';
import { behind, fault, halfOf, plainLine } from './idea.js';
import { pastList, pastView } from './past.js';
import { el } from './week-ui.js';

const $ = (id) => document.getElementById(id);
const SURE = 'Tap again: the words go from this device and from online';
/** Shown at first; the rest is a tap away. */
const FIRST = 20;

const button = (textContent, on, className = '') => {
  const b = el('button', { type: 'button', textContent, className });
  b.addEventListener('click', () => on(b));
  return b;
};

/** The words behind an issue, on a device that doesn't have them: asked for when somebody opens them. */
function fetched(ref, read) {
  const box = el('details', {}, el('summary', { textContent: 'What you said' }));
  const got = el('div', {});
  box.append(got);
  let asked = false;
  box.addEventListener('toggle', async () => {
    if (!box.open || asked) return;
    asked = true;
    got.replaceChildren(el('p', { textContent: 'Fetching it…' }));
    const half = await read(ref);
    asked = Boolean(half);
    got.replaceChildren(half ? el('ul', {}, ...half.lines.map(([, who, text]) => el('li', { textContent: `${who === 'coach' ? 'Coach' : 'You'}: ${text}` }))) : el('p', { textContent: 'It can’t be reached now, or it was deleted.' }));
  });
  return box;
}

/**
 * One idea on its way out, both halves in view: the line everybody can read, and the words only this person can. Nothing goes before the button.
 * @param {object} mark @param {object[]} lines behind() @param {{plain: Function, door: () => boolean, file: Function}} o
 */
function sender(mark, lines, { plain, door, file }) {
  const said = el('p', { className: 'st-sub' });
  said.setAttribute('role', 'status');
  const words = el('textarea', { rows: 3, maxLength: LINE_MAX, placeholder: 'What should change, in a line' });
  words.setAttribute('aria-label', 'The line everybody can read');
  let typed = false;
  let warned = '';
  words.addEventListener('input', () => { typed = true; });
  const online = door();
  const ticks = lines.map((l) => {
    const t = el('input', { type: 'checkbox', checked: l.goes });
    t.addEventListener('change', () => { l.goes = t.checked; });
    return el('li', {}, el('label', {}, t, el('span', { textContent: `${l.who === 'coach' ? 'Coach' : 'You'}: ${l.text}` })));
  });
  const go = button(online ? 'File it' : 'Open it in GitHub', async () => {
    const bad = fault(words.value, lines, { own: true });
    if (bad && warned !== words.value) {
      words.value = cleanLine(words.value);
      warned = words.value;
      return void (said.textContent = bad);
    }
    const text = cleanLine(words.value);
    if (!/\p{L}{2}/u.test(text)) return void (said.textContent = 'Say in a line what should change.');
    if (!online) return void globalThis.open(issueUrl({ lines: [text], build: mark.build }), '_blank', 'noopener');
    go.disabled = true;
    said.textContent = 'Filing it…';
    const r = await file(text, halfOf(mark, lines));
    if (!r.why) return; // drawn again, as its link
    go.disabled = false;
    said.textContent = r.why;
  }, 'st-primary');
  const at = el('div', { className: 'st-papers-send' },
    el('h4', { textContent: 'Everybody can read this' }), words,
    el('h4', { textContent: online ? 'Only you can read this' : 'This stays on the device' }),
    el('p', { className: 'st-sub', textContent: online ? 'Kept with your account, for whoever works on the idea for you. Untick what should stay on this device.' : 'You are signed out, so only the line above goes.' }),
    el('ul', {}, ...(online ? ticks : lines.map((l) => el('li', { textContent: `${l.who === 'coach' ? 'Coach' : 'You'}: ${l.text}` })))), go, said);
  said.textContent = 'Claude is writing the line…';
  plain(lines.filter((l) => l.who === 'me' && l.goes).map((l) => l.text).join(' ')).then((r) => {
    if (!typed) words.value = plainLine(r, lines);
    if (said.textContent === 'Claude is writing the line…') said.textContent = words.value ? 'Claude wrote this line. Change what you like.' : 'Write the line: your own words stay below.';
  });
  return at;
}

/** The button, and in its place what it opens. */
function offer(id, open) {
  const at = el('div', { className: 'st-papers-offer' });
  at.append(button('Make it an issue', () => at.replaceChildren(open(id))));
  return at;
}

const line = (x, idea) => {
  const words = x.words?.length ? el('details', {}, el('summary', { textContent: 'What you said' }), el('p', { textContent: x.words.join(' ') })) : null;
  const what = x.issue ? el('a', { href: `https://github.com/${REPO}/issues/${x.issue}`, target: '_blank', rel: 'noopener', textContent: `${x.text}: issue ${x.issue} ›` }) : el('span', { textContent: x.text });
  const more = x.tone !== 'mark' || !idea ? null : x.issue ? (!words && x.ref && idea.door() ? fetched(x.ref, idea.read) : null) : !words ? null : offer(x.id, idea.sender);
  const li = el('li', {}, el('span', { className: 'st-papers-at', textContent: x.at }), el('div', {}, x.who ? el('b', { textContent: x.who }) : null, what, words, more));
  li.dataset.tone = x.tone;
  return li;
};
const list = (items) => el('ul', { className: 'st-papers-did' }, ...items.map((d) => el('li', {}, el('b', { textContent: d.name }), el('span', { textContent: d.text }))));

/** One workout, opened. @param {ReturnType<typeof pastView>} v @param {() => Promise<void>} wipe */
function papers(v, wipe, idea) {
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
    ...v.talk.flatMap((g) => [el('h3', { textContent: g.head }), el('ul', { className: 'st-papers-talk' }, ...g.items.map((x) => line(x, idea)))]), drop,
  ].filter(Boolean);
}

/**
 * @param {{ideas: {door: () => boolean, plain: (said: string) => Promise<object>, file: (row: object, mark: object, line: string, half: object) => Promise<{why?: string}>, read: (ref: string) => Promise<object|null>}, rows: ReturnType<typeof import('../saved.js').records>, forget: (row: object) => Promise<unknown>, any: () => boolean}} o any: is there a finished one? forget: takes the words of one out, everywhere
 * @returns {{draw: () => Promise<void>, count: () => void, close: () => void}}
 */
export function wirePast({ rows, forget, any, ideas }) {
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
      const { door, plain, read: fetchWords } = ideas;
      const sending = (id) => {
        const mark = row.said.marks.find((m) => m.id === id);
        return sender(mark, behind(row.said, mark), { plain, door, file: async (text, half) => { const r = await ideas.file(row, mark, text, half); if (!r.why) draw(row.id); return r; } });
      };
      box.append(...papers(v, async () => { await forget(row); draw(row.id); }, { door, read: fetchWords, sender: sending }));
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
