/** Lifting: the next program day on a lift day, or what was lifted today. Same day, minutes and nudge as strength.html. */
import { programView } from '../strength/render.js';
import { BONUS, DAYS, didDay } from '../strength/program.js';
import { keepsDays, plannedOnDay } from '../strength/week-plan.js';
import { liftDay, dayAt } from '../day.js';
import { bodyView, setsIn } from '../strength/areas.js';
import { workoutSvg } from '../strength/body-map.js';
import { moveFor } from '../strength/technique.js';
import { stillPic } from '../strength/stills.js';
import { plannedOn, timeOn } from './week.js';

export const lift = {
  id: 'lift',
  items({ strength, week, dow, nowMs, minuteOf, ahead, rode }) {
    const base = { id: 'lift', icon: 'bell' };
    const saved = ahead ? [] : (strength.sessions ?? []).filter((s) => liftDay(s.at) === liftDay(nowMs) && s.at <= nowMs);
    const enough = saved.some((s) => s.dayId && s.dayId !== BONUS && didDay(s)); // a lift or two picked on the body map, the bonus, or a workout stopped early: the program's day is still open
    const did = saved.map((s, i) => ({ ...base, id: enough && !i ? 'lift' : `lift-${i + 1}`, name: 'Lift', done: true, when: minuteOf(s.at), min: s.minutes || null,
      sub: [s.name, s.coached === false ? 'marked done' : s.setsDone ? `${s.setsDone} sets` : ''].filter(Boolean).join(', ') }));
    if (enough) return did;
    // a split that keeps to a calendar knows its own days, also after a missed one; the usual week only gives the time
    const planned = keepsDays(strength.days) ? plannedOnDay({ ...strength, now: nowMs }, dayAt(liftDay(nowMs), ahead)) : plannedOn(week, 'lift', dow);
    if (planned === false || (planned === null && ahead)) return did;
    const when = timeOn(week, 'lift', dow);
    if (ahead) return [{ ...base, name: 'Lift', when, go: { label: 'Open lift', href: 'strength.html' } }];
    const s = { ...strength, now: nowMs };
    const { today, workout } = programView(s);
    const map = bodyView(s);
    const move = moveFor(workout.items[0]?.ex);
    const why = [];
    if (map.nudge) why.push({ icon: 'bell', text: `Least done in the last 7 days: ${map.nudge}` });
    if (rode) why.push({ icon: 'bike', text: `You rode ${rode} min yesterday` });
    return [...did, { ...base, name: 'Lift', when, min: today.minutes, sub: `${today.name} of your program`, aim: DAYS[today.id].focus, why,
      pic: { body: workoutSvg(setsIn(workout)), first: move ? stillPic(move) : '' },
      go: { label: 'Open lift', href: 'strength.html' } }];
  },
};
