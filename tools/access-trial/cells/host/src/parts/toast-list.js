import { Part, h, uid } from './part.js';

const TICK_MS = 200;

/**
 * A short message that goes by itself (React Aria: Toast). It is a landmark: F6 goes to it. The clock stands still while
 * the pointer or focus is on it, a box is over the page, or the page is not showing. Focus goes back where it was.
 * list.say('Deleted', { action: 'Undo', onAction: fn, seconds: 12 })
 */
class ToastList extends Part {
  #card = null; #clock; #from = null;

  build() {
    this.setAttribute('role', 'region');
    this.setAttribute('aria-label', 'Messages');
    this.hidden = true;
    this.addEventListener('focusin', ({ relatedTarget }) => {
      if (relatedTarget && !this.contains(relatedTarget)) this.#from = relatedTarget;
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'F6' || !this.#card || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      if (this.contains(document.activeElement)) this.#from?.focus();
      else this.#card.querySelector('button').focus();
    });
  }

  say(text, { action, onAction, seconds = 8 } = {}) {
    this.clear();
    const textId = uid('toast');
    this.#card = h('div', { class: 'toast', role: 'alertdialog', 'aria-modal': 'false', 'aria-labelledby': textId },
      h('p', { role: 'alert', id: textId }, text),
      action && h('button', { type: 'button', class: 'toast-action', onclick: () => { this.clear(); onAction(); } }, action),
      h('button', { type: 'button', class: 'toast-close', 'aria-label': 'Close message', onclick: () => this.clear() }));
    this.hidden = false;
    this.append(this.#card);

    let left = seconds * 1000;
    this.#clock = setInterval(() => {
      if (this.#waits()) return;
      left -= TICK_MS;
      if (left <= 0) this.clear();
    }, TICK_MS);
  }

  clear() {
    clearInterval(this.#clock);
    if (!this.#card) return;
    const hadFocus = this.#card.contains(document.activeElement);
    this.#card.remove();
    this.#card = null;
    this.hidden = true;
    if (hadFocus && this.#from?.isConnected) this.#from.focus({ preventScroll: true });
    this.#from = null;
  }

  #waits() {
    return document.hidden || this.contains(document.activeElement) || !!document.querySelector('dialog[open]')
      || (matchMedia('(hover: hover)').matches && this.#card.matches(':hover'));
  }
}
customElements.define('toast-list', ToastList);
