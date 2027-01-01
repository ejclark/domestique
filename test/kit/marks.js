/** Reads where the app writes a box of its own instead of taking the kit's: shared by the tests of Type, Number, Switch and Pick. */
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const ROOT = new URL('../../', import.meta.url);
const files = (...what) => execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', ...what], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter((f) => f && !f.includes('/vendor/') && !f.startsWith('src/kit/'));
const read = (f) => [f, readFileSync(new URL(f, ROOT), 'utf8')];
export const pages = files(':(glob)*.html').map(read), scripts = files('src', ':(glob)*.js').filter((f) => /\.m?js$/.test(f)).map(read);

/** Lifting's page and scripts move in a change of their own. Take the line out with it. */
export const LATER = /^(strength\.html|src\/strength\/)/;

const KIND = { number: 'number', range: 'number', checkbox: 'switch', radio: 'pick', file: 'file', hidden: 'hidden' };
/** Which part a tag would be. */
export const partOf = (tag, type = 'text') => (tag === 'textarea' ? 'type' : tag === 'select' ? 'pick' : tag === 'input' ? KIND[type] ?? 'type' : '');

/** Without what is only said about the code. An address (https://) is no comment. */
const bare = (t) => t.replace(/<!--[^]*?-->/g, '').replace(/\/\*[^]*?\*\//g, '').replace(/(^|[\s;{}(,])\/\/.*$/gm, '$1');

/** What a script makes by hand, by part: in text, by a call of any name, by a property, by an attribute. @param {string} js @returns {Record<string, string[]>} */
export function byHand(js) {
  const out = { type: [], number: [], switch: [], pick: [], file: [], hidden: [] }, t = bare(js);
  const put = (part, what) => part && out[part].push(what.replace(/\s+/g, ' ').slice(0, 90));
  for (const m of t.matchAll(/<(input|textarea|select)\b((?:\$\{[^}]*\}|[^>])*)>/g)) put(partOf(m[1], /\btype=\\?["']?(\w+)/.exec(m[2])?.[1]), m[0]);
  for (const m of t.matchAll(/(?<![.\w$])(?:[\w$]+\.)?(?!closest|matches|querySelector|getElementsByTagName|querySelectorAll)[\w$]+\(\s*(['"`])(input|textarea|select)\1([^]{0,80})/g)) if (!/addEventListener|dispatchEvent|removeEventListener|new Event|Event\(|\$\(/.test(m[0].slice(0, 30))) put(partOf(m[2], /\btype['"]?\s*[:=,]\s*['"`](\w+)/.exec(m[3])?.[1]), m[0]);
  for (const m of t.matchAll(/\bcontenteditable|\.contentEditable\b/gi)) put('type', m[0]);
  for (const m of t.matchAll(/(?<!\[)(?:\brole['"]?\s*[=:,]\s*|\brole=\\?)["'`](switch|checkbox|radio|radiogroup|tab|tablist|listbox|option|menuitemradio|menuitemcheckbox|spinbutton|slider|textbox|searchbox|combobox)["'`]/g)) put(/switch|checkbox/.test(m[1]) ? 'switch' : /spin|slider/.test(m[1]) ? 'number' : /box$/.test(m[1]) && m[1] !== 'listbox' ? 'type' : 'pick', m[0]);
  for (const m of t.matchAll(/\baria-(checked|selected)\b|\baria(Checked|Selected)\b/g)) put('pick', m[0]);
  for (const m of t.matchAll(/\baria-pressed\b(?!["'\]=]*["']?\]|="(?:true|false)"\])|\bariaPressed\b/g)) put('pick', m[0]);
  return out;
}

/** Each box in a page, with the words of the label round it. @param {string} html @returns {{tag: string, is: Record<string, any>, whole: string, label: string}[]} */
export function boxes(html) {
  const t = html.replace(/<!--[^]*?-->/g, ''), out = [];
  for (const m of t.matchAll(/<(input|textarea|select)\b((?:"[^"]*"|[^">])*)>(?:([^]*?)<\/\1>)?/g)) {
    const own = m[1] === 'input' ? `<input${m[2]}>` : m[0];
    const before = t.slice(0, m.index), at = before.lastIndexOf('<label'), inside = at > before.lastIndexOf('</label>') && !/<(input|select|textarea)\b/.test(before.slice(at)); // a label names the first box in it alone
    const label = inside ? t.slice(at, t.indexOf('</label>', m.index)).replace(own, '').replace(/<(input|select|textarea)\b[^]*$/, '').replace(/<[^>]*>/g, '').trim() : '';
    out.push({ tag: m[1], whole: own, label, is: Object.fromEntries([...m[2].matchAll(/([^\s=]+)(?:="([^"]*)")?/g)].map(([, k, v]) => [k, v ?? true])) });
  }
  return out;
}

