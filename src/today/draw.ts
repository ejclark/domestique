/**
 * The Today page as HTML strings: the day in order, one thing, and your usual week. Drawn from items (day.ts) alone: there is
 * no word here about rides, lifts or any other system, so a new one needs nothing from this file but, at most, an icon.
 */
import { reasons, whenText, timeText } from './day.ts';
import { DAY_NAMES, KINDS } from './week.ts';
import { action } from '../kit/press/button.ts';
import { group, options } from '../kit/pick/pick.ts';
import { field as typed } from '../kit/type/field.ts';
import { saidLine } from '../kit/say/said.ts';

export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** 48-wide line icons, our own. */
export const ICONS = {
  bell: '<path d="M16 24h16M12 12v24M36 12v24M4.500 18v12M43.500 18v12" stroke-width="5.500"/>',
  bike: '<circle cx="11" cy="31" r="8.500"/><circle cx="37" cy="31" r="8.500"/><path d="M11 31l7-14h14l-9 14zM18 17l5 14M37 31L31 12h5M15 13h6"/>',
  moon: '<path d="M40 29A17 17 0 1 1 19 8a14 14 0 0 0 21 21z" fill="currentColor"/>',
  case: '<rect x="6" y="15" width="36" height="26" rx="4"/><path d="M17 15v-4a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4M6 26h36M24 23v6"/>',
  heart: '<path d="M24 40S7 29 7 18a8.500 8.500 0 0 1 17-2 8.500 8.500 0 0 1 17 2c0 11-17 22-17 22z"/>',
  tick: '<path d="M9 25l10 11 20-25" stroke-width="6"/>',
  next: '<path d="M18 9l15 15-15 15" stroke-width="5"/>',
  back: '<path d="M30 9L15 24l15 15" stroke-width="5"/>',
  dot: '<circle cx="24" cy="24" r="9" fill="currentColor"/>',
};
export const icon = (n, s = 24) => `<svg class="td-i" width="${s}" height="${s}" viewBox="0 0 48 48" ${n === 'tick' ? 'role="img" aria-label="Done"' : 'aria-hidden="true"'}>${ICONS[n] ?? ICONS.dot}</svg>`;

/** Three ridges, for a day with nothing left to press. Our own drawing; tones from today.css. */
const RIDGES = '<svg class="td-ridges" viewBox="0 0 412 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><path data-r="1" d="M0 190L22 170 38 176 60 140 78 152 92 160 110 176 128 150 150 128 168 92 190 62 204 84 222 96 236 118 252 104 270 98 286 84 304 112 322 140 350 172 372 158 390 150 412 132V300H0z"/><path data-r="2" d="M0 232L30 238 58 252 92 268 118 246 138 226 160 204 184 222 206 240 230 260 262 236 290 214 320 184 344 208 372 226 394 244 412 252V300H0z"/><path data-r="3" d="M0 296L40 282 80 268 122 280 170 298 222 290 270 278 330 288 412 300z"/></svg>';

/** Its picture: wide across the card, or a tall figure beside the words. */
const pictureOf = (x) => (x.pic?.wide ? `<div class="td-wide">${x.pic.wide}</div>` : x.pic?.body ? `<div class="td-body">${x.pic.body}</div>` : '');
const cap = (x) => (x.pic?.wide && x.pic.cap ? `<span class="td-cap">${esc(x.pic.cap)}</span>` : '');
const big = (x) => (x.min ? `<span class="td-big">${x.min}<small>min</small></span>` : '');
const subLine = (x, t) => [t, x.min ? `${x.min} min` : '', x.sub].filter(Boolean).join(' · ');

/** What the others told it, one line each: for a day shown to someone who asks how it fits together (src/apps/example.ts). */
const linksOf = (x, items, now) => reasons(x, items, now).filter((w) => w.icon !== x.icon);
const linkList = (ws) => (ws.length ? `<ul class="td-from">${ws.map((w) => `<li>${icon(w.icon, 18)}<span>${esc(w.text)}</span></li>`).join('')}</ul>` : '');

/** The one thing to press, and what goes in its place, quieter. */
const goOf = (x) => (x.go ? `<a class="td-go" href="${esc(x.go.href)}">${esc(x.go.label)}</a>${x.other ? `<a class="td-other" href="${esc(x.other.href)}">${esc(x.other.label)}</a>` : ''}` : '');

/** One stop: its icon, name, and time. The whole row opens it. */
function stop(x, now, cls = '', links = '') {
  const when = x.past ? '' : whenText(x, { now });
  return `<button type="button" class="td-stop${x.done || x.past ? ' td-ok' : ''}${cls}" data-open="${esc(x.id)}"><span class="td-ic">${icon(x.done ? 'tick' : x.icon)}</span><span class="td-words"><b>${esc(x.name)}</b><span>${esc(subLine(x, when))}</span></span>${icon('next', 20)}</button>${links}`;
}

/** "Lift now", "Ride, 6:00 PM", or the name alone for what is over. */
const title = (x, lead, now) => { const w = x.past ? '' : whenText(x, { lead, now }); return w === 'now' ? `${x.name} now` : [x.name, w].filter(Boolean).join(', '); };

/** The item that leads: open, with its picture, and the one button. */
function card(x, now, links = '') {
  return `<div class="td-lead"><span class="td-ic td-on">${icon(x.icon)}</span><div class="td-box"><button type="button" class="td-top${x.pic?.wide ? ' td-tall' : ''}" data-open="${esc(x.id)}"><span class="td-words"><b>${esc(title(x, x, now))}</b>${big(x)}<span>${esc(x.sub)}</span>${x.aim ? `<span class="td-aim">${esc(x.aim)}</span>` : ''}</span>${pictureOf(x)}${cap(x)}</button>${links}${goOf(x)}</div></div>`;
}

/** Nothing leads: either all of it is done, or nothing was planned. */
const calm = (items) => (items.some((x) => x.done)
  ? { head: 'That’s today done', line: 'Nothing left to do.' }
  : { head: 'Rest day', line: 'No training planned today.' });

/**
 * The day in order.
 * @param o
 *   links: say under each open item what the others told it; planned: the lifting plan has its own days
 */
export function drawDay({ items, lead }: {items: Loose[], lead: Loose|null}, { now, date, set, tomorrow, links = false, planned = false }: {now: number, date: string, set: boolean, tomorrow: Loose[]; links?: boolean; planned?: boolean }) {
  // Until the week is set nothing leads: asking for it is the one button
  const c = calm(items);
  const ask = set ? '' : `<div class="td-ask"><b>What’s your usual week?</b><span>Tell it once which days you ride${planned ? ' and work, and when you lift' : ', lift and work'}. Then this page knows what today is.</span>${action('Set your usual week', { does: 'open', type: 'button', class: 'td-go', 'data-open': 'week' })}</div>`;
  const from = (x) => (links && x.go && !x.done ? linkList(linksOf(x, items, now)) : '');
  const rows = items.map((x) => (x === lead && set ? card(x, now, from(x)) : from(x) ? `<div>${stop(x, now, '', from(x))}</div>` : stop(x, now))).join('');
  const none = lead ? '' : `<div class="td-calm">${RIDGES}<h2>${c.head}</h2><p>${c.line}</p></div>`;
  const next = tomorrow.length ? tomorrow.map((x) => [x.name, x.when == null ? '' : timeText(x.when)].filter(Boolean).join(', ')).join(' · ') : 'Rest day';
  return `<header><h1 tabindex="-1">Today</h1><span>${esc(date)}</span></header>${ask}${none}<div class="td-list">${rows}</div>`
    + (set ? `<div class="td-after"><span>Tomorrow</span><b>${esc(next)}</b></div>${action('Change your usual week', { does: 'open', type: 'button', class: 'td-quiet', 'data-open': 'week' })}` : '')
    + '<nav class="td-links" aria-label="Pages"><a href="ride.html">Ride page</a><a href="strength.html">Lifting page</a></nav>';
}

/** One thing, filling the screen, with the rest of the day along the foot. */
export function drawOne({ items, lead }, id, { now }) {
  const x = items.find((i) => i.id === id) ?? null;
  const strip = items.length > 1 || !x ? `<div class="td-strip">${items.map((i) => `<button type="button" data-open="${esc(i.id)}"${i === x ? ' aria-current="true"' : ''} class="${i === x ? 'td-now' : i.done || i.past ? 'td-ok' : ''}"><span class="td-ic">${icon(i.done ? 'tick' : i.icon)}</span><b>${esc(i.short ?? i.name)}</b><span>${esc(whenText(i))}</span></button>`).join('')}</div>` : '';
  const head = `<header><button type="button" class="td-back" data-open="">${icon('back', 20)}Today</button></header>`;
  if (!x) {
    const c = calm(items);
    return `<div class="td-one td-over">${RIDGES}${head}<div class="td-hero"><h2 tabindex="-1">${c.head}</h2><p>${c.line}</p></div>${strip}</div>`;
  }
  const why = reasons(x, items, now);
  const pic = x.pic?.wide ? pictureOf(x) : x.pic?.body ? `${x.pic.first ? `<div class="td-first">${x.pic.first}</div>` : ''}${pictureOf(x)}` : `<div class="td-bare">${RIDGES}</div>`;
  return `<div class="td-one">${head}<div class="td-hero${x.pic?.wide ? ' td-has-wide' : x.pic?.body ? ' td-has-body' : ''}"><h2 tabindex="-1">${esc(x.done ? `${x.name}, done` : title(x, lead, now))}</h2>${big(x)}<p>${esc(x.sub)}</p>${x.aim ? `<p class="td-aim">${esc(x.aim)}</p>` : ''}${pic}${cap(x)}</div>`
    + `<ul class="td-why">${why.map((w) => `<li>${icon(w.icon, 22)}<span>${esc(w.text)}</span></li>`).join('')}</ul>${x.done ? '' : goOf(x)}${strip}</div>`;
}

const LABEL = { lift: 'Lift', ride: 'Ride', work: 'Work' };
const field = (name: string, label: string, value: string, type: 'time'|'date' = 'time') => typed([`<span>${label}</span>`], { kind: type, id: `wk-${name}`, name, value: esc(value) });

/**
 * Your usual week: a tap for each day, and the times.
 * @param o planned: the lifting plan keeps to days of its own (week-plan.ts keepsDays), so it isn't asked for them: nothing would hear the answer. The hour still counts
 */
export function drawWeek(week: Loose, { failed = false, planned = false }: {failed?: boolean, planned?: boolean} = {}) {
  const kinds = planned ? KINDS.filter((k) => k !== 'lift') : KINDS;
  return `<header><button type="button" class="td-back" data-open="">${icon('back', 20)}Today</button></header><form id="week-form" class="td-week"><h1 tabindex="-1">Your usual week</h1><p>Tap what you do on each day.${planned ? ' Your lifting plan has its own days.' : ''}</p>
<div class="td-grid" data-kinds="${kinds.length}" ${group({ named: 'Days', many: true })}>${DAY_NAMES.map((d, i) => `<b>${d}</b>${kinds.map((k) => options({ name: `days-${k}`, many: true, now: week[k].days }, [{ value: i, words: LABEL[k], named: `${LABEL[k]} on ${d}`, 'data-kind': k, 'data-day': i }])).join('')}`).join('')}</div>
<h2>Times</h2><p>Leave one empty for any time.</p>
<div class="td-times">${field('lift-at', 'Lift, weekdays', week.lift.at)}${field('lift-weekend', 'Lift, weekend', week.lift.weekend)}${field('ride-at', 'Ride, weekdays', week.ride.at)}${field('ride-weekend', 'Ride, weekend', week.ride.weekend)}${field('work-from', 'Work starts', week.work.from)}${field('work-to', 'Work ends', week.work.to)}</div>
${field('work-back', 'Off now? Back at work on', week.work.back, 'date')}
${failed ? saidLine('This phone didn’t keep it. Its storage may be full.', { class: 'td-warn', 'data-urgent': 'true' }) : ''}${action('Save', { does: 'save', type: 'submit', class: 'td-go' })}<p class="td-note">Kept on this phone only.</p></form>`;
}
