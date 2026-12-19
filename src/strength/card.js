/**
 * Technique cards: one lift's move file (moves/<id>.js) laid out as a row
 * of numbered picture cards, always in this order, left to right:
 *   0 Set up, 1 Start, 2 Bottom, 3 Up, then the Don't card last.
 * Each card is a 200 x 200 picture (title bar, figure, cues, arrows) over a
 * caption band with its words (how to get set, how deep, how to come up,
 * the fix). Pure: a card is a list of primitives (figure.js), turned into
 * SVG here and into PNG by tools/strength/frames.mjs.
 *
 * Modes: 'full' (the technique sheet: cues and caption), 'thumb' (today's
 * list: picture only, bigger arrow words), 'demo' (the set screen: figure,
 * depth line and arrow, no title). A number 0..1 instead of a card id is a
 * frame of the rep, start (0) to bottom (1), for the looping demo.
 */
import { FLOOR, PALETTE, PARTS, joints, blend, body, muscle, fault, arrow, depthLine, partPoint, ghost } from './figure.js';

export const CARDS = ['setup', 'start', 'bottom', 'up', 'mistake'];
export const BADGE = { setup: '0', start: '1', bottom: '2', up: '3', mistake: '✕' };
const TITLE = { setup: 'Set up', start: 'Start', bottom: 'Bottom', up: 'Up' };
export const PIC = 200;
export const CAP_LINES = 5;
const LINE = 13;
const CAP_SIZE = 11;
/** Height of a full card: the picture plus a caption band of CAP_LINES lines. */
export const FULL_H = PIC + CAP_LINES * LINE + 10;
/** Rough glyph width of bold text, per unit of font size (for wrapping and label boxes). */
export const EM = 0.6;
/** Caption characters a line (wrapping is a little cautious: fonts differ). */
export const CAP_CHARS = Math.floor((PIC - 12) / (CAP_SIZE * 0.62));

/** Word-wrap text to at most max characters a line. */
export function wrap(text, max) {
  const out = [];
  let line = '';
  const words = String(text).replace(/(\d) (s|lb)\b/g, '$1\u00a0$2').split(/[ \t\n]+/).filter(Boolean);
  for (const w of words) {
    if (line && (line + ' ' + w).length > max) { out.push(line); line = w; } else line = line ? `${line} ${w}` : w;
  }
  if (line) out.push(line);
  return out;
}

/** The card's title: the step's name, or on the Don't card the fault itself. */
export function title(move, id) {
  return id === 'mistake' ? move.mistake.fault : TITLE[id];
}

/** The words under a card's picture. */
export function caption(move, id) {
  switch (id) {
    case 'setup': return move.setup;
    case 'start': return move.cards.start.say;
    case 'bottom': return `How deep: ${move.depth}.`;
    case 'up': return `Up in ${move.tempo.up} s: ${move.up}`;
    case 'mistake': return `Fix: ${move.mistake.fix}.`;
    default: throw new Error(`unknown card ${id}`);
  }
}

/** The pose a card (or a rep frame t in 0..1) draws. */
export function poseOf(move, id) {
  if (typeof id === 'number') return blend(move.cards.start.pose, move.cards.bottom.pose, id);
  return move.cards[id].pose;
}

/** Label box of a cue (multi-line with \n), kept inside the picture. */
export function cueBox(cue, size = 11) {
  const lines = cue.word.split('\n');
  const w = Math.max(...lines.map((l) => l.length)) * size * EM + 8;
  const h = lines.length * LINE + 3;
  const x = Math.min(Math.max(cue.at[0], 4), PIC - 4 - w);
  return { x, y: cue.at[1] - 11, w, h, lines };
}

/** A cue: words in a box and a leader line to the body part they are about. */
function cueShapes(j, cue) {
  const target = partPoint(j, cue.part, cue.side ?? 'near');
  const box = cueBox(cue);
  const edge = [Math.min(Math.max(target[0], box.x), box.x + box.w), Math.min(Math.max(target[1], box.y), box.y + box.h)];
  return [
    { k: 'line', pts: [edge, target], w: 1.8, c: 'text' },
    { k: 'circle', at: target, r: 3.4, c: 'text', stroke: 'bg', sw: 1.2 },
    { k: 'rect', x: box.x, y: box.y, w: box.w, h: box.h, rx: 4, c: 'bg', stroke: 'rule', sw: 1 },
    ...box.lines.map((s, i) => ({ k: 'text', at: [box.x + 4, cue.at[1] + 1.5 + i * LINE], s, size: 11, c: 'text', anchor: 'start', weight: 800 })),
  ];
}

/** Title bar: a numbered badge and the step name (wrapped on the Don't card). */
function titleBar(move, id) {
  const mist = id === 'mistake';
  const lines = mist ? wrap(title(move, id), 20) : [title(move, id)];
  return [
    { k: 'circle', at: [17, 17], r: 11, c: mist ? 'amber' : 'cyan' },
    { k: 'text', at: [17, 21.5], s: BADGE[id], size: 13, c: 'ink', anchor: 'middle', weight: 800 },
    ...lines.map((s, i) => ({ k: 'text', at: [34, 22 + i * 15], s, size: 14, c: mist ? 'amber' : 'text', anchor: 'start', weight: 800 })),
  ];
}

/** The caption band: a colored lead ("How deep:"), then the words, wrapped. */
function captionBand(move, id) {
  const text = caption(move, id);
  const lines = wrap(text, CAP_CHARS);
  const colon = text.indexOf(':');
  const lead = colon > 0 && colon < 16 ? text.slice(0, colon + 1) : '';
  const c = id === 'mistake' ? 'amber' : 'cyan';
  const P = [{ k: 'line', pts: [[6, PIC + 1], [PIC - 6, PIC + 1]], w: 1, c: 'rule' }];
  lines.forEach((s, i) => {
    const y = PIC + 15 + i * LINE;
    const hasLead = i === 0 && lead && s.replace(/\u00a0/g, ' ').startsWith(lead);
    P.push({ k: 'text', at: [6, y], s: hasLead ? s.slice(lead.length) : s, ...(hasLead ? { lead, lc: c } : {}), size: CAP_SIZE, c: 'text', anchor: 'start', weight: 700 });
  });
  return P;
}

/**
 * A card as primitives. id: a card name or a rep frame 0..1.
 * mode: 'full' | 'thumb' | 'demo'.
 */
export function scene(move, id, { mode = 'full' } = {}) {
  const t = typeof id === 'number' ? id : null;
  const key = t !== null ? (t < 0.5 ? 'start' : 'bottom') : id;
  const card = move.cards[key];
  const mist = key === 'mistake';
  const j = joints(poseOf(move, id));
  const f = body(j);
  const hold = move.hold(j, key);
  const H = mode === 'full' && t === null ? FULL_H : PIC;
  const P = [];
  P.push({ k: 'rect', x: 1.5, y: 1.5, w: PIC - 3, h: H - 3, rx: 10, c: 'bg', stroke: mist ? 'amber' : 'rule', sw: mist ? 3 : 1 });
  P.push({ k: 'line', pts: [[6, FLOOR], [PIC - 6, FLOOR]], w: 1.5, c: 'rule' });
  if (card.ghost && t === null) {
    const gj = joints(move.cards[card.ghost].pose);
    const g = body(gj, { tone: 'ghost' });
    const gh = move.hold(gj, card.ghost);
    P.push(...g.farArm, ...g.farLeg, ...g.trunk, ...g.nearLeg, ...ghost([...gh.near]), ...g.nearArm);
  }
  if (card.behind && t === null) P.push(...card.behind(j));
  P.push(...move.kit(j, key));
  P.push(...f.farArm, ...hold.far, ...f.farLeg, ...f.trunk, ...f.nearLeg);
  if (!mist && key !== 'setup') for (const m of move.muscles) P.push(...muscle(j, m)); // muscles work in the rep, not the set-up
  P.push(...hold.near, ...f.nearArm);
  if (mist) for (const part of move.mistake.parts) P.push(...fault(j, part)); // on top: the eye goes there first
  if (card.extra && t === null && mode !== 'demo') P.push(...card.extra(j));
  const depth = move.cards.bottom.depthAt;
  if (depth && (key === 'bottom' || t !== null)) P.push(...depthLine(depth.x0, depth.x1, depth.y));
  if (t === null) {
    const big = mode !== 'full';
    for (const a of card.arrows ?? []) {
      P.push(...arrow(a.a, a.b, { bow: a.bow ?? 0 }));
      a.label.split('\n').forEach((line, i) => P.push({ k: 'text', at: [a.at[0], a.at[1] + i * (big ? 16 : LINE)], s: line, size: big ? 15 : 11, c: 'cyan', anchor: a.anchor ?? 'start', weight: 800 }));
    }
  }
  if (mode === 'full' && t === null) for (const cue of card.cues ?? []) P.push(...cueShapes(j, cue));
  if (mode !== 'demo' && t === null) P.push(...titleBar(move, key));
  if (mode === 'full' && t === null) P.push(...captionBand(move, key));
  return P.filter((p) => p.k !== 'text' || p.s || p.lead);
}

// ---- SVG --------------------------------------------------------------------

const r1 = (n) => Math.round(n * 10) / 10;
const col = (role) => (role === 'none' ? 'none' : `var(${PALETTE[role][0]},${PALETTE[role][1]})`);
const pts = (list) => list.map((p) => `${r1(p[0])},${r1(p[1])}`).join(' ');
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** One primitive as SVG markup. */
export function toSvg(p) {
  const st = p.stroke ? ` stroke="${col(p.stroke)}" stroke-width="${p.sw}"` : '';
  const dash = p.dash ? ` stroke-dasharray="${p.dash.join(' ')}"` : '';
  switch (p.k) {
    case 'cap': return `<line x1="${r1(p.a[0])}" y1="${r1(p.a[1])}" x2="${r1(p.b[0])}" y2="${r1(p.b[1])}" stroke="${col(p.c)}" stroke-width="${p.w}" stroke-linecap="round"/>`;
    case 'line': return `<polyline points="${pts(p.pts)}" fill="none" stroke="${col(p.c)}" stroke-width="${p.w}" stroke-linecap="${p.dash ? 'butt' : 'round'}" stroke-linejoin="round"${dash}/>`;
    case 'poly': return `<polygon points="${pts(p.pts)}" fill="${col(p.c)}"${st} stroke-linejoin="round"/>`;
    case 'circle': return `<circle cx="${r1(p.at[0])}" cy="${r1(p.at[1])}" r="${p.r}" fill="${col(p.c)}"${st}/>`;
    case 'rect': return `<rect x="${r1(p.x)}" y="${r1(p.y)}" width="${r1(p.w)}" height="${r1(p.h)}" rx="${p.rx ?? 0}" fill="${col(p.c)}"${st}/>`;
    case 'text': {
      const lead = p.lead ? `<tspan fill="${col(p.lc)}" font-weight="800">${esc(p.lead)}</tspan>` : '';
      return `<text x="${r1(p.at[0])}" y="${r1(p.at[1])}" fill="${col(p.c)}" font-size="${p.size}" font-weight="${p.weight ?? 700}" text-anchor="${p.anchor === 'end' ? 'end' : p.anchor === 'middle' ? 'middle' : 'start'}">${lead}${esc(p.s)}</text>`;
    }
    default: throw new Error(`unknown primitive ${p.k}`);
  }
}

/** A card as an SVG element string, with the card's words as its label. */
export function cardSvg(move, id, opts = {}) {
  const mode = opts.mode ?? 'full';
  const H = mode === 'full' && typeof id !== 'number' ? FULL_H : PIC;
  const label = typeof id === 'number' ? `${move.name}, one rep, moving` : describe(move, id);
  return `<svg class="fig" viewBox="0 0 ${PIC} ${H}" role="img" aria-label="${esc(label)}" font-family="Manrope, ui-sans-serif, system-ui, sans-serif">${scene(move, id, opts).map(toSvg).join('')}</svg>`;
}

/** A card in words (alt text): what the picture and its caption say. */
export function describe(move, id) {
  const card = move.cards[id];
  const cues = (card.cues ?? []).map((c) => c.word.replace(/\n/g, ' ')).join('. ');
  const arrows = (card.arrows ?? []).map((a) => a.label.replace(/\n/g, ' ')).join(', ');
  const head = id === 'mistake' ? `Don't: ${move.mistake.fault.toLowerCase()}` : `${BADGE[id]}, ${title(move, id)}`;
  return [head, cues, arrows, caption(move, id)].filter(Boolean).join('. ').replace(/\.\./g, '.');
}

/** The sheet's words, in the cards' order (text second, under the pictures). */
export function steps(move) {
  const list = [
    { label: 'Set up', text: move.setup },
    { label: `Down in ${move.tempo.down} s`, text: move.cards.start.say },
    { label: 'How deep', text: `${move.depth}.` },
    { label: `Up in ${move.tempo.up} s`, text: move.up },
  ];
  if (move.finish) list.push({ label: 'When the set is done', text: move.finish });
  if (move.perSide) list.push({ label: 'Each side', text: move.perSide });
  list.push({ label: `Don't: ${move.mistake.fault.toLowerCase()}`, text: `Fix: ${move.mistake.fix}.` });
  return list;
}

/**
 * Rep progress over time: down for tempo.down seconds, a short hold, up for
 * tempo.up, a short hold at the top. Returns 0 (start) .. 1 (bottom).
 */
export function repPhase(tempo, seconds) {
  const hold = 0.5;
  const total = tempo.down + tempo.up + hold * 2;
  const s = ((seconds % total) + total) % total;
  const ease = (x) => 0.5 - Math.cos(Math.PI * x) / 2;
  if (s < tempo.down) return ease(s / tempo.down);
  if (s < tempo.down + hold) return 1;
  if (s < tempo.down + hold + tempo.up) return 1 - ease((s - tempo.down - hold) / tempo.up);
  return 0;
}

export { PARTS };
