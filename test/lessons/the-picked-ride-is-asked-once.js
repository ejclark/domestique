/**
 * Lesson, from the pages that gave two answers to one question (ADR 0150): Today said "Easy ride or rest" over a hard ride, because the
 * page read what was picked last by itself. What to ride today is asked of ridePick (src/ride-pick.js), which has heard the nights.
 */
const READS = /\bK\.plan\b|\bPLAN_KEY\b|PICKED_PLAN_KEY/g; // by its name in saved-keys.js, which test/saved.test.js keeps the only one; the last two are what older code called it

/** Every place that reads or writes the picked workout by itself. Its one home says so on the line: "the one place". @param {string} code a file of the app @returns {{line: number, what: string}[]} */
export function look(code) {
  const lines = code.split('\n');
  return [...code.matchAll(READS)].map((m) => ({ line: code.slice(0, m.index).split('\n').length, what: m[0] })).filter((x) => !/the one place/.test(lines[x.line - 1]));
}

/** As it stood on four pages: the judge has to catch it. */
export const caught = [
  'planKey: storage.getItem(PLAN_KEY),',
  'const pick = phone.getItem(PICKED_PLAN_KEY);',
  "const plan = () => storage.getItem(K.plan) ?? '';",
  'this.storage.setItem(K.plan, this.key);',
];

/** What replaced it, and keys beside it: the judge has to let them pass. */
export const fine = [
  'const { key, picked, why } = ridePick(storage, { wellness, now: nowMs });',
  'pickRide(this.storage, b.dataset.plan);',
  'const at = Number(storage.getItem(K.planAt));',
  'const last = storage.getItem(K.plan); // the one place that reads it',
];
