/**
 * Group ride: the data two riders share, kept apart from how it travels.
 *
 * One rider hosts and others join. Each phone sends a small packet about
 * once a second, and every phone keeps a room of the riders it has heard
 * from. The link between phones (a code you scan, or an invite link through
 * an online service) only has to carry these packets as text, so either can
 * plug in later without touching this file or the screen.
 *
 * Why these fields: riders have different FTPs and heart rates, so raw
 * watts and bpm say little about who is working harder. Each rider's share
 * of their own FTP and max heart rate does, and the zone that share falls
 * in says whether you're riding together. Watts and bpm ride along for
 * anyone who wants them.
 *
 *   makePacket  your numbers this second, as a packet
 *   readPacket  a packet from another phone, checked and clamped; anything
 *               malformed is dropped, and names are plain text only
 *   createRoom  the riders you've heard from, with a stale flag when a
 *               rider's packets stop arriving
 *   rows        the room as display rows, you first
 */

import { POWER_ZONES, zoneIndex } from './zones.js';
import { NONE } from './kit/read/reading.js';

/** Packet format version: a phone ignores packets from another version. */
export const VERSION = 1;
/** A rider not heard from for this long shows as signal lost, in ms. */
export const STALE_MS = 5000;
/** A rider not heard from for this long leaves the room, in ms. */
export const GONE_MS = 60000;
/** Most riders a room holds, you included. */
export const MAX_RIDERS = 6;

const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null);
const round2 = (v) => (v === null ? null : Math.round(v * 100) / 100);

/**
 * Your numbers this second, as a packet to send.
 * @param {string} id this phone's rider id
 * @param {string} name what other riders see
 * @param {{watts: number|null, hr: number|null, rpm: number|null}} live
 * @param {{power: number, hr: number}} anchors your FTP and max heart rate
 * @param {number} [now] ms
 */
export function makePacket(id, name, live, anchors, now = Date.now()) {
  const pct = live.watts && anchors.power ? live.watts / anchors.power : null;
  const hrPct = live.hr && anchors.hr ? live.hr / anchors.hr : null;
  return {
    v: VERSION, id, n: name, t: now,
    p: round2(pct), w: live.watts ? Math.round(live.watts) : null,
    h: round2(hrPct), b: live.hr ? Math.round(live.hr) : null,
    c: live.rpm ? Math.round(live.rpm) : null,
  };
}

/**
 * A packet from another phone, checked. Returns null for anything that
 * isn't a packet of this version, so a bad or hostile packet changes
 * nothing. Numbers are clamped to what a rider can do; the name keeps
 * letters, digits, spaces and a little punctuation, at most 12 characters.
 * @param {string|object} raw
 */
export function readPacket(raw) {
  let o = raw;
  if (typeof raw === 'string') {
    if (raw.length > 400) return null;
    try { o = JSON.parse(raw); } catch { return null; }
  }
  if (!o || typeof o !== 'object' || o.v !== VERSION) return null;
  const id = typeof o.id === 'string' ? o.id.replace(/[^\w-]/g, '').slice(0, 24) : '';
  if (!id) return null;
  const n = typeof o.n === 'string' ? o.n.replace(/[^\p{L}\p{N} .'-]/gu, '').trim().slice(0, 12) : '';
  return {
    id, n: n || 'Rider', t: num(o.t, 0, 1e14) ?? 0,
    p: round2(num(o.p, 0, 3)), w: num(o.w, 0, 2500), h: round2(num(o.h, 0, 1.1)),
    b: num(o.b, 25, 240), c: num(o.c, 0, 200),
  };
}

/**
 * The riders this phone has heard from.
 * @param {string} selfId
 */
export function createRoom(selfId) {
  /** @type {Map<string, {pkt: ReturnType<typeof readPacket>, heard: number}>} */
  const riders = new Map();
  return {
    selfId,
    riders,
    /** Take a packet, yours or another phone's, heard at `now`. */
    hear(pkt, now = Date.now()) {
      if (!pkt) return false;
      if (!riders.has(pkt.id) && riders.size >= MAX_RIDERS) return false;
      riders.set(pkt.id, { pkt, heard: now });
      return true;
    },
    /** Drop riders gone longer than GONE_MS. */
    sweep(now = Date.now()) {
      for (const [id, r] of riders) if (id !== selfId && now - r.heard > GONE_MS) riders.delete(id);
    },
  };
}

/**
 * The room as display rows, you first, then others in the order they joined.
 * @param {ReturnType<typeof createRoom>} room
 * @param {number} [now] ms
 * @returns {{id: string, name: string, you: boolean, stale: boolean,
 *   pct: string, watts: string, hr: string, bpm: string, rpm: string, zone: number,
 *   zoneFrac: number}[]} zoneFrac: how far through the zone, 0 to 1; the top zone runs to 160% of FTP, as on the gauges
 */
export function rows(room, now = Date.now()) {
  const out = [];
  for (const [id, { pkt, heard }] of room.riders) {
    const you = id === room.selfId;
    const stale = !you && now - heard > STALE_MS;
    const zone = pkt.p ? zoneIndex(pkt.p, 1, POWER_ZONES) : -1;
    const z = POWER_ZONES[zone];
    out.push({
      id, you, stale, zone,
      zoneFrac: z ? Math.min(1, Math.max(0, (pkt.p - z.lo) / (Math.min(z.hi, 1.6) - z.lo))) : 0,
      name: you ? 'You' : pkt.n,
      pct: pkt.p ? `${Math.round(pkt.p * 100)}%` : NONE,
      watts: pkt.w ? `${pkt.w} W` : '',
      hr: pkt.h ? `${Math.round(pkt.h * 100)}%` : NONE,
      bpm: pkt.b ? `${pkt.b} bpm` : '',
      rpm: pkt.c ? String(pkt.c) : NONE,
    });
  }
  return out.sort((a, b) => b.you - a.you);
}

/**
 * One line on how the riders sit against you: together when everyone is in
 * your power zone, otherwise who is how many zones away.
 * @param {ReturnType<typeof rows>} list
 */
export function together(list) {
  const me = list.find((r) => r.you);
  const others = list.filter((r) => !r.you && !r.stale && r.zone >= 0);
  if (!me || me.zone < 0 || !others.length) return { text: '', all: false };
  const off = others.filter((r) => r.zone !== me.zone);
  if (!off.length) return { text: `Together in Z${me.zone + 1}`, all: true };
  const r = off[0];
  const d = r.zone - me.zone;
  const text = `${r.name} ${Math.abs(d)} zone${Math.abs(d) > 1 ? 's' : ''} ${d > 0 ? 'harder' : 'easier'}`;
  return { text: off.length > 1 ? `${text}, +${off.length - 1} more` : text, all: false };
}
