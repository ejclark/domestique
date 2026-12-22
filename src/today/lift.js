/** Lifting: the next program day on a lift day, or what was lifted today. Same day, minutes and nudge as strength.html. */
import { programView } from '../strength/render.js';
import { DAYS } from '../strength/program.js';
import { bodyView, setsIn } from '../strength/areas.js';
import { workoutSvg } from '../strength/body-map.js';
import { moveFor } from '../strength/technique.js';
import { cardSvg } from '../strength/card.js';
import { plannedOn, timeOn } from './week.js';

export const lift = {
  id: 'lift',
  items({ strength, week, dow, midnight, nowMs, minuteOf, ahead, rode }) {
    const base = { id: 'lift', icon: 'bell' };
    const saved = ahead ? [] : (strength.sessions ?? []).filter((s) => s.at >= midnight && s.at <= nowMs);
    const enough = saved.some((s) => s.dayId); // a lift or two picked on the body map is extra: the program's day is still open
    const did = saved.map((s, i) => ({ ...base, id: enough && !i ? 'lift' : `lift-${i + 1}`, name: 'Lift', done: true, when: minuteOf(s.at), min: s.minutes || null,
      sub: [s.name, s.coached === false ? 'marked done' : s.setsDone ? `${s.setsDone} sets` : ''].filter(Boolean).join(', ') }));
    if (enough) return did;
    const planned = plannedOn(week, 'lift', dow);
    if (planned === false || (planned === null && ahead)) return did;
    const when = timeOn(week, 'lift', dow);
    if (ahead) return [{ ...base, name: 'Lift', when, go: { label: 'Open lift', href: 'strength.html' } }];
    const s = { ...strength, now: nowMs };
    const { today, workout } = programView({ ...s, pick: null });
    const map = bodyView(s);
    const move = moveFor(workout.items[0]?.ex);
    const why = [];
    if (map.nudge) why.push({ icon: 'bell', text: `Next to fill in this week: ${map.nudge}` });
    if (rode) why.push({ icon: 'bike', text: `You rode ${rode} min yesterday` });
    return [...did, { ...base, name: 'Lift', when, min: today.minutes, sub: `${today.name} of your program`, aim: DAYS[today.id].focus, why,
      pic: { body: workoutSvg(setsIn(workout)), first: move ? cardSvg(move, 0.5, { mode: 'demo' }) : '' },
      go: { label: 'Open lift', href: `strength.html?day=${today.id}` } }];
  },
};
