/**
 * One question at a time on the workout's screen, over whatever the moment shows: what hurts before the first lift
 * (hurt-ask.js), or a raise that is a lot (limits-live.js). A line, its buttons, and under it a way to delete what is kept.
 * And the same check beside a weight typed before Start. The words come from the two rule files; this only draws them.
 */
import { typedLimit } from './limits.js';

const SURE = 'Tap again to delete';
/** A tap this soon after a question appears was meant for what was there before (main.js settles its own buttons the same way). */
const SETTLE_MS = 600;
const make = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });

/**
 * @param {HTMLElement} host @param {{onPick: (id: string) => void, onWipe: () => void}} o
 * @returns {(q: {line: string, sub?: string, buttons: [string, string][], wipe?: string, first?: boolean, plain?: boolean}|null) => void} draws a question, or none
 */
export function askBox(host, { onPick, onWipe }) {
  let shown = '';
  return (q) => {
    host.hidden = !q;
    const key = JSON.stringify(q);
    if (key === shown) return;
    shown = key;
    if (!q) return void host.replaceChildren();
    const at = Date.now();
    const live = (fn) => () => { if (Date.now() - at >= SETTLE_MS) fn(); };
    const buttons = q.buttons.map(([id, label], k) => {
      const b = make('button', k || q.plain ? '' : 'st-primary', label);
      b.type = 'button';
      b.addEventListener('click', live(() => onPick(id)));
      return b;
    });
    const box = make('div', 'st-ask-ways');
    box.dataset.n = String(buttons.length > 4 ? 'many' : buttons.length);
    box.append(...buttons);
    const kids = [make('p', 'st-ask-line', q.line)];
    if (q.sub) kids.push(make('p', 'st-sub', q.sub));
    kids.push(box);
    if (q.wipe) {
      const w = make('button', 'st-ghost st-ask-wipe', q.wipe);
      w.type = 'button';
      w.addEventListener('click', live(() => { if (w.textContent === SURE) onWipe(); else w.textContent = SURE; }));
      kids.push(w);
    }
    host.dataset.first = String(Boolean(q.first));
    host.replaceChildren(...kids);
  };
}

/** "What do you usually lift?", as the coach asks it before a first workout (buddy-words.js, CHECK_LINE). */
const USUAL_Q = { line: 'What do you usually lift for ten reps?', sub: 'Say the lift and the pounds: “bench 25, rows 20”.', buttons: [['unsure', 'Not sure']], first: true, plain: true };

/** What the screen asks now, if anything. @param {{hurt?: object|null, limits?: object|null}} run @param {boolean} [checking] the coach is asking what they lift */
export function questionOf({ hurt = null, limits = null }, checking = false) {
  const h = hurt?.view();
  if (h) return { line: h.title, sub: h.sub, buttons: h.options, wipe: h.wipe, first: !hurt.inRest, plain: hurt.inRest || hurt.step === 'move' };
  return checking ? USUAL_Q : limits?.view() ?? null;
}

/**
 * A weight typed on the edit screen: kept at once, or asked about first when it is a big jump.
 * @param {HTMLElement} row the lift's row, where the question goes @param {{ex: string, lb: number, was: object, history: object, kit: object, keep: (lb: number) => void}} o
 */
export function typedWeight(row, { ex, lb, was, history, kit, keep }) {
  row.querySelector?.('.st-typed')?.remove();
  const over = typedLimit(ex, lb, { was, history, kit });
  if (!over) return keep(lb);
  const box = make('div', 'st-typed');
  const ways = make('div', 'st-ask-ways');
  ways.dataset.n = '2';
  for (const [w, label] of [[over.safe, `${over.safe} instead`], [lb, `${lb} anyway`]]) {
    const b = make('button', '', label);
    b.type = 'button';
    b.addEventListener('click', () => keep(w));
    ways.append(b);
  }
  box.append(make('p', '', over.line), ways);
  box.setAttribute('role', 'status');
  row.append(box);
}
