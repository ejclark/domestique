#!/usr/bin/env node
/**
 * Eight plain questions a person could ask at any moment, asked of every moment of a walk by a script (ADR 0132). They come before any paid reader: a page
 * that fails one is mended first, for nothing. None knows a lift, a workout or a screen by name, so a new lift of a known kind costs nothing more.
 *
 *   see      Can everything on the screen be read and pressed?          nothing over it, cut off, too faint, too small, printed over
 *   know     Do I know what to do now, how much, and how to go on?       what each moment has to tell, and how a question is answered
 *   agree    Do the voice and the screen say the same?                   a number said is a number shown; a sum adds up; two clocks for one moment agree
 *   promise  Does what was announced come?                               the next set, step and time are the ones that were named
 *   answer   Does everything I say or press get an answer?               something moves or is said within a few seconds
 *   time     Is there time to take it in, and is it said once?           a line stays as long as it takes to read; nothing is said twice in a row
 *   kept     Is everything I did there at the end?                       every set, rep, weight and answer; every ride and its numbers
 *   safe     Does what can't be undone look like the one to press?       it never stands out more than the way on
 *
 *   node tools/critic/questions.mts <walk folder> [--json]       exit 1 when a question is answered with no
 *   node tools/critic/questions.mts --walk [--out <dir>]         walks first: one workout of each that kinds.mts picks, one with detours on a phone (errands.mts), and a ride. A no counts once a second walk says it too
 *
 * Each fault: {q, s, state, what}. The moment is in it, so a broad question still says where. Today's pages pass all of them; what is let through is in ALLOWED, with why.
 */
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gunzipSync } from 'node:zlib';

/** Our own numbers, each set so that today's pages pass and the first set of planted faults doesn't (docs/critics.md). */
export const LIMITS = {
  /** Seconds a fault has to stand to be met: less is a screen changing over. */ met: 1,
  /** Words against their ground, 1 to 21. WCAG 2.2 asks 3 for large letters and 4.5 for others; what is dead or decoration may be fainter. */ faint: 3,
  /** Smallest letters, px. */ small: 10,
  /** Lowest button, px: WCAG 2.2 asks for 24 (2.5.8). */ low: 24,
  /** Share of the smaller of two lines that may lie on the other. */ printed: 0.25,
  /** Seconds to hear or see that something was heard. */ answer: 4,
  /** Words a second that somebody reads on a screen: 238 a minute (Brysbaert 2019), and half a second to look up. */ read: 4,
  /** Seconds in which the same sentence isn't said again. */ again: 12,
  /** Seconds two clocks for one moment may differ. */ clocks: 5,
};
/** What today's pages do that would be a no, and why it may: [question, what it says, why]. Each names one thing, so a second of its kind still counts. */
export const ALLOWED = [
  ['see', /lies under [−+]\d+ W/, 'the ± he opens himself lies over the zones while it is open'],
  ['see', /"(POWER|HEART RATE)" is 8 px small/, 'two names in the Workout view\'s chart, too small for a ride since Dec 24: to be mended with that view'],
  ['time', /^"Say “ready” to go now, or “options”" is gone after 0\.\d s/, 'flickers for a third of a second before the question comes: to be mended with the rest screen, which another change has in hand'],
  ['agree', /^goes on, and still says "Paused\. Say carry on\."/, 'found by the workout with detours on its first day: the coach\'s last line stays in the rest after "carry on". To be mended with the next change of the lifting page'],
  ['see', /^the button "(Last set|\d+\?? reps|Say “yes” or .*|Fix: “I got \d+”)" is 20 px high/, 'the last set\'s answer in a phone\'s rest, folded up: to be mended with the same change'],
] as const;
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const secOf = (t) => t.split(':').map(Number).reduce((a, b) => a * 60 + b, 0);
/** The lines of one moment as blocks of words, as a person takes them in. */
export function blocks(m) {
  const by = new Map();
  for (const l of m.lines) if (!l.off) by.set(l.k, `${by.has(l.k) ? `${by.get(l.k)} ` : ''}${l.t}`);
  return [...by.values()];
}
const textOf = (m) => blocks(m).join(' | ');

/** A fault stands only when the moment after shows it too: a screen that is changing over is nobody's fault. */
function standing(moments, find) {
  const out = [];
  let before = new Map();
  moments.forEach((m) => {
    const now = new Map();
    for (const what of find(m)) {
      const since = before.get(what)?.since ?? m.s, told = before.get(what)?.told ?? false;
      const met = m.s - since >= LIMITS.met;
      if (met && !told) out.push({ s: since, state: m.state, what });
      now.set(what, { since, told: told || met });
    }
    before = now;
  });
  return out;
}

const cross = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
/** Letters, not the line they stand on: the middle of its height. */
const ink = ([l, t, r, b]) => [l, t + (b - t) * 0.22, r, b - (b - t) * 0.22];
const cutTo = (t) => (t.length > 60 ? `${t.slice(0, 57)}...` : t);

/** Can everything on the screen be read and pressed? */
export function see({ moments }) {
  return standing(moments, (m) => {
    const bad = [...m.missed.map((x) => `can't be pressed: ${x}`), ...(m.laid ?? []).map((x) => `lie on each other, two things to press: ${x}`)], on = m.lines.filter((l) => !l.off && !(l.t.length < 3 && l.b[2] - l.b[0] < 6)); // a number drawn on a small plate is part of the picture
    for (const l of on) {
      if (l.lid) bad.push(`"${cutTo(l.t)}" lies under ${l.lid}`);
      if (l.cut) bad.push(`"${cutTo(l.t)}" is cut off`);
      if (l.con !== null && l.con < LIMITS.faint && !l.dead) bad.push(`"${cutTo(l.t.replace(/\d+/g, '#'))}" is too faint`);
      if (l.px < LIMITS.small) bad.push(`"${cutTo(l.t.replace(/\d+/g, '#'))}" is ${l.px} px small`);
      if (l.h < LIMITS.low && !l.dead) bad.push(`the button "${cutTo(l.t)}" is ${l.h} px high`);
    }
    for (let i = 0; i < on.length; i += 1) for (let j = i + 1; j < on.length; j += 1) {
      const [a, b] = [on[i], on[j]];
      if (a.k === b.k || a.lid || b.lid) continue;
      const [x, y] = [ink(a.b), ink(b.b)], least = Math.min((x[2] - x[0]) * (x[3] - x[1]), (y[2] - y[0]) * (y[3] - y[1]));
      if (least > 0 && cross(x, y) / least > LIMITS.printed) bad.push(`"${cutTo(a.t.replace(/\d+/g, '#'))}" and "${cutTo(b.t.replace(/\d+/g, '#'))}" are printed over each other`);
    }
    return [...new Set(bad)];
  });
}

const WEIGHT = /\b\d+(\.\d+)? (\| )?(lb|kg)\b|\bno weight\b|\bband\b|\bbodyweight\b/i;
const REPS = /\b\d+(-\d+)?\+? (\| )?(reps?|each side)\b|\/ \d+\b|\bseconds\b|\bas many\b/i;
/** What each kind of moment has to tell: [name, is it there?]. The state is the page's own word for it (seer.ts); a ride's is whether it runs. */
const NEEDS = {
  'lift ready': [['which lift', (t, m) => Boolean(liftOf(m))], ['how heavy', (t) => WEIGHT.test(t)], ['how many', (t) => REPS.test(t)], ['how to go on', (t) => /ready/i.test(t)]],
  'lift set': [['which set this is', (t) => /\b(set|warm-up)\b/i.test(t)], ['how heavy', (t) => WEIGHT.test(t)], ['how many', (t) => REPS.test(t)]],
  'lift rest': [['how long still, or what it waits for', (t) => /\b\d+:\d\d\b|\bwaiting\b|\bready\b|\bpaused\b|^(\d+)$/im.test(t)], ['how heavy the next set is', (t) => WEIGHT.test(t)], ['how many reps are next', (t) => REPS.test(t)], ['which set comes', (t) => /\b(set \d|warm-up|last set)\b/i.test(t)]],
  ride: [['how long still', (t) => /\b\d+:\d\d\b/.test(t)], ['what to aim for', (t) => /\d+[–-]\d+ ?(W|bpm)?|under \d+|feel/i.test(t)], ['a way to pause', (t) => /\bpause\b/i.test(t)]],
  'ride paused': [['that it is paused', (t) => /\bpaused\b/i.test(t)], ['the way on', (t) => /\bresume\b/i.test(t)]],
};
/** The largest words on a set, a rest or before one name the lift. */
const liftOf = (m) => m.lines.filter((l) => !l.off && /[a-z]{4}/i.test(l.t)).sort((a, b) => b.px - a.px)[0]?.t;
/** What was pressed or said decides whether a ride stands still, not what the page says of itself. */
function pausedBetween(rows) {
  const out = [];
  for (const r of rows) if (r.who === 'I TAP' && /^(Pause|Resume)$/.test(r.what)) { if (r.what === 'Pause') out.push([r.s + 1, Infinity]); else if (out.length) out.at(-1)[1] = r.s - 0.5; } else if (r.who === 'I HOLD' && out.length && out.at(-1)[1] === Infinity) out.at(-1)[1] = r.s - 0.5;
  return (s) => out.some(([a, b]) => s >= a && s <= b);
}

/** Do I know what to do now, how much, and how to go on? */
export function know({ rows, moments }) {
  const still = pausedBetween(rows), taps = rows.filter((r) => r.who === 'I TAP' && /view|again|megaphone/.test(r.what)).map((r) => r.s);
  let bare = null; // the lift that was shown to have no weight: a set of it needn't say so again
  const out = standing(moments, (m) => {
    if (m.state === 'lift ready' && !asks(textOf(m))) bare = /\bno weight\b/i.test(textOf(m)) ? textOf(m) : null;
    if (m.state === 'lift rest' && bare && !/^(paused|end here)/i.test(liftOf(m) ?? '') && !bare.includes(liftOf(m) ?? '')) bare = null;
    const t = `${textOf(m)}${bare ? ' | no weight' : ''}`, kind = still(m.s) ? 'ride paused' : m.state.startsWith('ride') ? 'ride' : m.state, bad = [];
    if (kind.startsWith('ride') && taps.some((x) => m.s - x >= 0 && m.s - x < 8)) return []; // another view fades in on the machine's clock, not on ours
    if (!covers(m) && !(kind.startsWith('lift') && asks(t, m.w < 600))) for (const [what, there] of NEEDS[kind] ?? []) if (!there(t, m)) bad.push(`${kind}: nothing says ${what}`);
    for (const l of m.lines) if (!l.off && /\bhold\b.*\bto (finish|stop|end|delete)\b/i.test(l.t) && !/\d|second/.test(l.t)) bad.push(`"${cutTo(l.t)}" doesn't say how long`);
    for (const b of blocks(m)) for (const [, n, after] of b.matchAll(/(?<![\d×–-] ?)(?<!\d)\b(\d+(?:\.\d+)?) (each hand|one hand)\b/g)) bad.push(`"${n} ${after}" has no unit`);
    return bad;
  });
  for (const r of rows) if (r.who === 'IT SAYS' && /\bin \d+ seconds\b/.test(r.what) && !/\d+ (watts|minutes?|beats|seconds?\b.*\d+ (watts|minutes?))/.test(r.what.replace(/\bin \d+ seconds/, ''))) out.push({ s: r.s, state: 'said', what: `"${cutTo(r.what)}" names what comes and not how much` });
  return out;
}
/** A question stands there: it has the screen until it is answered. */
const asks = (t, small = false) => /\?( \||$)/.test(t) && (small || !/how many more/i.test(t));
/** A sheet or a panel lies over the workout: its own words count then. */
const covers = (m) => m.lines.some((l) => l.c !== undefined && /^(Close|Done reading|Back to (the )?(set|rest|workout))$/i.test(l.t) && !l.off);

const near = (moments, a, b) => moments.filter((m) => m.s >= a && m.s <= b);
/** The large clock of a moment, in seconds. */
const clockIn = (m) => { const l = m?.lines.filter((x) => !x.off && /^\d+:\d\d$/.test(x.t)).sort((a, b) => b.px - a.px)[0]; return l ? secOf(l.t) : null; };
/** Do the voice and the screen say the same? */
export function agree({ rows, moments }) {
  const out = [];
  // told to stop, every clock stops; told to go on, nothing says that it stands
  for (const r of rows.filter((x) => x.who === 'I SAY' && x.what === 'carry on')) out.push(...standing(near(moments, r.s + 5, rows.find((x) => x.s > r.s && x.who === 'I SAY')?.s ?? r.s + 5), (m) => blocks(m).filter((b) => /^paused\b/i.test(b)).map((b) => `goes on, and still says "${cutTo(b)}"`)));
  for (const r of rows.filter((x) => x.who === 'I SAY' && x.what === 'pause')) {
    const all = near(moments, r.s + 2, (rows.find((x) => x.s > r.s && x.who === 'I SAY')?.s ?? r.s) + 4).filter((m) => m.state === 'lift rest').map(clockIn).filter((c) => c !== null);
    const was = near(moments, r.s - 4, r.s + 0.4).filter((m) => m.state === 'lift rest').map(clockIn).findLast((c) => c !== null), is = all.at(-1);
    if (was != null && is != null && was - is > 9) out.push({ s: r.s, state: 'lift rest', what: `stopped, and the clock went on from ${clock(was)} to ${clock(is)}` });
  }
  for (const r of rows) {
    if (r.who !== 'IT SAYS') continue;
    const all = near(moments, r.s - 6, r.s + 8), text = all.map((m) => m.lines.map((l) => l.t).join(' ')).join(' ');
    const has = (n) => new RegExp(`(^|[^\\d:.])${n}(?![\\d:])`).test(text);
    const clocks = [...new Set([...text.matchAll(/\b(\d+:\d\d)\b/g)].map((m) => secOf(m[1])))];
    const wants = [...r.what.matchAll(/\b(\d+) (reps|watts|beats|pounds)\b|\b(\d+) to (?=\d+ watts)/g)].map((m) => m[1] ?? m[3]);
    for (const n of new Set(wants)) if (all.length && !/averaged|ten reps|best|record/i.test(sentenceWith(r.what, n)) && !has(n)) out.push({ s: r.s, state: all.at(-1).state, what: `the voice says ${n} and the screen never does: "${cutTo(sentenceWith(r.what, n))}"` });
    const left = Number(/^Rest (\d+)\./.exec(r.what)?.[1] ?? Number(/\b(\d+) minutes left in this/.exec(r.what)?.[1]) * 60);
    if (left && clocks.length && !clocks.some((c) => Math.abs(c - left) <= (left >= 120 ? 65 : LIMITS.clocks))) out.push({ s: r.s, state: all.at(-1).state, what: `the voice says ${clock(left)} and no clock on the screen does` });
  }
  out.push(...standing(moments, (m) => {
    const t = m.lines.filter((l) => !l.off).map((l) => l.t), bad = [];
    const go = t.map((x) => /^(\d+) to go$/.exec(x)?.[1]).find(Boolean), goal = /\b(\d+) reps\b/.exec(t.join(' | '))?.[1], did = t.find((x) => /^\d+$/.test(x));
    if (go && goal && did !== undefined && m.state === 'lift set' && Number(go) + Number(did) !== Number(goal)) bad.push(`${did} done and ${go} to go don't make ${goal}`);
    return bad;
  }));
  out.push(...standing(moments, (m) => { // so many minutes from now is the time it names; the walk begins on the hour (walk.mts)
    const [, min, end] = /\babout (\d+) min\b.*?\bdone by \d+:(\d\d)/i.exec(textOf(m)) ?? [], off = end && (((Number(end) - m.s / 60 - Number(min)) % 60) + 60) % 60;
    return end && Math.min(off, 60 - off) > 3 ? [`about ${min} min from now isn't the time it says it is done by`] : [];
  }));
  // one workout is one length, wherever the page says it before the start; a button may offer another, and with another day's workout on the screen ("Back to today") the plan's next one, named with its day, has its own
  let looked = false;
  const ownLength = (m) => { looked ||= /\bback to[\s|]+today/i.test(textOf(m)); const t = textOf({ lines: m.lines.filter((l) => l.c === undefined) }); return looked ? t.replace(/[^|]*\b(today|tomorrow|\w+day), about \d+ min\b/gi, '') : t; };
  const start = moments.findIndex((m) => m.state), told = new Map(), chosen = rows.findLast((r) => r.who === 'I COME BACK')?.s ?? -1; // another choice is another length
  for (const m of moments.slice(0, start < 0 ? moments.length : start).filter((x) => x.s > chosen)) for (const x of ownLength(m).matchAll(/\babout (\d+) min\b/gi)) if (!told.has(x[1])) told.set(x[1], m.s);
  const [first, ...more] = [...told];
  for (const [n, s] of more) if (Math.abs(n - first[0]) > 1) out.push({ s, state: 'before the start', what: `the workout takes about ${first[0]} min in one place and ${n} in another` });
  // what the voice calls lost isn't asked for, or shown as live, until it is back
  const LOST = [[/^(Heart rate lost|.*\bheart rate lost\b)/i, /heart rate back/i, /^\d+ bpm\b/], [/power lost/i, /power back/i, /\d+[–-]\d+ W\b/]];
  for (const [lost, back, shows] of LOST) for (const r of rows.filter((x) => x.who === 'IT SAYS' && lost.test(x.what))) {
    const end = rows.find((x) => x.s > r.s && x.who === 'IT SAYS' && back.test(x.what))?.s ?? r.s;
    out.push(...standing(near(moments, r.s + 2, end - 1), (m) => { const t = m.lines.filter((l) => !l.off).map((l) => l.t), next = t.findIndex((x) => /^next\b/i.test(x)); return t.slice(0, next < 0 ? undefined : next).filter((x) => shows.test(x)).map((x) => `lost by the voice, still on the screen: "${cutTo(x)}"`); }));
  }
  return out;
}
const sentenceWith = (t, n) => t.split(/(?<=[.?!]) /).find((x) => new RegExp(`\\b${n}\\b`).test(x)) ?? t;

/** Does what was announced come? */
export function promise({ moments }: { moments: Loose[], rows?: unknown[] }) {
  const out = [];
  for (let i = 1; i < moments.length; i += 1) {
    const [a, b] = [moments[i - 1], moments[i]];
    if (a.state !== 'lift rest' || b.state !== 'lift set') continue;
    const said = blocks(a).join(' | '), is = near(moments, b.s + 0.5, b.s + 3).map(textOf).join(' | ') || textOf(b);
    for (const [what, re] of [['set', /\b(?:set (\d+) of \d+)\b/i], ['reps', /\b(\d+) reps\b/], ['weight', /\b(\d+(?:\.\d+)?) (?:\| )?lb\b/]] as const) {
      const now = (t) => t.replace(/\bthen [|−\s]*\d+(\.\d+)?( lb)?/g, ''); // what comes after this set isn't this set's
      const [x, y] = [re.exec(now(nextIn(a) || said))?.[1], re.exec(now(is))?.[1]];
      if (x && y && x !== y) out.push({ s: b.s, state: b.state, what: `the rest announced ${what} ${x}, and ${what} ${y} came` });
    }
  }
  // every clock that runs down to the next step points at the same moment, whatever view it stands on
  const ends = moments.filter((m) => m.state.startsWith('ride')).flatMap((m) => {
    const t = blocks(m).join(' | ');
    return [...t.matchAll(/(?:next in|next · in) (\d+:\d\d)|(?<![\d:] ?of )\b(\d+:\d\d) left\b/gi)].map((x) => ({ s: m.s, state: m.state, end: m.s + secOf(x[1] ?? x[2]), say: x[0] }));
  });
  for (const e of ends) {
    const others = ends.filter((x) => x !== e && Math.abs(x.s - e.s) < 60 && x.say.replace(/\d/g, '') !== e.say.replace(/\d/g, ''));
    if (others.length && others.every((x) => Math.abs(x.end - e.end) > LIMITS.clocks) && !out.some((x) => x.state === e.state && x.kind === 'clock')) out.push({ kind: 'clock', s: e.s, state: e.state, what: `"${e.say}" points at another moment than the other clocks do` });
  }
  return out;
}
/** The part of a rest that is about the set to come. */
const nextIn = (m) => { const all = blocks(m), i = all.findIndex((b) => /\bset \d of \d|\bwarm-up\b/i.test(b)); return i < 0 ? '' : all.slice(Math.max(0, i - 1), i + 8).join(' | '); };

const still = (t) => t.replace(/\d+/g, '#');
/** Does everything I say or press get an answer? */
export function answer({ rows, moments }) {
  const out = [];
  for (const r of rows.filter((x) => x.who === 'I CHOOSE' && x.was === x.is)) out.push({ s: r.s, state: 'settings', what: `chose "${cutTo(r.what)}", and it stays as it was` });
  for (const r of rows.filter((x) => x.who === 'I SAY' && x.what === 'more time')) {
    const [a, b] = [near(moments, r.s - 8, r.s).map(clockIn).findLast((c) => c !== null), near(moments, r.s + 1, r.s + LIMITS.answer).map(clockIn).findLast((c) => c !== null)];
    if (a != null && b != null && b <= a) out.push({ s: r.s, state: 'lift rest', what: `asked for more time, and the clock says ${clock(b)} after ${clock(a)}` });
  }
  for (const r of rows) { // before: the last moment seen without it
    if (!['I SAY', 'I TAP', 'I HOLD'].includes(r.who)) continue;
    const i = r.m ?? moments.filter((m) => m.s < (r.t ?? r.s)).length, before = moments[i - 1], after = moments.slice(i).filter((m) => m.s <= r.s + LIMITS.answer);
    const had = before ? new Set(blocks(before).map(still)) : new Set();
    const moved = after.some((m) => m.state !== before?.state || blocks(m).some((b) => !had.has(still(b))) || blocks(m).length !== had.size);
    if (!after.length) continue; // the walk ends there
    if (!moved && !rows.some((x) => x.who === 'IT SAYS' && x.s >= r.s && x.s <= r.s + LIMITS.answer)) out.push({ s: r.s, state: before?.state ?? '', what: `${r.who === 'I SAY' ? 'said' : 'pressed'} "${cutTo(r.what)}", and nothing was seen or heard for ${LIMITS.answer} s` });
    if (r.who === 'I SAY' && r.what === 'done' && before?.state === 'lift set' && !after.some((m) => m.state !== 'lift set') && !rows.some((x) => x.who === 'IT SAYS' && x.s >= r.s && x.s <= r.s + LIMITS.answer)) out.push({ s: r.s, state: before.state, what: 'said "done", and the set goes on without a word' });
    if (r.who === 'I SAY' && r.what === 'ready' && before?.state && !near(moments, r.s, r.s + 20).some((m) => m.state === 'lift set')) out.push({ s: r.s, state: before.state, what: 'said "ready", and no set begins' });
  }
  return out;
}

const mine = (rows, s) => rows.some((r) => (['I SAY', 'I TAP', 'I HOLD'].includes(r.who) && s - r.s >= -0.6 && s - r.s < 3) || (/^I (CHOOSE|LOOK)$/.test(r.who) && Math.abs(s - r.s) < 9));
/** Is there time to take it in, and is it said once? */
export function time({ rows, moments }) {
  const out = [], says = rows.filter((r) => r.who === 'IT SAYS'), words = (t) => t.split(/\s+/).filter((w) => /[a-z]{2}/i.test(w)).length;
  says.forEach((r, i) => {
    const parts = r.what.split(/(?<=[.?!]) /).filter((x) => words(x) >= 1 && x.length > 4);
    const twice = parts.find((x, k) => parts.indexOf(x) !== k);
    if (twice) out.push({ s: r.s, state: 'said', what: `"${cutTo(twice)}" is said twice in one breath` });
    const again = says.slice(0, i).find((x) => r.s - x.s < LIMITS.again && words(r.what) > 2 && x.what === r.what && !rows.some((y) => y.who === 'I SAY' && y.what === 'back' && y.s >= x.s && y.s <= r.s)); // taken back, it is asked anew
    if (again) out.push({ s: r.s, state: 'said', what: `"${cutTo(r.what)}" is said again after ${Math.round(r.s - again.s)} s` });
  });
  const up = new Map();
  moments.forEach((m, i) => {
    const now = new Set(blocks(m).map(still));
    for (const [t, from] of up) if (!now.has(t)) {
      const stood = m.s - from.s, need = words(t) / LIMITS.read;
      up.delete(t);
      if (words(t) >= 3 && stood < need && !mine(rows, m.s) && m.state === from.state && !from.first) out.push({ s: from.s, state: m.state, what: `"${cutTo(t)}" is gone after ${stood.toFixed(1)} s, and takes ${need.toFixed(1)} to read` });
    }
    for (const t of now) if (!up.has(t)) up.set(t, { s: m.s, state: m.state, first: !i });
  });
  return out;
}

/** Does what can't be undone look like the one to press? */
export function safe({ moments }) {
  return standing(moments, (m) => {
    const all = m.lines.filter((l) => l.c !== undefined && !l.off), loud = (l) => (l.f ?? 1) * 1;
    return all.filter((l) => /^(discard|delete|remove|erase|throw)/i.test(l.t) && loud(l) > 1.5 && all.every((o) => o.c === l.c || loud(o) <= loud(l))).map((l) => `"${l.t}" stands out more than anything else to press`);
  });
}

/** Is everything I did there at the end? What was lifted is counted from outside, set by set, and held against what was written down. */
export function kept({ rows, moments, kept: store }) {
  const out = rows.filter((r) => r.lost?.length).map((r) => ({ s: r.s, state: 'settings', what: `not kept when the page is opened again: ${r.lost.join(', ')}` })), did = [];
  for (let i = 1; i < moments.length; i += 1) {
    const [a, b] = [moments[i - 1], moments[i]];
    if (a.state !== 'lift set' || b.state === 'lift set' || !rows.some((r) => r.who === 'I SAY' && r.what === 'done' && Math.abs(b.s - r.s) < 6)) continue;
    const GOAL = /\b(\d+) reps\b|\/ (\d+)\b/, t = moments.slice(Math.max(0, i - 12), i).map(textOf).find((x) => GOAL.test(x)) ?? '', goal = GOAL.exec(t);
    const next = moments.slice(i).find((m) => m.state === 'lift set')?.s ?? Infinity, fewer = rows.find((r) => r.who === 'I SAY' && r.s > b.s && r.s < next && /^I got \d+$/.test(r.what)); // what he said he did counts, not what was asked
    did.push({ warm: /\bwarm-up\b/i.test(t), reps: Number(fewer?.what.slice(6) ?? goal?.[1] ?? goal?.[2]), lb: /\b(\d+(?:\.\d+)?) lb\b/.exec(t)?.[1] ?? null });
  }
  const said = Object.values<string>(store).map((v) => { try { return JSON.parse(v); } catch { return null; } }).find((v) => Array.isArray(v?.sessions))?.sessions.at(-1);
  const end = moments.at(-1)?.s ?? 0, work = did.filter((d) => !d.warm);
  if (did.length) {
    if (!said) out.push({ s: end, state: 'saved', what: `${work.length} sets were done, and no workout is kept` });
    else {
      const reps = work.reduce((n, d) => n + d.reps, 0), text = said.lifts.map((l) => l.sets).join(' ');
      if (said.setsDone !== work.length) out.push({ s: end, state: 'saved', what: `${work.length} sets were done, and ${said.setsDone} are kept` });
      else if (said.reps !== reps) out.push({ s: end, state: 'saved', what: `${reps} reps were done, and ${said.reps} are kept` });
      for (const lb of new Set(work.map((d) => d.lb).filter(Boolean))) if (!new RegExp(`\\b${lb.replace('.', '\\.')} lb`).test(text)) out.push({ s: end, state: 'saved', what: `${lb} lb was lifted, and isn't in what is kept` });
    }
  }
  const save = rows.find((r) => r.who === 'I TAP' && /^Save/.test(r.what)), ridden = moments.filter((m) => m.state.startsWith('ride')).at(-1);
  const clockOf = ridden && blocks(ridden).join(' | ').match(/\b(\d+:\d\d)\b[ |]*of \d+:\d\d/)?.[1];
  if (save && clockOf) {
    const t = near(moments, save.s, save.s + 6).map(textOf).join(' | '), has = [...t.matchAll(/\b(\d+:\d\d)\b/g)].some((x) => Math.abs(secOf(x[1]) - secOf(clockOf)) <= 30);
    if (!/\bsaved\b/i.test(t)) out.push({ s: save.s, state: 'saved', what: 'saved the ride, and nothing says that it was' });
    else if (!has) out.push({ s: save.s, state: 'saved', what: `${clockOf} was ridden, and the saved ride doesn't say so` });
  }
  return out;
}

export const QUESTIONS = { see, know, agree, promise, answer, time, kept, safe };

/** Every moment of a walk, packed: ten times smaller, and as text, or a look doesn't bring it home. */
export const SEEN = 'seen.gz.txt';

/** @param dir a walk's folder */
export function ask(dir: string): {q: string, s: number, state: string, what: string}[] {
  const lines = (t) => t.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const it = { rows: lines(readFileSync(join(dir, 'walk.jsonl'), 'utf8')), moments: lines(gunzipSync(Buffer.from(readFileSync(join(dir, SEEN), 'utf8'), 'base64')).toString()), kept: existsSync(join(dir, 'kept.json')) ? JSON.parse(readFileSync(join(dir, 'kept.json'), 'utf8')) : {} };
  return Object.entries(QUESTIONS).flatMap(([q, f]) => f(it).map((x) => ({ q, ...x }))).filter((x) => !ALLOWED.some(([q, re]) => q === x.q && re.test(x.what))).sort((a, b) => a.s - b.s);
}

/** A fault without what differs from one walk to the next: its second, and the numbers of a live reading. */
const sameFault = (b) => `${b.q} ${b.state} ${b.what.replace(/\d+(\.\d+)? s\b/g, '# s')}`;
const show = (bad) => bad.map((b) => `${b.q.padEnd(8)} ${clock(b.s)} ${b.state ? `(${b.state}) ` : ''}${b.what}`).join('\n');

/** Every walk, and each asked: a page that says no is walked once more, and only what is wrong both times is a fault. */
export async function askAll(out): Promise<Record<string, Loose[]>> {
  const [{ walk }, { cover }] = await Promise.all([import('./walk.mts'), import('./kinds.mts')]);
  const told: Loose = {};
  const go = async (name, o) => {
    const once = async (n) => { const dir = join(out, `${name}-${n}`); await walk({ out: dir, asked: true, ...o }).catch(() => walk({ out: dir, asked: true, ...o })); return ask(dir); }; // a walk loses its way now and then
    const first = await once(1);
    if (!first.length) { told[name] = []; return; }
    const again = new Set((await once(2)).map(sameFault));
    told[name] = first.filter((b) => again.has(sameFault(b)));
  };
  for (const { id } of cover()) await go(`workout ${id}`, { as: 'lift', size: '1512x860', onLaptop: true, day: id }); // one at a time: side by side on one machine a walk loses its way
  await go('workout with detours, on a phone', { as: 'lift', errands: true });
  await go('ride', { as: 'ride' });
  return told;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  if (a.includes('--walk')) {
    const told = await askAll(a.includes('--out') ? a[a.indexOf('--out') + 1] : mkdtempSync(join(tmpdir(), 'asked-')));
    for (const [name, bad] of Object.entries(told)) console.log(`${bad.length ? '✗' : '✓'} ${name}${bad.length ? `\n${show(bad)}` : ''}`);
    process.exit(Object.values(told).some((b) => b.length) ? 1 : 0);
  }
  const bad = ask(a[0]);
  console.log(a.includes('--json') ? JSON.stringify(bad) : show(bad) || 'Every question is answered with yes.');
  process.exitCode = bad.length ? 1 : 0;
}
