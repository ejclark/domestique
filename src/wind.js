/**
 * Headwind cost: how much speed and power the wind takes from a rider.
 *
 * A Lab experiment (see lab.js). It compares the speed your power would
 * buy in still air with the speed you actually ride, using the standard
 * road-cycling power model:
 *
 *   P = (0.5 · ρ · CdA · (v + w)² + Crr · m · g) · v
 *
 * where v is ground speed and w the headwind (negative for a tailwind).
 * The numbers are an estimate: CdA, mass and rolling resistance are
 * typical values, not measured ones.
 */

const MPH = 0.44704; // metres per second in one mile per hour
const G = 9.81;

/** Typical rider-plus-bike values for a road position on the hoods. */
export const RIDER = { massKg: 85, cda: 0.32, crr: 0.005, rho: 1.225 };

/**
 * Ground speed that a power buys against a given headwind.
 * @param {number} watts rider power
 * @param {number} [windMph] headwind in mph (negative is a tailwind)
 * @param {typeof RIDER} [r] rider and air values
 * @returns {number} speed in mph (0 for no power)
 */
export function speedFor(watts, windMph = 0, r = RIDER) {
  if (!(watts > 0)) return 0;
  const w = windMph * MPH;
  const need = (v) => (0.5 * r.rho * r.cda * (v + w) * Math.abs(v + w) + r.crr * r.massKg * G) * v;
  let lo = 0, hi = 40; // m/s; power needed rises with speed, so bisect
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (need(mid) < watts) lo = mid; else hi = mid;
  }
  return lo / MPH;
}

/** Ground speed the same power buys in still air, in mph. */
export const stillAirMph = (watts, r = RIDER) => speedFor(watts, 0, r);

/**
 * What the wind is costing right now.
 * @param {number} watts rider power
 * @param {number} actualMph measured ground speed (from a wheel sensor)
 * @param {typeof RIDER} [r] rider and air values
 * @returns {{deltaMph: number, wattsToWind: number, headwindMph: number} | null}
 *   deltaMph: actual minus still-air speed (negative is slower);
 *   wattsToWind: extra watts spent on air because of the wind;
 *   headwindMph: the wind that explains the gap. Null without power or speed.
 */
export function windCost(watts, actualMph, r = RIDER) {
  if (!(watts > 0) || !(actualMph > 0)) return null;
  const v = actualMph * MPH;
  const k = 0.5 * r.rho * r.cda;
  const aero = watts / v - r.crr * r.massKg * G; // force left for the air
  const air = aero > 0 ? Math.sqrt(aero / k) : 0; // airspeed that force implies
  const w = air - v;
  return {
    deltaMph: actualMph - stillAirMph(watts, r),
    wattsToWind: k * (air * air - v * v) * v,
    headwindMph: w / MPH,
  };
}
