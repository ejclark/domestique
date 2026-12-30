/**
 * Chance that repeats: each roll is named, so taking one fault out of a run leaves every other roll as it was. That is
 * what lets a failure be cut down to its shortest version.
 */
const hash = (s) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** @param {string|number} seed @returns {{at: (name: string) => number, between: (name: string, a: number, b: number) => number, whole: (name: string, a: number, b: number) => number, pick: <T>(name: string, list: T[]) => T, chance: (name: string, p: number) => boolean}} */
export function dice(seed) {
  const at = (name) => hash(`${seed}|${name}`);
  return {
    at,
    between: (name, a, b) => a + at(name) * (b - a),
    whole: (name, a, b) => a + Math.floor(at(name) * (b - a + 1)),
    pick: (name, list) => list[Math.floor(at(name) * list.length)],
    chance: (name, p) => at(name) < p,
  };
}
