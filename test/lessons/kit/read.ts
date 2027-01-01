/** A live number, and where it is against its target, comes from the kit (ADR 0148): the strap came off and one view said 0 while another showed a dash. */
import { LOST, SILENT } from '../../../src/kit/read/reading.ts';
import { bare, isScript, lines } from '../../kit/code.ts';

export const how = `src/kit/read/reading.ts: whole() and shown() for the number, NONE where there is none, sits() for where it is against its target, LOST and SILENT for a sensor that is gone.`;
export const not = /^src\/(lifter3d|kit\/read|strength)\//;
const words = [...new Set([...Object.values(LOST), ...Object.values(SILENT)])].join('|');
const BY_HAND = [
  /(['"`])(--|–|—)\1/, /\?\? ?['"`]-/, // no reading, written by hand
  /(?<!=)[<>]=?\s*[\w.]*[bB]and(\[\s*[01]\s*\]|\.(lo|hi)\b|\.at\()/, /[bB]and(\[\s*[01]\s*\]|\.(lo|hi))\s*[<>]=?\s*(live|v|w|hr|watts|value)\b/, // judged by hand, either way round
  /\b(live|last|snap)\??\.(watts|hr|rpm)\s*(\?\?|\|\|)\s*0/, /Number\((live|last)\.(watts|hr|rpm)\)|[^\w.]\+(live|last)\.(watts|hr|rpm)\b/, // a missing one turned into nought
  new RegExp(`['"\`>](${words})\\b`), // a lost sensor, named by hand
];
export const look = (code: string, file: string) => (isScript(file) ? lines(bare(code, file), BY_HAND) : []);

export const known = [
  ['src/parts.ts', 'return v < band[0] ?', 'Today\'s gauges: hours of sleep and the like, with their decimals'], ['src/part-atoms.ts', "'–'", 'the same gauges\' own dash'], ['src/two-mics.ts', "'–'", 'a table of seconds on a test page'], ['pulse.ts', "set('cadence'", 'how often we release, in the cockpit'],
];

export const caught = [
  "const h = `<div style=\"background:url(//a.b/c.png)\">${v ?? '--'}</div>`;", "const a = '<!--', c = v ?? '--', z = '-->';", ['src/new.mts', "v ?? '--'"], ['src/new.js', "v ?? '--'"],
  "el.textContent = v ?? '--';", 'el.textContent = v ?? "--";', 'el.textContent = `${v ?? `--`}`;', "const DASH = '--';", "return '—';", "x = v ?? '-';", 'if (v < band[0]) push();', "const at = v > band.hi ? 'over' : 'on';", 'const ok = live.watts >= aimBand[0];', 'if (band[0] > live.watts) push();',
  'if (band.lo > v) push();', 'draw(live.watts ?? 0);', 'draw(live.hr || 0);', 'const w = Number(live.watts);', 'const w = +live.watts;', "text('strap lost');", '`<text>no heart signal</text>`', 'const t = `pedals lost: wake them`;', 'if (v<band[ 0 ]) push();', 'const o = { lost: "no power signal" };',
];
export const fine = ["el.style.setProperty('--x', 1);", "// v ?? '--'", '/** v < band[0] */', "import { sits } from './kit/read/reading.ts'; const { at } = sits(v, band);", 'const mid = (band[0] + band[1]) / 2;', 'if (band[0] > 0) draw();', 'const n = count ?? 0;',
  "say('Your strap is lost in the drawer');", "a.split('-');", 'for (const b of bands) go(b);'];
