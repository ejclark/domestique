/**
 * Bars, drawn as the sketch itself (Eric, Dec 21, on the rebuilt views: "the
 * sketches are still better across the board"). Re-drawing a sketch inside
 * the component kit lost its size, weight and spacing, so this view IS sketch
 * E2: the same coordinates, sizes, weights and font as
 * test/fixtures/sketches/E2-active.svg and E2-rest.svg, with live values bound
 * in (time, bar lengths, target box, next step). The viewBox is the sketch's
 * own canvas cropped to the band between the view bar and the controls
 * (y 80 to 705 of 915), so a number here is a number in the sketch.
 * test/acceptance/sketch-bars.test.js renders the sketch's moment and checks
 * it against the sketch, so the two can't drift apart.
 *
 * Changes from the sketch, each Eric's: the instruction words ("Push above
 * 212 W", "8 W short", "Easy, under 110 W") show only when words are on; the
 * fill turns lime on target (brand: lime = on target); the zone sits beside the
 * number ("Add the zone", Dec 21, F-75), added to the kept sketches too.
 * Moving parts are set through inline style so the in-place update
 * (svg-morph.js) lets CSS glide them.
 */
import { clock } from './zones.js';
import { esc, shareOf } from './glance-draw.js';

const X0 = 24;
const BW = 364; // track width: x 24 to 388
const f1 = (n) => (Math.round(n * 10) / 10).toString();

/** Tick count for the time bar: every 30 s up to 6 min (the sketch's 3:00 had 6 parts), then every minute. */
export function timeParts(ms) {
  const n = ms <= 360000 ? ms / 30000 : ms <= 720000 ? ms / 60000 : 4;
  return Math.max(2, Math.min(12, Math.round(n)));
}

/** "Rest · 3 min under 110 W" -> ["Rest", "3 min under 110 W"]. */
function parts(m) {
  if (!m.next) return ['Finish', 'last step'];
  const [name, ...rest] = m.next.text.split(' · ');
  return [name, rest.join(' · ')];
}

/** The sketch's next line: "Next: rest 3 min, under 110 W"; a numbered step keeps a comma ("interval 2 of 5, 3 min ..."). */
export function nextText(name, detail) {
  const n = name.charAt(0).toLowerCase() + name.slice(1);
  const d = detail.replace(/ (under|over|at) /, ', $1 ');
  return `Next: ${n}${detail ? `${/\d$/.test(n) ? ',' : ''} ${/\d$/.test(n) ? detail : d}` : ''}`;
}

/** Time left, its bar, done and end (sketch rows y 116 to 336). */
function timeRows(m, p) {
  const t = clock(m.leftMs);
  const fs = t.length > 4 ? Math.round((124 * 4) / t.length) : 124;
  p.push(`<text class="sk-muted" x="24" y="116" font-size="17">${esc(m.title)}</text>`);
  p.push(`<text class="sk-text" x="20" y="232" font-size="${fs}" font-weight="700" letter-spacing="-3">${t}<tspan class="sk-muted" font-size="28" font-weight="400" letter-spacing="0" dx="5">left</tspan></text>`);
  p.push(`<rect class="sk-track" x="24" y="254" width="${BW}" height="56" rx="12"/>`);
  p.push(`<rect class="sk-tfill" x="24" y="254" height="56" rx="12" style="width:${f1(m.frac * BW)}px"/>`);
  const n = timeParts(m.stepMs);
  for (let k = 1; k < n; k++) p.push(`<line class="sk-tick" x1="${f1(X0 + (BW * k) / n)}" y1="298" x2="${f1(X0 + (BW * k) / n)}" y2="310"/>`);
  p.push(`<rect class="sk-cyan" x="382" y="244" width="6" height="76"/>`);
  p.push(`<text class="sk-cyan" x="388" y="336" font-size="14" text-anchor="end" font-weight="700" letter-spacing="1">END ${clock(m.stepMs)}</text>`);
  p.push(`<text class="sk-muted" x="24" y="336" font-size="14">${clock(m.stepMs - m.leftMs)} done</text>`);
}

const CHIP = 33; // zone label: 33 x 28, a little under the number's height
/** How wide the 30px number is in Inter 800, so the zone starts just after it: "96 W" 86, "204 W" 108, "153 bpm" 142. */
const numberWidth = (m) => String(m.value ?? '--').length * 22 + (m.unit === 'bpm' ? 76 : 42);

/**
 * Where the zone label goes: on its own patch beside the number, readable on any fill, unless that would cover the
 * target box's edge or the arrow head before it. Then, and when the number sits outside a short fill, plain
 * under the number. Its place follows the step and where the number itself sits, so it never hops on its own within a step's band.
 */
function zoneRow(m, { x, inside, cy, h, bx0, bx1 }, p) {
  const cx = x + numberWidth(m);
  const clear = (e, gap) => cx + CHIP <= e - gap || cx >= e + 4;
  const beside = Boolean(m.zone) && inside && clear(bx1, 4) && (m.rest || clear(bx0, 14));
  p.push(`<rect class="sk-zc" x="${f1(cx)}" y="${cy - 14}" width="${CHIP}" height="28" rx="7" style="opacity:${beside ? 1 : 0}"/>`);
  const at = beside ? `x="${f1(cx + CHIP / 2)}" y="${cy + 6}" text-anchor="middle"` : `x="${f1(x)}" y="${cy + (h > 70 ? 29 : 25)}" text-anchor="start"`;
  p.push(`<text class="sk-z" data-on="${beside ? 'chip' : inside ? 'fill' : 'track'}" ${at} font-size="${beside || h > 70 ? 17 : 14}" font-weight="800">${m.zone?.key ?? '\u00a0'}</text>`); // a space, not nothing: an empty text has no node, and the morph would rebuild everything
}

/**
 * The coached number against its target box (sketch: track 24..388, box with
 * its edges labelled, value inside the fill, an arrow from the fill to the box).
 */
function powerRow(m, y, h, p) {
  const px = (v) => X0 + shareOf(v, m.scale) * BW;
  const bx0 = m.rest ? X0 : px(m.band[0]);
  const bx1 = px(m.band[1]);
  const end = m.value === null ? X0 : px(m.value);
  const fw = Math.max(0, end - X0);
  p.push(`<rect class="sk-track" x="24" y="${y}" width="${BW}" height="${h}" rx="12"/>`);
  p.push(`<rect class="sk-fill" data-state="${m.state}" x="24" y="${y}" height="${h}" rx="12" style="width:${f1(fw)}px"/>`);
  p.push(`<rect class="sk-box" x="${f1(bx0)}" y="${y - 8}" width="${f1(Math.max(4, bx1 - bx0))}" height="${h + 16}" rx="10"/>`);
  // the value sits in the fill, unless the fill is too short to hold it
  const inside = fw >= 110;
  p.push(`<text class="sk-pv" data-in="${inside}" x="${inside ? 40 : f1(end + 12)}" y="${y + h / 2 + 11}" font-size="30" font-weight="800">${m.value ?? '--'} ${m.unit}</text>`);
  const tight = !m.rest && bx1 - bx0 < 44;
  p.push(`<text class="sk-cyan" x="${f1(tight ? (bx0 + bx1) / 2 : bx0)}" y="${y - 16}" font-size="15" text-anchor="middle" font-weight="600">${m.rest ? '' : tight ? `${m.band[0]}–${m.band[1]}` : m.band[0]}</text>`);
  p.push(`<text class="sk-cyan" x="${f1(bx1)}" y="${y - 16}" font-size="15" text-anchor="middle" font-weight="600">${tight ? '' : m.band[1]}</text>`);
  // the arrow runs from the fill's end to the box edge it must reach (sketch: "204 W ->|212")
  const under = m.state === 'under';
  const over = m.state === 'over';
  const a0 = under ? end + 4 : over ? bx1 + 6 : end;
  const a1 = under ? bx0 - 6 : over ? end - 4 : end;
  const ay = y + h / 2;
  const show = (under || over) && a1 - a0 > 6;
  p.push(`<rect class="sk-arrow" data-state="${m.state}" y="${ay - 1.5}" height="3" style="x:${f1(a0)}px;width:${f1(Math.max(0, a1 - a0))}px;opacity:${show ? 1 : 0}"/>`);
  const tip = under ? bx0 - 4 : bx1 + 4;
  p.push(`<path class="sk-arrow" data-state="${m.state}" d="M 0 0 l -8 -6 v 12 z" style="transform:translate(${f1(tip)}px,${f1(ay)}px) scaleX(${over ? -1 : 1});opacity:${show ? 1 : 0}"/>`);
  zoneRow(m, { x: inside ? 40 : end + 12, inside, cy: ay, h, bx0, bx1 }, p); // last, so it reads over the arrow's shaft
  return { end };
}

/** Bars (sketch E2, the default glance view). @param {object} m a glance model, with words */
export function barsSvg(m) {
  const p = [];
  timeRows(m, p);
  const [name, detail] = parts(m);
  if (m.rest) {
    // rest (E2-rest): what's next is the big thing, the easy bar sits below it
    p.push(`<rect class="sk-next" x="16" y="352" width="380" height="132" rx="16"/>`);
    p.push(`<text class="sk-cyan" x="36" y="388" font-size="15" font-weight="700" letter-spacing="1.5">NEXT</text>`);
    p.push(`<text class="sk-cyan" x="36" y="432" font-size="34" font-weight="700">${esc(m.next?.name ?? name)}</text>`);
    p.push(`<text class="sk-cyan" x="36" y="466" font-size="24">${esc(detail)}</text>`);
    p.push(`<text class="sk-say" data-state="${m.state}" x="24" y="548" font-size="28" font-weight="700">${m.words ? esc(m.say) : ''}</text>`);
    powerRow(m, 604, 60, p);
  } else {
    // active (E2-active): the bar against the box; what's next under a rule
    p.push(`<text class="sk-say" data-state="${m.state}" x="24" y="418" font-size="34" font-weight="700">${m.words ? esc(m.say) : ''}</text>`);
    const { end } = powerRow(m, 458, 76, p);
    p.push(`<text class="sk-say" data-state="${m.state}" x="${f1(Math.max(24, end + 2))}" y="562" font-size="15" font-weight="600">${m.words ? esc(m.gap) : ''}</text>`);
    p.push(`<line class="sk-rule" x1="24" y1="600" x2="388" y2="600"/>`);
    p.push(`<text class="sk-cyan" x="24" y="646" font-size="21">${esc(nextText(name, detail))}</text>`);
  }
  const label = `${m.title}. ${clock(m.leftMs)} left. ${m.value ?? 'No'} ${m.value === null ? 'reading' : m.unit}. ${m.zone ? `Zone ${m.zone.key.slice(1)}, ${m.zone.name}. ` : ''}${m.say}. Target ${m.bandText}. Next: ${m.next ? m.next.text : 'finish'}.`;
  return `<svg class="g-svg sk g-bars" viewBox="0 80 412 625" role="img" aria-label="${esc(label)}">${p.join('')}</svg>`;
}
