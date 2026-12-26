/**
 * Chance that can be played again: each draw is worked out from the seed and what it is for, not from how many came before.
 * So two versions of a rule meet the same lifter, the same bad nights and the same missed days.
 */
function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

/** @param {number|string} seed @returns {{of: Function, bell: Function, one: Function}} */
export function chance(seed) {
  /** 0 up to 1. */
  const of = (...what) => hash(`${seed}|${what.join('|')}`) / 4294967296;
  /** Around 0, two thirds of them within 1. */
  const bell = (...what) => Math.sqrt(-2 * Math.log(1 - of(...what, 'a'))) * Math.cos(2 * Math.PI * of(...what, 'b'));
  /** One of a list of [thing, share]; shares add up to 1. */
  const one = (list, ...what) => {
    let left = of(...what);
    for (const [thing, share] of list) if ((left -= share) < 0) return thing;
    return list.at(-1)[0];
  };
  return { of, bell, one };
}
