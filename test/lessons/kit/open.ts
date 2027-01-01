/** What opens and shuts comes from the kit (ADR 0146): a sheet with no Escape, and a camera left on behind a box that was gone. */
import { bare, place, places, type Found } from '../../kit/code.ts';

export const how = `src/kit/open/open.ts: a fold is the browser's <details>; over the page is box() on a <dialog>; shown by a button, among the rest, is panel(); a screen drawn anew is redraw(). Its head says which to take.`;
/** The kit's own, and lifting, which hasn't moved over yet: its page, its scripts and its sheets. Take its part out with the move. */
export const not = /^(src\/kit\/|strength\.html|src\/strength\/|src\/lifter3d\/|(strength|lift|limits|how-pics|reps|body|week|progress|second-screen)[\w-]*\.css)/;
const BY_HAND: [string, RegExp][] = [
  ['opens a dialog itself', /\.showModal\b|\.setAttribute\(\s*['"`]open\b|\bdialog\w*\.show\(/g],
  ['hears Escape itself', /['"`]Esc(?:ape)?['"`]|keyCode\s*={2,3}\s*27\b/g],
  ['makes a box of something that is none', /role\s*(?:=|:|['"`]\s*,)\s*\\?['"`]?(?:alert)?dialog|aria-modal|ariaModal|\.inert\b|['"`]inert['"`]/g],
  ['shows what was hidden and the other way round, by itself', /\.hidden\s*=\s*!\s*[\w.$()'"]+\.hidden\b|toggleAttribute\(\s*['"`]hidden|classList\.toggle\(\s*['"`](?:is-)?(?:open|shown|show|visible|expanded)['"`]/g],
];
const SAYS: [string, RegExp][] = [['says by itself whether something is open', /aria-expanded|ariaExpanded/g]];
const takes = (t: string, part: string) => new RegExp(`import \\{[^}]*\\b${part}\\b[^}]*\\} from '[^']*kit/open/open\\.ts'`).test(t);
const whole = (rule: string) => /inset:\s*0(?![\d.])(?!\s+auto|\s*auto)|(?=[^]*\btop:\s*0)(?=[^]*\bbottom:\s*0)(?=[^]*\bleft:\s*0)|100d?vh/.test(rule);

/** A page's own: a button that says whether something is open, and a dialog, belong to a script that hands them to the part. */
function inPage(t: string, app: Map<string, string>): Found[] {
  const scripts = [...app].filter(([f]) => f.endsWith('.ts')).map(([, s]) => s), idOf = (tag: string) => /\bid="([^"]+)"/.exec(tag)?.[1] ?? '';
  const kept = (id: string) => id && scripts.some((s) => s.includes(`'${id}'`) && /\bpanel\(/.test(s)), boxed = (id: string) => id && scripts.some((s) => s.includes(`box($('${id}')`) || s.includes(`sheet: $('${id}')`));
  return [...[...t.matchAll(/<\w+\b(?:"[^"]*"|[^">])*\baria-expanded=(?:"[^"]*"|[^">])*>/g)].filter((m) => !kept(idOf(m[0])) || !m[0].includes('aria-expanded="false"')).map((m) => place(t, m.index + 1, 'says by itself whether something is open')),
    ...[...t.matchAll(/<dialog\b([^>]*)>/g)].filter((m) => !boxed(idOf(m[1])) || /\sopen\b/.test(m[1])).map((m) => place(t, m.index + 1, 'nothing hands it to box(), or it is open from the start'))];
}
export function look(code: string, file: string, app: Map<string, string>): Found[] {
  const t = bare(code);
  if (file.endsWith('.css')) return [...t.matchAll(/\{[^{}]*position:\s*fixed[^{}]*\}/g)].flatMap((m) => { const of = t.slice(t.lastIndexOf('}', m.index) + 1, m.index); return whole(m[0]) && !/::?backdrop/.test(of) ? [{ line: place(t, m.index, '').line, what: `lies over the whole page: ${of.trim()} ${m[0].replace(/\s+/g, ' ')}` }] : []; });
  if (file.endsWith('.html')) return [...places(t, BY_HAND), ...inPage(t, app)];
  return [...places(t, [...BY_HAND, ...SAYS]),
    ...(takes(t, 'panel') ? [] : places(t, [['keeps a mark of its own of what is open', /dataset\.\w+\s*=[^=;][^;]*(?<!==\s*)['"`]open['"`]/g]])),
    ...(takes(t, 'box') ? [] : places(t, [['has a dialog that box() doesn\'t open', /(['"`])dialog\1|<dialog\b/g]]).filter((x) => !/role|setAttribute/.test(x.what)))];
}

export const known = [
  ['ride.html', 'id="effort-tap"', 'src/app.ts hands it to panel() in src/effort-pop.ts'],
  ['front.css', '.ap-scene {', 'a picture behind the front page, nothing to open'],
  ['night.css', 'z-index: -1', 'the night sky behind everything, nothing to open'],
  ['from.css', '.fr-over', 'the look of a dialog that box() opens (src/apps/from.ts)'],
];

export const caught = [
  "$('x').showModal();", "dialog.setAttribute('open', '');", 'dialog.show();', "const d = document.createElement('dialog');", 'const d = el("dialog", {});', '`<dialog id="x">`',
  "if (e.key === 'Escape') shut();", "if (e.key === 'Esc') shut();", 'if (e.keyCode === 27) shut();', "btn.setAttribute('aria-expanded', String(open));", 'btn.ariaExpanded = open;', '`<button aria-expanded="${open}">`',
  '`<section role="dialog">`', "s.setAttribute('role', 'dialog');", "el('div', { role: 'alertdialog' })", "$('main').inert = true;",
  'box.hidden = !box.hidden;', "$('box').hidden = !$('box').hidden;", "box.toggleAttribute('hidden');", "box.classList.toggle('is-open');", "document.body.dataset.menu = on ? 'open' : 'shut';",
  ...['<div role="dialog">', '<div aria-modal="true">', '<button id="x" aria-expanded="false">More</button>', '<button id="wk-more" aria-expanded="true">More</button>', '<dialog id="x"></dialog>'].map((t) => ['new.html', t]),
  ...['.over { position: fixed; inset: 0; }', '.over { z-index: 9; inset: 0;\n position: fixed }', '.over { position: fixed; top: 0; left: 0; right: 0; bottom: 0; }', '.over { position: fixed; height: 100dvh; }'].map((t) => ['new.css', t]),
];
export const fine = [
  "import { panel } from './kit/open/open.ts';\npanel(btn, list, { show(open) { document.body.dataset.menu = open ? 'open' : 'shut'; } });", "import { box } from './kit/open/open.ts';\nconst d = document.createElement('dialog'); const b = box(d); b.open();", '`<details><summary>More</summary>x</details>`', 'd.open = !d.open;', 'box.hidden = !rows.length;', "// Escape: 'Escape'", "row.dataset.state === 'open'", "store.open = 'open';",
  ['new.html', '<button id="wk-more" aria-expanded="false">More</button>'],
  ...['.bar { position: fixed; inset: auto 0 0; }', '.x::backdrop { position: fixed; inset: 0; }', '.note { position: fixed; top: 8px; }', '.a { position: absolute; inset: 0; }'].map((t) => ['new.css', t]),
];
