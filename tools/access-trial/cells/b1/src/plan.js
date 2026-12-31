// The plan: what it holds, what it makes of the next workout, and how it is kept.
import { useCallback, useEffect, useRef, useState } from 'react';

const KEY = 'plan';

export const DAYS = [
  { value: 2, title: '2 days', body: 'full body', minutes: 50 },
  { value: 3, title: '3 days', body: 'full body', minutes: 45 },
  { value: 4, title: '4 days', body: 'upper body', minutes: 40 },
];
export const GOALS = [
  { value: 'build', title: 'Build', lines: ['Gain muscle'] },
  { value: 'lean', title: 'Lean', lines: ['Lose fat'] },
];
export const DURING = [
  { key: 'shorter', title: 'Shorter workouts', hint: 'Main lifts only' },
  { key: 'supersets', title: 'Supersets', hint: 'Two lifts take turns' },
  { key: 'count', title: 'Count out loud', hint: 'The app counts your reps' },
  { key: 'listen', title: 'Listen for answers', hint: 'The microphone stays on' },
];
export const RESTS = [
  { id: '45', name: '45 s' },
  { id: '60', name: '60 s' },
  { id: '90', name: '90 s' },
  { id: '120', name: '2 min' },
  { id: '180', name: '3 min' },
];
export const KIT = [
  { value: 'barbell', title: 'Barbell' },
  { value: 'dumbbells', title: 'Dumbbells' },
  { value: 'bench', title: 'Bench' },
  { value: 'rack', title: 'Squat rack' },
  { value: 'cable', title: 'Cable machine' },
  { value: 'pullup', title: 'Pull-up bar' },
  { value: 'ez', title: 'EZ bar' },
];
export const LIFTS = [
  { id: 'bench', name: 'Bench press' },
  { id: 'squat', name: 'Squat' },
  { id: 'deadlift', name: 'Deadlift' },
  { id: 'row', name: 'Row' },
  { id: 'press', name: 'Overhead press' },
  { id: 'curl', name: 'Curl' },
];
export const EZ = { min: 5, max: 60, step: 0.5 };
export const LIFT_LB = { min: 1, max: 1500 };

export const kitFrom = (ticked) => Object.fromEntries(KIT.map((k) => [k.value, ticked.includes(k.value)]));

export const firstPlan = () => ({
  days: 3,
  goal: 'build',
  shorter: false,
  supersets: false,
  count: true,
  listen: false,
  rest: 90,
  kit: kitFrom(KIT.map((k) => k.value)),
  ezLb: 25,
  usual: {},
});

export function nextWorkout(plan) {
  const day = DAYS.find((d) => d.value === plan.days);
  return {
    body: day.body,
    minutes: day.minutes - (plan.shorter ? 15 : 0) - (plan.supersets ? 5 : 0),
    sets: plan.shorter ? 10 : 16,
  };
}

/** Why a number can't be the EZ bar's weight, or null when it can. */
export function whyNotEz(lb) {
  if (Number.isNaN(lb)) return `Type a weight from ${EZ.min} to ${EZ.max} lb.`;
  if (lb < EZ.min || lb > EZ.max) return `${lb} lb is not kept: the weight has to be ${EZ.min} to ${EZ.max} lb.`;
  if (!Number.isInteger(lb / EZ.step)) return `${lb} lb is not kept: the weight goes in steps of ${EZ.step} lb.`;
  return null;
}

export const isLiftLb = (lb) => typeof lb === 'number' && lb >= LIFT_LB.min && lb <= LIFT_LB.max;

// Takes only what makes sense from what is kept, so a damaged entry can't break the page.
function clean(kept) {
  const plan = firstPlan();
  if (!kept || typeof kept !== 'object') return plan;
  if (DAYS.some((d) => d.value === kept.days)) plan.days = kept.days;
  if (GOALS.some((g) => g.value === kept.goal)) plan.goal = kept.goal;
  for (const { key } of DURING) if (typeof kept[key] === 'boolean') plan[key] = kept[key];
  if (RESTS.some((r) => r.id === String(kept.rest))) plan.rest = Number(kept.rest);
  for (const { value } of KIT) if (typeof kept.kit?.[value] === 'boolean') plan.kit[value] = kept.kit[value];
  if (typeof kept.ezLb === 'number' && !whyNotEz(kept.ezLb)) plan.ezLb = kept.ezLb;
  for (const { id } of LIFTS) if (isLiftLb(kept.usual?.[id])) plan.usual[id] = kept.usual[id];
  return plan;
}

function load() {
  try {
    return clean(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return firstPlan();
  }
}

function keep(plan) {
  try {
    localStorage.setItem(KEY, JSON.stringify(plan));
  } catch {
    // Storage is full or switched off: the page still works, for this visit.
  }
}

/**
 * The plan, `change` for a part of it and `replace` for all of it.
 * `version` goes up when the whole plan is swapped, so a half-typed number is dropped.
 */
export function usePlan() {
  const [state, setState] = useState(() => ({ plan: load(), version: 0 }));
  const now = useRef(state.plan);

  const change = useCallback((part) => {
    now.current = { ...now.current, ...part };
    keep(now.current);
    const plan = now.current;
    setState((s) => ({ ...s, plan }));
  }, []);

  const replace = useCallback((plan) => {
    now.current = plan;
    keep(plan);
    setState((s) => ({ plan, version: s.version + 1 }));
  }, []);

  // The same page open in another tab: follow it, so neither overwrites the other.
  useEffect(() => {
    const follow = (event) => {
      if (event.key !== KEY && event.key !== null) return;
      const plan = load();
      now.current = plan;
      setState((s) => ({ plan, version: s.version + 1 }));
    };
    window.addEventListener('storage', follow);
    return () => window.removeEventListener('storage', follow);
  }, []);

  return { plan: state.plan, version: state.version, change, replace };
}
