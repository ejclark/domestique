/**
 * Reps from the watch, on the page (ADR 0042): one line to start the watch, then a card that fills itself once the
 * watch has synced. It looks by itself when the page opens, when the lifter comes back to it, and every two minutes
 * while it is open; nothing is kept until they tap Save. The matching is watch-match.ts, the fetching watch-icu.ts.
 */
import { loadIcu } from '../icu.ts';
import { readWatch, setsInFile } from './watch-icu.ts';
import { matchSets, matchText, lookText, liftLines, type Row } from './watch-match.ts';
import { saveReps, type Pending } from './watch-save.ts';
import { actionNode } from '../kit/press/button.ts';
import { saidNode, drawn as toHear } from '../kit/say/said.ts';

/** Said first, before the first lift, and shown until they say ready. */
export const START_LINE = 'Start Strength on your watch.';
export const START_NOTE = 'On your watch: press START, pick Strength, press START.';
/** Said with the wrap-up: the reps only leave the watch once it is saved. */
export const STOP_LINE = 'Stop and save on your watch.';
/** A workout this old isn't coming any more. */
export const STALE_MS = 3 * 86400000;
const EVERY_MS = 120000;
const TRIES = 15;

const WORDS = {
  waiting: 'Stop and save Strength on your watch. Its reps show up here by themselves once it syncs.',
  looking: 'Looking for your watch’s reps…',
  'no-sets': 'The watch recorded this workout but counted no sets. Next time pick Strength on the watch.',
  key: 'intervals.icu turned the key down. Check it on the ride page, in Settings.',
  offline: "Couldn't reach intervals.icu. It looks again by itself.",
  'no-key': 'This device has no intervals.icu key, so the reps can’t come in by themselves. Add it on the ride page, in Settings.',
  'bad-file': "Couldn't read lifting sets in that file.",
};

/** What they tapped on the sets that are still as they were. */
const sameTaps = (was: Row[], rows: Row[]) => rows.forEach((r) => { r.reps = was.find((w) => w.i === r.i && w.logged === r.logged)?.reps ?? r.reps; });

const make = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids.filter((k) => k != null));
  return e;
};
/** @param named what a screen reader says, where a sign stands for it */
const button = (words, does: import('../kit/press/button.ts').Does, onTap, className?, named?: string) => actionNode(words, { does, type: 'button', class: className, named }, onTap);

/**
 * @param o hosts: the summary's place and the start screen's; onSaved: the numbers moved
 */
export function setupWatch({ storage, store, hosts, onSaved, read = readWatch, now = () => Date.now() }: {storage: KeepsShelf, store: import('./store.ts').StrengthStore, hosts: HTMLElement[], onSaved: (r: ReturnType<typeof saveReps>) => void,   read?: typeof readWatch, now?: () => number}) {
  let state = 'waiting';
  let found = null; // matchSets(), with the reps as tapped
  let from = null; // the watch's sets it was made from
  let saved = ''; // the line after Save
  let busy = false;
  let lookedAt = -Infinity;
  let tries = 0;
  let drawn = false;

  /** On when the lifter says so; unasked, only where Garmin already reaches this phone through intervals.icu. */
  const on = () => store.data.watch ?? Boolean(loadIcu(storage));

  const take = (sets) => {
    const p = store.data.watched;
    from = sets;
    found = p && { ...matchSets(p.log, sets, p.at), at: p.at };
    if (found && !found.rows.some((r) => r.watch !== null)) { found = null; state = 'no-sets'; }
  };

  async function check(asked = false) {
    const p = store.data.watched;
    if (p && now() - p.end > STALE_MS) forget();
    if (!store.data.watched || found || busy || (!asked && (now() - lookedAt < EVERY_MS / 2 || tries >= TRIES))) return void (drawn || draw());
    const was = state;
    const creds = loadIcu(storage);
    if (!creds) state = 'no-key';
    else {
      busy = true;
      lookedAt = now();
      tries += asked ? 0 : 1;
      if (asked) { state = 'looking'; draw(); }
      const r = await read(creds, p);
      busy = false;
      if (store.data.watched?.at !== p.at) return; // skipped, or a newer workout, meanwhile
      state = r.state;
      if (r.state === 'found') take(r.sets);
    }
    if (asked || found || state !== was || !drawn) draw(); // looking by itself never shuts what they have open
  }

  const forget = () => {
    const at = found?.at ?? store.data.watched?.at;
    found = null;
    store.edit((d) => { if (d.watched?.at === at) d.watched = null; }); // not a newer lift another page just finished
    draw();
  };
  const save = () => {
    const r = saveReps(store, found.rows, found.at);
    found = null;
    saved = !r ? '' : r.kept.length ? 'Reps saved. A weight you changed since stays as you set it.' : 'Reps saved. Next time’s weights go by them.';
    onSaved(r);
    draw();
  };

  /** One set to check: why, then the number Save will keep, with the watch's own a tap away. */
  const checkRow = (r) => {
    const set = (n) => { r.reps = Math.max(0, n); draw(); };
    const step = (by, label) => button(by < 0 ? '−' : '+', 'save', () => set(r.reps + by), undefined, `${r.name}, set ${r.set}: ${label}`);
    return make('div', { className: 'st-watch-row' },
      make('p', {}, make('b', { textContent: `${r.name}, set ${r.set}` }), ` ${lookText(r)}`),
      make('p', { className: 'st-fix' }, make('span', { className: 'st-watch-n', textContent: `${r.reps} reps` }),
        make('span', { className: 'st-adj' }, step(-1, 'one rep fewer'), step(1, 'one rep more')),
        r.watch !== null && r.watch !== r.reps ? button(`Use ${r.watch}`, 'save', () => set(r.watch), 'st-ghost') : null,
        r.watch !== null && r.watch === r.reps ? button(`Back to ${r.logged}`, 'undo', () => set(r.logged), 'st-ghost') : null));
  };

  const filePick = () => {
    const input = make('input', { type: 'file', accept: '.fit,.zip' });
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return;
      const sets = await setsInFile(await file.arrayBuffer());
      if (sets?.length) take(sets);
      else state = 'bad-file';
      draw();
    });
    return make('details', {}, make('summary', { textContent: 'It never came?' }),
      make('label', { className: 'st-sub' }, 'On Garmin Connect’s website open the workout, choose Export Original, and pick that file here. ', input));
  };

  function body() {
    if (found) {
      const t = matchText(found);
      return [make('h2', { textContent: t.title }), make('p', { className: 'st-sub', textContent: t.sub }),
        ...found.rows.filter((r) => r.look).map(checkRow),
        make('ul', { className: 'st-lifts' }, ...liftLines(found.rows).map((l) => make('li', {}, make('b', { textContent: l.name }), ` · ${l.reps}`))),
        button('Save these reps', 'save', save, 'st-primary st-wide'), button('Keep the planned reps', 'save', forget, 'st-ghost')];
    }
    const said = saidNode(WORDS[state] ?? WORDS.waiting, { class: 'st-sub' });
    return [make('h2', { textContent: 'Reps from your watch' }), said,
      make('div', { className: 'st-row' }, button('Look now', 'run', () => check(true)), button('Skip', 'open', forget, 'st-ghost')), filePick()];
  }

  function draw() {
    const show = Boolean(store.data.watched);
    drawn = true;
    for (const host of hosts) {
      if (!host) continue;
      host.hidden = !show && !saved;
      host.replaceChildren(...(show ? body() : saved ? [make('p', { className: 'st-up', textContent: saved })] : []));
      toHear(host);
    }
  }

  globalThis.document?.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { tries = 0; check(); } });
  const timer = setInterval(() => { if (document.visibilityState === 'visible' && store.data.watched) check(); }, EVERY_MS);
  timer.unref?.();

  return {
    on, check, draw,
    /** A count was put right on the page while the two stand beside each other: compared again, and what they tapped on the other sets stays. */
    recount() {
      if (!found) return;
      const was = found.rows;
      take(from);
      sameTaps(was, found.rows);
      draw();
    },
    /** A workout just ended. @param pending pendingFrom() */
    ended(pending: Pending) {
      found = null;
      saved = '';
      state = 'waiting';
      tries = 0;
      lookedAt = -Infinity;
      store.setPrefs({ watched: pending });
      draw();
    },
  };
}
