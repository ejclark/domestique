/**
 * The rider's numbers and lifting setup, the same on all of a person's devices (ADR 0127). Unlike a ride, each has one value that
 * changes, so nothing here decides by the clock which is right: a group moves whole, a device takes what is online before it sends
 * anything, and where two devices both changed one, the person is asked. What was replaced is kept, here and online.
 */
import { changeTime } from '../saved.ts';
import { K } from '../saved-keys.ts';
import { DEFAULT_ANCHORS } from '../coach-ui.ts';
import { DEFAULT_KIT } from '../strength/library.ts';
import { DEFAULT_DAYS, SPLITS } from '../strength/program.ts';
import { StrengthStore } from '../strength/store.ts';
import { FITS, PLAN, fit, fitKnows, named } from './sets-fit.ts';
import { look, pack, unpack, SignedOut } from './sync.ts';

/** Earlier versions kept beside each, here and online; and ways back from an answer, here. */
const EARLIER = 3;
/** How a row is written. A page that finds another number leaves the row alone: whoever changes what a field means raises it. */
const FORM = 1;

/** The same words for the same values, whatever order they were written in; '' for none. */
export const plain = (v) => (v === undefined || v === null ? '' : JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x)));
const alike = (a, b) => plain(a) === plain(b);
const read = (storage, key) => {
  try {
    const v = JSON.parse(storage.getItem(key) ?? 'null');
    return v && typeof v === 'object' ? v : null;
  } catch {
    return null;
  }
};

const ANCHORS = ['power', 'hr', 'lthr'];
const PLAN_START = { days: DEFAULT_DAYS, phase: 'build', short: false, superset: true };

/** The lifting page's one value, changed in place. @returns whether it is on the phone */
const editLifting = (storage: KeepsShelf, change: Parameters<StrengthStore['edit']>[0]): boolean => new StrengthStore(storage).edit(change, { again: false });
/** Has lifting begun here? A value a fresh page just made knows of nothing but its own dates. */
const lifted = (v) => Boolean(v?.sessions?.length || Object.keys(v?.lifts ?? {}).length);

/** An exercise's next time as the person meets it: not whether the app guessed it, nor how the last one went. */
const liftsSeen = ({ lifts }: {lifts: Record<string, Record<string, string|number|boolean>>}) => Object.fromEntries(Object.entries(lifts).map(([ex, l]) => [ex, [l.weight || 0, l.reps || 0, Boolean(l.tempo), l.addSets || 0, l.high || 0, l.to ?? '', l.start || 0, l.day || 0]]));
/** The plan as the settings show it: only one of them has a lighter start, on until it is switched off. */
const planSeen = (v) => ({ ...named(v, PLAN), ease: Boolean(SPLITS[v.days]?.ease) && v.ease !== false });

/**
 * The five groups. read: what may leave the device, as sets-fit.ts names it: a new field stays here until it is added there. null: there is none, or it can't be read.
 * guess: nobody chose this, the app did; lost: what was here is gone, and what stands there now is the app's; old: a page from before this wrote it;
 * same: would the person see the same? write: put it in place. */
export const GROUPS: Record<string, Loose> = {
  numbers: {
    app: 'ride',
    read: (s) => {
      const c = read(s, K.coach);
      if (!c) return null;
      const v = FITS.numbers({ ...c, eased: read(s, K.comeback) });
      return { ...v, anchors: { ...DEFAULT_ANCHORS, ...v.anchors } };
    },
    guess: (v) => !Object.keys(v.anchorsAt).length && !v.anchors.lthr && v.anchors.power === DEFAULT_ANCHORS.power && v.anchors.hr === DEFAULT_ANCHORS.hr,
    lost: (s) => Boolean(read(s, K.coach)?.fresh),
    old: (s) => !read(s, K.coach)?.by,
    same: (a, b) => ANCHORS.every((k) => (a.anchors[k] || 0) === (b.anchors[k] || 0)),
    write: (s, v) => {
      const was = s.getItem(K.coach);
      const { fresh, ...c } = read(s, K.coach) ?? {};
      s.setItem(K.coach, JSON.stringify({ ...c, anchors: v.anchors, anchorsAt: v.anchorsAt ?? {}, by: 2 }));
      try { s.setItem(K.comeback, JSON.stringify(v.eased ?? {})); } catch (err) { // both or neither: a full phone
        if (was === null) s.removeItem(K.coach); else s.setItem(K.coach, was);
        throw err;
      }
    },
  },
  weight: {
    app: 'ride',
    read: (s) => { const w = read(s, K.weight); return w && FITS.weight(w); },
    guess: () => false,
    same: (a, b) => (!a.value && !b.value) || alike(a, b),
    write: (s, v) => s.setItem(K.weight, JSON.stringify(v)),
  },
  kit: {
    app: 'lift',
    read: (s) => { const v = read(s, K.strength); const { kit, seen } = FITS.kit({ kit: v?.kit, seen: v?.gearSeen }); return v && { kit: { ...DEFAULT_KIT, ...kit }, seen }; },
    guess: (v) => alike(v.kit, DEFAULT_KIT),
    same: (a, b) => alike(a.kit, b.kit),
    write: (s, v) => editLifting(s, (d) => { d.kit = { ...DEFAULT_KIT, ...v.kit }; d.gearSeen = Boolean(d.gearSeen || v.seen); }),
  },
  weights: {
    app: 'lift',
    read: (s) => {
      const v = read(s, K.strength);
      return v && FITS.weights(v);
    },
    guess: (v) => !Object.keys(v.lifts).length && !v.usual,
    same: (a, b) => alike(liftsSeen(a), liftsSeen(b)) && alike(a.usual?.weights ?? {}, b.usual?.weights ?? {}),
    write: (s, v) => editLifting(s, (d) => { d.lifts = structuredClone(v.lifts); d.usual = v.usual ?? null; if (v.hand) d.hand = v.hand; else delete d.hand; }),
  },
  program: {
    app: 'lift',
    read: (s) => { const v = read(s, K.strength); return v && { ...PLAN_START, ...FITS.program(v) }; },
    guess: (v, s) => alike(named(v, PLAN), PLAN_START) && !read(s, K.strength)?.sessions?.length,
    same: (a, b) => alike(planSeen(a), planSeen(b)), // only its dates differ: the ones online count, so every device is in the same week
    write: (s, v) => editLifting(s, (d) => {
      Object.assign(d, { ease: null, effort: null, was: null }, FITS.program(v));
    }),
  },
  today: {
    app: 'lift',
    read: (s) => { const v = read(s, K.strength); const missed = [...new Set((v?.misses ?? []).map((m) => m.day))].sort().slice(-60); return v && FITS.today({ ...v, ...(missed.length ? { missed } : { missed: null }) }); },
    guess: (v) => !v.letGo && !v.asWritten?.length && !v.top && !v.away && !v.missed,
    same: () => true, // nothing to ask anybody: the later workout ended for good counts
    write: (s, { missed = [], ...v }) => editLifting(s, (d) => {
      const answered = new Set((d.misses ?? []).map((m) => m.day));
      if (d.letGo > (v.letGo ?? 0)) v.letGo = d.letGo;
      const asWritten = [...new Set([...(d.asWritten ?? []), ...(v.asWritten ?? [])])].sort((a, b) => a - b).slice(-8); // both devices': one that doesn't know of it takes none away
      if (d.away?.at > (v.away?.at ?? 0)) v.away = d.away;
      Object.assign(d, { letGo: null, top: null, away: null }, v, { asWritten, misses: [...missed.filter((day) => !answered.has(day)).map((day) => ({ day, why: 'skip', at: 0 })), ...(d.misses ?? [])] }); // answered elsewhere: not asked again, and why isn't known here
    }),
  },
};
const names = Object.keys(GROUPS);
/** Did he set this here himself? The plan everybody starts with, and what grew on it, never counts over another device's (a new phone, one workout in). */
const own = (storage, g, set) => (g === 'kit' ? set.seen || !GROUPS.kit.guess(set) : GROUPS[g].app === 'lift' ? !alike(planSeen(GROUPS.program.read(storage)), planSeen(PLAN_START)) : !GROUPS[g].guess(set, storage));

/** A lifting value that a page made anew since: its program began at another time, and nothing has been done in it. */
const anew = (storage, began) => { const v = read(storage, K.strength); return Boolean(began && v && v.startAt !== began && !lifted(v)); };

/** What stands here now. */
function now(storage, g, note): {set: Loose|null, guess: boolean, lost: boolean, old: boolean} {
  const at = GROUPS[g];
  const set = at.read(storage);
  if (!set) return { set, guess: true, lost: true, old: false };
  const guess = at.guess(set, storage);
  return { set, guess, lost: Boolean(at.lost?.(storage)) || (guess && (note.rebuilt.includes(g) || (at.app === 'lift' && anew(storage, note.began)))), old: Boolean(at.old?.(storage)) };
}

/**
 * What this device and the home last agreed on, for this person: { person, began, rebuilt, owed, knows, seen: { kit: { changed, here } }, ask: { kit: { changed, set } },
 * undo: { kit: [{ at, set }] }, earlier: { kit: [{ at, set }] } }. seen.here: the value then, as plain() writes it; ask: the one online, where the person has to choose;
 * undo: what the person turned down, newest first;
 * began: when the program here began; rebuilt: the groups whose value here was lost, and not yet had back;
 * owed: a lift from another device moved the weights here, and the ones online don't have that; knows: which lifts are in the weights here,
 * { upTo, but }: all up to that number on the home's list (seq), but for these; met: a whole round is behind them, so what differs from now on is news.
 */
export function setsNote(storage, person) {
  const n = read(storage, K.homeSets);
  const of = n?.person === person ? n : {};
  return { person, began: of.began, rebuilt: of.rebuilt ?? [], owed: Boolean(of.owed), knows: of.knows ?? null, seen: of.seen ?? {}, ask: of.ask ?? {}, undo: of.undo ?? {}, earlier: of.earlier ?? {}, met: Boolean(of.met) };
}
const keep = (storage, note) => storage.setItem(K.homeSets, JSON.stringify(note));
/** Do something here that isn't the person's own change: what was as agreed before still is. @template T */
function notHis<T>(storage, person, change: () => T): T {
  const before = setsNote(storage, person);
  const clean = names.filter((g) => isClean(storage, before, g));
  const did = change();
  const note = setsNote(storage, person);
  for (const g of clean) note.seen[g].here = plain(GROUPS[g].read(storage));
  if (clean.some((g) => note.seen[g].here !== before.seen[g].here)) keep(storage, note);
  return did;
}
const isClean = (storage, note, g) => note.seen[g]?.here === plain(GROUPS[g].read(storage));

/** Is something here that the home hasn't got, and that waits for no answer? */
export function setsWaiting(storage: ReadsShelf, person: number) {
  const note = setsNote(storage, person);
  return names.filter((g) => !note.ask[g]).some((g) => {
    if (g === 'weights' && note.owed) return true;
    const { guess, lost } = now(storage, g, note);
    return !isClean(storage, note, g) && !lost && (!guess || Boolean(note.seen[g]?.changed));
  });
}
/** @returns ask: there is something to choose; going: something isn't online yet */
export const setsNews = (storage, person): 'ask'|'going'|'' => (Object.keys(setsNote(storage, person).ask).length ? 'ask' : setsWaiting(storage, person) ? 'going' : '');

/** Did whoever sent these weights have this lift in them? @param seq its number on the home's list */
const knew = (knows: {upTo: number, but?: string[]}, id: number|string, seq: number) => Boolean(knows) && seq <= knows.upTo && !knows.but?.includes(String(id));
/** Is a lift with this number in the weights here already (settle.ts)? */
export const inWeights = (storage, person, id, seq) => { const { seen, knows } = setsNote(storage, person); return Boolean(seen.weights?.changed) && knew(knows, id, seq); };

/** Lifts from other devices are settled here: the weights they leave aren't this person's own change, and the home may not have them yet. */
export function settled(storage, person, settle) {
  const was = plain(GROUPS.weights.read(storage) ?? { lifts: {}, usual: null }); // a page's first look makes an empty one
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
  const is = GROUPS[g].read(storage);
  note.seen[g] = { changed, here: g === 'today' && !alike(is, FITS.today(set)) ? '' : plain(is) }; // what this device had later goes back with it
  delete note.ask[g];
  note.rebuilt = note.rebuilt.filter((x) => x !== g);
  if (g === 'program') note.began = read(storage, K.strength)?.startAt;
  if (g === 'weights') [note.owed, note.knows] = [false, knows];
  keep(storage, note);
}

/**
 * One look. Before the rides and lifts have their round it only takes, and asks; after it, it sends too: then the weights have every lift in them.
 * @param o
 *   handheld: this is a phone, which he lifts with. The first time a phone and a laptop meet and differ, what he set on the phone counts and nobody is asked (Eric, Dec 29); used: whether there are rides, and lifts, on this device: on one without, numbers the app guessed are nobody's; has: is this version of a lift here, and settled?
 * @returns
 *   ask: all but what the person has to choose; toSend: what only the second look may send; lifts: the number of each lift on the home's list, by id
 */
export async function syncSets({ ask, storage, person, used, busy, send = true, handheld = false, has = () => true, clock = Date.now }: {ask: ReturnType<typeof import('./sync.ts').asker>, storage: KeepsShelf, person: number, used: {ride: boolean, lift: boolean}, busy: () => boolean, send?: boolean, handheld?: boolean, has?: (id: string, changed: number) => boolean, clock?: () => number}): Promise<{did: 'all'|'ask'|'part'|'stopped'|'later'|'signed-out', took: string[], sent: string[], toSend: string[], lifts: Map<string, number>, why?: string}> {
  const [took, sent, left, toSend] = [[], [], [], []];
  const lifts = new Map();
  const end = (did, why?) => ({ did, took, sent, toSend, lifts, ...(why && { why }) });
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
    for (const l of list) lifts.set(l.id, l.seq);
    const but = list.filter((l) => !has(l.id, l.changed)).map((l) => l.id);
    const inThem = { upTo: Math.max(0, ...[...there.values()].map((l) => l.seq)), ...(but.length && { but }) }; // what the weights that go from here have in them
    const online = async (g) => {
      const bytes = new Uint8Array(await (await ask(`/row/set/${g}`)).arrayBuffer());
      const row = await unpack(bytes).catch(() => null);
      if (row?.id !== g) return null;
      if (row.form !== FORM) return undefined; // from a newer page than this one: it stays, unread
      const set = fit(g, row.set);
      return set && { ...row, set, knows: fitKnows(row.knows) };
    };
    const went = new Map();
    for (const g of names) {
      const at = there.get(`set:${g}`)?.changed ?? 0;
      const before = setsNote(storage, person);
      const start = now(storage, g, before);
      if (at && at === before.seen[g]?.changed && !(g === 'weights' && before.owed) && !before.ask[g] && !start.lost && isClean(storage, before, g)) continue;
      if (!at && (before.ask[g] || start.lost || (start.guess && !before.seen[g]?.changed))) continue; // nothing here to keep, or nothing to do before he has chosen
      const row = at ? await online(g).catch((err) => { if (!err.status) throw err; return undefined; }) : null;
      if (row === undefined) { // the home's own trouble: next time
        left.push(`${g} not had`);
        continue;
      }
      if (at && !row) left.push(`${g} can't be read there`);
      if (busy()) return end('stopped');
      // from here to the write nothing is waited for: this is how it stands, also when he answered meanwhile
      const note = setsNote(storage, person);
      const known = note.seen[g]?.changed ?? 0;
      const same = known === at;
      const owed = g === 'weights' && note.owed;
      const here = now(storage, g, note);
      const clean = isClean(storage, note, g);
      const asked = note.ask[g];
      let mine = false; // this phone's counts over what a laptop sent first (row.phone: a phone has had a say in it; row.his: one with a plan he had set)
      const get = () => {
        take(storage, note, g, row.set, at, clock(), row.knows);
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
        const meet = !known && !asked && g !== 'today' && !(g === 'weights' && here.guess);
        mine = meet && !note.met && handheld && !row.phone && own(storage, g, here.set) && !alike(here.set, row.set);
        const nobodys = here.guess && !here.set.seen && (note.met || GROUPS[g].app === 'lift');
        if (meet && (nobodys || (!note.met && !handheld && row.his))) {
          get();
          if (!here.guess && note.undo && !GROUPS[g].same(here.set, row.set)) { // the way back, on the page You
            turnedDown(note, g, here.set, clock(), row.set);
            keep(storage, note);
          }
          took.push(g);
          continue;
        }
        if (!mine && GROUPS[g].same(here.set, row.set) && (news || !known || asked || (here.old && !clean))) { // agreed, whoever got there first
          get();
          continue;
        }
        if (asked && asked.changed >= at) continue; // it waits for the answer, whatever else is changed here
        if (!mine && (news || !known || (same && here.old && !clean))) {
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
      const body = await pack({ id: g, form: FORM, changed, from: mine ? at : known, set: here.set, ...((handheld || row?.phone) && { phone: true }), ...(((handheld && own(storage, g, here.set)) || row?.his) && { his: true }), ...(g === 'weights' && { knows: inThem }), ...(earlier.length && { earlier }) });
      let kept;
      try {
        ({ kept } = await (await ask(`/row/set/${g}?was=${at}`, { method: 'PUT', headers: { 'x-changed': String(changed) }, body })).json());
      } catch (err) {
        if (!err.status) throw err; // no answer, or signed out
        left.push(`${g}: ${err.status}`);
        continue;
      }
      if (kept) went.set(g, { changed, here: plain(here.set), ...(mine && { over: row.set }) });
      else left.push(`${g} was changed there meanwhile`);
    }
    if (went.size) {
      const seenThere = await look(ask); // sent isn't the same as there
      const note = setsNote(storage, person);
      const here = (g) => GROUPS[g].read(storage);
      for (const [g, mark] of went) {
        if (seenThere.get(`set:${g}`)?.changed === mark.changed) {
          const { over, ...seen } = mark;
          note.seen[g] = seen;
          if (over && !GROUPS[g].same(over, here(g))) turnedDown(note, g, over, clock(), here(g));
          if (g === 'weights') [note.owed, note.knows] = [false, inThem];
          sent.push(g);
        } else left.push(`${g} not seen there`);
      }
      keep(storage, note);
    }
    if (left.length) return end('part', left.join(', '));
    const done = setsNote(storage, person);
    if (done.rebuilt.length || (!done.met && !toSend.length)) keep(storage, { ...done, rebuilt: [], met: done.met || !toSend.length }); // nothing online of those
    return end(Object.keys(setsNote(storage, person).ask).length ? 'ask' : 'all');
  } catch (err) {
    return end(err instanceof SignedOut ? 'signed-out' : 'later', String(err?.message ?? err));
  }
}

/** Which two values a button was drawn for, in a word: tapped after either has changed, it does nothing. */
export function pairKey(here, other) {
  let h = 5381;
  for (const c of `${plain(here)}|${plain(other)}`) h = (Math.imul(h, 33) ^ c.codePointAt(0)) >>> 0;
  return h.toString(36);
}

/** What he turned down goes in front of what he turned down before; never what he has now. */
const turnedDown = (note, g, set, at, has) => { note.undo[g] = [{ at, set }, ...(note.undo[g] ?? [])].filter((u, i, all) => !GROUPS[g].same(u.set, has) && all.findIndex((x) => GROUPS[g].same(x.set, u.set)) === i).slice(0, EARLIER); };

/**
 * The person chose. The other one is kept, to put back. Either way this device sends its answer, so every other one hears it was chosen, and which lifts are in it.
 * @param o key: pairKey of what the button said
 * @returns false when it is no longer that question
 */
export function choose(storage: KeepsShelf, person: number, g: string, which: 'here'|'online', { at = Date.now(), key }: {at?: number, key?: string} = {}): boolean {
  const note = setsNote(storage, person);
  const asked = note.ask[g];
  const mine = GROUPS[g].read(storage);
  if (!asked || (key && key !== pairKey(mine, asked.set))) return false;
  if (which === 'online') {
    take(storage, note, g, asked.set, asked.changed, at, asked.knows);
    turnedDown(note, g, mine, at, asked.set);
  } else {
    turnedDown(note, g, asked.set, at, mine);
    delete note.ask[g];
    if (g === 'numbers') GROUPS.numbers.write(storage, mine); // his own word on them now, whichever page wrote them
  }
  note.seen[g] = { changed: asked.changed, here: '' }; // seen, and answered: the next round sends what is here in its place
  keep(storage, note);
  return true;
}

/** Change that answer: one he turned down takes its place, here and at the next round online. @param {{at?: number, key?: string}} [o] key: which one, as its button says; else the last */
export function putBack(storage, person, g, { at = Date.now(), key }: { at?: any; key?: any } = {}) {
  const note = setsNote(storage, person);
  const mine = GROUPS[g].read(storage);
  const other = (note.undo[g] ?? []).find((u) => !key || key === pairKey(mine, u.set))?.set;
  if (!other) return false;
  if (GROUPS[g].write(storage, other) === false) throw new Error('no room here');
  turnedDown(note, g, mine, at, other);
  if (g === 'program') note.began = read(storage, K.strength)?.startAt;
  keep(storage, note);
  return true;
}

/** How long the way back from an answer is offered. */
const LATELY = 7 * 86400000;
/** What the page You asks and offers. */
export function setsPage(storage, person, at = Date.now()): {here: Record<string, Loose>, ask: Loose, undo: Record<string, {at: number, set: Loose}[]>} {
  const { ask, undo } = setsNote(storage, person);
  const here = Object.fromEntries(names.map((g) => [g, GROUPS[g].read(storage)]));
  const lately = Object.entries<Loose[]>(undo).map(([g, all]) => [g, all.filter((u) => Math.abs(at - u.at) < LATELY && here[g] && !GROUPS[g].same(u.set, here[g]))]);
  return { here, ask, undo: Object.fromEntries(lately.filter(([, all]) => all.length)) };
}
