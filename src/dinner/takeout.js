/**
 * Eating out instead of cooking: what kind of food to look for, and a map of it around the visitor. No place, town or address
 * is kept here: someone two hours away, or away from home, would get the wrong ones (test/acceptance/dinner.test.js holds
 * that). The map finds where they are by itself, so nothing about it reaches this page.
 */

/** By mood: what the page calls it, how a sentence says it, and the words the map gets. */
const FOOD = {
  mex: { name: 'Mexican', say: 'Mexican', find: 'Mexican food' },
  chi: { name: 'Chinese', say: 'Chinese', find: 'Chinese food' },
  ita: { name: 'Pizza or pasta', say: 'pizza or pasta', find: 'pizza and pasta' },
  bur: { name: 'Burgers', say: 'burgers', find: 'burgers' },
  com: { name: 'Comfort food', say: 'comfort food', find: 'comfort food' },
  lig: { name: 'Something lighter', say: 'something lighter', find: 'healthy food' },
  any: { name: 'Takeout', say: 'takeout', find: 'takeout' },
};

/**
 * What they'd order: the mood they picked, else the kind of dinner they were looking at. A dinner that is both lighter and
 * from one kitchen goes by the kitchen, which a map can find.
 * @param {string} mood a key of MOODS @param {{moods: string[]}} [d] @returns {{name: string, say: string, find: string}}
 */
export const craving = (mood, d) => FOOD[mood === 'any' ? d?.moods.find((k) => k !== 'lig') ?? d?.moods[0] ?? 'any' : mood] ?? FOOD.any;

/** A map search around wherever the visitor is. No key: https://developers.google.com/maps/documentation/urls/get-started (read Dec 22, 2026). */
export const nearMe = (food) => `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: `${food.find} near me` }).toString().replace('&', '&amp;')}`;
