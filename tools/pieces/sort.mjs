/**
 * Every piece the walks met, sorted (ADR 0135). A thing's shape is its name in our source: its data-part, its first class, its id, or who holds it. Not its words and not its numbers, so
 * those can change without a word from here; and not its colours, which a theme changes on all of them at once.
 *   known     drawn by the library: a data-part that is in the catalog
 *   purpose   named in on-purpose.js, with why
 *   unknown   neither. main's own are the ceiling; one that main's source doesn't have is new, and stops the release
 * Pure: looks in, answers out.
 */
/** @typedef {{sort: string, tag: string, cls: string[], id: string, up: {id: string, cls: string[], data: string[]}[], say: string, look?: string, part?: string, name?: string, act?: string}} Thing */
/** @typedef {{where: string, things: Thing[]}} Look */

/** Who holds it, by any of their names. @param {Thing} t @param {number} [far] how many boxes out */
const heldBy = (t, far = 4) => t.up.slice(0, far).flatMap((u) => [u.id, ...u.cls, ...u.data]).filter(Boolean);
/** What a piece is called: the same on every screen it stands on. @param {Thing} t */
export const nameOf = (t) => t.part ?? t.cls[0] ?? (t.id || `${heldBy(t)[0] ?? 'the page'} ${t.tag}`);

/** Clothes of the library on something that doesn't say which part it is: a copy made by hand. */
const COPY = /^pt-/;

/**
 * Whether main has this piece. By the first class: that is the family (`st-ghost st-wide` is a wide ghost button); the classes after it are its variants and states.
 * One without a class or id has to be styled inside a box that holds it, or, for something to press, be written in the nearest one: a new button in a line of links passed once
 * because another button stands on the same sheet.
 * @param {Thing} t @param {ReturnType<import('./names.mjs').namesIn>} main
 */
const inMain = (t, main) => (t.cls[0] || t.id ? main.has(t.cls[0] ?? t.id) : heldBy(t).some((h) => main.styles(h, t.tag)) || (t.sort === 'control' && heldBy(t, 1).some((h) => main.writes(h, t.tag))));

/**
 * @param {Look[]} looks @param {{catalog: Record<string, object>, purpose: Record<string, string>, main?: ReturnType<import('./names.mjs').namesIn>}} by
 * @returns {{name: string, sort: string, tag: string, is: 'known'|'purpose'|'unknown', fresh: string|null, look: string[], where: string[], times: number, say: string}[]} most screens first
 */
export function sorted(looks, { catalog, purpose, main }) {
  const all = new Map();
  /** Why this one is new, or null. Asked of every one, not of the first with its name: which comes first is chance. */
  const freshOf = (t) => (t.part ? 'it says it is a part, and the catalog has none of that name' : t.cls.some((c) => COPY.test(c)) ? 'it wears the library\'s clothes and doesn\'t say which part it is (data-part)' : main && !inMain(t, main) ? 'nobody has accounted for it' : null);
  for (const { where, things } of looks) for (const t of things) {
    const name = nameOf(t), key = `${t.sort} ${name}`;
    if (!all.has(key)) all.set(key, { name, sort: t.sort, tag: t.tag, is: t.part && Object.hasOwn(catalog, t.part) ? 'known' : Object.hasOwn(purpose, name) ? 'purpose' : 'unknown', fresh: null, look: [], where: [], times: 0, say: t.say });
    const o = all.get(key), was = o.fresh; if (o.is === 'unknown') o.fresh ??= freshOf(t); if (o.fresh && !was) { o.say = t.say; o.where.unshift(...(o.where.includes(where) ? [] : [where])); }
    o.times += 1; if (!o.where.includes(where)) o.where.push(where); if (t.look && !o.look.includes(t.look)) o.look.push(t.look);
  }
  return [...all.values()].sort((a, b) => b.where.length - a.where.length || (a.name < b.name ? -1 : 1));
}

/** Every control says what it does to somebody who hears the page, and no two that do different things say the same. @param {Look[]} looks @returns {string[]} */
export function misnamed(looks) {
  const bad = new Map(), put = (what, where) => bad.set(what, [...(bad.get(what) ?? []), where]);
  for (const { where, things } of looks) {
    const by = new Map();
    for (const t of things) if (t.sort === 'control' || t.act !== undefined) { // a button of the library is a part, and still something to press
      if (!/\p{L}{2}|\d/u.test(t.name)) { put(`a ${t.tag} "${nameOf(t)}" has no name a screen reader can say${t.name ? ` ("${t.name}")` : ''}`, where); continue; }
      if (t.act === '{}') continue; // it says nothing of what it does: two of them may well be the same
      by.set(t.name, new Map([...(by.get(t.name) ?? []), [t.act, t]]));
    }
    for (const [name, acts] of by) if (acts.size > 1) put(`${acts.size} controls that do different things are all called "${name.slice(0, 60)}" (${[...acts.keys()].slice(0, 3).join(', ')})`, where);
  }
  return [...bad].map(([what, at]) => `${what} [${places(at)}]`);
}

const places = (at) => `${at.slice(0, 2).join('; ')}${at.length > 2 ? ` and ${at.length - 2} more` : ''}`;
/** What stops a release, a line each. @param {ReturnType<typeof sorted>} list @param {Look[]} looks */
export const stops = (list, looks) => [
  ...list.filter((x) => x.fresh).map((x) => `a new piece: ${x.sort} "${x.name}"${x.say ? ` ("${x.say.slice(0, 40)}")` : ''} on ${places(x.where)}: ${x.fresh}. Draw it with a part from tools/parts/list.js, or name it in tools/pieces/on-purpose.js with why it isn't one yet.`),
  ...misnamed(looks),
];
/** One line for the log. @param {ReturnType<typeof sorted>} list */
export const summary = (list, looks) => { const n = (is) => list.filter((x) => x.is === is).length; return `${list.length} kinds of piece in ${looks.length} looks: ${n('known')} from the library, ${n('purpose')} new on purpose, ${n('unknown')} not accounted for`; };
