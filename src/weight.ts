/**
 * Rider weight and watts per kilo (research backlog T6). Weight is the
 * rider's to enter: there is no default. It is kept on this phone, and online
 * for someone signed in (home/sets.ts). Watts per kilo is power divided by body
 * weight, the usual way to compare climbing strength across riders.
 */

import { K } from './saved-keys.ts';

const KEY = K.weight;
export const LB_PER_KG = 2.20462;
/** Weights outside this range (kg) are treated as a typo and not saved. */
export const KG_RANGE = [30, 250];

/** Kilograms from a value in kg or lb, to two decimals. */
export function toKg(value: number, unit: 'kg'|'lb') {
  const kg = unit === 'lb' ? value / LB_PER_KG : value;
  return Math.round(kg * 100) / 100;
}

/** The saved weight, or null. */
export function loadWeight(storage: ReadsShelf) {
  try {
    const w = JSON.parse(storage.getItem(KEY) ?? 'null');
    if (!w || !Number.isFinite(w.value) || !['kg', 'lb'].includes(w.unit)) return null;
    const kg = toKg(w.value, w.unit);
    return kg >= KG_RANGE[0] && kg <= KG_RANGE[1] ? { value: w.value, unit: w.unit, kg } : null;
  } catch {
    return null;
  }
}

/**
 * Save a weight, or clear it with an empty value: that is kept too, as a choice, so the one online doesn't come back.
 * @returns whether a weight is saved now
 */
export function saveWeight(storage: KeepsShelf, value: number|null, unit: 'kg'|'lb'): boolean {
  const kg = Number.isFinite(value) ? toKg(value, unit) : null;
  if (kg === null || kg < KG_RANGE[0] || kg > KG_RANGE[1]) {
    if (storage.getItem(KEY) !== null) storage.setItem(KEY, JSON.stringify({ value: null, unit }));
    return false;
  }
  storage.setItem(KEY, JSON.stringify({ value, unit }));
  return true;
}

/** Watts per kilo to one decimal, or null. */
export function wkg(watts: number|null, kg: number|null) {
  if (!Number.isFinite(watts) || !Number.isFinite(kg) || kg <= 0 || watts <= 0) return null;
  return Math.round((watts / kg) * 10) / 10;
}

/** The line under the FTP setting. */
export function ftpWkgText(ftp: number, kg: number|null) {
  const v = wkg(ftp, kg);
  return v === null ? 'Add your weight to see watts per kilo.' : `FTP ${ftp} W is ${v.toFixed(1)} W/kg.`;
}
