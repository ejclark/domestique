/**
 * The rider's numbers and lifting setup, the same on all of a person's devices (ADR 0108). Unlike a ride, each has one value that
 * changes, so nothing here decides by the clock which is right: a group moves whole, a device takes what is online before it sends
 * anything, and where two devices both changed one, the person is asked. What was replaced is kept, here and online.
 */
import { K, changeTime } from '../saved.js';
import { DEFAULT_ANCHORS } from '../coach-ui.js';
import { DEFAULT_KIT } from '../strength/library.js';
import { DEFAULT_DAYS } from '../strength/program.js';
import { StrengthStore } from '../strength/store.js';
import { look, pack, unpack, SignedOut } from './sync.js';

/** Earlier versions kept beside each, here and online. */
const EARLIER = 3;

/** The same words for the same values, whatever order they were written in; '' for none. */
export const plain = (v) => (v === undefined || v === null ? '' : JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x)));
const alike = (a, b) => plain(a) === plain(b);
const pick = (o, names) => Object.fromEntries(names.filter((n) => o?.[n] !== undefined && o[n] !== null).map((n) => [n, o[n]]));
const read = (storage, key) => {
  try {
    const v = JSON.parse(storage.getItem(key) ?? 'null');
    return v && typeof v === 'object' ? v : null;
  } catch {
    return null;
  }
};

const ANCHORS = ['power', 'hr', 'lthr'];
const EASED = ['from', 'to', 'at', 'prevAt', 'day', 'skip'];
/** What is kept of an exercise's next time (liftUpdates in strength/progression.js), and of the program (store.js). */
const LIFT = ['weight', 'reps', 'tempo', 'guess', 'last', 'high', 'addSets', 'to'];
const PLAN = ['days', 'phase', 'short', 'superset', 'ease', 'effort'];
const DATES = ['startAt', 'planAt', 'was'];
const PLAN_START = { days: DEFAULT_DAYS, phase: 'build', short: false, superset: true };

/** The lifting page's one value, changed in place. @returns {boolean} whether it is on the phone */
const editLifting = (storage, change) => new StrengthStore(storage).edit(change, { again: false });
/** Has lifting begun here? A value a fresh page just made knows of nothing but its own dates. */
const lifted = (v) => Boolean(v?.sessions?.length || Object.keys(v?.lifts ?? {}).length);

/**
 * The five groups. read: what may leave the device, field by field: a new field stays here until it is added. null: there is none, or it can't be read.
 * guess: nobody chose this, the app did; lost: what was here is gone, and what stands there now is the app's; old: a page from before this wrote it;
 * same: would the person see the same? write: put it in place. @type {Record<string, object>}
 */
export const GROUPS = {
  numbers: {
    app: 'ride',
    read: (s) => {
      const c = read(s, K.coach);
      return c && { anchors: { ...DEFAULT_ANCHORS, ...pick(c.anchors, ANCHORS) }, anchorsAt: pick(c.anchorsAt, ANCHORS), eased: pick(read(s, K.comeback), EASED) };
    },
    guess: (v) => !Object.keys(v.anchorsAt).length && !v.anchors.lthr && v.anchors.power === DEFAULT_ANCHORS.power && v.anchors.hr === DEFAULT_ANCHORS.hr,
    lost: (s) => Boolean(read(s, K.coach)?.fresh),
    old: (s) => !read(s, K.coach)?.by,
    same: (a, b) => ANCHORS.every((k) => (a.anchors[k] || 0) === (b.anchors[k] || 0)),
    write: (s, v) => {
      s.setItem(K.comeback, JSON.stringify(v.eased ?? {}));
      const { fresh, ...c } = read(s, K.coach) ?? {};
      s.setItem(K.coach, JSON.stringify({ ...c, anchors: v.anchors, anchorsAt: v.anchorsAt ?? {}, by: 2 }));
    },
  },
  weight: {
    app: 'ride',
    read: (s) => { const w = read(s, K.weight); return w && { value: w.value ?? null, unit: w.unit }; },
    guess: () => false,
    same: alike,
    write: (s, v) => s.setItem(K.weight, JSON.stringify(v)),
  },
  kit: {
    app: 'lift',
    read: (s) => { const v = read(s, K.strength); return v && { kit: { ...DEFAULT_KIT, ...v.kit }, seen: Boolean(v.gearSeen) }; },
    guess: (v) => alike(v.kit, DEFAULT_KIT),
    same: (a, b) => alike(a.kit, b.kit),
    write: (s, v) => editLifting(s, (d) => { d.kit = { ...DEFAULT_KIT, ...v.kit }; d.gearSeen = Boolean(d.gearSeen || v.seen); }),
  },
  weights: {
    app: 'lift',
    read: (s) => {
      const v = read(s, K.strength);
      return v && { lifts: Object.fromEntries(Object.entries(v.lifts ?? {}).map(([ex, l]) => [ex, pick(l, LIFT)])), usual: v.usual ? pick(v.usual, ['at', 'weights']) : null, ...(v.hand && { hand: v.hand }) };
    },
    guess: (v) => !Object.keys(v.lifts).length && !v.usual,
    same: (a, b) => alike(a.lifts, b.lifts) && alike(a.usual?.weights, b.usual?.weights),
    write: (s, v) => editLifting(s, (d) => { d.lifts = structuredClone(v.lifts); d.usual = v.usual ?? null; if (v.hand) d.hand = v.hand; else delete d.hand; }),
  },
  program: {
    app: 'lift',
    read: (s) => { const v = read(s, K.strength); return v && { ...PLAN_START, ...pick(v, [...PLAN, ...DATES]) }; },
    guess: (v, s) => alike(pick(v, PLAN), PLAN_START) && !read(s, K.strength)?.sessions?.length,
    same: (a, b) => alike(pick(a, PLAN), pick(b, PLAN)), // only its dates differ: the ones online count, so every device is in the same week
    write: (s, v) => editLifting(s, (d) => {
      if (v.days !== d.days) d.pick = null;
      Object.assign(d, { ease: null, effort: null, was: null }, pick(v, [...PLAN, ...DATES]));
    }),
  },
};
const names = Object.keys(GROUPS);

/** A lifting value that a page made anew since: its program began at another time, and nothing has been done in it. */
const anew = (storage, began) => { const v = read(storage, K.strength); return Boolean(began && v && v.startAt !== began && !lifted(v)); };

/** What stands here now. @returns {{set: object|null, guess: boolean, lost: boolean, old: boolean}} */
function now(storage, g, note) {
  const at = GROUPS[g];
  const set = at.read(storage);
  if (!set) return { set, guess: true, lost: true, old: false };
  const guess = at.guess(set, storage);
  return { set, guess, lost: Boolean(at.lost?.(storage)) || (guess && (note.rebuilt.includes(g) || (at.app === 'lift' && anew(storage, note.began)))), old: Boolean(at.old?.(storage)) };
}

/**
 * What this device and the home last agreed on, for this person: { person, began, rebuilt, owed, knows, seen: { kit: { changed, here } }, ask: { kit: { changed, set } },
 * undo: { kit: { at, set } }, earlier: { kit: [{ at, set }] } }. seen.here: the value then, as plain() writes it; ask: the one online, where the person has to choose;
 * began: when the program here began; rebuilt: the groups whose value here was lost, and not yet had back;
 * owed: a lift from another device moved the weights here, and the ones online don't have that; knows: which lifts are in the weights here,
 * { upTo, but }: all up to that number on the home's list (seq), but for these.
 */
export function setsNote(storage, person) {
  const n = read(storage, K.homeSets);
  const of = n?.person === person ? n : {};
  return { person, began: of.began, rebuilt: of.rebuilt ?? [], owed: Boolean(of.owed), knows: of.knows ?? null, seen: of.seen ?? {}, ask: of.ask ?? {}, undo: of.undo ?? {}, earlier: of.earlier ?? {} };
}
const keep = (storage, note) => storage.setItem(K.homeSets, JSON.stringify(note));
/** Do something here that isn't the person's own change: what was as agreed before still is. @template T @param {() => T} change @returns {T} */
function notHis(storage, person, change) {
  const before = setsNote(storage, person);
  const clean = names.filter((g) => isClean(storage, before, g));
  const did = change();
  const note = setsNote(storage, person);
  for (const g of clean) note.seen[g].here = plain(GROUPS[g].read(storage));
  if (clean.some((g) => note.seen[g].here !== before.seen[g].here)) keep(storage, note);
  return did;
}
const isClean = (storage, note, g) => note.seen[g]?.here === plain(GROUPS[g].read(storage));

/** Is something here that the home hasn't got, and that waits for no answer? @param {Storage} storage @param {number} person */
export function setsWaiting(storage, person) {
  const note = setsNote(storage, person);
  return names.filter((g) => !note.ask[g]).some((g) => {
    if (g === 'weights' && note.owed) return true;
    const { guess, lost } = now(storage, g, note);
    return !isClean(storage, note, g) && !lost && (!guess || Boolean(note.seen[g]?.changed));
  });
}
/** @returns {'ask'|'going'|''} ask: there is something to choose; going: something isn't online yet */
export const setsNews = (storage, person) => (Object.keys(setsNote(storage, person).ask).length ? 'ask' : setsWaiting(storage, person) ? 'going' : '');

/** Did whoever sent these weights have this lift in them? @param {{upTo: number, but?: string[]}} [knows] @param {number|string} id @param {number} seq its number on the home's list */
const knew = (knows, id, seq) => Boolean(knows) && seq <= knows.upTo && !knows.but?.includes(String(id));
/** Is a lift with this number in the weights here already (settle.js)? */
export const inWeights = (storage, person, id, seq) => { const { seen, knows } = setsNote(storage, person); return Boolean(seen.weights?.changed) && knew(knows, id, seq); };
/** For a lift whose number nobody noted: when the weights here were last agreed on. */
export const weightsSince = (storage, person) => setsNote(storage, person).seen.weights?.changed ?? 0;

/** Lifts from other devices are settled here: the weights they leave aren't this person's own change, and the home may not have them yet. */
export function settled(storage, person, settle) {
  const was = plain(GROUPS.weights.read(storage));
  const did = notHis(storage, person, settle);
  if (plain(GROUPS.weights.read(storage)) !== was) keep(storage, { ...setsNote(storage, person), owed: true });
  return did;
}

/** What was here goes beside what comes, once. */
const setAside = (note, g, set, at) => { if (!alike(note.earlier[g]?.[0]?.set, set)) note.earlier[g] = [{ at, set }, ...(note.earlier[g] ?? [])].slice(0, EARLIER); };

/** Put a value in place, and what it replaces beside it. The note goes first: a page that closes in between finds both the same, or asks. */
function take(storage, note, g, set, changed, at, knows = null) {
  const had = now(storage, g, note);
  if (had.set && !had.guess && !had.lost && !alike(had.set, set)) setAside(note, g, had.set, at);
  keep(storage, note);
  if (notHis(storage, note.person, () => GROUPS[g].write(storage, set)) === false) throw new Error('no room here');
  note.seen = setsNote(storage, note.person).seen;
  note.seen[g] = { changed, here: plain(GROUPS[g].read(storage)) };
  delete note.ask[g];
  delete note.undo[g];
  note.rebuilt = note.rebuilt.filter((x) => x !== g);
  if (g === 'program') note.began = read(storage, K.strength)?.startAt;
  if (g === 'weights') [note.owed, note.knows] = [false, knows];
  keep(storage, note);
}

/**
 * One look. Before the rides and lifts have their round it only takes, and asks; after it, it sends too: then the weights have every lift in them.
 * @param {{ask: ReturnType<typeof import('./sync.js').asker>, storage: Storage, person: number, used: {ride: boolean, lift: boolean}, busy: () => boolean, send?: boolean, has?: (id: string, changed: number) => boolean, clock?: () => number}} o
 *   used: whether there are rides, and lifts, on this device: on one without, numbers the app guessed are nobody's; has: is this version of a lift here, and settled?
 * @returns {Promise<{did: 'all'|'ask'|'part'|'stopped'|'later'|'signed-out', took: string[], sent: string[], toSend: string[], lifts?: Map<string, number>, why?: string}>}
 *   ask: all but what the person has to choose; toSend: what only the second look may send; lifts: the lifts the weights that were just taken don't know of, by id
 */
export async function syncSets({ ask, storage, person, used, busy, send = true, has = () => true, clock = Date.now }) {
  const [took, sent, left, toSend] = [[], [], [], []];
  let lifts;
  const end = (did, why) => ({ did, took, sent, toSend, ...(lifts && { lifts }), ...(why && { why }) });
  try {
    const first = setsNote(storage, person);
    for (const g of names) { // an empty browser has nothing to say: whatever is online is the news, also once lifts have come in between
      const { set, guess } = now(storage, g, first);
      if (!first.seen[g] && guess && !used[GROUPS[g].app]) first.seen[g] = { changed: 0, here: plain(set) };
    }
    if (anew(storage, first.began)) first.rebuilt = names.filter((g) => GROUPS[g].app === 'lift' && now(storage, g, first).guess);
    first.began = read(storage, K.strength)?.startAt ?? first.began;
    keep(storage, first);
    const there = await look(ask);
    const list = [...there.values()].filter((l) => l.kind === 'lift');
    const but = list.filter((l) => !has(l.id, l.changed)).map((l) => l.id);
    const inThem = { upTo: Math.max(0, ...[...there.values()].map((l) => l.seq)), ...(but.length && { but }) }; // what the weights that go from here have in them
    const online = async (g) => {
      const bytes = new Uint8Array(await (await ask(`/row/set/${g}`)).arrayBuffer());
      const row = await unpack(bytes).catch(() => null);
      return row?.id === g && row.set && typeof row.set === 'object' ? row : null;
    };
    const went = new Map();
    for (const g of names) {
      const at = there.get(`set:${g}`)?.changed ?? 0;
      const before = setsNote(storage, person);
      const known = before.seen[g]?.changed ?? 0;
      const same = known === at;
      const start = now(storage, g, before);
      const owed = g === 'weights' && before.owed;
      if (at && same && !owed && !before.ask[g] && !start.lost && isClean(storage, before, g)) continue;
      if (!at && (before.ask[g] || start.lost || (start.guess && !known))) continue; // nothing here to keep, or nothing to do before he has chosen
      const row = at ? await online(g).catch((err) => { if (!err.status) throw err; return undefined; }) : null;
      if (row === undefined) { // the home's own trouble: next time
        left.push(`${g} not had`);
        continue;
      }
      if (at && !row) left.push(`${g} can't be read there`);
      if (busy()) return end('stopped');
      // from here to the write nothing is waited for: this is how it stands
      const note = setsNote(storage, person);
      const here = now(storage, g, note);
      const clean = isClean(storage, note, g);
      const asked = note.ask[g];
      const get = () => {
        take(storage, note, g, row.set, at, clock(), row.knows ?? null);
        if (g === 'weights') lifts = new Map([...there.values()].filter((r) => r.kind === 'lift' && !r.gone && !knew(row.knows, r.id, r.seq)).map((r) => [r.id, r.seq]));
      };
      if (at && !row) { // what is there is no use to anybody: what is here may take its place, if this device has seen it so
        if (!same || asked || here.lost || here.guess) continue;
      } else if (at) {
        const news = at > known;
        const older = news && (row.from ?? known) < known; // from a device that hadn't seen what this one has: a home that was emptied, or put back
        if (here.lost || (news && !older && note.seen[g] && clean) || (news && !known && here.guess && !used[GROUPS[g].app])) {
          get();
          took.push(g);
          continue;
        }
        if (GROUPS[g].same(here.set, row.set) && (news || !known || asked || (here.old && !clean))) { // agreed, whoever got there first
          get();
          continue;
        }
        if (asked && asked.changed >= at) continue; // it waits for the answer, whatever else is changed here
        if (news || !known || (same && here.old && !clean)) {
          if (asked) setAside(note, g, asked.set, clock());
          note.ask[g] = { changed: at, set: row.set, ...(row.knows && { knows: row.knows }) };
          keep(storage, note);
          continue;
        }
        if (same && clean && !owed) continue;
      }
      if (!send) {
        toSend.push(g);
        continue;
      }
      const changed = changeTime(Math.max(at, known), clock());
      const earlier = row ? [{ changed: at, set: row.set }, ...(row.earlier ?? [])].slice(0, EARLIER) : (note.earlier[g] ?? []).map((e) => ({ changed: e.at, set: e.set }));
      const body = await pack({ id: g, form: 1, changed, from: known, set: here.set, ...(g === 'weights' && { knows: inThem }), ...(earlier.length && { earlier }) });
      let kept;
      try {
        ({ kept } = await (await ask(`/row/set/${g}?was=${at}`, { method: 'PUT', headers: { 'x-changed': String(changed) }, body })).json());
      } catch (err) {
        if (!err.status) throw err; // no answer, or signed out
        left.push(`${g}: ${err.status}`);
        continue;
      }
      if (kept) went.set(g, { changed, here: plain(here.set) });
      else left.push(`${g} was changed there meanwhile`);
    }
    if (went.size) {
      const seenThere = await look(ask); // sent isn't the same as there
      const note = setsNote(storage, person);
      for (const [g, mark] of went) {
        if (seenThere.get(`set:${g}`)?.changed === mark.changed) {
          note.seen[g] = mark;
          if (g === 'weights') [note.owed, note.knows] = [false, inThem];
          sent.push(g);
        } else left.push(`${g} not seen there`);
      }
      keep(storage, note);
    }
    if (left.length) return end('part', left.join(', '));
    const done = setsNote(storage, person);
    if (done.rebuilt.length) keep(storage, { ...done, rebuilt: [] }); // nothing online of those
    return end(Object.keys(setsNote(storage, person).ask).length ? 'ask' : 'all');
  } catch (err) {
    return end(err instanceof SignedOut ? 'signed-out' : 'later', String(err?.message ?? err));
  }
}

/**
 * The person chose. The other one is kept, to put back.
 * @param {Storage} storage @param {number} person @param {string} g @param {'here'|'online'} which @returns {boolean} whether it was still a question
 */
export function choose(storage, person, g, which, at = Date.now()) {
  const note = setsNote(storage, person);
  const asked = note.ask[g];
  if (!asked) return false;
  if (which === 'online') {
    const mine = GROUPS[g].read(storage);
    take(storage, note, g, asked.set, asked.changed, at, asked.knows);
    note.undo[g] = { at, set: mine };
  } else {
    note.undo[g] = { at, set: asked.set };
    note.seen[g] = { changed: asked.changed, here: '' }; // seen, and not wanted: the next round sends what is here in its place
    delete note.ask[g];
    if (g === 'numbers') GROUPS.numbers.write(storage, GROUPS.numbers.read(storage)); // his own word on them now, whichever page wrote them
  }
  keep(storage, note);
  return true;
}

/** Change that answer: the other one takes its place, here and at the next round online. */
export function putBack(storage, person, g, at = Date.now()) {
  const note = setsNote(storage, person);
  const other = note.undo[g]?.set;
  if (!other) return false;
  const mine = GROUPS[g].read(storage);
  if (GROUPS[g].write(storage, other) === false) return false;
  note.undo[g] = { at, set: mine };
  if (g === 'program') note.began = read(storage, K.strength)?.startAt;
  keep(storage, note);
  return true;
}

/** How long the way back from an answer is offered. */
const LATELY = 7 * 86400000;
/** What the page You asks and offers. @returns {{here: Record<string, object>, ask: object, undo: object}} */
export function setsPage(storage, person, at = Date.now()) {
  const { ask, undo } = setsNote(storage, person);
  return { here: Object.fromEntries(names.map((g) => [g, GROUPS[g].read(storage)])), ask, undo: Object.fromEntries(Object.entries(undo).filter(([, u]) => Math.abs(at - u.at) < LATELY)) };
}
