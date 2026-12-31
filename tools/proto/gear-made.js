/** A made-up lifter's plan, for the sketches of Your gear. */
const L = (weight, reps) => ({ weight, reps, guess: false, last: 'up' });
export const MADE = (now) => ({ days: 4, startAt: now - 20 * 864e5, planAt: now - 20 * 864e5, now, ease: false, usual: null, sessions: [], phase: 'build', superset: true,
  lifts: { 'db-bench': L(35, 9), row: L(35, 10), 'close-press': L(20, 11), 'hammer-curl': L(17.5, 10), 'lateral-raise': L(7.5, 15), 'incline-press': L(30, 9), curl: L(20, 11), 'cs-row': L(27.5, 10), 'db-squat': L(30, 9), rdl: L(35, 10), 'db-hip-thrust': L(45, 9), 'reverse-lunge': L(15, 10) } });
