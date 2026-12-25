/** A walk's rows as one page of plain lines, for a reader who lives it in order. */
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

/** What lies below the screen in a few words: nobody has read it yet. */
const brief = (l) => (l.endsWith(' (below the screen)') && l.length > 110 ? `${l.slice(0, 80)}… (below the screen)` : l);

/** @param {object[]} rows @param {{width: number, height: number}} [size] */
export function toText(rows, size) {
  const out = size ? [`(The window is ${size.width} by ${size.height}.)`] : [];
  for (const r of rows) {
    if (r.who === 'SCREEN') {
      if (r.shows.length) out.push(`${clock(r.s)}  ON SCREEN NOW${r.left ? ' (new)' : ''}: ${r.shows.map(brief).join(' | ')}`);
      const short = r.gone.length > 8 ? [] : r.gone.filter((g) => g.sec < 8 && !/the screen\)$/.test(g.line)); // eight at once is a new page, not a line that fled
      if (short.length) out.push(`${clock(r.s)}  GONE AGAIN: ${short.map((g) => `"${g.line}" after ${g.sec} s`).join(', ')}`);
      else if (r.gone.length && r.gone.length < 9 && !r.shows.length) out.push(`${clock(r.s)}  GONE: ${r.gone.map((g) => g.line).join(' | ')}`);
    } else if (r.who === 'CONTROL') continue; // the planted one: critic.mjs hands it out
    else if (r.who === 'PICTURE') out.push(`${clock(r.s)}  PICTURE ${r.what}${r.why ? `: ${r.why}` : ''}`);
    else out.push(`${clock(r.s)}  ${r.who}${r.now ? ` (${r.now})` : ''}: ${r.what}`);
  }
  return `${out.join('\n')}\n`;
}

/** Each picture's parts by the room they take, for a reader who weighs it. */
export const sizesText = (rows) => `${rows.filter((r) => r.who === 'PICTURE' && r.sizes).map((r) => `${r.what} (${r.why}): ${r.sizes.empty}% of the window is empty.\n${r.sizes.parts.map((p) => `  ${String(p.share).padStart(4)}%  ${p.what}${p.letters ? `, letters ${p.letters} px` : ''}${p.cut ? ', CUT OFF at the side' : ''}`).join('\n')}`).join('\n\n')}\n`;
