/**
 * The day as one list (ADR 0047). Every system (sleep, a lift, a ride, work, and whatever joins next) hands over items of
 * one shape; this file sorts them, picks the one that leads, and says why. It never asks what kind of system an item is.
 *
 * An item: { id, icon, name, when, min, sub, aim, why, pic, go, done, past, busy, lend }
 *   id, name  required. icon: a key of draw.ts ICONS (an unknown one draws a dot)
 *   when      minutes after midnight, or null: it has no time of its own today
 *   min       how long, in minutes, or null
 *   sub, aim  one short line each: what it is, what to aim for
 *   why       [{ icon, text }]: its own reasons, facts only
 *   pic       { body?, first?, wide?, cap? }: SVG strings (draw.ts places them) and a caption for wide
 *   go        { label, href }: the one thing to press. Only an item with go can lead
 *   other     { label, href }: what they can press in its place, drawn quieter; or null
 *   short     its name in a tight spot (the foot of one thing); name when left out
 *   done      finished today; past: over before the day began, in words ("last night"), or false; busy: takes the time, nothing to press
 *   until     for busy: when it ends, in minutes after midnight, or null
 *   lend      { icon, text }: one line it lends whatever leads
 * A system: { id, items(ctx) }. It earns its place only if it changes what he does today; with nothing to say it returns [].
 */

export const SOON = 30; // our own: an item this many minutes away already counts as due
const REASONS = 3;

/** Is this usable as an item? A system that gets it wrong is left out instead of breaking the page. */
export const isItem = (x) => Boolean(x && typeof x.id === 'string' && x.id && typeof x.name === 'string' && x.name
  && (x.when == null || (Number.isFinite(x.when) && x.when >= 0 && x.when < 1440))
  && (!x.go || (typeof x.go.label === 'string' && typeof x.go.href === 'string')));

/** "6:00 AM" from minutes after midnight. */
export const timeText = (m) => `${((Math.floor(m / 60) + 11) % 12) + 1}:${String(Math.round(m) % 60).padStart(2, '0')} ${m % 1440 < 720 ? 'AM' : 'PM'}`;

/** Over first, then what can happen any time, then by the clock. */
const order = (a) => (a.past ? -2 : a.when ?? -1);

/** Which item leads: the latest one whose time has come, else the first in the list. Nothing is ever "missed": it stays open. */
export function leadOf(items, now) {
  const open = items.filter((x) => x.go && !x.done && !x.past);
  return open.findLast((x) => x.when != null && x.when <= now + SOON) ?? open[0] ?? null;
}

/**
 * The whole day.
 * @param ctx now: minutes after midnight; the rest is whatever the systems read
 * @returns failed: systems that threw or sent nothing usable
 */
export function dayOf(ctx               , systems                                                )                                                       {
  const failed = [];
  const items = systems.flatMap((s) => {
    try {
      const out = s.items(ctx) ?? [];
      const good = out.filter(isItem);
      if (good.length < out.length) failed.push(s.id);
      return good.map((x) => ({ when: null, min: null, sub: '', aim: '', why: [], pic: null, go: null, other: null, done: false, past: false, busy: false, lend: null, ...x }));
    } catch {
      failed.push(s.id);
      return [];
    }
  });
  items.sort((a, b) => order(a) - order(b));
  return { items, lead: leadOf(items, ctx.now), failed };
}

/** When an item starts, or would if it began now. */
const startsAt = (x, now) => (x.when == null ? now : Math.max(x.when, now));

/** Does it fit? "Done by 7:40 AM, before work at 9:00 AM", or that it falls inside something busy; null when nothing follows. */
export function fitLine(item, items, now) {
  if (!item.go || item.done || !item.min) return null;
  const from = startsAt(item, now);
  const inside = items.find((x) => x !== item && x.busy && x.when <= from && x.until > from);
  if (inside) return { icon: inside.icon, text: `During ${inside.name.toLowerCase()}, until ${timeText(inside.until)}` };
  const next = items.find((x) => x !== item && !x.done && !x.past && x.when != null && x.when > from);
  if (!next) return null;
  const end = from + item.min;
  const name = next.name.toLowerCase();
  return { icon: next.icon, text: end <= next.when ? `Done by ${timeText(end)}, before ${name} at ${timeText(next.when)}` : `Runs into ${name} at ${timeText(next.when)}` };
}

/** Why this, now: what the others lend it, whether it fits, then its own facts. Three at most. */
export function reasons(item, items, now) {
  const lent = item.go && !item.done ? items.filter((x) => x !== item && x.lend).map((x) => x.lend) : [];
  return [...lent, fitLine(item, items, now), ...item.why].filter(Boolean).slice(0, REASONS);
}

/** Its time in words: "now" when it leads and is due, "any time", "6:00 AM". */
export function whenText(item, { lead = null, now = 0 }                               = {}) {
  if (item.past) return item.past;
  if (item.when == null) return item.done ? '' : 'any time';
  if (item === lead && !item.done && item.when <= now + SOON) return 'now';
  return timeText(item.when);
}

/** The day as text, for readers who can't see it (ADR 0018). */
export function dayText({ items, lead }, now) {
  return items.map((x) => `${x === lead ? '> ' : ''}${[x.name, x.past ? '' : whenText(x, { lead, now }), x.min ? `${x.min} min` : '', x.sub, x.done ? 'done' : ''].filter(Boolean).join(' · ')}`).join('\n');
}
