/** A switch and a tick come from the kit (ADR 0149): the browser's own checkbox, and words that name the thing and not its state. A page holds, letter for letter, what the kit writes. */
import { onOff, tick } from '../../../src/kit/switch/switch.ts';
import { boxesMade, held, isScript, boxes, type Found } from '../../kit/code.ts';

export const how = 'src/kit/switch/switch.ts: onOff() works at once, tick() is saved later or crosses a thing off. Several of a few that look like buttons: src/kit/pick.';
export const not = /^src\/kit\//;
/** Words that tell a state instead of a thing: they would be wrong the other way round. */
const STATE = /\b(is (on|off)|turned (on|off)|on now|off now|tap to turn|enabled|disabled)\b/i;
const inPage = (html: string): Found[] => boxes(html).filter((b) => b.is.type === 'checkbox' && b.is['data-part'] !== 'atom.pick').flatMap((b) => held(b, () => {
  const { type, role, checked, 'data-part': part, 'aria-labelledby': by, ...is } = b.is;
  if (STATE.test(b.label)) throw new Error(`"${b.label}" says a state, not a thing`);
  return (part === 'atom.tick' ? tick : onOff)([b.label], { ...is, by, on: Boolean(checked) }).replace(/^<label>[^<]*|<\/label>$/g, '');
}));
export const look = (code: string, file: string): Found[] => (file.endsWith('.html') ? inPage(code) : isScript(file) ? boxesMade(code, file, 'switch') : []);

export const known = [];

export const caught = [
  '`<input type="checkbox">`', "el('input', { type: 'checkbox', checked: true })", "b.setAttribute('role', 'switch')", "{ role: 'checkbox' }", '`<button role="switch">`', '`<div role=\'switch\'>`',
  ...['<label><input type="checkbox"> Buzz</label>', '<input type="checkbox" role="switch" data-part="atom.switch">', '<label><input type="checkbox" data-part="atom.switch"> Buzz</label>', '<label><input type="checkbox" role="switch" data-part="atom.switch"> Sound is on</label>', '<label><input type="checkbox" role="switch" data-part="atom.tick"> Salt</label>'].map((t) => ['new.html', t]),
];
export const fine = [
  "e.target.type === 'checkbox'", "root.querySelector('[role=\"switch\"]')", "a.matches('input[type=\"checkbox\"]')",
  ...[onOff(['', ' Buzz'], { on: true }), tick(['', ' Salt'], {})].map((t) => ['new.html', t]),
];
