#!/usr/bin/env node
/**
 * Can a rider find it from the front door? (review lens information-architecture, ADR 0017)
 * For each thing a rider may want: does the front door lead to its page, in a word they'd look for?
 * On Dec 22 the sign-in page passed every other check and could not be found: its only door read
 * "Only on this device. Keep a copy on all of yours".
 *
 *   node tools/loop/doors.mjs          one line per goal: ok or MISS (exit 1 on a MISS); --json for agents
 *
 * A new feature or page adds its goal here. Reads source text only: no browser, no tokens. A pass says the
 * word is there, not that anyone sees it; the lens's fresh reader checks that.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const ROOT = new URL('../../', import.meta.url);
/** The files that write the front door: its page, its list of apps, and the line about your devices. */
export const FRONT = ['index.html', 'src/apps/list.js', 'src/apps/draw.js', 'src/home/follow.js'];

/** What a rider wants, the page that has it, and the words any one of which they'd look for. */
export const GOALS = [
  { want: 'ride with my own bike', page: 'ride.html', words: ['ride', 'bike'] },
  { want: 'try it without a bike', page: 'ride.html', words: ['try', 'demo'] },
  { want: 'do a lifting workout', page: 'strength.html', words: ['lift', 'strength'] },
  { want: 'pick dinner together', page: 'dinner.html', words: ['dinner'] },
  { want: 'see my day', page: 'today.html', words: ['today', 'my day'] },
  { want: 'sign in, to have my rides on all my devices', page: 'devices.html', words: ['sign in', 'log in', 'account'] },
];

/** A file's words and links, without its comments. */
export const uncommented = (text) => text.replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');

/**
 * Every goal with whether a front-door file both links to its page and holds one of its words in text a rider reads.
 * @param {Record<string, string>} files name to source @param {typeof GOALS} [goals]
 * @returns {Array<{want: string, page: string, ok: boolean, why: string}>}
 */
export function doors(files, goals = GOALS) {
  const shown = Object.values(files).map(uncommented).map((t) => ({
    t,
    // quoted strings and text between tags; a quoted string with no space or capital is code (an id, a path), not words
    read: [...t.matchAll(/'((?:[^'\\\n]|\\.)*)'|"([^"\n]*)"|>([^<>{}]+)</g)].map((m) => m[1] ?? m[2] ?? m[3]).filter((s) => /[ A-Z]/.test(s) && !/[<=]/.test(s)).join('\n').toLowerCase(),
  }));
  return goals.map(({ want, page, words }) => {
    const linked = shown.filter((f) => f.t.includes(page));
    const word = words.find((w) => linked.some((f) => new RegExp(`\\b${w}`).test(f.read)));
    const why = !linked.length ? `no door to ${page}` : word ? `"${word}"` : `a door to ${page}, but it never says ${words.join(', ')}`;
    return { want, page, ok: Boolean(word), why };
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const rows = doors(Object.fromEntries(FRONT.map((f) => [f, readFileSync(new URL(f, ROOT), 'utf8')])));
  console.log(process.argv.includes('--json') ? JSON.stringify(rows, null, 2) : rows.map((r) => `${r.ok ? 'ok  ' : 'MISS'} ${r.want}: ${r.why}`).join('\n'));
  process.exitCode = rows.every((r) => r.ok) ? 0 : 1;
}
