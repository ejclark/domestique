/**
 * Reading the app's code for a thing that is made by hand instead of taken from the kit: what the judges in test/lessons/kit/ share. Each says what it looks for, what a
 * screen takes instead, and which places may stay; test/lessons.test.ts goes over the app with them.
 */
/** One place. always: no reason excuses it. */
export type Found = { line: number, what: string, always?: boolean };

export const isScript = (file: string): boolean => /\.m?[jt]s$/.test(file);
const seen = new Map<string, string>();
/** What is only said about the code: in a page, in a sheet, in a script. There a line's own text goes first: 'image/*' and 'a // b' open no comment, and what follows them is code. */
const REMARK = { html: /<!--[^]*?-->/g, css: /\/\*[^]*?\*\//g, script: /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|(?<!\w)\/\*[^]*?\*\/|(?<=^|[\s;,{}])\/\/.*$/gm };
/** Without its remarks, every line and place kept. */
export function bare(code: string, file: string): string {
  const as = file.endsWith('.html') ? 'html' : file.endsWith('.css') ? 'css' : 'script', key = as + code;
  if (!seen.has(key)) seen.set(key, code.replace(REMARK[as], (m) => (/^['"]/.test(m) ? m : m.replace(/[^\n]/g, ' '))));
  return seen.get(key)!;
}
export const lineAt = (t: string, i: number): number => t.slice(0, i).split('\n').length;
/** A place in the code, with the words round it: from the tag it stands in, or the start of its line. */
export function place(t: string, i: number, what: string): Found {
  const from = Math.max(t.lastIndexOf('<', i), t.lastIndexOf('\n', i) + 1, i - 160);
  return { line: lineAt(t, i), what: `${what}: ${t.slice(from, i + 160).split('\n')[0].trim()}` };
}
export const places = (t: string, signs: [string, RegExp][]): Found[] => signs.flatMap(([what, sign]) => [...t.matchAll(sign)].map((m) => place(t, m.index, what)));
/** Each line with one of these in it, once. */
export const lines = (t: string, signs: RegExp[]): Found[] => t.split('\n').flatMap((l, i) => (signs.some((re) => re.test(l)) ? [{ line: i + 1, what: l.trim() }] : []));

const KIND = { number: 'number', range: 'number', checkbox: 'switch', radio: 'pick', file: 'file', hidden: 'hidden' };
/** Which part a tag would be. */
export const partOf = (tag: string, type = 'text'): string => (tag === 'textarea' ? 'type' : tag === 'select' ? 'pick' : tag === 'input' ? KIND[type] ?? 'type' : '');

/** The boxes that a script makes by hand and that would be this part: in text, by a call of any name, by a property, by an attribute. */
export function boxesMade(code: string, file: string, want: string): Found[] {
  const t = bare(code, file), out: Found[] = [];
  const put = (part: string, m: RegExpMatchArray) => { if (part === want) out.push(place(t, m.index!, 'made by hand')); };
  for (const m of t.matchAll(/<(input|textarea|select)\b((?:\$\{[^}]*\}|[^>])*)>/g)) put(partOf(m[1], /\btype=\\?["']?(\w+)/.exec(m[2])?.[1]), m);
  for (const m of t.matchAll(/(?<![.\w$])(?:[\w$]+\.)?(?!closest|matches|querySelector|getElementsByTagName|querySelectorAll)[\w$]+\(\s*(['"`])(input|textarea|select)\1([^]{0,80})/g)) if (!/addEventListener|dispatchEvent|removeEventListener|new Event|Event\(|\$\(/.test(m[0].slice(0, 30))) put(partOf(m[2], /\btype['"]?\s*[:=,]\s*['"`](\w+)/.exec(m[3])?.[1]), m);
  for (const m of t.matchAll(/\bcontenteditable|\.contentEditable\b/gi)) put('type', m);
  for (const m of t.matchAll(/(?<!\[)(?:\brole['"]?\s*[=:,]\s*|\brole=\\?)["'`](switch|checkbox|radio|radiogroup|tab|tablist|listbox|option|menuitemradio|menuitemcheckbox|spinbutton|slider|textbox|searchbox|combobox)["'`]/g)) put(/switch|checkbox/.test(m[1]) ? 'switch' : /spin|slider/.test(m[1]) ? 'number' : /box$/.test(m[1]) && m[1] !== 'listbox' ? 'type' : 'pick', m);
  for (const m of t.matchAll(/\baria-(checked|selected)\b|\baria(Checked|Selected)\b/g)) put('pick', m);
  for (const m of t.matchAll(/\baria-pressed\b(?!["'\]=]*["']?\]|="(?:true|false)"\])|\bariaPressed\b/g)) put('pick', m);
  return out;
}

export type Box = { tag: string, is: Record<string, any>, whole: string, label: string, line: number };
/** Each box in a page, with the words of the label round it. */
export function boxes(html: string): Box[] {
  const t = bare(html, '.html'), out: Box[] = [];
  for (const m of t.matchAll(/<(input|textarea|select)\b((?:"[^"]*"|[^">])*)>(?:([^]*?)<\/\1>)?/g)) {
    const own = m[1] === 'input' ? `<input${m[2]}>` : m[0];
    const before = t.slice(0, m.index), at = before.lastIndexOf('<label'), inside = at > before.lastIndexOf('</label>') && !/<(input|select|textarea)\b/.test(before.slice(at)); // a label names the first box in it alone
    const label = inside ? t.slice(at, t.indexOf('</label>', m.index)).replace(own, '').replace(/<(input|select|textarea)\b[^]*$/, '').replace(/<[^>]*>/g, '').trim() : '';
    out.push({ tag: m[1], whole: own, label, line: lineAt(t, m.index), is: Object.fromEntries([...m[2].matchAll(/([^\s=]+)(?:="([^"]*)")?/g)].map(([, k, v]) => [k, v ?? true])) });
  }
  return out;
}
/** Is the box, letter for letter, what the kit writes from its own values? @param write the kit's own hand; it refuses by throwing */
export function held(b: Box, write: () => string): Found[] {
  let says: string;
  try { const right = write(); if (right === b.whole) return []; says = `write it as ${right}`; } catch (e) { says = (e as Error).message; }
  return [{ line: b.line, what: `${b.whole}\n  ${says}` }];
}

/** A judge: what it finds, work it must stop and work it must let pass (a piece of code, or a file's name and what is in it). */
export type Judge = {
  look: (code: string, file: string, app: Map<string, string>) => Found[], caught: (string | [string, string])[], fine: (string | [string, string])[],
  /** What to take instead; its own home; and work that no known place excuses, in the file that has one. */
  how?: string, not?: RegExp, never?: [string, string][],
  /** Places that may stay: the file, a piece of the text or how many there are, and why. */
  known?: [string, string | number, string][],
};
/** What is wrong with a file, less what may stay. A place that is known and no longer there is said too. */
export function wrongIn({ look, not, known = [] }: Judge, file: string, code: string, app = new Map<string, string>()): Found[] {
  if (not?.test(file)) return [];
  let left = look(code, file, app);
  const of = known.filter(([f]) => f === file), gone: Found[] = [];
  for (const [, piece] of of) if (typeof piece === 'string') {
    const rest = left.filter((x) => x.always || !x.what.includes(piece));
    if (rest.length === left.length) gone.push({ line: 0, what: `nothing here needs to be known as ${piece} any more: take its line out` });
    left = rest;
  }
  const many = of.find(([, n]) => typeof n === 'number')?.[1] as number | undefined, plain = left.filter((x) => !x.always);
  if (many === undefined) return [...left, ...gone];
  if (plain.length < many) gone.push({ line: 0, what: `${many} known, ${plain.length} left: put its number right` });
  return [...left.filter((x) => x.always || plain.length > many), ...gone];
}
