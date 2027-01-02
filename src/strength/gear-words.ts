/**
 * A change of gear in a person's own words, typed into Your gear or said to the coach: "I got 60 pound dumbbells", "no bench today",
 * "only bands today". It comes out as the same changes a tap makes (kit.ts). Strict, as heard.ts is: a whole sentence about having
 * a piece or not having it, never a mention of one ("how do I set the bench").
 * How long it is for is never guessed: "today" and "sold it" say so themselves, and for the rest the scope stays null and is asked.
 */
import { normal } from '../talk.ts';
import { digits } from './heard.ts';
import { DEFAULT_KIT, isFixed } from './library.ts';
import { PIECES, changed, partOf, usesPlates } from './kit.ts';


const NOT_HERE = { kettlebell: 'kettlebells?', barbell: '(?:olympic |straight )?barbells?|(?:squat|power) (?:rack|cage)', 'cable machine': 'cables?(?: machine| station)?', 'medicine ball': '(?:medicine|med|slam) balls?', 'ab wheel': 'ab (?:wheel|roller)', 'suspension trainer': 'trx(?: straps?)?|suspension (?:trainer|straps?)|rings', 'weight vest': 'weight(?:ed)? vest', 'dip bars': 'dip (?:bars?|station)' };
const TODAY = /\b(?:today|tonight|right now|for now|this time|this (?:workout|session|morning|evening|afternoon)|at the moment|just now|for this one)\b/g;
const ALWAYS = /\b(?:for good|from now on|any ?more|anymore|forever|permanently|for ever|(?:un)?till? (?:i change it|its? (?:s |is )?(?:back|fixed)|i get (?:it|one|another) ?(?:back)?|further notice)|(?:all|this|the rest of the) week|for (?:a|the) (?:while|few days|week))\b/g;
const GONE_FOR_GOOD = /\b(?:sold|got rid of|gave away|threw (?:out|away)|returned|donated)\b/;
const IN_USE = /\b(?:using|in use|taken|occupied|busy|being used)\b/;

const HAVE = /^(?:(?:i|we) )?(?:(?:just|finally|now|also|have|ve|got|have got) )*(?:bought|got|have|picked up|ordered|own|added|add|put up|set up|hung(?: up)?|installed|brought(?: down)?|turn on|use|theres|there is|there are|found|borrowed)\b(?! to\b)/;
const GONE = /^(?:(?:i|we) )?(?:(?:just|really|also) )*(?:dont have|do not have|havent got|have no|got no|no|without|sold|got rid of|gave away|threw (?:out|away)|returned|donated|lost|broke|take out|take away|remove|turn off|minus|cant (?:use|get to|find|reach)|cannot use|leave out|theres no|there is no|there are no)\b/;
const ONLY = /^(?:(?:only|just|nothing but)(?: (?:have|got|use))?|(?:i|we) (?:only (?:have|got|ve got)|just have|(?:have|got|ve got|have got|can use|can only use) (?:only|just)|can only use)|all (?:i|we) (?:have|got|ve got)(?: here)? (?:is|are))\b(?! (?:did|do|done|want|need|a second|one more))/;
const IS_GONE = /\b(?:is|are|s|got|has|have|just|isnt|arent|was)? ?(?:broken|broke|gone|bust(?:ed)?|missing|upstairs|downstairs|away|out|lent out|in the (?:garage|car|shop)|not (?:here|there|around|available|working)|isnt (?:here|there|working|available)|arent (?:here|there|working|available)|in use|taken|occupied|busy|being used)$/;
const IS_BACK = /\b(?:is|are|s|came|got)? ?(?:back|fixed|repaired|here|there|up|in|ready|set up|free|available|arrived|came|in place)(?: again| now)?$/;
const USING = /^(?:(?:someone|somebody|my \w+|the \w+)(?: else)?|\w+)(?: is|s) (?:using|on) (?=\w)|^(?:someone|somebody|my \w+)(?: else)? (?:has|got|took) (?=\w)/;

/** Words that add nothing: a sentence about gear has a verb, a piece, a number and these. Two others, and it is about something else. */
const FILLER = /\b(?:the|a|an|my|our|your|some|any|that|those|these|new|other|another|second|one|pairs?|sets?|of|and|or|with|to|in|for|from|at|up|down|by|each|both|only|just|pounds?|lbs?|dumb ?bells?|bells?|weights?|plates?|heavy|medium|light|i|we|it|is|are|isnt|arent|was|s|ve|got|have|has|all|here|there|home|hotel|gym|now|also|too|but|no|either|again|yet|steps?|every|over|online|today|goes?|weighs|body ?weight|body|floor|mat|this|me|us)\b/g;
const others = (left, ...verbs) => verbs.reduce((s, r) => s.replace(r, ' '), left).replace(/#+|\d+/g, ' ').replace(FILLER, ' ').split(/\s+/).filter(Boolean).length;

/** Which pieces a line names, the longest name first so that "leg curl" is no curl bar. */
function piecesIn(t: string): {found: {id: string, at: number}[], left: string} {
  const found = [];
  let left = t;
  const names = PIECES.flatMap((p) => p.is.split('|').length && [{ id: p.id, r: new RegExp(`\\b(?:${p.is})\\b`) }]);
  for (const { id, r } of [...names].sort((a, b) => order(a.id) - order(b.id))) {
    const m = r.exec(left);
    if (!m) continue;
    found.push({ id, at: m.index });
    left = `${left.slice(0, m.index)}${'#'.repeat(m[0].length)}${left.slice(m.index + m[0].length)}`;
  }
  return { found: found.sort((a, b) => a.at - b.at), left };
}
const order = (id) => ['preacher', 'anchor', 'pullbar', 'ezbar', 'legext', 'legcurl', 'bench', 'dumbbells', 'lightdb', 'bands'].indexOf(id);

const NUM = /\b(\d{1,3})( 5)?s?\b/g;
const numbers = (t) => [...t.matchAll(NUM)].map((m) => Number(m[1]) + (m[2] ? 0.5 : 0)).filter((n) => n > 0 && n <= 200);

/** "from 5 to 50 in fives", "up to 50": every step between, fives where nothing else is said (the preview shows them all). */
function range(t) {
  const m = /\b(?:from )?(?:(\d{1,3}) )?(?:pounds? |lbs? )?(?:up )?to (\d{1,3})\b/.exec(t);
  if (!m || (!m[1] && !/\bup to\b/.test(t))) return null;
  const by = Number(/\b(?:in|by|steps of|every) (?:steps of )?(\d{1,2})s?\b/.exec(t.slice(m.index + m[0].length))?.[1] ?? 5);
  const [low, high] = [Number(m[1] ?? by), Number(m[2])];
  return high > low && by > 0 ? Array.from({ length: Math.floor((high - low) / by) + 1 }, (_, k) => low + k * by) : null;
}

/** What a line says of the gear: which pieces change and for how long, or a piece that we don't know. has: pieces that were there already. */
export type GearSaid = {changes?: import('./kit.ts').Change[], scope?: 'today'|'always'|null, has?: string[], unknown?: string};
/**
 * @param kit what they have now
 * @returns null: not about gear
 */
export function gearIn(text: string, kit: Loose = DEFAULT_KIT): GearSaid|null {
  let t = digits(normal(text)).replace(/^(?:(?:so|ok|okay|and|yeah|hey|now|well|oh|actually|please|hey coach|coach|today|tonight|this time) )+/, (m) => (/today|tonight|this time/.test(m) ? 'today ' : ''));
  if (!t || t.split(' ').length > 18 || /^(?:today )?(?:how|what|which|where|when|why|do|does|did|can|could|should|is|are|will)\b/.test(t)) return null;
  const said = { today: TODAY.test(t) || IN_USE.test(t), always: ALWAYS.test(t) || GONE_FOR_GOOD.test(t) };
  TODAY.lastIndex = ALWAYS.lastIndex = 0;
  t = t.replace(TODAY, ' ').replace(ALWAYS, ' ').replace(/\b(?:in (?:the|my|this) (?:gym|hotel|house|basement)|down here|up here|here|at (?:the|this|my) (?:hotel|gym|house))$/, '').replace(/\s+/g, ' ').trim();
  const using = USING.exec(t);
  const [only, gone, have] = [ONLY.test(t), Boolean(using) || GONE.test(t) || IS_GONE.test(t), HAVE.test(t) || IS_BACK.test(t)];
  if (!only && !gone && !have) return null;
  const { found, left } = piecesIn(t);
  const ids = found.map((f) => f.id);
  const scope = said.today && !said.always ? 'today' : said.always && !said.today ? 'always' : null;
  const other = Object.entries(NOT_HERE).map(([name, r]) => [name, new RegExp(`\\b(?:${r})\\b`)] as const).find(([, r]) => r.test(left));
  if (others(left, ...(other ? [other[1]] : []), USING, ONLY, GONE, HAVE, IS_GONE, IS_BACK) > 1) return null;
  if (other && !ids.length) return { unknown: other[0] };

  const bells = /\bdumb ?bells?\b/.test(left), plates = /\bplates?\b/.test(left);
  const ns = range(t) ?? numbers(left);
  const changes = [];
  if (only) {
    const keep = new Set(ids);
    if (bells) keep.add(ns.length ? 'lightdb' : 'dumbbells');
    if (keep.has('ezbar') === false && plates) return null;
    if (ns.length && !bells) return null; // "only got 6" is a count
    if (!keep.size && !/\b(?:body ?weight|my body|the floor|a mat)\b/.test(t)) return null;
    for (const { id } of PIECES) {
      const mine = keep.has(id);
      if (id === 'lightdb' && mine && ns.length) changes.push({ id, on: true, set: ns });
      else if (id === 'lightdb' && bells && !ns.length) { if (kit.lightdb) continue; } // "just dumbbells": all of them
      else if (mine !== Boolean(kit[id])) changes.push({ id, on: mine });
    }
    return changes.length ? { changes, scope } : null;
  }
  for (const id of ids) {
    if (id === 'bands' && /\b(?:medium|heavy)\b/.test(left)) changes.push({ id, [gone ? 'drop' : 'add']: [/\bmedium\b/.test(left) && 1, /\bheavy\b/.test(left) && 2].filter(Boolean) });
    else if (id === 'ezbar' && !gone && ns.length === 1 && /\b(?:is|weighs)\b/.test(t)) changes.push({ id, set: ns });
    else if (id === 'dumbbells' && ns.length && !gone) changes.push({ id, on: true, [range(t) ? 'set' : 'add']: ns });
    else changes.push({ id, on: !gone });
  }
  if (plates && usesPlates(kit) && ns.length) changes.push({ id: 'plates', [gone ? 'drop' : 'add']: ns });
  else if (bells && !ids.includes('dumbbells') && !ids.includes('lightdb')) {
    if (ns.length) changes.push({ id: 'lightdb', [gone ? 'drop' : 'add']: ns });
    else if (gone) changes.push(...['dumbbells', 'lightdb'].filter((id) => kit[id]).map((id) => ({ id, on: false })));
    else changes.push({ id: 'dumbbells', on: true });
  } else if (!ids.length && ns.length && /\bpairs? of\b/.test(t) && !/\b(?:reps?|sets?)\b/.test(t)) changes.push({ id: 'lightdb', [gone ? 'drop' : 'add']: ns });
  if (!changes.length) return null;
  const to = changed(kit, changes);
  if (!Object.keys(partOf(kit, to)).length) return gone || ns.length ? null : { changes: [], scope, has: ids };
  if (!gone && ns.length && changes.every((c) => c.id === 'lightdb') && ns.every((n) => (kit.dumbbells && kit.dbWeights?.includes(n)) || isFixed(kit, n)) && !/\b(?:bought|new|picked up|ordered|pairs? of)\b/.test(t)) return null; // a weight they can set already: in a workout that is what they are lifting
  return { changes, scope: scope ?? (gone ? null : 'always') };
}


