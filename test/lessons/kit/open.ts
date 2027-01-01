/** What opens and shuts comes from the kit (ADR 0146): a sheet with no Escape, and a camera left on behind a box that was gone. */
import { bare, isScript, lineAt, place, places, type Found } from '../../kit/code.ts';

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

/** Buttons in the ride page that say whether something is open, and the script whose panel() keeps that true. */
const KEPT: [string, string][] = [['lab-open', 'src/lab-list.ts'], ['effort-tap', 'src/effort-pop.ts'], ['wk-more', 'src/start-steps.ts'], ['voice-check', 'src/voice-check.ts']];
/** A page's own: a button that says whether something is open, and a dialog, belong to a script that hands them to the part. */
function inPage(t: string, file: string, app: Map<string, string>): Found[] {
  const scripts = [...app].filter(([f]) => isScript(f)).map(([, s]) => s), out: Found[] = [];
  let rest = t; // less what a panel keeps true, and that starts shut
  for (const [id, script] of file === 'ride.html' ? KEPT : []) {
    const tag = new RegExp(`<button id="${id}"(?:"[^"]*"|[^">])*>`).exec(t)?.[0];
    if (tag?.includes('aria-expanded="false"') && /\bpanel\(/.test(app.get(script) ?? '')) rest = rest.replace(tag, tag.replace('aria-expanded', 'kept-expanded'));
    else out.push({ line: 0, what: `${id} says whether something is open: it starts shut, and panel() in ${script} keeps it true` });
  }
  for (const [tag, is] of t.matchAll(/<dialog\b([^>]*)>/g)) {
    const id = /\bid="([^"]+)"/.exec(is)?.[1];
    if (/\sopen\b/.test(is) || !id || !scripts.some((s) => s.includes(`box($('${id}')`) || s.includes(`sheet: $('${id}')`))) out.push({ line: lineAt(t, t.indexOf(tag)), what: `nothing hands it to box(), or it is open from the start: ${tag}` });
  }
  return [...places(rest, SAYS), ...out];
}
export function look(code: string, file: string, app: Map<string, string>): Found[] {
  const t = bare(code, file);
  if (file.endsWith('.css')) return [...t.matchAll(/\{[^{}]*position:\s*fixed[^{}]*\}/g)].flatMap((m) => { const of = t.slice(t.lastIndexOf('}', m.index) + 1, m.index); return whole(m[0]) && !/::?backdrop/.test(of) ? [{ line: place(t, m.index, '').line, what: `lies over the whole page: ${of.trim()} ${m[0].replace(/\s+/g, ' ')}` }] : []; });
  if (file.endsWith('.html')) return [...places(t, BY_HAND), ...inPage(t, file, app)];
  return [...places(t, [...BY_HAND, ...SAYS]),
    ...(takes(t, 'panel') ? [] : places(t, [['keeps a mark of its own of what is open', /dataset\.\w+\s*=[^=;][^;]*(?<!==\s*)['"`]open['"`]/g]])),
    ...(takes(t, 'box') ? [] : places(t, [['has a dialog that box() doesn\'t open', /(['"`])dialog\1|<dialog\b/g]]))];
}

export const known = [
  ['front.css', '.ap-scene {', 'a picture behind the front page, nothing to open'],
  ['night.css', 'z-index: -1', 'the night sky behind everything, nothing to open'],
  ['from.css', '.fr-over', 'the look of a dialog that box() opens (src/apps/from.ts)'],
];

export const caught = [
  "const d = document.createElement('dialog'); d.setAttribute('class', 'menu'); d.open = true;", '`<dialog id="m" data-role="menu" open>Menu</dialog>`', ['src/over.css', '.over { position: fixed; inset: 0; }'],
  ['new.html', "<script>$('lab').setAttribute('aria-expanded', 'true');</script>"], ['new.html', '<button id="zz" aria-expanded><b>More</b></button>'], ['new.html', '<button id="click" aria-expanded="false"><b>More</b></button>'],
  "$('x').showModal();", "dialog.setAttribute('open', '');", 'dialog.show();', "const d = document.createElement('dialog');", 'const d = el("dialog", {});', '`<dialog id="x">`',
  "if (e.key === 'Escape') shut();", "if (e.key === 'Esc') shut();", 'if (e.keyCode === 27) shut();', "btn.setAttribute('aria-expanded', String(open));", 'btn.ariaExpanded = open;', '`<button aria-expanded="${open}">`',
  '`<section role="dialog">`', "s.setAttribute('role', 'dialog');", "el('div', { role: 'alertdialog' })", "$('main').inert = true;",
  'box.hidden = !box.hidden;', "$('box').hidden = !$('box').hidden;", "box.toggleAttribute('hidden');", "box.classList.toggle('is-open');", "document.body.dataset.menu = on ? 'open' : 'shut';",
  ...['<div role="dialog">', '<div aria-modal="true">', '<button id="x" aria-expanded="false">More</button>', '<button id="wk-more" aria-expanded="true">More</button>', '<dialog id="x"></dialog>'].map((t) => ['new.html', t]),
  ...['.over { position: fixed; inset: 0; }', '.over { z-index: 9; inset: 0;\n position: fixed }', '.over { position: fixed; top: 0; left: 0; right: 0; bottom: 0; }', '.over { position: fixed; height: 100dvh; }'].map((t) => ['new.css', t]),
];
export const fine = [
  "import { panel } from './kit/open/open.ts';\npanel(btn, list, { show(open) { document.body.dataset.menu = open ? 'open' : 'shut'; } });", "import { box } from './kit/open/open.ts';\nconst d = document.createElement('dialog'); const b = box(d); b.open();", '`<details><summary>More</summary>x</details>`', 'd.open = !d.open;', 'box.hidden = !rows.length;', "// Escape: 'Escape'", "row.dataset.state === 'open'", "store.open = 'open';",
  ['new.html', '<!-- <button aria-expanded="false"> --><details><summary>More</summary>x</details>'],
  ...['.bar { position: fixed; inset: auto 0 0; }', '.x::backdrop { position: fixed; inset: 0; }', '.note { position: fixed; top: 8px; }', '.a { position: absolute; inset: 0; }'].map((t) => ['new.css', t]),
];
