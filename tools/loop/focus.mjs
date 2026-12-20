#!/usr/bin/env node
/**
 * Product-line focus for the ranking (metrics/focus.json): while a focus is
 * in force, items of the demoted line rank below items of the lead line.
 * Owner, Dec 19: strength is lesser priority until after the Monday usage
 * reset; concentrate on cycling. sparks.mjs scales a demoted spark's score
 * by `factor` (default 0.25); next.mjs does the same to the grow lane's rank
 * and moves demoted fix-lane items after the rest. Nothing is hidden or
 * rewritten, and the focus ends by itself once `until` passes.
 *
 *   focus.json: {"lead", "demote", "until" (ISO time), "why", "factor"?}
 *   node tools/loop/focus.mjs            the lap card's focus line, or nothing
 *
 * Dependency-free; every function but loadFocus() is pure.
 */
import { readFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const FILE = new URL('../../metrics/focus.json', import.meta.url);
export const FACTOR = 0.25;

/** Streams and words that name each line (strength: stream ids, pages and lifting words). */
export const LINES = {
  strength: {
    streams: ['strength', 'st', 'legs', 'lift'],
    text: /\b(strength|lifts?|lifting|lifters?|sets|reps|bench|dumbbells?|squats?|press|curls?)\b|strength\.html|src\/strength\//i,
    files: /strength\.html|src\/strength\/|strength\.css|test\/strength\//i,
  },
};

/** Read metrics/focus.json; null when absent or broken. */
export function loadFocus(file = FILE) {
  try { return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null; } catch { return null; }
}

/** Is the focus in force on a day/time? A date-only `on` counts as noon UTC that day. */
export function active(focus, on = new Date()) {
  if (!focus?.demote || !focus.until || !LINES[focus.demote]) return false;
  const t = on instanceof Date ? on.getTime() : Date.parse(String(on).length <= 10 ? `${on}T12:00:00Z` : on);
  return Number.isFinite(t) && t < Date.parse(focus.until);
}

/**
 * Does an item (finding, spark or lane entry) belong to the demoted line?
 * Its stream decides when it has one: a demoted stream is demoted; another
 * stream (W3, kit) is that stream's work, demoted only if it names the
 * line's pages or files. With no stream, the line's words decide.
 */
export function demoted(item, focus) {
  const line = LINES[focus?.demote];
  if (!line || !item) return false;
  const text = [item.where, item.task, item.what, item.plain].filter(Boolean).join(' ');
  if (item.stream) return line.streams.includes(String(item.stream).toLowerCase()) || line.files.test(text);
  return line.text.test(text);
}

/** Score multiplier for an item on a day: focus.factor (0.25) when demoted and in force, else 1. */
export function weight(item, focus, on = new Date()) {
  return active(focus, on) && demoted(item, focus) ? Number(focus.factor ?? FACTOR) : 1;
}

/** An ISO time as the owner reads it: "Mon, Dec 21, 10 PM Central". */
export const when = (iso) => `${new Date(iso).toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric' })} Central`;

/** One line for the lap card, or null when no focus is in force. */
export function line(focus, on = new Date()) {
  if (!active(focus, on)) return null;
  return `Focus: ${focus.lead} leads until ${when(focus.until)}; ${focus.demote} ranked below`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) { const l = line(loadFocus()); if (l) console.log(l); }
