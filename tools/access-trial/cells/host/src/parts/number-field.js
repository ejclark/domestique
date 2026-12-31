import { Part, h, uid } from './part.js';

const HOLD_MS = 400;
const REPEAT_MS = 70;

/**
 * A number (React Aria: NumberField, commitBehavior "validate"). Typing is free; leaving the field or Enter commits it.
 * Arrows, Page Up and Down, the wheel (while focused) and the two buttons step it; Home and End go to the ends.
 * A number out of range is not taken: the typing stays, `value` stays as it was, and the field says why.
 * <number-field label="Weight" unit="lb" min="5" max="60" step="0.5" jump="5" required></number-field>
 * step: what a typed number is rounded to. jump: how far one press goes (step, if left out). required: a blank is an error.
 */
class NumberField extends Part {
  #value = null;
  #input; #less; #more; #error; #spoken;
  #hold; #held = false;

  build() {
    const id = uid('number');
    const labelId = uid('label');
    const errorId = uid('error');
    this.label = this.getAttribute('label');
    this.unit = this.getAttribute('unit') ?? '';
    this.min = Number(this.getAttribute('min'));
    this.max = Number(this.getAttribute('max'));
    this.step = Number(this.getAttribute('step') ?? 1);
    this.jump = Number(this.getAttribute('jump') ?? this.step);

    this.#input = h('input', {
      id, type: 'text', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false',
      'aria-roledescription': 'number field', 'aria-describedby': errorId,
      onbeforeinput: (event) => this.#filter(event),
      oninput: () => { this.#say(''); this.#ends(); },
      onkeydown: (event) => this.#key(event),
      onblur: () => { this.commit(); this.#spoken.textContent = ''; },
    });
    this.#input.addEventListener('wheel', (event) => {
      if (document.activeElement !== this.#input || event.ctrlKey || !event.deltaY) return;
      event.preventDefault();
      this.#go(event.deltaY < 0 ? 1 : -1);
    }, { passive: false });

    this.#less = this.#stepper('Decrease', -1, labelId);
    this.#more = this.#stepper('Increase', 1, labelId);
    this.#error = h('p', { class: 'field-error', id: errorId, 'aria-live': 'polite' });
    this.#spoken = h('span', { class: 'spoken', 'aria-live': 'assertive' });

    this.append(
      h('label', { for: id, id: labelId, class: 'field-label' }, this.label),
      h('div', { class: 'number', role: 'group', 'aria-labelledby': labelId },
        this.#less,
        h('span', { class: 'number-box' }, this.#input, h('span', { class: 'unit', 'aria-hidden': 'true' }, this.unit)),
        this.#more),
      this.#error, this.#spoken);

    // A number typed just before the page goes away is still a change.
    addEventListener('pagehide', () => { if (document.activeElement === this.#input) this.commit(); });
  }

  /** The last number that was taken, or null. */
  get value() { return this.#value; }
  set value(value) {
    this.#value = value ?? null;
    this.#input.value = value == null ? '' : String(value);
    this.#say('');
    this.#ends();
  }

  /** What stands in the field now, taken or not. */
  get text() { return this.#input.value.trim(); }

  focus() { this.#input.focus(); }

  /** Take what is typed, or say why not. True when `value` is now what the field shows. */
  commit(required = this.hasAttribute('required')) {
    const { text, min, max, step, unit, label } = this;
    if (!text && !required) {
      this.#value = null;
      this.#say('');
      return true;
    }
    const typed = this.#read();
    const range = `${min} to ${max} ${unit}`.trim();
    if (Number.isNaN(typed)) {
      this.#say(`${label} needs a number from ${range}, so ${text ? `“${text}”` : 'a blank'} was not kept.`);
      return false;
    }
    if (typed < min || typed > max) {
      this.#say(`${label} goes from ${range}, so ${text} was not kept.`);
      return false;
    }
    const before = this.#value;
    this.value = tidy(min + Math.round((typed - min) / step) * step);
    if (this.#value !== before) this.tell();
    return true;
  }

  #read() {
    const text = this.text.replace(',', '.');
    return /^-?(\d+\.?\d*|\.\d+)$/.test(text) ? Number(text) : NaN;
  }

  #filter(event) {
    if (event.data == null || event.isComposing) return;
    const { value, selectionStart, selectionEnd } = this.#input;
    const next = value.slice(0, selectionStart) + event.data + value.slice(selectionEnd);
    if (!/^\s*\d*[.,]?\d*\s*$/.test(next)) event.preventDefault();
  }

  #key(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing) return;
    const moves = {
      ArrowUp: () => this.#go(1),
      PageUp: () => this.#go(1),
      ArrowDown: () => this.#go(-1),
      PageDown: () => this.#go(-1),
      Home: () => this.#put(this.min),
      End: () => this.#put(this.max),
    };
    if (moves[event.key]) {
      event.preventDefault();
      moves[event.key]();
    } else if (event.key === 'Enter') {
      this.commit(); // and let a form around it send itself
    }
  }

  #go(way) {
    const now = this.#read();
    this.#put(Number.isNaN(now) ? this.jump : now + way * this.jump);
  }

  #put(number) {
    this.#input.value = String(tidy(Math.min(this.max, Math.max(this.min, number))));
    this.commit();
    this.#spoken.textContent = `${this.#input.value} ${this.unit}`;
  }

  #stepper(verb, way, labelId) {
    const id = uid('step');
    const stop = () => { clearTimeout(this.#hold); };
    const button = h('button', {
      type: 'button', id, class: `stepper ${way < 0 ? 'less' : 'more'}`, tabindex: '-1',
      'aria-label': verb, 'aria-labelledby': `${id} ${labelId}`,
      onpointerdown: (event) => {
        if (event.button !== 0) return;
        stop();
        this.#held = false;
        if (event.pointerType === 'mouse') this.#input.focus();
        const again = () => {
          this.#held = true;
          this.#go(way);
          if (button.disabled) this.#held = false; // no click comes from a disabled button
          else this.#hold = setTimeout(again, REPEAT_MS);
        };
        this.#hold = setTimeout(again, HOLD_MS);
      },
      onmousedown: (event) => event.preventDefault(), // the field keeps its focus, and the phone its keyboard
      onpointerup: stop,
      onpointercancel: stop,
      onpointerleave: stop,
      oncontextmenu: (event) => event.preventDefault(),
      onclick: () => {
        if (!this.#held) this.#go(way);
        this.#held = false;
      },
    });
    return button;
  }

  #ends() {
    const now = this.#read();
    this.#less.disabled = now <= this.min;
    this.#more.disabled = now >= this.max;
  }

  #say(why) {
    if (this.#error.textContent !== why) this.#error.textContent = why;
    if (why) this.#input.setAttribute('aria-invalid', 'true');
    else this.#input.removeAttribute('aria-invalid');
  }
}

const tidy = (number) => Number(number.toFixed(4));

customElements.define('number-field', NumberField);
