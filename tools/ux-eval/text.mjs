/**
 * Turn what the page draws (HTML strings, SVG strings) into the plain text a
 * rider would read on it, for blind-rider prompts. No DOM: a small tag
 * stripper that keeps reading order. Colour and position are lost, so each
 * SVG <title> (the page's own words for a mark) is kept in brackets, and SVG
 * text is read top to bottom, left to right, one line per row.
 */

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', ndash: '–', mdash: '—', times: '×', minus: '−', hellip: '…', rarr: '→', larr: '←', uarr: '↑', darr: '↓', deg: '°' };

/** Decode the HTML entities the app writes. @param {string} s */
export function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
    return ENT[e.toLowerCase()] ?? m;
  });
}

/**
 * SVG to lines of text: every <text> (with its <title> in brackets), grouped
 * into rows by y (within 6 units) and read left to right.
 * @param {string} svg
 * @returns {string}
 */
export function svgToText(svg) {
  const items = [];
  const re = /<text\b([^>]*)>([\s\S]*?)<\/text>/g;
  let m;
  while ((m = re.exec(svg))) {
    const attr = m[1];
    const x = Number(/\bx="([-\d.]+)"/.exec(attr)?.[1] ?? 0);
    const y = Number(/\by="([-\d.]+)"/.exec(attr)?.[1] ?? 0);
    const title = /<title>([\s\S]*?)<\/title>/.exec(m[2])?.[1];
    const body = decode(m[2].replace(/<title>[\s\S]*?<\/title>/g, '').replace(/<[^>]+>/g, '')).trim();
    if (!body) continue;
    items.push({ x, y, s: title && !body.includes(title) ? `${body} [${decode(title)}]` : body });
  }
  items.sort((a, b) => a.y - b.y || a.x - b.x);
  const rows = [];
  for (const it of items) {
    const row = rows[rows.length - 1];
    if (row && Math.abs(row.y - it.y) <= 6) row.parts.push(it);
    else rows.push({ y: it.y, parts: [it] });
  }
  return rows.map((r) => r.parts.sort((a, b) => a.x - b.x).map((p) => p.s).join('   ')).join('\n');
}

/**
 * Split markup into what the page shows and what its closed folds hold, so a
 * rider's prompt reads as the page does (P-343): each closed <details> keeps
 * only its label in place, and its body comes back apart, for the prompt to
 * list last as "not showing until tapped". An open one stays where it is.
 * @param {string} html
 * @returns {{shown: string, folds: {label: string, text: string}[]}} text: the fold's body as htmlToText reads it
 */
export function splitFolds(html) {
  const folds = [];
  const shown = html.replace(/<details\b([^>]*)>\s*<summary\b[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi, (m, attrs, label, body) => {
    if (/\bopen\b/.test(attrs)) return m;
    const text = htmlToText(body);
    if (text) folds.push({ label: htmlToText(label), text });
    return `<details><summary>${label}</summary></details>`;
  });
  return { shown, folds };
}

/** The folds' bodies as the prompt's last lines, '' with none. @param {{label: string, text: string}[]} folds */
export const foldsText = (folds) => (folds.length ? `\n\n[Not on the screen until tapped open]\n${folds.map((f) => `\u25B8 ${f.label}\n${f.text}`).join('\n')}` : '');

/**
 * HTML to plain text: block tags break lines, inline SVG is read with
 * svgToText, inputs show their label value, hidden elements drop out.
 * @param {string} html
 * @returns {string}
 */
export function htmlToText(html) {
  let s = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<(\w+)\b[^>]*\shidden(?:="[^"]*")?[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, (svg) => `\n${svgToText(svg)}\n`)
    .replace(/<input\b([^>]*)>/gi, (t, a) => {
      if (/type="(checkbox|radio)"/.test(a)) return /\bchecked\b/.test(a) ? '[x] ' : '[ ] ';
      const v = /\bvalue="([^"]*)"/.exec(a)?.[1];
      const ph = /\bplaceholder="([^"]*)"/.exec(a)?.[1];
      return ` [${v ?? (ph ? `empty: ${ph}` : 'empty')}] `;
    })
    .replace(/<select\b[^>]*>([\s\S]*?)<\/select>/gi, (t, opts) => ` [${[...opts.matchAll(/<option[^>]*>([^<]*)<\/option>/g)].map((o) => o[1]).join(' | ')}] `)
    .replace(/<summary\b[^>]*>([\s\S]*?)<\/summary>/gi, '\n▸ $1 (tap to open)\n')
    .replace(/<button\b[^>]*>([\s\S]*?)<\/button>/gi, ' [button: $1] ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(p|div|section|header|footer|li|ol|ul|h\d|tr|table|label|details|nav|figure|dl|dt|dd)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  s = decode(s);
  return s.split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim()).filter(Boolean).join('\n');
}
