/** A plain button comes from the kit (ADR 0145): written by hand, it could say one thing and do another. A page holds, letter for letter, what action() writes. */
import { action, type Press } from '../../../src/kit/press/button.ts';
import { bare as said, isScript, lineAt, places, type Found } from '../../kit/code.ts';

export const how = `src/kit/press/button.ts: action() writes text (a page's HTML holds what it writes), actionNode() makes an element. Held for a time: src/kit/hold.`;
export const not = /^src\/kit\/press\//;

/** From an opening bracket to the one that closes it, over strings and the ${…} in them. A lone apostrophe, in a comment, ends with its line. */
function through(t: string, at: number) {
  let deep = 0;
  for (let i = at; i < t.length; i += 1) {
    const c = t[i];
    if (c === "'" || c === '"') { for (i += 1; i < t.length && t[i] !== c && t[i] !== '\n'; i += 1) if (t[i] === '\\') i += 1; } else if (c === '`') { for (i += 1; i < t.length && t[i] !== '`'; i += 1) if (t[i] === '\\') i += 1; else if (t[i] === '$' && t[i + 1] === '{') i = through(t, i + 1); } else if ('({['.includes(c)) deep += 1; else if (')}]'.includes(c) && (deep -= 1) === 0) return i;
  }
  return t.length;
}

/** The plain buttons that a script writes by hand as HTML text: a tag that says nothing of staying pressed, round nothing but words. */
function written(t: string): Found[] {
  const out: Found[] = [];
  for (const m of t.matchAll(/<button(?![\w-])/g)) {
    let bare = '';
    for (let i = m.index; i < t.length && !bare.endsWith('</button>'); i += 1) if (t[i] === '$' && t[i + 1] === '{') { const to = through(t, i + 1); bare += `{${/\b(icon|svg|picture\w*)\(|<\w/i.test(t.slice(i, to)) ? '<i' : ''}}`; i = to; } else bare += t[i];
    const [, tag, words] = /^<button((?:"[^"]*"|[^">])*)>([^]*)<\/button>$/.exec(bare) ?? [];
    if (tag === undefined || /aria-(pressed|current|haspopup)|role=/.test(tag) || !words.trim() || /<\w/.test(words) || /<i\}/.test(tag)) continue;
    out.push({ line: lineAt(t, m.index), what: `a plain button, as text: ${bare}`, always: true });
  }
  return out;
}


/** What to write, once somebody says what the press does. */
function asked(words: string, is: Press): string {
  try { return `. Then it is ${action(words, { ...is, does: 'run' }).replace('"run"', '"…"')}`; } catch (e) { return `. Then ${(e as Error).message}`; }
}
/** In a page: each plain one is what action() writes from its own values. */
function inPage(t: string): Found[] {
  const out: Found[] = [];
  for (const m of t.matchAll(/<button(?![\w-])((?:"[^"]*"|[^">])*)>([^]*?)<\/button>/g)) {
    const [whole, tag, words] = m, has: Record<string, string | true> = Object.fromEntries([...tag.matchAll(/([^\s=]+)(?:="([^"]*)")?/g)].map(([, k, v]) => [k, v ?? true]));
    if (has['data-part'] !== 'atom.action' && (!words.trim() || /<\w/.test(words) || has['aria-pressed'] || has['aria-current'] || has.role)) continue;
    const { 'data-part': _, 'data-does': does, ...rest } = has, is = { does } as Press, tell = (says: string) => out.push({ line: lineAt(t, m.index), what: `${whole}\n  ${says}`, always: has['data-part'] === 'atom.action' });
    for (const [k, v] of Object.entries(rest)) if (k === 'aria-expanded') is.open = v === 'true'; else if (k === 'aria-label') { const name = String(v); if (name.startsWith(words)) is.about = name.slice(words.length); else is.named = name; } else is[k] = v;
    try { const right = action(words, is); if (right !== whole) tell(`write it as ${right}`); } catch (e) { tell(`${(e as Error).message}${does ? '' : asked(words, is)}`); }
  }
  return out;
}
/** Made by code: 'button' as the first word handed to any function of a file's own, whatever it is called, not to a question such as closest('button'). Not seen: a tag name that is held in a value. */
const MADE: [string, RegExp][] = [['makes a button', /(?:\bcreateElement|(?<![.\w$])[\w$]+)\(\s*(['"`])button\1/g]];
export function look(code: string, file: string): Found[] {
  return file.endsWith('.html') ? inPage(said(code, file)) : isScript(file) ? [...written(code), ...places(said(code, file), MADE)] : [];
}

/** What stays pressed, picks one of several or holds a picture: what the kit doesn't have yet. */
export const known = [
  ['src/strength/start-ui.ts', 1, 'a workout to take in: a picture, with its name and its minutes on it'],
  ['src/how-said-page.ts', 1, 'a word he marks as not true: stays pressed'],
  ['src/strength/front.ts', 1, 'a lift of the day, small: a picture, picked'],
  ['src/strength/body-ui.ts', 2, 'a lift with its picture, and a part of the body with its bar'],
  ['src/strength/finish/page.ts', 1, 'how hard it was, one to ten: a bar that stays pressed'],
  ['src/strength/lift-tile.ts', 1, 'a tile\'s own: a sign with a word under it, or its picture'],
  ['src/strength/live-ui.ts', 1, 'a weight to choose: its name, a bar and a time'],
  ['src/strength/look-round.ts', 1, 'a side to see him from: stays pressed'],
  ['src/strength/peek-ui.ts', 1, 'the lifter himself, small: a picture'],
  ['src/strength/position-ui.ts', 1, 'a step of the way in: the one he is on is marked'],
  ['src/strength/technique-ui.ts', 1, 'a picture of the lift with its name'],
  ['src/strength/tips.ts', 1, 'an arrow: a picture and no words'],
  ...['shoulders', 'arms', 'core', 'chest', 'back', 'legs'].map((a) => ['strength.html', `<button id="body-${a}" type="button">`, 'picks one of six: body-ui.ts marks it']),
  ['ride.html', '<button id="plan-level" ', 'shows a value, and its name can\'t hold it'],
  ...['start" class="start', ...['effort-down', 'effort-up', 'sheet-down', 'sheet-up'].map((id) => `${id}" class="effort-btn`), 'adj-narrow', 'adj-widen'].map((id) => ['ride.html', `<button id="${id}">`, 'held: src/kit/hold draws it']),
];

/** A lie on the kit's own, under a name that is known; one that only has such a name in it; and one as text in place of one made. */
export const never = [
  ...['<button id="start" class="start is-on" data-part="atom.action" data-does="run">Start</button>', '<button class="adj-narrow-too">Narrower</button>', '<button data-id="start">Go now</button>'].map((t) => ['ride.html', t]),
  ['src/strength/front.ts', '`<button type="button">Go</button>`'],
];

export const caught = [
  "pick.accept = 'image/*';\nconst b = document.createElement('button');\n/** the next */", "label = 'a // b'; const b = document.createElement('button');", ['src/new.mts', "document.createElement('button')"], ['src/new.js', "document.createElement('button')"],
  ['new.html', '<input type="file" accept="image/*"><button>Plain</button><style>/* x */</style>'],
  '`<p>a</p><button type="button" class="${on ? "a" : "b"}"${x > 1 ? \' disabled\' : \'\'}>Go ${n}</button>`',
  '`<button>${x // it\'s\n}Go</button>`',
  "document.createElement('button')", 'doc.createElement("button")', "el('button', { textContent: 'Go' })", "const b = make('button', { type: 'button', textContent: 'Copy report' });", 'h(\n  `button`, {})', "box.append(tag('button'))",
  ...['<button>Copy version</button>', '<button id="x" class="fit-use" type="button">Copy version</button>', '<button\n id="x">Copy</button>', '<button data-part="atom.action">Copy</button>', '<button data-part="atom.action" data-does="copy">Copy</button>', '<button data-does="send" data-part="atom.action">Copy</button>', '<button aria-label="Delete all" data-part="atom.action" data-does="send">Copy</button>', '<button class="is-on" data-part="atom.action" data-does="run">Louder</button>', '<button data-part="atom.action" data-does="open"><svg></svg></button>'].map((t) => ['new.html', t]),
];
export const fine = [
  '`<button type="button" aria-pressed="${on}">Go</button><button>${icon(\'a\')}Go</button><button><b>a</b></button><button-row>x</button-row><button aria-label="x"></button>`',
  // a script it can't follow doesn't hold it up
  '`<button>${x /* it\'s */}Go</button>`', '`<button>${', '`<button',
  "el('div')", "e.target.closest('button')", "root.querySelectorAll('button')", "act.matches('button')",
  ...['<button aria-pressed="false">Pause</button>', '<button><b>A</b> card</button>', '<button id="lab-open"></button>', '<!-- <button>Old</button> -->', action('Copy', { does: 'send', id: 'x', hidden: true })].map((t) => ['new.html', t]),
];
