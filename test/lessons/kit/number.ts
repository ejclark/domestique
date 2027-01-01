/** A number box comes from the kit (ADR 0149): its limits are said, and a number that can't be is never kept. A page holds, letter for letter, what number() writes. */
import { number } from '../../../src/kit/number/number.ts';
import { boxesMade, held, isScript, boxes, type Found } from '../../kit/code.ts';

export const how = 'src/kit/number/number.ts: number() (a page\'s HTML holds what it writes). Turned up and down while it is looked at: a minus and a plus that run while held, src/kit/hold/repeat.ts. One of a few, as the weights somebody owns: src/kit/pick.';
export const not = /^src\/kit\//;
const inPage = (html: string): Found[] => boxes(html).filter((b) => ['number', 'range'].includes(b.is.type)).flatMap((b) => held(b, () => {
  const { type, 'data-part': _, 'aria-describedby': says, 'aria-label': named, 'aria-labelledby': by, min, max, step, required, ...is } = b.is;
  return number(named || by ? null : b.label ? [b.label] : null, { ...is, min: Number(min ?? NaN), max: Number(max ?? NaN), step: step === 'any' ? step : Number(step ?? 1), empty: required ? undefined : 'ok', says, named, by }).replace(/^<label>[^<]*|<\/label>$/g, '');
}));
export const look = (code: string, file: string): Found[] => (file.endsWith('.html') ? inPage(code) : isScript(file) ? boxesMade(code, file, 'number') : []);

export const known = [['src/gauge.ts', 1, 'the effort gauge: a band dragged over the live reading, no box to type in']];

export const caught = [
  '`<input type="number">`', "el('input', { type: 'number' })", "make('input', { inputMode: 'decimal', type: \"number\" })", '`<input id="a" type=\'range\'>`', "b.setAttribute('role', 'spinbutton')", "{ role: 'slider' }",
  ...['<label>FTP <input type="number"></label>', '<label>FTP <input type="number" min="1" data-part="atom.number"></label>', '<input type="number" min="1" max="2" data-part="atom.number">', '<label>FTP <input type="number" id="f" min="1" max="2" data-part="atom.number"></label>',
    '<label>Band <input type="number" min="1" max="2" data-part="atom.number"> to <input type="number" min="1" max="2" aria-label="to" data-part="atom.number"> and <input type="number" min="1" max="2" data-part="atom.number"></label>'].map((t) => ['new.html', t]),
];
export const fine = [...['<label>FTP <input type="number" min="1" max="2" data-part="atom.number"></label>', '<label>Name <input type="text"></label>'].map((t) => ['new.html', t])];
