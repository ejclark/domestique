/** Work hours, typed once in your usual week. Nothing to press: it is here so a ride or lift fits around it. */
import { minutesOf } from './week.js';
import { timeText } from './day.js';

export const work = {
  id: 'work',
  items({ week, dow, iso }) {
    const { days, from, to, back } = week.work;
    const start = minutesOf(from);
    if (!week.set || !days.includes(dow) || start == null || (back && iso < back)) return [];
    const end = minutesOf(to);
    return [{ id: 'work', icon: 'case', name: 'Work', when: start, busy: true, until: end > start ? end : null, sub: end > start ? `until ${timeText(end)}` : '' }];
  },
};
