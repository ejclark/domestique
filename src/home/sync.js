/**
 * Finished rides and lifts, the same on all of a person's devices (ADR 0067). Each is saved on the device first, always; this
 * sends what the home doesn't have yet, then fetches what the other devices added. Whatever goes wrong, the device keeps what
 * it had and the next time tries again. It never runs beside a ride or a lift.
 */
import { K, changedAt, changeTime } from '../saved.js';
import { joinSaid, onlineSaid } from './said.js';

/** What of a row may leave the device, field by field: a new field stays home until it is added here. What was said on a ride (`talk`) isn't on it; of what was said in a lift (`said`), no words (said.js). */
export const TRAVELS = {
  ride: ['id', 'form', 'changed', 'discarded', 'sum', 'samples', 'snap', 'inBand', 'totals', 'events'],
  lift: ['id', 'form', 'changed', 'at', 'dayId', 'name', 'coached', 'minutes', 'setsDone', 'setsPlanned', 'reps', 'upCount', 'lifts', 'items', 'weights', 'log', 'end', 'awayMs', 'counted', 'partOf', 'said'],
};
/** Of a discarded row only the word that it is gone goes, so nothing it held stays online; each device has its own, to put back. */
const GONE = ['id', 'form', 'changed', 'discarded'];
/**
 * What would tell that something hurt, or that they felt unwell, stays on the device, as the lifting page promises (hurt-ask.js): a set cut short for it, a lift
 * held light because of it, the question itself on a ride. Of what the voice said, that it spoke and when, not the words: they can answer what was told.
 */
/** The k-th set of a lift in the words a workout is kept in ("3 × 10, 9?, 8 at 20 lb", summary.js setsText), without its question mark. */
const answered = (text, at) => { const [, head, reps, rest] = /^(\d+ × )([\d?, ]+)( .*)$/s.exec(text ?? '') ?? []; return reps ? head + reps.split(', ').map((r, k) => (at.has(k) ? r.replace('?', '') : r)).join(', ') + rest : text; };
/** Which sets of each lift were cut short, counted within the lift, warm-ups aside. @returns {Map<string, Set<number>>} */
const cutsOf = (log) => { const n = {}, at = new Map(); for (const { ex, kind, cut } of log) { if (kind === 'warmup') continue; const k = n[ex] = (n[ex] ?? -1) + 1; if (cut) at.set(ex, (at.get(ex) ?? new Set()).add(k)); } return at; };
const HUSH = {
  lift: (row) => {
    const cuts = cutsOf(row.log ?? []);
    return {
      ...row,
      ...(row.said && { said: onlineSaid(row.said) }),
      ...(row.items && { items: row.items.map(({ asIs, light, ...it }) => (!light || (asIs && asIs !== 'light') ? it : { ...it, light })) }),
      // like any set that ended early and was told: fewer reps that nobody had told, or that nobody was sure of, would stand out too
      ...(row.log && { log: row.log.map(({ cut, unsure, ...set }) => (cut ? { ...set, toldReps: true, told: true } : { ...set, ...(unsure !== undefined && { unsure }) })) }),
      ...(row.lifts && cuts.size && { lifts: row.lifts.map((l) => (cuts.has(l.ex) && l.sets ? { ...l, sets: answered(l.sets, cuts.get(l.ex)) } : l)) }),
    };
  },
  ride: (row) => ({
    ...row,
    ...(row.events && { events: row.events.filter((e) => e.type !== 'talk-asked' || e.intent !== 'unwell').map((e) => { const { text, ...rest } = e; return /^speech-/.test(e.type) ? rest : e; }) }),
  }),
};
export const forTheRoad = (kind, row) => HUSH[kind](Object.fromEntries((row.discarded ? GONE : TRAVELS[kind]).filter((f) => row[f] !== undefined).map((f) => [f, row[f]])));
/** Did a page from before HUSH send more of this row than that? */
const toldMore = (kind, row) => { const { items, log, events, lifts } = HUSH[kind](row); return JSON.stringify([items, log, events, lifts]) !== JSON.stringify([row.items, row.log, row.events, row.lifts]); };

const withoutBefore = ({ before, said, ...row }) => row; // what was said stands on the row itself: deleted there, it is gone

const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
export const pack = async (row) => through(new TextEncoder().encode(JSON.stringify(row)), new CompressionStream('gzip'));
export const unpack = async (bytes) => JSON.parse(new TextDecoder().decode(await through(bytes, new DecompressionStream('gzip'))));

/** This device's sign-in, or null. @param {Storage} storage @returns {{token: string, person: number, who: string}|null} */
export function signedIn(storage) {
  try {
    const s = JSON.parse(storage.getItem(K.homeSignIn) ?? 'null');
    return s?.token ? s : null;
  } catch {
    return null;
  }
}

/**
 * What the home was last seen to hold, for this person: { person, after, sent: { 'ride:1': changed }, had, at, only, unsure, refused }.
 * sent: put there or fetched from there, and still there when last looked; at: when that look was; only: how many workouts were on
 * this device alone then; unsure: when something was saved since; had: the newest version this device ever sent or took in, kept when the
 * home loses it, so what was thrown away here doesn't come back; after: for an older page, after a rollback; refused: rows the home turned down, { 'ride:1': { changed, at, status } }; hushed: copies from before HUSH have been sent again;
 * failed: rows that didn't get through, { 'ride:1': 3 }: they go after the others next time, the last to fail at the end; spare: writeMark. Someone else's is not this one's.
 */
export function markOf(storage, person) {
  try {
    const m = JSON.parse(storage.getItem(K.homeMark) ?? 'null');
    if (m?.person === person) return m;
  } catch { /* unreadable: start over, which sends again what the home turns down as old */ }
  return { person, after: 0, sent: {}, at: null };
}

/** Kept free inside the note, for a phone that fills up: what about sixty workouts more need. */
const SPARE = 4000;
/** How often this page had something to note and found no room: a round under way hears of a save that way. */
let unsaid = 0;
/**
 * Write the note down, with its spare room where that fits; on a full phone it grows into that room, so it stays as long as it was and
 * nothing else gets the rest. Where even the bare note doesn't fit, the one there says less than happened, so its
 * time is made 0: then no page shows a tick from it. That makes it shorter, so it fits where nothing else does.
 * @returns {boolean} whether it is down
 */
export function writeMark(storage, mark) {
  const bare = JSON.stringify({ ...mark, spare: '' }).length;
  for (const room of [SPARE, (storage.getItem(K.homeMark) ?? '').length - bare, null]) {
    try {
      storage.setItem(K.homeMark, JSON.stringify({ ...mark, spare: room === null ? undefined : ' '.repeat(Math.max(0, room)) }));
      return true;
    } catch { /* full: with less */ }
  }
  unsaid += 1;
  try {
    storage.setItem(K.homeMark, JSON.stringify({ ...markOf(storage, mark.person), spare: undefined, at: 0 }));
  } catch { /* not even that: the page that is open still says what it saw */ }
  return false;
}

/** Is this row, as it is now, known to be online? @param {{sent?: object}} mark @param {string} kind @param {{id: number, changed?: number}} row */
const isOnline = (mark, kind, row) => (mark.sent?.[`${kind}:${row.id}`] ?? 0) >= changedAt(row);

/**
 * The workouts that are on this device and, as far as anyone looked, nowhere else: newest first. One thrown away isn't one.
 * @param {Record<string, object[]>} here each kind's rows @param {object} mark markOf()
 * @returns {{kind: string, id: number, name?: string, moving?: string, why?: number}[]} why: what the home answered when it turned it down
 */
export function onlyHere(here, mark) {
  return Object.entries(here).flatMap(([kind, rows]) => rows.filter((r) => !r.discarded && !isOnline(mark, kind, r)).map((r) => {
    const no = mark.refused?.[`${kind}:${r.id}`];
    return { kind, id: r.id, name: r.name, moving: r.sum?.moving, ...(no?.changed === changedAt(r) && { why: no.status }) };
  })).sort((a, b) => b.id - a.id);
}

/**
 * May what was thrown away a week ago leave this device? Not before the last look found all settled: with the row gone and its copy still
 * online, or no note of it, the workout would come back, or stay online with nobody left to say so. Signed out, nobody can look: it waits
 * for the next sign-in, if there ever was one here. @param {Storage} storage
 */
export function mayForget(storage) {
  const me = signedIn(storage);
  if (!me) return !storage.getItem(K.homeWas) && !storage.getItem(K.homeMark);
  const { at, unsure } = markOf(storage, me.person);
  return Boolean(at) && !unsure;
}

/** The home turned this device away: signed out elsewhere, deleted, or off the list. */
export class SignedOut extends Error {}

/** Ask the home one thing. @param {string} home @param {string} token @param {typeof fetch} [get] */
export const asker = (home, token, get = globalThis.fetch.bind(globalThis)) => async (path, { headers, ...o } = {}) => {
  const res = await get(home + path, { ...o, headers: { authorization: `Bearer ${token}`, ...headers }, signal: AbortSignal.timeout(20_000), credentials: 'omit' });
  if (res.status === 401) throw new SignedOut('signed out');
  if (!res.ok) throw Object.assign(new Error(`the home said ${res.status}`), { status: res.status });
  return res;
};

/** A row the home turned down is offered again this much later, or as soon as it changes. */
const AGAIN = 24 * 3600_000;
/** The home's own words for a row it can't keep or hasn't got (home/server.js). Any other no is trouble on the way, and passes. */
const aboutTheRow = (status) => [400, 404, 413].includes(status);
/** So many rows in a row the home fails at is the home, not the rows. The next round starts with the others, in case it was the rows. */
const ENOUGH = 3;

/** Everything the home holds for this person, by name, without what is in it. @returns {Promise<Map<string, {kind: string, id: string, changed: number, seq: number, gone: number|null}>>} */
export async function look(ask) {
  const holds = new Map();
  for (let after = 0; ;) {
    const page = await (await ask(`/since/${after}`)).json();
    if (!Array.isArray(page)) throw new Error('that was no list');
    if (!page.length) return holds;
    for (const r of page) holds.set(`${r.kind}:${r.id}`, r);
    if (!(page.at(-1).seq > after)) throw new Error('a list that goes round');
    after = page.at(-1).seq;
  }
}

/**
 * One round (ADR 0085): look what the home holds, send what it lacks, look again, then fetch what is new. "Copied" is what the home was
 * seen to hold, never what this device remembers sending: a home that was emptied, or put back to an older day, gets it all
 * again. The look itself only ever adds: the home refuses an older copy over a newer one, and where a newer one comes in from
 * another device, what was here stays beside it (`before`, one back, on this device only).
 * @param {object} o
 * @param {ReturnType<typeof asker>} o.ask @param {Storage} o.storage @param {number} o.person
 * @param {Record<'ride'|'lift', ReturnType<typeof import('../saved.js').records>>} o.rows null where the browser keeps none
 * @param {() => boolean} o.busy a ride or a lift is on: asked before each row
 * @param {(kind: string, row: object, had: object|null, seq: number) => void} [o.came] a row from another device was just saved here; seq: its number on the home's list
 * @returns {Promise<{did: 'all'|'part'|'stopped'|'later'|'signed-out', sent: number, got: number, why?: string}>} part: all but what the home turned down, can't hand over,
 *   or was sent and then not seen there; sent: without those
 */
export async function sync({ ask, storage, person, rows, busy, came = () => {}, now = Date.now }) {
  const mark = markOf(storage, person);
  mark.had ??= {};
  const met = (name, changed) => { mark.had[name] = Math.max(changed, mark.had[name] ?? 0); };
  for (const [name, changed] of Object.entries(mark.sent)) met(name, changed); // what a page from before this note took in
  let missed = false; // something the home has isn't here, or something here couldn't be looked at: no tick
  let doubted = mark.unsure; // a save during this round leaves a later one, which this round can't settle
  let full = false; // no room for the note: it is in memory still, and the round goes on, but it can't end well
  let [leftAt, heard] = [mark.at, unsaid]; // how this round left the note: changed since, a save here or in another tab found no room to say so
  let holds = new Map(); // what the home was last seen to hold
  const keep = (settled = false) => {
    count();
    const { unsure, at } = markOf(storage, person);
    missed ||= (at === 0 && leftAt !== 0) || unsaid !== heard;
    const open = missed || [...here].some(([name, r]) => r.discarded && holds.has(name) && !holds.get(name).gone); // thrown away, and its copy is still online
    const saved = unsure !== doubted;
    mark.unsure = (settled && !saved ? undefined : unsure) ?? (open ? now() : undefined);
    if (!saved) doubted = mark.unsure; // this round's own doubt, for it to settle
    full = !writeMark(storage, mark);
    [leftAt, heard] = [full ? 0 : mark.at, unsaid];
  };
  const n = { sent: 0, got: 0 };
  const kinds = Object.keys(TRAVELS).filter((k) => rows[k]);
  /** What is here: enough of each row to compare, not its readings. @type {Map<string, {kind: string, id: number, discarded?: number, changed: number}>} */
  const here = new Map();
  const partly = []; // kinds with a row or more this device can't read just now
  const unread = []; // kinds this device can't read at all: nothing is known of them
  const count = () => { if (!unread.length) mark.only = [...here.values()].filter((r) => !r.discarded && !isOnline(mark, r.kind, r)).length; };
  /** What the home was seen to hold is what counts as sent. */
  const believe = () => {
    for (const [name, { changed, discarded }] of here) {
      const there = holds.get(name)?.gone && !discarded ? 0 : holds.get(name)?.changed ?? 0; // thrown away on another device: nothing of it is online
      if (mark.sent[name] > there) delete mark.sent[name];
      if (there < changed) continue;
      mark.sent[name] = Math.max(changed, mark.sent[name] ?? 0); // a newer one there is still to be fetched
      met(name, changed);
    }
    mark.after = Math.min(mark.after, last()); // a home put back counts from lower again
  };
  const last = () => Math.max(0, ...[...holds.values()].map((r) => r.seq));
  const end = (did, why) => {
    if (did === 'all') delete mark.failed;
    keep(did === 'all' || did === 'part');
    if (full && (did === 'all' || did === 'part')) return { did: 'later', ...n, why: 'no room for the note' };
    return { did, ...n, ...(why && { why }) };
  };
  try {
    const left = []; // what didn't go or come, and why
    let soon = false; // some of it was trouble on the way, not the row's own
    for (const kind of kinds) {
      const all = await rows[kind].readable().catch(() => { unread.push(kind); return { rows: [], unread: 1 }; });
      if (all.unread) {
        partly.push(kind);
        left.push('unread here');
        missed = soon = true;
      }
      for (const r of all.rows) here.set(`${kind}:${r.id}`, { kind, id: r.id, changed: changedAt(r), ...(r.discarded && { discarded: r.discarded }) });
    }
    holds = await look(ask);
    believe(); // also when this round goes no further: what was thought copied, and isn't there, is said
    /** One that didn't get through steps back behind the others: whichever it is, it can't keep them waiting round after round. */
    const stepsBack = (name, why) => {
      mark.failed = { ...mark.failed, [name]: Math.max(0, ...Object.values(mark.failed ?? {})) + 1 }; // a count, not the time: a phone's clock jumps
      left.push(why);
      soon = true;
      keep();
    };
    const gotThrough = (name) => { if (mark.failed) delete mark.failed[name]; };
    const noted = mark.at !== 0;
    /** Those that failed last go last. Where that can't be noted for the next round, or wasn't, any order: then none is first every time. */
    const inTurn = (list) => {
      const by = new Map([...list].map(([name]) => [name, full || !noted ? Math.random() : mark.failed?.[name] ?? 0]));
      return [...list].sort(([a], [b]) => by.get(a) - by.get(b));
    };
    if (!mark.hushed) { // once: copies from before HUSH are sent again without it, each as a newer version, or the home would turn them down
      for (const [name, { kind, id, discarded }] of [...here]) {
        const row = !discarded && mark.sent[name] ? await rows[kind].get(id).catch(() => null) : null;
        if (!row || row.discarded || holds.get(name)?.changed > changedAt(row) || !toldMore(kind, row)) continue; // a newer one there comes in below
        if (busy()) return end('stopped');
        const changed = changeTime(Math.max(changedAt(row), holds.get(name)?.changed ?? 0));
        await rows[kind].put(row, { changed, came: true });
        here.set(name, { kind, id, changed });
      }
      mark.hushed = 1;
    }
    keep(); // so that it is known whether there is room for the note, and that what is gone online isn't called copied if the page closes
    let failed = 0;
    const went = new Map(); // what the home said yes to in this round, and which version
    for (const [name, { kind, id }] of inTurn(here)) {
      const there = holds.get(name)?.changed ?? 0;
      if (there >= here.get(name).changed) continue;
      let row; // as it is now: it may have been discarded, or put back, while the ones before it went
      try {
        row = await rows[kind].get(id);
      } catch (err) {
        stepsBack(name, String(err?.message ?? err));
        continue;
      }
      if (!row) continue;
      const changed = changedAt(row);
      here.set(name, { kind, id, changed, ...(row.discarded && { discarded: row.discarded }) });
      const filed = row.said?.marks?.some?.((m) => m?.ref); // the words behind an idea of it are online, and go when the home hears
      if (there >= changed || (row.discarded && !there && !filed)) continue; // thrown away, and no copy online: it never leaves
      const no = mark.refused?.[name];
      if (no?.changed === changed && Math.abs(now() - no.at) < AGAIN) {
        left.push(no.status);
        continue;
      }
      if (busy()) return end('stopped');
      const body = await pack(forTheRoad(kind, row)).catch(() => null);
      if (!body) { // the row's own: nothing was asked of the home
        left.push('unpackable');
        continue;
      }
      try {
        if (row.said?.off && mark.forgot?.[name] !== row.said.off) { // its words were deleted: what was kept behind its ideas goes too (ADR 0110)
          await ask('/note', { method: 'POST', body: JSON.stringify({ op: 'forget', workout: String(row.id) }) }).then((r) => r.json(), (err) => { if (err.status !== 404) throw err; return { ok: true }; }) // 404: a laptop server from before this, which has filed none
            .then((r) => { if (!r.ok) throw Object.assign(new Error('the words are still there'), { status: 503 }); });
          mark.forgot = { ...mark.forgot, [name]: row.said.off };
        }
        await ask(`/row/${kind}/${row.id}`, { method: 'PUT', headers: { 'x-changed': String(changed), ...(row.discarded && { 'x-gone': String(row.discarded) }) }, body });
        n.sent += 1;
        went.set(name, changed);
        met(name, changed);
        gotThrough(name);
        if (no) delete mark.refused[name];
        keep(); // now: the page may close before the second look
        failed = 0;
      } catch (err) {
        if (err instanceof SignedOut) throw err;
        if (aboutTheRow(err.status)) { // first: a no about this row is an answer, not one more failure (it may come right after two)
          left.push(err.status);
          failed = 0;
          mark.refused = { ...mark.refused, [name]: { changed, at: now(), status: err.status } };
          gotThrough(name);
          keep();
          continue;
        }
        stepsBack(name, err.status ?? String(err?.message ?? err));
        if (!err.status || (failed += 1) >= ENOUGH) break; // no answer, or the home itself: no more now. The look below says whether anybody is there
      }
    }
    if (went.size) holds = await look(ask); // sent isn't the same as there
    believe();
    for (const [name, changed] of went) {
      if ((holds.get(name)?.changed ?? 0) >= changed) continue;
      n.sent -= 1;
      left.push('not seen there');
    }
    keep();
    /** One row from the home, or null when this one can't be had or read: the ones after it still come. */
    const fetched = async (kind, id) => {
      let bytes;
      try {
        bytes = new Uint8Array(await (await ask(`/row/${kind}/${id}`)).arrayBuffer());
      } catch (err) {
        if (!err.status) throw err; // no answer, or signed out
        left.push(err.status);
        soon ||= !aboutTheRow(err.status);
        missed = true;
        return null;
      }
      const row = await unpack(bytes).catch(() => null);
      if (row?.discarded || row?.id === Number(id)) return row;
      left.push('unreadable');
      missed = true;
      return null;
    };
    for (const [name, { kind, id, changed, gone, seq }] of inTurn([...holds].sort(([, a], [, b]) => a.seq - b.seq))) {
      // a version this device sent, or already took in, isn't news: one since taken off the phone must not come back
      if (!rows[kind] || unread.includes(kind) || mark.had[name] >= changed) continue;
      if (gone && partly.includes(kind) && here.has(name)) { // what it set is worked out again from the others, and one of them can't be read: later
        missed = true;
        continue;
      }
      if (busy()) return end('stopped');
      try {
        const newer = async () => { const mine = await rows[kind].get(Number(id)); return { mine, wins: !mine || changed > changedAt(mine) }; };
        if ((await newer()).wins) {
          const got = gone ? { discarded: gone } : await fetched(kind, id);
          if (!got) continue;
          const { mine, wins } = await newer(); // again: it may have been changed or thrown away here while the home's was on its way
          if (!wins) continue;
          // discarded since the list was read: only that word came, so what this device has stays whole, to put back; an older version sends a second go without saying whose it is
          const { said, again } = got.discarded ? {} : joinSaid(mine?.said, got.said);
          const row = got.discarded ? mine && { ...mine, discarded: got.discarded } : { ...(mine?.talk && { talk: mine.talk }), ...(mine?.partOf && { partOf: mine.partOf }), ...got, ...(said && { said }), ...(mine && !mine.discarded && { before: withoutBefore(mine) }) };
          if (row) { // a discard of something this device never had needs nothing
            const at = again ? changeTime(changed + (said.off ? 1 : 0)) : changed; // the home's copy lost what was said, or still has what was deleted: ours goes once more. Deleted goes a step ahead: another device may answer the same version with its words
            await rows[kind].put(row, { changed: at, came: !again });
            if (again) {
              left.push('to go once more');
              missed = soon = true;
            }
            here.set(name, { kind, id: Number(id), changed: at, ...(row.discarded && { discarded: row.discarded }) });
            try { came(kind, row, mine, seq); } catch { /* no room for what it sets beside it: the workout itself is here */ }
            n.got += 1;
          }
        }
      } catch (err) {
        if (err instanceof SignedOut) throw err;
        missed = true;
        stepsBack(name, String(err?.message ?? err)); // no answer, or no room for it here: the next round starts with the others
        break;
      }
      gotThrough(name);
      mark.sent[name] = changed;
      met(name, changed);
      keep();
    }
    // one saved here in the meantime isn't settled by this round, also where the save found no room to say so
    for (const kind of kinds) missed ||= (await rows[kind].ids().catch(() => [NaN])).some((id) => !here.has(`${kind}:${id}`));
    keep(); // before the time goes in: whether it was taken out meanwhile shows only until then
    if (!missed) mark.after = last();
    mark.at = now();
    return left.length ? end(soon ? 'later' : 'part', left.join(', ')) : end('all');
  } catch (err) {
    return end(err instanceof SignedOut ? 'signed-out' : 'later', String(err?.message ?? err));
  }
}
