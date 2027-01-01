/** A field comes from the kit (ADR 0149): a name that stays while somebody types, and a fault said beside it. A page holds, letter for letter, what field() writes. */
import { copyBox, field } from '../../../src/kit/type/field.ts';
import { boxesMade, held, isScript, boxes, type Found } from '../../kit/code.ts';

export const how = 'src/kit/type/field.ts: field() or fieldNode() (a page\'s HTML holds what it writes), copyBox() for words to take out by hand.';
export const not = /^src\/kit\//;
const inPage = (html: string): Found[] => boxes(html).filter((b) => b.tag === 'textarea' || (b.tag === 'input' && !['number', 'range', 'checkbox', 'radio', 'file', 'hidden'].includes(b.is.type))).flatMap((b) => held(b, () => {
  const { type, 'data-part': part, 'aria-describedby': says, 'aria-label': named, 'aria-labelledby': by, readonly, ...is } = b.is;
  return part === 'atom.copybox' ? copyBox({ named, ...is }) : field(named || by ? null : b.label ? [b.label] : null, { kind: b.tag === 'textarea' ? 'long' : type, says, named, by, ...is }).replace(/^<label>[^<]*|<\/label>$/g, '');
}));
export const look = (code: string, file: string): Found[] => (file.endsWith('.html') ? inPage(code) : isScript(file) ? boxesMade(code, file, 'type') : []);

/** Boxes of their own that stay. None today. A file picker is the browser's own and has no part. */
export const known = [];

export const caught = [
  '`<input id="x">`', '"<input type=\\"text\\">"', "'<textarea></textarea>'", "document.createElement('input')", 'd.createElement("textarea")', "el('input', { placeholder: 'Name' })", "make(\n 'textarea', {})", 'h(`input`, { type: "date" })', 'n.contentEditable = true', '`<p contenteditable>`', "n.setAttribute('role', 'textbox')", "{ role: 'searchbox' }", "make('input', { type: 'password' })", '`<input type="${kind}">`', '`<input\n class="a"\n type="email">`',
  ...['<input>', '<label>Name <input type="text"></label>', '<input type="text" placeholder="Name" data-part="atom.field">', '<label><input type="text" data-part="atom.field"></label>', '<textarea data-part="atom.field"></textarea>', '<label>Key <input type="password" id="k" data-part="atom.field"></label>'].map((t) => ['new.html', t]),
];
export const fine = [
  "box.addEventListener('input', go)", "e.target.closest('input')", "new Event('input')", "root.querySelectorAll('textarea')", '// <input id="x">', '/* make("input") */', '`<input type="file">`', "el('output')", "a.matches('input, select')", 'const input = 1', "dispatchEvent(new Event('input'))",
  ...['<label>Name <input id="n" type="text" data-part="atom.field"></label>', '<label>FTP <input type="number"></label>', '<!-- <input> -->', '<input type="file">'].map((t) => ['new.html', t]),
];
