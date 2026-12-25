/**
 * How the lifter is doing beside the lifts: how hard each workout was (1 to 10; until
 * Dec 25 the question was energy, 1 to 5, and those answers stay as they are), tape readings, and what hurt before a workout (hurt-ask.js). Kept in a value of its
 * own on this phone, and nowhere else: not in the lifts' value or their rows, because rows are copied online once signed in
 * (home/sync.js). saved-keys.js marks the name as one that never travels, and test/strength/body-log.test.js holds it to that.
 *
 *   { hard: [{ at, n }], full: at, energy: [{ at, n }], tape: [{ day: '2026-01-31', arm, chest }], hurt: [{ at, where: { arms: 'load' } }] }
 *   at: the workout's own start, or when they answered; full: they kept a workout full that two hard ones had made shorter, by the second one's start; inches; where: {} is "nothing hurts"; oldest first
 */
import { K } from '../saved.js';
import { AREAS } from './areas.js';

/** The ends of the energy scale in words. Our own scale, for comparing with yourself; not from a study. */
export const ENERGY = { low: 'Drained', high: 'Charged', steps: [1, 2, 3, 4, 5] };
/** How hard a workout was, in words at its ends: the usual effort scale after a session, 1 to 10 (finish/hard.js). */
export const HARD = { low: 'Easy', high: 'All I had', steps: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] };
/** What a tape can read on a grown-up, inches: outside it, it is a slip of the thumb or centimetres. */
export const TAPE_RANGE = { arm: [7, 30], chest: [25, 75] };

const DAY = /^\d{4}-\d\d-\d\d$/;
/** What hurt is kept this long: long enough to see it twice running, and no longer. */
const HURT_DAYS = 28;
const HOWS = ['move', 'load', 'rest'];
const list = (v) => (Array.isArray(v) ? v : []);
const inRange = (part, v) => Number.isFinite(v) && v >= TAPE_RANGE[part][0] && v <= TAPE_RANGE[part][1];

/** @param {Storage} storage @returns {{hard: {at: number, n: number}[], full?: number, energy: {at: number, n: number}[], tape: {day: string, arm?: number, chest?: number}[], hurt: {at: number, where: Record<string, string>}[]}} */
export function readBody(storage) {
  let v = null;
  try {
    v = JSON.parse(storage.getItem(K.liftBody) ?? 'null');
  } catch { /* unreadable: shown as nothing yet */ }
  return {
    ...v,
    hard: list(v?.hard).filter((e) => Number.isFinite(e?.at) && HARD.steps.includes(e.n)).sort((a, b) => a.at - b.at),
    energy: list(v?.energy).filter((e) => Number.isFinite(e?.at) && ENERGY.steps.includes(e.n)).sort((a, b) => a.at - b.at),
    tape: list(v?.tape).filter((t) => DAY.test(t?.day)).sort((a, b) => a.day.localeCompare(b.day)),
    hurt: list(v?.hurt).filter((h) => Number.isFinite(h?.at) && h.where && typeof h.where === 'object' && Object.entries(h.where).every(([a, how]) => AREAS[a] && HOWS.includes(how))).sort((a, b) => a.at - b.at),
  };
}

/** Changed and read back. @returns {boolean} whether it is on the phone */
function edit(storage, change) {
  try {
    const text = JSON.stringify(change(readBody(storage)));
    storage.setItem(K.liftBody, text);
    return storage.getItem(K.liftBody) === text;
  } catch {
    return false; // full or blocked
  }
}

/** The energy rating of the workout that began at `at`; null takes it off. A second one replaces the first. */
export const rateEnergy = (storage, at, n) => edit(storage, (v) => ({ ...v, energy: [...v.energy.filter((e) => e.at !== at), ...(n ? [{ at, n }] : [])] }));

/** How hard the workout that began at `at` was; null takes it off. A second answer replaces the first. */
export const rateHard = (storage, at, n) => edit(storage, (v) => ({ ...v, hard: [...v.hard.filter((e) => e.at !== at), ...(n ? [{ at, n }] : [])] }));
/** They keep the next workout full, though the last two were hard. @param {number} at the second one's start */
export const keepFull = (storage, at) => edit(storage, (v) => ({ ...v, full: at }));

/** What hurts before the workout answered for at `at`; {} is nothing. Old answers go as new ones come. */
export const saveHurt = (storage, at, where) => edit(storage, (v) => ({ ...v, hurt: [...v.hurt.filter((h) => h.at !== at && at - h.at < HURT_DAYS * 86400000), { at, where }] }));
/** Every answer about what hurts, gone. */
export const clearHurt = (storage) => edit(storage, ({ hurt, ...v }) => v);

/**
 * Why a reading can't be saved, in words, or null when it can. One part is enough.
 * @param {{day: string, arm?: number|null, chest?: number|null}} r @param {string} today the lifter's day, so a reading can't be from the future
 */
export function tapeFault({ day, arm = null, chest = null }, today) {
  if (!DAY.test(day ?? '')) return 'Pick the day you measured.';
  if (day > today) return 'That day hasn’t come yet.';
  if (arm === null && chest === null) return 'Type your arm, your chest, or both.';
  for (const [part, v] of Object.entries({ arm, chest })) {
    if (v !== null && !inRange(part, v)) return `Check the ${part}: ${TAPE_RANGE[part][0]} to ${TAPE_RANGE[part][1]} inches.`;
  }
  return null;
}

/** Keep a reading. A day has one: a part typed again replaces that part, the other stays. */
export function saveTape(storage, { day, arm = null, chest = null }) {
  return edit(storage, (v) => {
    const was = v.tape.find((t) => t.day === day);
    return { ...v, tape: [...v.tape.filter((t) => t.day !== day), { ...was, day, ...(arm !== null && { arm }), ...(chest !== null && { chest }) }] };
  });
}
