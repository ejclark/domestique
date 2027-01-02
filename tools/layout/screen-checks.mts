#!/usr/bin/env node
/**
 * Screen checks: distance and movement on a screen, measured (ADR 0069). A snapshot of what
 * a screen shows (every text and control, as plain boxes) goes to small pure judges:
 * - near:    what belongs together stands together (now and next, a number and its target, a fact and the choice it informs);
 * - moves:   when one thing changes, nothing already on screen changes place, and nothing is covered;
 * - wayback: what a tap opens or does can be taken back by something visible;
 * - answers: a tap or a spoken word changes something on screen;
 * - first:   the main action, Pause and Stop, and the way to sign in are on the first screen;
 * - order:   heart rate comes first unless the target is in watts (his rule, Dec 22).
 * Parts are found by role, tag, words and place, never by one id, so an old commit's screen can be judged too. A finding
 * says how sure it is: "high" is a fault, "low" is worth a look. Clipped, overlapping
 * and off-centre text stay with check.mts. Cut after an exam on old screens: uneven rows, and text running into a drawing.
 *
 *   node tools/layout/screen-checks.mts            # today's screens, three at a time
 *   node tools/layout/screen-checks.mts --json     # {pass, seconds, results: [{id, findings}]}
 *   node tools/layout/screen-checks.mts --shots <folder>    # and a picture of each
 *   node tools/layout/screen-checks.mts --planted  # Pause on Overview as it is, then with each fault of PLANTED: only those may fail
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { findChrome, serve, launch, Cdp } from '../e2e/run.mts';
import { harnessSource } from '../pixel-eval/harness.mts';
import { rideSpec, EPOCH } from '../pixel-eval/shoot.mts';
import { storageFor, RIDE, AT } from '../deploy-shots/shots.mts';
import { notebook } from '../pieces/note.mts';
import { ROOM } from './check.mts';

/** Every threshold, with its reason. Lengths in CSS px on a 412 px wide phone unless they are shares. */
export const LIMITS = {
  /** Share of the screen's height between two parts of one thought. A third: more than one other block fits between them. */
  apart: 1 / 3,
  /** A part that shifts more than this has moved; less is rounding and a font settling. */
  moved: 3,
  /** Under this share of its static words left, a tap opened another screen, so only the lasting controls are compared. */
  sameScreen: 0.5,
  /** Points (of 9) of a text or control under something else before it counts as covered; one corner is a neighbor's shadow. */
  covered: 3,
  /** How soon after a tap or a word to look for the first sign of it, ms: under this it feels like an answer; a sign may be gone a second later. */
  answer: 300,
  /** What the Paused sign takes from the foot of the drawing: 72 and the 8 over it (paused.css), the picture Eric said yes to on Dec 25. */
  sign: 80,
  /** The 8 of it that the coach's strip had already taken, when that one stands between the drawing and the bar. */
  signAir: 8,
};

/** In-page: window.__screen() returns the snapshot; it also remembers the control last tapped. */
export const PROBE = `(() => {
  if (window.__screen) return true;
  const ids = new WeakMap(); let n = 0; let tapped = null;
  const uid = (e) => { if (!ids.has(e)) ids.set(e, ++n); return ids.get(e); };
  const CONTROL = 'button, a[href], summary, select, input:not([type=hidden]), textarea, [role=button], [role=tab], [role=switch]';
  const seen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true });
  const alpha = (c) => { const m = /rgba?\\(([^)]*)\\)/.exec(c); if (!m) return c === 'none' || c === 'transparent' ? 0 : 1; const p = m[1].split(/[ ,/]+/).filter(Boolean); return p.length > 3 ? parseFloat(p[3]) : 1; };
  const words = (e) => (e.getAttribute('aria-label') || e.innerText || e.labels?.[0]?.innerText || e.placeholder || e.title || e.textContent || '').replace(/\\s+/g, ' ').trim();
  /* the part of a box its scrollers let through */
  const cut = (e, r) => { const b = { l: r.left, t: r.top, r: r.right, b: r.bottom };
    for (let p = e.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) { const s = getComputedStyle(p); if (s.overflowX === 'visible' && s.overflowY === 'visible') continue; const q = p.getBoundingClientRect(); b.l = Math.max(b.l, q.left); b.t = Math.max(b.t, q.top); b.r = Math.min(b.r, q.right); b.b = Math.min(b.b, q.bottom); }
    return b.r - b.l > 1 && b.b - b.t > 1 ? b : null; };
  const pinned = (e) => { for (; e && e !== document.body; e = e.parentElement) if (/fixed|sticky/.test(getComputedStyle(e).position)) return true; return false; };
  addEventListener('click', (ev) => { const c = ev.target.closest?.(CONTROL); if (c) tapped = { uid: uid(c), name: words(c), face: (c.innerText || c.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 80) }; }, true);
  /* how many of nine points of a box lie under an unrelated painted part */
  const under = (e, b) => { let hits = 0; const by = new Map();
    for (const fx of [0.1, 0.5, 0.9]) for (const fy of [0.2, 0.5, 0.8]) {
      for (const o of document.elementsFromPoint(b.l + (b.r - b.l) * fx, b.t + (b.b - b.t) * fy)) {
        if (o === e || o.contains(e) || e.contains(o)) break;
        if (o instanceof SVGElement) continue;
        const s = getComputedStyle(o); if (s.opacity === '0') continue; /* a phone's own list, clear, over the number it changes */
        if (alpha(s.backgroundColor) > 0.6 || /gradient|url/.test(s.backgroundImage)) { hits++; by.set(o, (by.get(o) ?? 0) + 1); break; }
      } }
    if (!hits) return null;
    const top = [...by].sort((x, y) => y[1] - x[1])[0][0]; const r = top.getBoundingClientRect();
    return { hits, by: words(top).slice(0, 40), share: r.width * r.height / (innerWidth * innerHeight), pinned: pinned(top) }; };
  window.__screen = () => {
    const W = innerWidth, H = innerHeight; const free = document.createElement('style'); free.textContent = '*{pointer-events:auto!important}'; document.head.append(free);
    const texts = [], controls = [];
    const onScreen = (b) => b.b > 1 && b.t < H - 1 && b.r > 1 && b.l < W - 1;
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const own = new Map();
    while (walk.nextNode()) { const t = walk.currentNode; const e = t.parentElement; if (t.data.trim() && !/^(SCRIPT|STYLE|TITLE|DESC|OPTION|NOSCRIPT|TEMPLATE)$/i.test(e.tagName)) own.set(e, [...(own.get(e) ?? []), t]); }
    for (const [e, nodes] of own) {
      if (!seen(e) || getComputedStyle(e).clipPath === 'inset(50%)') continue; /* words for a screen reader cover nothing and are covered by nothing */
      const range = document.createRange(); range.setStart(nodes[0], 0); range.setEnd(nodes.at(-1), nodes.at(-1).data.length);
      const r = range.getBoundingClientRect(); if (r.width < 1) continue; const shown = cut(e, r); const b = shown ?? { l: r.left, t: r.top, r: r.right, b: r.bottom }; /* scrolled out of its box: kept, as off screen */
      const s = getComputedStyle(e); const svg = e instanceof SVGElement; const m = svg ? e.getScreenCTM() : null;
      const ctl = e.closest(CONTROL); const t = nodes.map((x) => x.data).join(' ').replace(/\\s+/g, ' ').trim();
      const o = { uid: uid(e), say: t, ...b, size: parseFloat(s.fontSize) * (m ? Math.hypot(m.a, m.b) : 1), color: svg ? s.fill : s.color, ctl: ctl ? uid(ctl) : 0, head: Boolean(e.closest('h1,h2,h3,[role=heading],[role=tab][aria-selected=true],.views [aria-current=true]')), svg, pinned: pinned(e), on: Boolean(shown) && onScreen(b) };
      if (o.on) o.under = under(e, b);
      texts.push(o);
    }
    for (const e of document.querySelectorAll(CONTROL)) {
      if (!seen(e)) continue; const r = e.getBoundingClientRect(); if (r.width < 2) continue; const shown = cut(e, r); const b = shown ?? { l: r.left, t: r.top, r: r.right, b: r.bottom };
      const s = getComputedStyle(e); const p = e.parentElement;
      const o = { uid: uid(e), name: words(e).slice(0, 80), href: (e.getAttribute('href') ?? '').split(/[?#]/)[0], face: (e.innerText || e.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 80), tag: e.tagName.toLowerCase(), ...b, parent: uid(p), kind: e.tagName + '.' + [...e.classList].sort().join('.'), size: parseFloat(s.fontSize), filled: alpha(s.backgroundColor) > 0.6 || s.backgroundImage !== 'none', edged: parseFloat(s.borderTopWidth) > 0 && alpha(s.borderTopColor) > 0.1, off: e.disabled === true || e.getAttribute('aria-disabled') === 'true',
        toggle: e.matches('summary, input, select, textarea, [role=tab], [role=switch], [aria-pressed], [aria-expanded], [aria-checked]'), look: [s.backgroundColor, s.color, s.borderTopColor, s.boxShadow, s.outlineStyle === 'none' ? '' : s.outlineColor, e.getAttribute('aria-pressed'), e.getAttribute('aria-expanded'), e.checked].join('|'), pinned: pinned(e), on: Boolean(shown) && onScreen(b) };
      if (o.on) o.under = under(e, b);
      controls.push(o);
    }
    const dialogs = [...document.querySelectorAll('dialog[open], [role=dialog], [aria-modal=true]')].filter((e) => seen(e) && onScreen(e.getBoundingClientRect().height ? cut(e, e.getBoundingClientRect()) ?? { b: 0 } : { b: 0 })).map((e) => { const r = e.getBoundingClientRect(); return { name: words(e).slice(0, 40), l: r.left, t: r.top, r: r.right, b: r.bottom, controls: [...e.querySelectorAll(CONTROL)].filter(seen).map(uid) }; });
    free.remove();
    const inner = Math.max(0, ...[...document.querySelectorAll('main, main *')].filter((e) => e.clientHeight > 300 && /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => e.scrollHeight - e.clientHeight));
    return { w: W, h: H, tall: document.documentElement.scrollHeight, inner, y: scrollY, texts, controls, dialogs, tapped };
  };
  return true;
})()`;

const round = Math.round;
const at = (o) => `y ${round(o.t)}`;
const quote = (t) => `"${t.length > 40 ? `${t.slice(0, 39)}…` : t}"`;
/** A text with its running numbers taken out: the same words a second later. */
export const plain = (t) => t.replace(/\d+([.:,]\d+)*/g, '#');
const NUMBER = /^\d{1,3}(\.\d)?( ?(W|bpm|rpm|mph))?$/;
const CLOCK = /^\d{1,2}:\d\d$/;
const RANGE = /\b\d{2,3} ?[–-] ?\d{2,3}\b|\b(under|over|above|below) \d{2,3}\b/;
const VERDICT = /\bon target\b|\bin (your|the) (band|range)\b|\bshort\b|\bhold it\b|\btoo (hard|easy|high|low)\b|\b(push|ease)\b|\d ?(W|bpm)? (over|under|above|below|to go)\b/i;
/** Words that take a rider back, on a control's face or in its spoken name. */
export const BACK = /\b(back|close|done|cancel|undo|dismiss|not now|resume|exit|hide|home)\b|^[×✕✖‹←<]$/i;
/** Mid-ride: a way to stop or pause is on the page and a clock runs. */
export const riding = (s) => s.controls.some((c) => /\b(pause|stop)\b/i.test(c.name)) && s.texts.some((t) => CLOCK.test(t.say));

const biggest = (list) => list.reduce((a, b) => (!a || b.size > a.size ? b : a), null);
/** Clear space between two boxes, up and down. */
export const gap = (a, b) => Math.max(0, Math.max(a.t, b.t) - Math.min(a.b, b.b));

/** The number being coached: the biggest reading in the target's unit, by its own unit or the label beside it. */
function coached(s, unit) {
  const label = unit === 'bpm' ? /\bbpm\b|heart/i : /\bwatts?\b|\bW\b|\bpower\b/i;
  return biggest(s.texts.filter((t) => t.on && !t.ctl && NUMBER.test(t.say) && t.size >= 18 && (label.test(t.say) || s.texts.some((o) => o !== t && o.on && label.test(o.say) && o.say.length < 14 && !RANGE.test(o.say) && !NUMBER.test(o.say) && gap(o, t) < t.size * 0.6 && Math.min(o.r, t.r) + t.size > Math.max(o.l, t.l)))));
}

/** The unit the step is coached in, from the words on screen: watts, beats, or none. */
export function targetUnit(s) {
  const hit = s.texts.filter((t) => RANGE.test(t.say)).map((t) => /(W|bpm)\b/.exec(t.say)?.[1]).filter(Boolean);
  if (hit.length) return hit.includes('W') ? 'W' : 'bpm';
  const by = s.texts.find((t) => /^coached by\b/i.test(t.say)); const how = by && s.texts.filter((t) => Math.abs(t.t - by.t) < 6).map((t) => t.say).join(' ');
  if (how && /heart|power/i.test(how)) return /heart/i.test(how) ? 'bpm' : 'W';
  // no range on screen: a verdict in the power label's own row says the same
  return s.texts.some((t) => /^power$/i.test(t.say) && s.texts.some((o) => VERDICT.test(o.say) && Math.abs((o.t + o.b) / 2 - (t.t + t.b) / 2) < 8)) ? 'W' : null;
}

/** What belongs together, found by its words: each gives the two sides (b may be several; the nearest counts). */
export const PAIRS = [
  { name: 'now and next', when: riding, a: (s) => biggest(s.texts.filter((t) => t.on && CLOCK.test(t.say) && s.texts.some((o) => o.on && /^left\b/i.test(o.say) && gap(o, t) < t.size))), b: (s) => s.texts.filter((t) => t.on && /^next\b(?! \d+ s\b)/i.test(t.say)) },
  { name: 'the number and its target', when: riding, a: (s) => coached(s, targetUnit(s)), b: (s) => {
    const ends = s.texts.map((t) => RANGE.test(t.say) && /(\d{2,3}) ?[–-] ?(\d{2,3})/.exec(t.say)).filter(Boolean).flatMap((m) => [m[1], m[2]]);
    return targetUnit(s) ? s.texts.filter((t) => t.on && (RANGE.test(t.say) || VERDICT.test(t.say) || ends.includes(t.say))) : [];
  } },
  { name: 'how ready you are and the workout it informs', when: (s) => !riding(s), a: (s) => s.texts.find((t) => t.on && /\b(readiness|hrv|slept)\b|^today, from\b/i.test(t.say) && !t.head), b: (s) => s.texts.filter((t) => /^(change|pick|choose)( (a|the|your))?( workout)?$|^workouts?$/i.test(t.say)) },
];

/** near: the clear space between two parts of one thought, as a share of the screen, and what stands between them. */
export function judgeNear(s, limit = LIMITS.apart) {
  const out = [];
  for (const p of PAIRS) {
    if (!p.when(s)) continue;
    const a = p.a(s); const bs = a ? p.b(s).filter((b) => b !== a) : [];
    if (!bs.length) continue;
    const b = bs.reduce((x, y) => (gap(a, y) < gap(a, x) ? y : x)); const far = gap(a, b) / s.h;
    if (far <= limit) continue;
    const [top, foot] = [Math.min(a.b, b.b), Math.max(a.t, b.t)];
    const between = s.texts.filter((t) => t.on && t.t >= top - 1 && t.b <= foot + 1 && t !== a && t !== b).sort((x, y) => y.size - x.size).slice(0, 3).map((t) => quote(t.say));
    out.push({ check: 'near', sure: 'high', what: `${p.name}: ${quote(a.say)} and ${quote(b.say)} are ${round(far * 100)}% of the screen apart${between.length ? `, with ${between.join(', ')} between` : ', nothing between'}`, where: `y ${round(top)} to ${round(foot)}`, value: far });
  }
  return out;
}

type Box = { uid: number, t: number, l: number };
/** Pair the same part before and after: the same element, else the nearest with the same words. */
function pairs(before: Box[], after: Box[], key) {
  const by = new Map(after.map((x) => [x.uid, x])); const left = new Set(after); const out = []; const rest = [];
  for (const x of before) { const y = by.get(x.uid); if (y) { out.push([x, y]); left.delete(y); } else rest.push(x); }
  for (const x of rest) {
    const same = [...left].filter((y) => key(y) === key(x)); if (!same.length) continue;
    const y = same.reduce((p, q) => (Math.abs(q.t - x.t) + Math.abs(q.l - x.l) < Math.abs(p.t - x.t) + Math.abs(p.l - x.l) ? q : p)); left.delete(y); out.push([x, y]);
  }
  return out;
}
const steady = (t) => t.on && !/\d/.test(t.say) && /[a-z]{2}/i.test(t.say);
/** Is the screen after the change still the same one? */
export function sameScreen(a, b) {
  const heads = b.texts.filter((t) => t.on && t.head);
  // another view's name where this one stood
  if (a.texts.some((t) => t.on && t.head && !heads.some((h) => h.say === t.say) && heads.some((h) => Math.abs(h.t - t.t) < 24 && h.l < t.r && h.r > t.l))) return false;
  const words = new Set(b.texts.filter((t) => t.on).map((t) => t.say)); const was = a.texts.filter(steady);
  return !was.length || was.filter((t) => words.has(t.say)).length / was.length >= LIMITS.sameScreen;
}
/** How far a part moved, whichever side it is anchored on. */
const shift = (a, b, dy) => { const xs = [b.l - a.l, b.r - a.r, (b.l + b.r - a.l - a.r) / 2]; const ys = [b.t - a.t, b.b - a.b].map((v) => v + (a.pinned ? 0 : dy)); const least = (v) => v.reduce((p, q) => (Math.abs(q) < Math.abs(p) ? q : p)); return { x: least(xs), y: least(ys) }; };

/**
 * The one move that Pause is meant to make: Overview's last group of numbers (the heart, or the watts on a ride coached by heart
 * rate) goes up by the sign's own height, all of it together. The group is every word from the lower of the two labels down to the
 * bar. One of them left behind, gone, or at any other distance, and none of it is excused; its number goes along, whatever it reads. @returns the parts it excuses
 */
export function raisedBySign(a, b): Set<number> {
  const sign = (s) => s.texts.some((t) => t.on && !t.svg && t.say === 'Paused');
  const label = a.texts.filter((t) => t.on && t.svg && /^(heart|power)\b/i.test(t.say)).sort((p, q) => q.t - p.t)[0];
  const bar = a.controls.find((c) => c.on && /^pause\b/i.test(c.name));
  if (sign(a) || !sign(b) || !label || !bar || a.y !== b.y) return new Set();
  const last = a.texts.filter((t) => t.on && t.svg && steady(t) && t.t >= label.t - 1 && t.b <= bar.t);
  const now = new Map(pairs(a.texts.filter((t) => t.on), b.texts.filter((t) => t.on), (t) => plain(t.say)).map(([p, q]) => [p.uid, q])); // by its words where the drawing was made anew
  const by = LIMITS.sign - (a.texts.some((t) => t.on && !t.svg && t.t > label.t && t.b <= bar.t) ? LIMITS.signAir : 0);
  const rose = (p) => { const q = now.get(p.uid); return q?.say === p.say && Math.max(Math.abs(q.t - p.t + by), Math.abs(q.b - p.b + by), Math.abs(q.l - p.l), Math.abs(q.r - p.r)) <= 1; };
  const big = footNumber(a); const up = big && now.get(big.uid);
  return new Set(last.every(rose) && (!big || (up && Math.abs(up.t - big.t + by) <= 1)) ? [...last, ...(big ? [big] : [])].map((p) => p.uid) : []);
}
/** The big number at the foot of Overview: judged with the words, so that its label can't be left without it. */
const footNumber = (s) => s.texts.filter((t) => t.on && t.svg && !t.ctl && NUMBER.test(t.say) && t.size >= 40).sort((p, q) => q.t - p.t)[0];

/**
 * moves: a part on screen before and after the change has shifted, or lies under what appeared. `drift` is a snapshot
 * taken a moment before `a` with nothing done: what moves by itself (a rider's dot and its number) is left out.
 */
export function judgeMoves(a, b, drift = a, limit = LIMITS.moved) {
  const out = []; const gone = b.tapped && a.controls.some((c) => c.uid === b.tapped.uid) && !b.controls.some((c) => c.uid === b.tapped.uid && c.on);
  const same = !gone && sameScreen(a, b); // a tapped button that left took its step with it: Done opens the rest
  const dy = b.y - a.y; const moved = (p, q, d) => { const m = shift(p, q, d); return Math.abs(m.x) > limit || Math.abs(m.y) > limit ? m : null; };
  const restless = (list, was) => { const by = new Map(was.map((x) => [x.uid, x])); return new Set(list.filter((x) => by.has(x.uid) && moved(by.get(x.uid), x, a.y - drift.y)).map((x) => x.uid)); };
  const jumpy = new Set([...restless(a.texts, drift.texts), ...restless(a.controls, drift.controls)]);
  const say = (kind, list, sure = 'high') => { if (!list.length) return; const most = list.reduce((p, q) => (Math.abs(q.m.x) + Math.abs(q.m.y) > Math.abs(p.m.x) + Math.abs(p.m.y) ? q : p)); const way = Math.abs(most.m.y) >= Math.abs(most.m.x) ? `${round(Math.abs(most.m.y))} px ${most.m.y > 0 ? 'down' : 'up'}` : `${round(Math.abs(most.m.x))} px ${most.m.x > 0 ? 'right' : 'left'}`; out.push({ check: 'moves', sure, what: `${kind} ${quote(most.name)} moved ${way}${list.length > 1 ? `, and ${list.length - 1} more moved` : ''}`, where: at(most.p), value: Math.max(Math.abs(most.m.x), Math.abs(most.m.y)) }); };
  const buttons = pairs(a.controls.filter((c) => c.on), b.controls.filter((c) => c.on), (c) => plain(c.name)).filter(([p]) => !jumpy.has(p.uid)).map(([p, q]) => ({ p, q, m: moved(p, q, dy), name: p.name })).filter((x) => x.m);
  // a tap that unfolds something in place pushes what is below it down; before and after a ride that is how a list opens
  const tap = b.tapped && b.controls.find((c) => c.uid === b.tapped.uid); const unfolds = (x) => tap && !riding(a) && x.p.t >= tap.b - 1 && x.m.y > 0 && Math.abs(x.m.x) <= limit;
  const meant = raisedBySign(a, b);
  const byFeel = /\b(pause|stop|resume|lap)\b/i;
  say('button', buttons.filter((x) => !unfolds(x) && (same || byFeel.test(x.name))));
  const left = a.controls.find((c) => c.on && byFeel.test(c.name) && b.controls.some((d) => d.uid === c.uid && !d.on));
  if (left && riding(a)) out.push({ check: 'moves', sure: 'high', what: `button ${quote(left.name)} moved out of sight`, where: at(left), value: 1 });
  if (!same) say('on another view, button', buttons.filter((x) => !byFeel.test(x.name)), 'low');
  const big = b.texts.some((t) => t.on && t.say === 'Paused') ? footNumber(a) : null;
  const texts = pairs(a.texts.filter((t) => t.on && !t.ctl && (t.head || steady(t) || t === big)), b.texts.filter((t) => t.on), (t) => plain(t.say)).filter(([p]) => !jumpy.has(p.uid) && same);
  const inside = pairs(a.texts.filter((t) => t.on && t.ctl && steady(t)), b.texts.filter((t) => t.on), (t) => plain(t.say)).filter(([p, q]) => p.uid === q.uid && p.say === q.say && !buttons.some((x) => x.p.uid === p.ctl));
  say('heading or label', [...texts, ...inside].map(([p, q]) => ({ p, q, m: moved(p, q, dy), name: p.say })).filter((x) => x.m && !unfolds(x) && !meant.has(x.p.uid)));
  const was = new Set([...a.texts, ...a.controls].filter((x) => x.under?.hits >= LIMITS.covered).map((x) => x.uid));
  const hidden = [...b.texts, ...b.controls].filter((x) => x.on && x.under?.hits >= LIMITS.covered && x.under.share < 0.5 && !was.has(x.uid) && [...a.texts, ...a.controls].some((y) => y.uid === x.uid || (y.say && y.say === x.say)) && !(b.tall > b.h + 1 && x.under.pinned));
  if (hidden.length && !b.dialogs.length) out.push({ check: 'covers', sure: 'high', what: `${quote(hidden[0].under.by)} lies over ${hidden.slice(0, 4).map((x) => quote(x.say ?? x.name)).join(', ')}`, where: at(hidden[0]), value: hidden.length });
  return out;
}

/** covers, on one screen: a live number or a button under something else. A page that scrolls under a pinned bar is meant to. */
export function judgeCovered(s) {
  if (s.dialogs.length) return [];
  const long = s.tall > s.h + 1 || s.inner > 1;
  const bad = [...s.texts.filter((t) => /\d/.test(t.say)), ...s.controls].filter((x) => x.on && x.under?.hits >= LIMITS.covered && x.under.share < 0.5 && !(long && (x.under.pinned || s.inner > 1)));
  return bad.length ? [{ check: 'covers', sure: 'high', what: `${quote(bad[0].under.by)} lies over ${bad.slice(0, 4).map((x) => quote(x.say ?? x.name)).join(', ')}`, where: at(bad[0]), value: bad.length }] : [];
}

/** Ways out of something a tap started. */
const LEAVE = /\b(finish|end|stop|pause|leave|menu)\b/i;
const DID = /\b(saved|added|deleted|removed|logged|cleared|skipped|ended|marked)\b/i;
/** wayback: after a tap, what it opened has a visible way out, and what it did can be undone. */
export function judgeWayBack(a, b) {
  const tap = b.tapped; if (!tap) return [];
  const was = a.controls.find((c) => c.uid === tap.uid); const now = b.controls.find((c) => c.uid === tap.uid && c.on);
  const back = b.controls.filter((c) => c.on && !c.off && c.uid !== tap.uid && BACK.test(c.name) && !(c.under?.hits >= LIMITS.covered));
  if (back.length || was?.toggle || now?.toggle || BACK.test(tap.name)) return [];
  if (!sameScreen(a, b) && !now) return b.controls.some((c) => c.on && LEAVE.test(c.name)) ? [] : [{ check: 'wayback', sure: 'high', what: `${quote(tap.name)} opens another screen with no Back, Close or Done on it`, where: 'whole screen', value: 1 }];
  const bare = (t) => plain(t).replace(/[\s#]/g, '');
  if (now && now.face !== tap.face && bare(now.face) === bare(tap.face)) return [{ check: 'wayback', sure: 'high', what: `${quote(tap.face)} counted up to ${quote(now.face)} on one tap, with no Undo on screen`, where: at(now), value: 1 }];
  const old = new Set(a.texts.map((t) => t.say)); const said = b.texts.find((t) => t.on && DID.test(t.say) && !old.has(t.say));
  return said ? [{ check: 'wayback', sure: 'low', what: `${quote(tap.name)} says ${quote(said.say)}, with no Undo on screen`, where: at(said), value: 1 }] : [];
}

/** wayback, on one screen: an open dialog holds a visible way out. */
export function judgeDialogs(s) {
  return s.dialogs.filter((d) => !s.controls.some((c) => d.controls.includes(c.uid) && c.on && BACK.test(c.name))).map((d) => ({ check: 'wayback', sure: 'high', what: `the open sheet ${quote(d.name)} has no Back, Close or Done on screen`, where: at(d), value: 1 }));
}

/** answers: a tap or a spoken word changed nothing but the running numbers, neither at once (`soon`) nor in the end. */
export function judgeAnswers(a, b, soon = b) {
  const face = (s) => new Set([...s.texts.filter((t) => t.on).map((t) => `${plain(t.say)}|${/[a-z]{2}/i.test(t.say) ? t.color : ''}`), ...s.controls.filter((c) => c.on).map((c) => `${c.face || c.name}|${c.look}`)]);
  const x = face(a); const still = (s) => { const y = face(s); return [...x].every((k) => y.has(k)) && [...y].every((k) => x.has(k)); };
  return still(soon) && still(b) ? [{ check: 'answers', sure: 'high', what: 'nothing on screen shows that it was heard or tapped', where: 'whole screen', value: 1 }] : [];
}

const MAIN = /^(start|begin|show me|try)\b/i;
/** first: what the first screen must hold without a scroll. */
export function judgeFirst(s) {
  const out = []; const below = (c) => c.t >= s.h - 8 || (c.b > s.h + 1 && c.t > s.h - 24);
  if (riding(s)) {
    const stop = s.controls.filter((c) => /^(pause|resume|lap|end|finish|hold\b.*stop|stop)\b/i.test(c.name));
    const gone = stop.filter((c) => !c.on || below(c));
    if (gone.length) out.push({ check: 'first', sure: 'high', what: `${quote(gone[0].name)} is below the first screen mid-ride`, where: at(gone[0]), value: gone[0].t / s.h });
    else if (s.tall > s.h * 1.05) out.push({ check: 'first', sure: 'high', what: `mid-ride the page is ${round((s.tall / s.h) * 100)}% of the screen's height, so readings need a scroll`, where: 'whole page', value: s.tall / s.h });
    return out;
  }
  if (s.dialogs.length) return out;
  const main = s.controls.filter((c) => MAIN.test(c.name) && !c.off && c.tag !== 'summary' && (c.filled || c.edged));
  if (main.length && main.every(below)) out.push({ check: 'first', sure: 'high', what: `the main button ${quote(main[0].name)} is below the first screen`, where: at(main[0]), value: main[0].t / s.h });
  if (new Set(s.controls.map((c) => c.href).filter((h) => /\.html$/.test(h ?? ''))).size < 3) return out; // the way to sign in belongs on the front door, the page that leads to the others
  const door = s.controls.filter((c) => /\bsign in\b|\blog in\b|\baccount\b/i.test(c.name)); const hint = s.controls.find((c) => /\bon (this|all|your) (device|phone)|\ball of yours\b|\bsync\b/i.test(c.name));
  if (door.length ? door.every(below) : hint) { const d = door[0] ?? hint; out.push({ check: 'first', sure: 'high', what: `the way to sign in is ${door.length ? 'below the first screen' : `only ${quote(d.name)}, which never says "sign in"`}`, where: at(d), value: d.t / s.h }); }
  return out;
}

/** order: where heart rate and power head equal groups, heart rate comes first unless the target is in watts. */
export function judgeOrder(s) {
  if (!riding(s) || targetUnit(s) !== 'bpm') return [];
  const pick = (re) => s.texts.find((t) => re.test(t.say) && !t.ctl); const heart = pick(/^heart( rate)?$/i); const power = pick(/^power$/i);
  if (!heart || !power || Math.abs(heart.size - power.size) > 1) return [];
  const later = power.b <= heart.t || (Math.abs(power.t - heart.t) < 8 && power.r < heart.l);
  return later ? [{ check: 'order', sure: 'high', what: 'power stands before heart rate though the ride is coached by heart rate', where: at(power), value: 1 }] : [];
}

/** Every check on one screen. */
export const judgeStill = (s) => [judgeNear, judgeCovered, judgeDialogs, judgeFirst, judgeOrder].flatMap((f) => f(s));
/** Every check on a change; `acted` when a rider tapped or spoke. */
export const judgeChange = (a, b, { drift = a, soon = b, acted = Boolean(b.tapped) }: { drift?: any; soon?: any; acted?: any } = {}) => [...judgeMoves(a, b, drift), ...judgeWayBack(a, b), ...(acted ? judgeAnswers(a, b, soon) : [])];

/** A snapshot of an open page (moving parts brought to rest first), as plain data for the judges. */
export async function snap(p) {
  await p.evaluate(`(() => { for (const a of document.getAnimations()) { try { if (a.effect.getComputedTiming().iterations === Infinity) { a.pause(); a.currentTime = 0; } else a.finish(); } catch {} } return true; })()`);
  await p.evaluate(PROBE);
  return p.evaluate('window.__screen()');
}

/** A made-up microphone that hears window.hear('...') and a Claude that answers from here: nothing leaves the machine. */
const COACH = `(() => { const real = window.fetch;
  window.fetch = (url, o) => String(url).startsWith('https://api.anthropic.com/') ? Promise.resolve(new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Nice and steady. Hold it there and keep your shoulders loose.' }], usage: { input_tokens: 400, output_tokens: 20 } }), { status: 200 })) : real(url, o);
  window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { window.hear = (t) => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: t, confidence: 0.9 }], { isFinal: true })] }); setTimeout(() => this.onstart?.(), 0); } stop() { this.onend?.(); } abort() { this.onend?.(); } }; })()`;

const view = (v) => `document.querySelector('[data-view-pill="${v}"]').click()`;
/**
 * Today's screens, as walks: one page each, stop by stop. A stop runs `go` (a selector to tap, or code when it holds a
 * bracket), waits, and is judged still. `change` adds a judged change from the stop before; `against` names a stop of another walk to
 * hold its buttons and headings against (the coach on, against off).
 */
const VIEWS = ['overview', 'pwr', 'heart', 'data'];
const views = (mode) => VIEWS.map((v, i) => ({ id: `${v} (${mode})`, go: view(v), change: i > 0 }));
export const WALKS = [
  { ride: 'power', stops: [...views('power'), { id: 'back on overview', go: view('overview'), wait: 1000 }, { id: 'paused', go: '#pause', change: true }] },
  { ride: 'hr', stops: [...views('hr'), { id: 'back on overview (hr)', go: view('overview'), wait: 1000 }, { id: 'paused (hr)', go: '#pause', change: true }] },
  { ride: 'power', coach: true, stops: [{ id: 'coach on', go: view('overview'), against: 'overview (power)' }, { id: 'coach heard a question', go: `window.hear('how am I doing')`, change: true, spoke: true }] },
  { ride: 'power', storage: { 'ride-coach:lab': '{"trial":true}', 'domestique:views-added': '["dial","lap","all"]' }, stops: [{ id: 'an experiment on', go: view('overview'), against: 'overview (power)' }, { id: 'experiments open', go: '#lab-open', change: true }, { id: 'dial', go: `document.getElementById('lab-back').click(); ${view('dial')}` }, { id: 'loop', go: view('lap') }] },
  { page: 'ride.html', seed: 'ride', stops: [{ id: 'start page' }, { id: 'sensors found quiet', wait: 4000, change: true }, { id: 'change workout', go: '#wk-more', change: true }] },
  { page: 'ride.html', seed: 'ride', stops: [{ id: 'menu', go: '.menu-go', change: true }, { id: 'settings', go: '.menu-row[href$=prefs]', change: true }, { id: 'settings, experiments', go: '#set-lab > summary', change: true }, { id: 'one experiment', go: '.xp-row[data-xp=trial]', change: true }] },
  { page: 'ride.html', seed: 'none', stops: [{ id: 'first visit' }] },
  { page: 'index.html', seed: 'none', stops: [{ id: 'front door' }] },
  { page: 'strength.html', seed: 'none', stops: [{ id: 'lifting page' }, { id: 'lifting, body map', go: '#body-row', change: true }, { id: 'lifting, an area', go: '#body-back', change: true }] },
  { page: 'strength.html', seed: 'none', stops: [{ id: 'lifting, anything hurting', go: '#start', change: true }, { id: 'lifting, what you usually lift', go: '#ask-box .st-ask-ways button', change: true }, { id: 'lifting, get ready', go: '#ask-box .st-ask-ways button', wait: 1000, change: true }, { id: 'lifting, first set', go: '#done', change: true }, { id: 'lifting, set done', go: '#done', change: true }] },
  { page: 'today.html', seed: 'none', stops: [{ id: 'today' }] },
  { page: 'dinner.html', seed: 'none', stops: [{ id: 'dinner' }] },
];

/** Faults standing on Dec 23, 2026, so the gate only stops new ones. Fix one, then take its line out; never add one to get green. */
export const KNOWN = [
  { id: 'dial', check: 'near', what: /^now and next/ },
  { id: 'sensors found quiet', check: 'moves', what: /"Zero the pedals"|"Unclip, hold/ },
  { id: 'lifting page', check: 'first', what: /"Start Day A"/ },
  // seen Dec 25: the words sink 7 px in their button as the body turns round; the buttons stay. The lifting jobs own the sheet (body.css)
  { id: 'lifting, an area', check: 'moves', what: /"Back muscles" moved 7 px/ },
  // there before Dec 29, when this walk first got past the questions to a real set and its rest (issue 203)
  { id: 'lifting, set done', check: 'moves', what: /"Options" moved 5 px/ },
];
/** Faults put into Pause on Overview, to show that what is excused there (raisedBySign) excuses nothing else. */
export const PLANTED = {
  'the sign 20 px taller': 'body[data-paused="true"] { --sign: 92px !important; }',
  "the last group's label left behind": 'body[data-paused="true"] #cluster-view svg > .ov-k { transform: translateY(80px); }',
  'the first group moved as well': 'body[data-paused="true"] #cluster-view [data-effort] .ov-k { transform: translateY(20px); }',
  'Pause raised as well': 'body[data-paused="true"] #pause { transform: translateY(-80px); }',
  'the button back in its old corner': 'body[data-paused="false"] #effort-tap { top: 0 !important; left: auto !important; right: 0 !important; margin: 0 !important; }',
};
/** Pause on Overview, coached by power and by heart rate, as it is and with each planted fault. */
export const PLANTED_WALKS = ['power', 'hr'].flatMap((ride) => [['as it is', ''], ...Object.entries(PLANTED)].map(([what, css]) => ({ ride, stops: [
  { id: `${ride}, start: ${what}`, go: `${view('overview')}; const s = document.createElement('style'); s.textContent = ${JSON.stringify(css)}; document.head.append(s)` },
  { id: `${ride}: ${what}`, go: '#pause', change: true }] })))
  // the coach's strip is up, a few px from where one more step fits: the sign was measured 8 px too high, and the steps shrank a second after Pause (seen live, Dec 29)
  .concat(['power', 'hr'].map((ride) => ({ ride, coach: true, height: 850, stops: [{ id: `${ride}, start: the coach is on`, go: view('overview') }, { id: `${ride}, start: hushed`, go: `window.hear('quiet')`, wait: 3000 },
    { id: `${ride}, start: the coach answers in words`, go: `window.hear('how am I doing')` },
    { id: `${ride}, while the coach speaks: as it is`, go: '#pause', change: true }] })));
/** What went wrong in them: a fault nobody saw, or a finding with nothing planted. */
export const plantedMisses = (results) => results.filter((r) => !/, start: /.test(r.id) && (fresh(r).some((f) => f.check === 'moves') === / as it is$/.test(r.id))).map((r) => r.id);

/** The findings that are faults and not on the known list. */
export const fresh = (r, known = KNOWN) => r.findings.filter((f) => f.sure === 'high' && !known.some((k) => k.id === r.id && k.check === f.check && k.what.test(f.what)));

/** A button may take this long to come, seconds of the page's own clock: the way into a set counts down. */
const UNTIL_THERE = 60;
/** One walk: open its page, then each stop. */
async function walk(cdp, base, w, stills, shots, pieces): Promise<Array<{id: string, findings: Loose[]}>> {
  const p = await cdp.page({ metrics: { ...ROOM, height: w.height ?? ROOM.height }, touch: true, userAgent: 'screen-checks', platform: 'Linux' });
  try {
    const storage = { ...(w.seed === 'none' ? {} : storageFor(w.ride === 'hr' ? 'hr' : 'ride', 'night')), ...(w.coach ? { 'ride-coach:claude': 'sk-ant-made-up' } : {}), ...w.storage };
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: harnessSource({ epoch: EPOCH, storage }) });
    if (w.coach) await p.send('Page.addScriptToEvaluateOnNewDocument', { source: COACH });
    await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await p.go(`${base}${w.page ?? 'ride.html'}`);
    await p.waitFor(w.ride ? 'Boolean(window.__px?.booted)' : `document.readyState === 'complete' && Boolean(window.__px)`, 'the page');
    await p.evaluate(`document.fonts.ready.then(() => window.__px.advance(500, 50)).then(() => true)`);
    if (w.ride) await p.evaluate(`window.__px.ride(${JSON.stringify(rideSpec({ ...RIDE, mode: w.ride, at: AT.focus }))})`);
    const out = []; let last = null;
    for (const s of w.stops) {
      const wait = s.wait ?? 1500; let drift = null; const findings = [];
      const tap = s.go && !/[('"]/.test(s.go) ? `Boolean(document.querySelector(${JSON.stringify(s.go)})?.checkVisibility())` : null;
      for (let sec = 0; tap && sec < UNTIL_THERE && !(await p.evaluate(tap)); sec++) { await p.evaluate(`window.__px.advance(1000, 50).then(() => true)`); last = null; } // a countdown runs first
      if (s.change && !s.go) drift = last; // only time passes: whatever moves then is what we ask about
      else if (s.change) { drift = last ?? await snap(p); await p.evaluate(`window.__px.advance(${wait}, 50).then(() => true)`); last = await snap(p); }
      if (s.go) await p.evaluate(/[('"]/.test(s.go) ? `(() => { ${s.go}; return true; })()` : `(() => { const e = document.querySelector(${JSON.stringify(s.go)}); if (!e?.checkVisibility()) throw new Error(${JSON.stringify(`${s.id}: ${s.go} is not on the screen, so nobody could tap it: mend the walk`)}); e.click(); return true; })()`);
      await p.evaluate(`window.__px.advance(${LIMITS.answer}, 50).then(() => true)`);
      const soon = s.change ? await snap(p) : null;
      await p.evaluate(`window.__px.advance(${wait - LIMITS.answer}, 50).then(() => true)`);
      const now = await snap(p);
      findings.push(...judgeStill(now));
      await pieces.look(p, s.id);
      if (s.change) findings.push(...judgeChange(last, now, { drift, soon, acted: Boolean(s.spoke) || Boolean(s.go) && !/[('"]/.test(s.go) }));
      if (shots) writeFileSync(join(shots, `${s.id.replace(/\W+/g, '-')}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
      last = now; stills.set(s.id, now); out.push({ id: s.id, findings: findings.filter((f, i) => findings.findIndex((x) => x.check === f.check && x.what === f.what) === i) });
    }
    return out;
  } finally { await p.close(); }
}

/** Every walk, three at a time. */
export async function screens({ chrome = findChrome(), walks = WALKS, base, shots }: { chrome?: any; walks?: any; base?: any; shots?: any } = {}): Promise<{pass: boolean, seconds: number, results: Array<{id: string, findings: Loose[]}>, pieces: ReturnType<typeof notebook>, skipped?: undefined} | {skipped: string, pass?: undefined, seconds?: undefined, results?: undefined, pieces?: undefined}> {
  if (!chrome) return { skipped: 'no Chrome found (install Chrome or set CHROME=/path/to/chrome); nothing was run' };
  const t0 = Date.now(); const local = base ? null : await serve(); const browser = await launch(chrome); const cdp = await Cdp.open(browser.ws);
  const stills = new Map(); const done = []; const pieces = notebook();
  try {
    let next = 0;
    await Promise.all(Array.from({ length: 3 }, async () => { while (next < walks.length) { const i = next++; done[i] = await walk(cdp, base ?? local.url, walks[i], stills, shots, pieces); } }));
  } finally { cdp.ws.close(); await browser.stop(); local?.close(); }
  const results = done.flat();
  // two pages, so no element is the same one: match by words
  for (const s of walks.flatMap((w) => w.stops)) if (s.against && stills.has(s.against)) results.find((r) => r.id === s.id).findings.push(...judgeMoves(stills.get(s.against), elsewhere(stills.get(s.id))).map((f) => ({ ...f, what: `${f.what} (against ${s.against})` })));
  return { pass: results.every((r) => fresh(r).length === 0), seconds: Math.round((Date.now() - t0) / 1000), results, pieces };
}
/** The same snapshot with element numbers no other page has. */
export const elsewhere = (s) => ({ ...s, texts: s.texts.map((t) => ({ ...t, uid: -t.uid, ctl: -t.ctl })), controls: s.controls.map((c) => ({ ...c, uid: -c.uid })) });

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const at = process.argv.indexOf('--shots'); const shots = at > 0 ? process.argv[at + 1] : null; if (shots) mkdirSync(shots, { recursive: true });
  const planted = process.argv.includes('--planted');
  const r = await screens({ shots, ...(planted ? { walks: PLANTED_WALKS } : {}) });
  if (r.skipped) console.log(`screen checks skipped: ${r.skipped}`);
  else if (process.argv.includes('--json')) console.log(JSON.stringify(r));
  else {
    for (const x of r.results) console.log(`${fresh(x).length ? 'NEW ' : x.findings.length ? 'look' : 'ok  '} ${x.id}${x.findings.map((f) => `\n     ${f.check} (${f.sure}): ${f.what}, ${f.where}`).join('')}`);
    console.log(`${r.results.length} screens in ${r.seconds} s`);
    const missed = planted ? plantedMisses(r.results) : [];
    if (planted) console.log(missed.length ? `wrong: ${missed.join('; ')}` : 'every planted fault was seen, and Pause as it is passes');
    process.exitCode = (planted ? !missed.length : r.pass) ? 0 : 1;
  }
}
