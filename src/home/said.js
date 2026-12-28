/**
 * What was said in a workout, as far as it may leave the device (ADR 0109). The device lifted with keeps every word in the workout's own row
 * (`said`, made by src/strength/said.js). Online goes only what is known to be safe: numbers, and values from the lists here. Never a word somebody
 * said, nor one of the coach's: a list of words to leave out would miss how people talk about pain, so nothing is let through by not being on it.
 *
 * One line: [ms since the first set, who, what, lift id, set, act]. who: 'me', 'coach', 'set' (one began), 'held' (something was said, and its words
 * weren't kept here either). Online are only 'set' and a few of 'me'. Not that something else was said: pain ends a set in the same second as the
 * line about it, so a mark at that second told what it was (a security reader, Dec 27).
 *
 * Words (ADR 0111): in a transcript with `words`, a line with a 1 at its end goes as it was said. Only sort-talk.js puts it there, once somebody has
 * read the line and found nothing about a body in it; a line without one is as if words never went. A 2: it is about pain, health or energy, and goes only
 * where the person chose that (`pain`, ADR 0112: a time, above 0 yes, below 0 no; the newer one counts).
 */

/** Commands that may be named online: each only moves the workout on or sets a weight that is in the workout anyway. Not "yes", "carry on" and "skip this lift": they can be the answer to a question about pain. Nor what ends a set ("done", its reps): the set that lacked it would be the one that hurt. */
export const SAFE_ACTS = ['ready', 'more', 'skip', 'weight', 'used', 'heavier', 'lighter', 'same', 'repeat', 'show'];
/** What a line that goes whole may say it was taken for. */
const KNOWN = [...SAFE_ACTS, 'done', 'number', 'log', 'feedback', 'talk', 'end'];
/** Letters of one line; nobody says more in one breath. */
const LONGEST = 2000;
export const MARK_KINDS = ['problem', 'idea', 'liked'];

const slug = (v) => (typeof v === 'string' && /^[a-z][a-z0-9-]{0,30}$/.test(v) ? v : null);
const count = (v) => (Number.isInteger(v) && v > 0 && v < 1e9 ? v : null);
const time = (v) => (Number.isFinite(v) ? Math.round(v / 1000) * 1000 : 0);
const build = (v) => (/^[\w.-]{1,20}$/.test(String(v ?? '')) ? String(v) : 'unknown');

/** Of two answers about pain notes the later one. */
export const newer = (a, b) => (Math.abs(a ?? 0) >= Math.abs(b ?? 0) ? a : b);
/** Their answer about pain notes, or 0. */
const chose = (v) => (Number.isFinite(v) && Math.abs(v) < 1e14 ? Math.trunc(v) : 0);
const list = (v) => (Array.isArray(v) ? v.filter(Array.isArray) : []);

/** A mark has no words. issue: the public issue it became; ref: where the server keeps the rest. */
const markOf = (m) => ({
  id: /^m\d{1,4}$/.test(m.id) ? m.id : null, at: time(m.at), lift: slug(m.lift), set: count(m.set), build: build(m.build), kind: MARK_KINDS.includes(m.kind) ? m.kind : 'idea',
  ...(count(m.issue) && { issue: m.issue }), ...(/^[\w-]{16,40}$/.test(m.ref ?? '') && { ref: m.ref }),
});

/** The copy that goes online. @param {object|undefined} said a row's @returns {object|undefined} */
export function onlineSaid(said) {
  if (!said) return undefined;
  if (said.off) return { off: time(said.off) || 1 };
  const pain = chose(said.pain);
  const lines = [];
  for (const [ms, who, what, lift, set, act, goes] of list(said.lines)) {
    const at = [time(ms), slug(lift), count(set)];
    if (said.words && (goes === 1 || (goes === 2 && pain > 0)) && (who === 'me' || who === 'coach') && typeof what === 'string') lines.push([at[0], who, what.slice(0, LONGEST), at[1], at[2], KNOWN.includes(act) ? act : null, goes]);
    else if (who === 'set') lines.push([at[0], 'set', null, at[1], at[2]]);
    else if (who === 'me' && SAFE_ACTS.includes(act)) lines.push([at[0], 'me', null, at[1], at[2], act]);
  }
  return { v: 1, build: build(said.build), ...(said.words && { words: 1 }), lines, marks: (Array.isArray(said.marks) ? said.marks : []).filter((m) => m && typeof m === 'object').map(markOf).filter((m) => m.id), ...(pain && { pain }) };
}

const sameOnline = (a, b) => JSON.stringify(onlineSaid(a)) === JSON.stringify(onlineSaid(b));

/**
 * Two copies of one workout meet: which `said` stays. Deleted once is deleted everywhere, whatever an older page still sends. The device lifted with
 * keeps its own words, and takes from the other only which issue a mark became. An older page drops the field: then what is here stays.
 * @param {object|undefined} mine @param {object|undefined} got from the home
 * @returns {{said: object|undefined, again: boolean}} again: the home's copy lacks something of it, so it has to go once more
 */
export function joinSaid(mine, got) {
  const said = joined(mine, got);
  return { said, again: Boolean(said) && !sameOnline(said, got) };
}
const words = (said) => list(said.lines).filter((l) => l[6] === 1 || (l[6] === 2 && chose(said.pain) > 0)).length;
function joined(mine, got) {
  if (mine?.off || got?.off) return { off: Math.max(mine?.off ?? 0, got?.off ?? 0) };
  if (!mine || !got) return mine ?? got;
  const pain = newer(chose(mine.pain), chose(got.pain));
  const agreed = (said) => { // a copy lets go of those lines with the answer; the device lifted with keeps its own
    const { pain: _, ...rest } = said;
    return { ...rest, ...(!(pain > 0) && !said.whole && { lines: list(said.lines).filter((l) => l[6] !== 2) }), ...(pain && { pain }) };
  };
  return both(agreed(mine), agreed(got));
}
function both(mine, got) {
  const marks = new Map((got.marks ?? []).map((m) => [m.id, m]));
  for (const m of mine.marks ?? []) marks.set(m.id, { ...m, ...Object.fromEntries(['issue', 'ref'].filter((k) => marks.get(m.id)?.[k] && !m[k]).map((k) => [k, marks.get(m.id)[k]])) });
  const stays = mine.whole || (mine.words && !got.words) || (mine.words && words(mine) > words(got)); // an older page sends it on without its words
  return { ...(stays ? mine : got), marks: [...marks.values()].sort((a, b) => a.at - b.at) };
}
