#!/usr/bin/env node
/**
 * Eight plain questions a person could ask at any moment, asked of every moment of a walk by a script (ADR 0131). They come before any paid reader: a page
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
 *   node tools/critic/questions.mjs <walk folder> [--json]       exit 1 when a question is answered with no
 *
 * Each fault: {q, s, state, what}. The moment is in it, so a broad question still says where. Today's pages pass all of them; what is let through is in ALLOWED, with why.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Our own numbers, each set so that today's pages pass and the first set of planted faults doesn't (docs/critics.md). */
export const LIMITS = {
  /** Seconds a fault has to stand to be met: less is a screen changing over. */ met: 1,
  /** Words against their ground, 1 to 21. WCAG 2.2 asks 3 for large letters and 4.5 for others; what is dead or decoration may be fainter. */ faint: 3,
  /** Smallest letters, px. */ small: 10,
  /** Share of the smaller of two lines that may lie on the other. */ printed: 0.25,
  /** Seconds to hear or see that something was heard. */ answer: 4,
  /** Words a second that somebody reads on a screen: 238 a minute (Brysbaert 2019), and half a second to look up. */ read: 4,
  /** Seconds in which the same sentence isn't said again. */ again: 12,
  /** Seconds two clocks for one moment may differ. */ clocks: 5,
};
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
    const bad = m.missed.map((x) => `can't be pressed: ${x}`), on = m.lines.filter((l) => !l.off);
    for (const l of on) {
      if (l.lid) bad.push(`"${cutTo(l.t)}" lies under ${l.lid}`);
      if (l.cut) bad.push(`"${cutTo(l.t)}" is cut off`);
      if (l.con !== null && l.con < LIMITS.faint && !l.dead) bad.push(`"${cutTo(l.t.replace(/\d+/g, '#'))}" is too faint`);
      if (l.px < LIMITS.small) bad.push(`"${cutTo(l.t.replace(/\d+/g, '#'))}" is ${l.px} px small`);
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
