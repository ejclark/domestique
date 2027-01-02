/**
 * What the owner has settled for a lifting screen, as plain code: no model, no tokens, well under a second for a picture. Every
 * catch of the judge's that can be written down as a number belongs here instead (ADR 0090).
 */
export const LIMITS = {
  dark: 70, // the middle brightness of the ground, 0 to 255
  glare: 0.3, // how much of the picture may be near white
  red: 0.03, // red marks pain: a small spot, never a whole muscle
  figure: ['set', 'lesson', 'rest'], // where the drawing has to be bigger than all words and buttons together
  buttons: { set: 0, lesson: 0, rest: 0, start: 1, end: 0, page: 4, plan: 9 }, // while the microphone works; its own sign doesn't count
  words: { set: 12, lesson: 14, rest: 40, start: 60, end: 60, page: 120, plan: 120 },
  letters: { any: 22, end: 28 }, // the smallest letters on a screen 1080 high seen from 3 m (sized to the screen)
  seam: 3,
  start: 0.42, // how bright (0 to 1) the working muscle's green is as the rep begins: 0.36 was too faint to tell which muscle, 0.46 and up drew no remark
  grows: 0.08, // and by how much it has to grow from the easy part of the rep to the hard one
  steps: 3, // and each short: he reads them once, from across the room
  stepWords: 7,
  switchShare: 0.6, // a color doing more than this share of its whole change in a third of a second switches, it doesn't follow
};
export const ROLES = Object.keys(LIMITS.words);
/** Words that say nothing he can use. He calls it filler. */
const FILLER = /\b(one lift at a time|one (?:step|day|rep) at a time|great (?:job|work)|good job|nice work|well done|awesome|crush(?:ed)? it|you got this|you've got this|let's (?:go|do this)|welcome(?: back)?|ready to|keep (?:it up|going|pushing)|stay (?:strong|focused)|no pain|be proud|amazing|personal best|new record)\b/i;
/** Another app's name never stands on his screen: we take ideas, nothing else. */
const OTHERS = /\b(peloton|strava|fitbod|hevy|apple fitness|nike training|garmin connect|whoop|tonal|freeletics|future fit|caliber|jefit|zwift|trainerroad)\b/i;
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

const light = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** A picture's own rules. @param frame small raw color */
export function pictureRules(frame: Uint8Array, colors: (f: Uint8Array) => Loose) {
  const l = [];
  for (let i = 0; i < frame.length; i += 3) l.push(light(frame[i], frame[i + 1], frame[i + 2]));
  const mid = [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
  const near = l.filter((x) => x > 215).length / l.length;
  const red = colors(frame).red.part;
  return [
    mid > LIMITS.dark && { rule: 'dark ground', why: `the ground is light (${Math.round(mid)} of 255): screens are dark` },
    near > LIMITS.glare && { rule: 'dark ground', why: `${Math.round(near * 100)}% of it is near white` },
    red > LIMITS.red && { rule: 'red is pain', why: `red fills ${(red * 100).toFixed(1)}%: it is a small spot for pain, nothing else` },
  ].filter(Boolean);
}

/** A clip's own rules, from frames.mts measure(). */
export function motionRules(m, role) {
  const out = [];
  if (m.cuts.length) out.push({ rule: 'no jumps', why: `it cuts or pops at ${m.cuts.join(', ')} s: one movement leads into the next` });
  if (m.seam > LIMITS.seam) out.push({ rule: 'no jumps', why: 'its end does not meet its start: played round it jumps back' });
  if (['set', 'lesson', 'rest'].includes(role) && !m.step.some((d) => d > 0.05)) out.push({ rule: 'it moves', why: 'nothing moves in it' });
  const hue = ['purple', 'green'].find((c) => m.table[c]?.some((x) => x.part > 0.003));
  if (['set', 'lesson'].includes(role) && hue) {
    if (hue === 'green') out.push({ rule: 'green means good form', why: 'the working muscle is green: green and red only say right and wrong, a muscle has a color of its own' });
    const row = m.table[hue], first = row.slice(0, Math.ceil(m.fps / 2)), still = row.slice(0, Math.max(2, Math.round(m.fps / 7))), shown = row.filter((x) => x.part > 0.0005).map((x) => x.bright).sort((a, b) => a - b);
    const early = first.every((x) => x.part > 0.0005) ? still.reduce((a, x) => a + x.bright, 0) / still.length : 0;
    const span = shown[Math.floor(shown.length * 0.98)] - shown[Math.floor(shown.length * 0.05)];
    if (!early || (hue === 'green' && early < LIMITS.start)) out.push({ rule: 'the muscle shows from the start', why: early ? `the color starts at ${Math.round(early * 100)} of 100: too faint to tell which muscle this is for` : 'no muscle color in the first half second: nobody can tell which muscle this is for' });
    if (span < LIMITS.grows) out.push({ rule: 'color follows the load', why: `the muscle's color stays the same all along (${Math.round(span * 100)} of 100 between easy and hard)` });
  }
  for (const [name, row] of Object.entries<Parameters<typeof switches>[0]>(m.table)) {
    const s = switches(row, m.fps);
    if (s) out.push({ rule: 'color follows the load', why: `${name} goes from ${s.lo} to ${s.hi} (of 100) in a third of a second, first at ${s.first} s: it switches on, it doesn't grow with the work` });
  }
  return out;
}

/**
 * Does a color switch instead of following? It does most of its whole change within a third of a second, more than once, while the thing
 * that wears it stays as big (so a mark that slides in or fades out doesn't count).
 * @param row one for each frame */
export function switches(row: {part: number, bright: number}[], fps = 30, most = LIMITS.switchShare): {times: number, lo: number, hi: number, first: number}|null {
  const on = row.filter((x) => x.part > 0.003);
  if (on.length < fps) return null;
  const v = on.map((x) => x.bright).sort((a, b) => a - b);
  const lo = v[Math.floor(v.length * 0.05)], hi = v[Math.floor(v.length * 0.98)];
  if (hi - lo < 0.15) return null;
  const w = Math.round(0.35 * fps), round = Math.round(0.8 * fps);
  const got = [];
  for (let i = 0; i + w < row.length; i++) {
    if (row[i + w].bright - row[i].bright <= most * (hi - lo)) continue;
    const near = row.slice(Math.max(0, i - round), i + w + round).map((x) => x.part);
    if (Math.min(...near) < 0.5 * Math.max(...near) || Math.min(...near) < 0.003) continue;
    if (!got.length || i - got.at(-1) > fps) got.push(i);
    else got[got.length - 1] = i;
  }
  return got.length ? { times: got.length, lo: Math.round(lo * 100), hi: Math.round(hi * 100), first: Math.round((got[0] / fps) * 10) / 10 } : null;
}

/** Runs in a page: what stands on the screen, for screenRules. */
export function facts() {
  const hushed = (e) => { for (let x = e; x && x !== document.body; x = x.parentElement) { const c = getComputedStyle(x), r = x.getBoundingClientRect(); if (/^rect\(/.test(c.clip) || /inset\((?:50|100)%/.test(c.clipPath) || (c.overflow === 'hidden' && (r.width < 3 || r.height < 3))) return true; } return false; }; // words for a screen reader only
  const seen = (e) => !hushed(e) && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && (() => { const r = e.getBoundingClientRect(); return r.width > 3 && r.height > 3 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth; })();
  const part = (r) => Math.max(0, Math.min(innerWidth, r.right) - Math.max(0, r.left)) * Math.max(0, Math.min(innerHeight, r.bottom) - Math.max(0, r.top)) / (innerWidth * innerHeight);
  const linesOf = (e) => { const g = document.createRange(); g.selectNodeContents(e); return new Set([...g.getClientRects()].filter((r) => r.width > 2).map((r) => Math.round(r.top / 8))).size; };
  const buttons = [...document.querySelectorAll('button,[role="button"],a.button,summary')].filter((e) => seen(e) && !/mic/i.test(`${e.id} ${(e as Element as SVGElement).className?.baseVal ?? e.className} ${e.getAttribute('aria-label') ?? ''}`)).map((e) => { const r = e.getBoundingClientRect(); return { text: e.innerText.replace(/\s+/g, ' ').trim() || e.getAttribute('aria-label') || '', lines: linesOf(e), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top) }; });
  const letters = (e) => { const size = parseFloat(getComputedStyle(e).fontSize); return e.offsetHeight ? size * (e.getBoundingClientRect().height / e.offsetHeight) : size; }; // as drawn: a zoomed page's own sizes are smaller
  const ink = (e) => { try { if (e.tagName !== 'svg') return e.getBoundingClientRect(); const b = e.getBBox(), m = e.getScreenCTM(); return new DOMRect(m.e + b.x * m.a, m.f + b.y * m.d, b.width * m.a, b.height * m.d); } catch { return e.getBoundingClientRect(); } };
  const drawings = [...document.querySelectorAll('svg,canvas,video,img')].filter((e) => seen(e) && !e.closest('button')).map((e) => Math.round(part(ink(e)) * 1000) / 1000).sort((a, b) => b - a);
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const words = [], small = [];
  let beside = buttons.reduce((n, b) => n + (b.w * b.h) / (innerWidth * innerHeight), 0);
  for (let n = walker.nextNode() as Text; n; n = walker.nextNode() as Text) {
    const t = n.data.trim(), e = n.parentElement;
    if (!t || !e || /^(SCRIPT|STYLE|TITLE)$/i.test(e.tagName) || !seen(e)) continue;
    const g = document.createRange(); g.selectNodeContents(n); const r = g.getBoundingClientRect();
    if (!r.width || r.top >= innerHeight || r.bottom <= 0) continue;
    if (!e.closest('button')) { words.push(...t.split(/\s+/)); beside += part(r); }
    const size = e.closest('svg') ? r.height / 1.2 : letters(e);
    small.push([Math.round(size * (1080 / innerHeight) * 10) / 10, t.slice(0, 40)]);
  }
  const cut = [...document.querySelectorAll('button,p,h1,h2,h3,li,svg')].filter((e) => seen(e) && !e.parentElement.closest('svg')).filter((e) => { const b = e.getBoundingClientRect(), k = ink(e), r = { left: Math.max(b.left, k.left), right: Math.min(b.right, k.right), top: Math.max(b.top, k.top), bottom: Math.min(b.bottom, k.bottom) }, slack = e.tagName === 'svg' ? 12 : 2; return r.right > innerWidth + slack || r.left < -slack || (r.bottom > innerHeight + slack && r.top < innerHeight - 4); }).map((e) => (e.innerText ?? 'a drawing').replace(/\s+/g, ' ').trim().slice(0, 40) || 'a drawing');
  const lines = [...document.querySelectorAll('body *')].filter((e) => seen(e) && !e.closest('svg') && [...e.childNodes].some((n) => n.nodeType === 3 && (n as Text).data.trim())).map((e) => { const g = document.createRange(); g.selectNodeContents(e); const b = g.getBoundingClientRect(), mid = (b.top + b.bottom) / 2, tall = letters(e), half = 0.36 * tall + (b.height - Math.min(b.height, 1.3 * tall)) / 2, r = { left: b.left, right: b.right, top: mid - half, bottom: mid + half, height: 2 * half }; return { e, r, text: e.innerText.replace(/\s+/g, ' ').trim().slice(0, 40) }; });
  const over = [];
  for (const [i, a] of lines.entries()) for (const b of lines.slice(i + 1)) if (!a.e.contains(b.e) && !b.e.contains(a.e)) { const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top); if (w > 6 && h > 0.25 * Math.min(a.r.height, b.r.height)) over.push(`"${a.text}" and "${b.text}"`); }
  const scrolls = [document.scrollingElement as HTMLElement, ...document.querySelectorAll('body *')].filter((e) => (e === document.scrollingElement || (seen(e) && /auto|scroll/.test(getComputedStyle(e).overflowY))) && e.scrollHeight > (e === document.scrollingElement ? innerHeight : e.clientHeight) + 4 && e.clientHeight > 40 && !(e === document.scrollingElement && getComputedStyle(document.body).overflow === 'hidden')).map((e) => (e === document.scrollingElement ? 'the page' : e.innerText.replace(/\s+/g, ' ').trim().slice(0, 40)));
  const steps = [...document.querySelectorAll('ol')].filter(seen).map((o) => ([...o.children] as HTMLElement[]).filter(seen).map((x) => x.innerText.replace(/\s+/g, ' ').trim()));
  const loud = [...document.querySelectorAll('audio[autoplay],video[autoplay]')].filter((e) => !e.muted).length;
  const says = lines.map((x) => x.text), week = says.map((t) => /^(?:today|(sun|mon|tue|wed|thu|fri|sat)[a-z]*)$/i.exec(t)?.[0].slice(0, 5).toLowerCase()).filter(Boolean);
  const mic = [...document.querySelectorAll('button,[role="button"],svg,img,i,span')].some((e) => seen(e) && /\bmic|microphone|listen/i.test(`${e.id} ${(e as Element as SVGElement).className?.baseVal ?? e.className} ${e.getAttribute('aria-label') ?? ''} ${e.getAttribute('alt') ?? ''}`));
  const back = [...document.querySelectorAll('a,button')].filter((e) => seen(e) && (/^[‹<←]/.test(e.innerText.trim()) || /\b(back|all apps|home)\b/i.test(`${e.innerText} ${e.getAttribute('aria-label') ?? ''}`) && e.querySelector('svg'))).map((e) => { const r = e.getBoundingClientRect(), left = [...document.querySelectorAll('body *')].find((x) => x !== e && !e.contains(x) && !x.contains(e) && seen(x) && !x.children.length && (x.textContent.trim() || x.tagName === 'svg') && (() => { const b = x.getBoundingClientRect(); return b.right <= r.left + 2 && b.right > 4 && Math.abs((b.top + b.bottom) / 2 - (r.top + r.bottom) / 2) < r.height / 2 && r.top < innerHeight / 4; })()); return left ? `"${e.innerText.trim()}" stands to the right of "${left.textContent.trim() || 'a picture'}"` : null; }).filter(Boolean);
  return { back, mic, over: over.slice(0, 5), scrolls: scrolls.slice(0, 3), steps, loud, week, says: document.body.innerText.replace(/\s+/g, ' ').trim(), today: new Date().getDay(), buttons, drawings, beside: Math.round(beside * 1000) / 1000, words: words.length, small: small.sort((a, b) => a[0] - b[0]).slice(0, 5), cut: [...new Set(cut)].slice(0, 5) };
}

/** A screen's rules. opens: did anything come at all (clip.mts). */
export function screenRules(f: ReturnType<typeof facts> & { opens?: boolean }, role: string) {
  const out = [];
  const most = LIMITS.buttons[role];
  if (f.buttons.length > most) out.push({ rule: 'few buttons', why: `${f.buttons.length} buttons on a ${role} screen, ${most} at most: ${f.buttons.map((b) => b.text).join(', ')}` });
  const [big, rest] = [f.drawings[0] ?? 0, f.beside ?? 0].map((x) => Math.round(x * 1000) / 10);
  if (LIMITS.figure.includes(role) && big < rest) out.push({ rule: 'the lifter is the biggest thing', why: big ? `the drawing takes ${big}% of the screen, words and buttons ${rest}%` : 'there is no drawing on it' });
  if (f.words > LIMITS.words[role]) out.push({ rule: 'next to no words', why: `${f.words} words on a ${role} screen, ${LIMITS.words[role]} at most` });
  const rows = f.buttons.filter((b, i, all) => all.some((o, j) => j !== i && Math.abs(o.top - b.top) < 12));
  for (const b of rows) { const o = rows.find((x) => x !== b && Math.abs(x.top - b.top) < 12); if (o && (o.lines !== b.lines || Math.abs(o.h - b.h) > 6) && b.lines > o.lines) out.push({ rule: 'buttons of a row are alike', why: `"${b.text}" stands on ${b.lines} lines, "${o.text}" on ${o.lines}` }); }
  const least = LIMITS.letters[role] ?? LIMITS.letters.any;
  if (f.small[0]?.[0] < least) out.push({ rule: 'readable from 3 m', why: `letters of ${f.small[0][0]} (${least} at least on a screen 1080 high): "${f.small[0][1]}"` });
  if (f.scrolls?.length) out.push({ rule: 'nothing to scroll', why: `more of it is hidden below: ${f.scrolls.join('; ')}` });
  if (f.over?.length) out.push({ rule: 'words never overlap', why: f.over.join('; ') });
  for (const list of f.steps ?? []) {
    if (list.length > LIMITS.steps) out.push({ rule: 'three short steps', why: `${list.length} steps in one list` });
    const long = list.filter((t) => t.replace(/^\d+\.?\s*/, '').split(/\s+/).length > LIMITS.stepWords);
    if (long.length) out.push({ rule: 'three short steps', why: `more than ${LIMITS.stepWords} words: ${long.map((t) => `"${t}"`).join(', ')}` });
  }
  if (f.mic === false && ['start', 'rest', 'set', 'end'].includes(role)) out.push({ rule: 'it shows that it listens', why: 'no microphone on it: his hands are full, so he thinks he has to press' });
  if (f.opens === false) out.push({ rule: 'it opens', why: 'after 10 seconds there is still nothing on it: nobody has seen this page, so nobody passed it' });
  if (f.back?.length) out.push({ rule: 'a way back stands first', why: `${f.back[0]}: an arrow to the left belongs on the left` });
  if (f.loud) out.push({ rule: 'quiet when a screen changes', why: `${f.loud} thing on it starts playing with its sound on` });
  const [filler, other] = [FILLER, OTHERS].map((r) => r.exec(f.says ?? '')?.[0]);
  if (filler) out.push({ rule: 'no filler words', why: `"${filler}" tells him nothing` });
  if (other) out.push({ rule: 'no other app on it', why: `"${other}"` });
  const asked = (f.says?.match(/\?/g) ?? []).length;
  if (asked > 1) out.push({ rule: 'one question at a time', why: `${asked} questions on it` });
  const bad = f.week?.length >= 5 ? weekRule(f.week, f.today) : null;
  if (bad) out.push({ rule: 'the week rolls, today first', why: bad });
  if (f.cut.length) out.push({ rule: 'nothing cut off', why: `cut by the edge: ${f.cut.join('; ')}` });
  return out;
}

/** Does a row of days start today and go on in order? @param week as on the screen @param today 0 is Sunday */
export function weekRule(week: string[], today: number) {
  const got = week.map((d) => (d === 'today' ? today : DAYS.indexOf(d.slice(0, 3))));
  if (got.every((d, i) => d === (got[0] + i) % 7)) return got[0] === today || week[0] === 'today' ? null : `it starts on ${week[0]}, not today`;
  return `the days are out of order: ${week.join(', ')}`;
}

/** What may follow what on his TV. @param shown oldest first */
export function lineRules(shown: {sha: string, topic: string, at: string}[], next: {sha: string, topic: string}) {
  const out = [];
  if (shown.some((s) => s.sha === next.sha)) out.push({ rule: 'one look each', why: 'he has seen exactly this before' });
  if (shown.at(-1)?.topic === next.topic) out.push({ rule: 'never the same topic twice running', why: `the last thing he saw was "${next.topic}" too` });
  return out;
}
