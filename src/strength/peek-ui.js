/**
 * The small picture beside the lifter in a set: "show me again" (peek.js). It comes by the word or by the one button, plays the lift slowly twice from the moment the
 * weights are up, and goes by itself. A tap on it, or "back", sends it away sooner. "Side", "front" and "closer" turn this picture while it is there, and the big one stays.
 * It changes nothing else: no count, no clock and no saving is within its reach.
 *
 *   const peek = wirePeek({ live, show, turn })   live: the workout's screen; show: in3d.js showBeside; turn: in3d.js turnBeside
 *   peek.open(ex, moment)     show it, or once more from its first moment. moment: which set this is; keep(another one) takes it away
 *   peek.look(name)           a camera word: true while it is there. 'back' puts its camera back, or sends it away when it had not been turned
 *   peek.keep(moment)         asked every time the page is drawn: still the same set? @returns {boolean} it is there
 */
import { peekAt } from './peek.js';

export function wirePeek({ live, show, turn }) {
  if (!live?.append || !globalThis.document?.createElement) return { open: () => false, look: () => false, keep: () => false, off() {} };
  const make = (tag, props) => Object.assign(document.createElement(tag), props);
  const box = make('button', { type: 'button', id: 'peek', className: 'st-peek', hidden: true }), into = make('canvas', { className: 'st-peek-fig' }), say = make('span', { className: 'st-peek-say' });
  box.setAttribute('aria-label', 'The lift once more, slowly. Tap to close'); box.append(into, say); live.append(box);
  let on = null;
  const off = () => { if (!on) return; on = null; show(null); box.hidden = true; live.dataset.peek = 'false'; };
  box.addEventListener('click', off);
  return {
    off,
    open(ex, moment) {
      on = { ex, moment, sec: 0, turned: false }; const mine = on; say.textContent = ''; box.hidden = false; live.dataset.peek = 'true';
      show({
        ask(ms) {
          if (on !== mine) return null; mine.sec += Math.min(ms, 250) / 1000; const { k, back, over } = peekAt(mine.sec); if (over) { off(); return null; }
          const { width, height } = into.getBoundingClientRect(); return width < 2 ? null : { ex, k, back, into, width: Math.round(width), height: Math.round(height) };
        },
        tell({ say: words }) { if (words && say.textContent !== words) say.textContent = words; }, // it stays once it has come: a line that goes while it is read is worse than none
        gone: off,
      });
      return true;
    },
    look(name) {
      if (!on) return false;
      if (name === 'back' || name === 'home') { if (name === 'back' && !on.turned) { off(); return true; } on.turned = false; return turn('home') || true; }
      on.turned = true; return turn(name);
    },
    keep(moment) { if (on && on.moment !== moment) off(); return Boolean(on); },
  };
}
