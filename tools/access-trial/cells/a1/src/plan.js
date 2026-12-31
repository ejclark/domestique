// The plan: what it is at first, what is kept, and what it makes of the next workout. No page in here.

const KEY = 'plan';
const DAYS = {
  2: { body: 'full body', minutes: 50 },
  3: { body: 'full body', minutes: 45 },
  4: { body: 'upper body', minutes: 40 },
};
const RESTS = [45, 60, 90, 120, 180];
const LIFTS = ['bench', 'squat', 'deadlift', 'row', 'press', 'curl'];

export const atFirst = () => ({
  days: 3, goal: 'build', shorter: false, supersets: false, count: true, listen: false, rest: 90,
  kit: { barbell: true, dumbbells: true, bench: true, rack: true, cable: true, pullup: true, ez: true },
  ezLb: 25, usual: {},
});

export function nextWorkout({ days, shorter, supersets }) {
  const { body, minutes } = DAYS[days];
  const about = minutes - (shorter ? 15 : 0) - (supersets ? 5 : 0);
  return `${body}, about ${about} min, ${shorter ? 10 : 16} sets`;
}

/** What is kept, with anything missing or broken as at first. */
export function load() {
  const plan = atFirst();
  let kept;
  try { kept = JSON.parse(localStorage.getItem(KEY)); } catch { /* unreadable: as at first */ }
  if (!kept || typeof kept !== 'object') return plan;

  const isBool = (value) => typeof value === 'boolean';
  const take = (name, good) => { if (good(kept[name])) plan[name] = kept[name]; };
  take('days', (value) => Number.isInteger(value) && value in DAYS);
  take('goal', (value) => value === 'build' || value === 'lean');
  for (const name of ['shorter', 'supersets', 'count', 'listen']) take(name, isBool);
  take('rest', (value) => RESTS.includes(value));
  take('ezLb', (value) => typeof value === 'number' && value >= 5 && value <= 60);
  for (const name of Object.keys(plan.kit)) if (isBool(kept.kit?.[name])) plan.kit[name] = kept.kit[name];
  for (const lift of LIFTS) {
    const lb = kept.usual?.[lift];
    if (typeof lb === 'number' && lb > 0) plan.usual[lift] = lb;
  }
  return plan;
}

/** False when the browser will not store it. */
export function keep(plan) {
  try {
    localStorage.setItem(KEY, JSON.stringify(plan));
    return true;
  } catch {
    return false;
  }
}
