/**
 * The made-up people who go through the whole first workout (first-lift.mts), and the one engine that lives it for them in the page.
 *
 * Each does ordinary things to an ordinary body: they pick the weight up, lie down, do so many reps, put it down, get their breath.
 * What they really did is written down beside what the app kept, so a rep or a weight that comes out wrong is found by arithmetic
 * and not by a reader. Nobody here is a real person: every number is made up.
 *
 * A lifter: {
 *   start: the words after "What do you usually lift?";  setUp: seconds to get a new lift ready;  handy: seconds back to a lift already set up
 *   getIn: seconds from picking the weight up to the first rep;  rep: seconds a rep, or 'count' to move with the screen's own count
 *   reps(n, k): reps really done of the n asked for, on the k-th set;  left: reps they had in them still
 *   down: seconds from the last rep to "done";  think: seconds before they answer;  tells: they say an odd count with "done"
 *   blind: lifts whose sets they can't see the screen in
 *   says: { "<k>:set"|"<k>:rest": [[seconds in, words, what it makes true?]] }  a line starting with "!" is not for the coach
 *   away: { k: seconds before they are back };  breaks: { "<k>:set"|"<k>:rest": { at, what: 'sleep'|'offline'|'reload', sec } }
 *   quit: end after this many sets, by voice }
 */
const usual = 'bench thirty five and rows forty';
const all = (n) => n;
/** Everybody unless they say otherwise: moves with the count, does what is asked, answers when spoken to. */
const PLAIN = { start: usual, setUp: 45, handy: 0, rep: 'count', getIn: 8, reps: all, left: 2, down: 5, think: 2, says: {}, away: {}, breaks: {} };

export const LIFTERS = {
  plain: { ...PLAIN, who: 'does everything right' },
  beginner: { ...PLAIN, who: 'a beginner who reads nothing: goes only by the picture, the big number and the voice, and never says a word it did not teach', start: 'start light', setUp: 80, think: 4, readsNothing: true },
  talker: { ...PLAIN, who: 'talks over the coach, and to somebody else in the room', think: 0, over: true, says: {
    '1:rest': [[3, 'two left'], [12, '!no the blue one, it is in the kitchen']], '3:rest': [[1, 'what weight is next'], [30, '!yeah I am nearly done']], '5:rest': [[0.6, 'that was easy']],
    '7:rest': [[2, 'how long have I got left'], [9, 'two left']], '9:rest': [[14, '!ten more minutes and then we go']], '11:rest': [[1, 'two left']] } },
  floor: { ...PLAIN, who: 'cannot see the TV while lying down or bent over: hears only', blind: ['bench', 'incline', 'row', 'floor', 'dead bug', 'thrust', 'bridge'], rep: 3, getIn: 14 },
  slow: { ...PLAIN, who: 'takes too long over everything', setUp: 150, handy: 45, rep: 5, getIn: 25, down: 12, think: 9, away: { 6: 400 } },
  early: { ...PLAIN, who: 'stops short of the reps, does not always say so, and ends the workout early', reps: (n, k) => (k % 3 === 1 ? Math.max(1, Math.round(n / 3)) : k % 3 === 2 ? n - 2 : n), left: 0, quit: 9 },
  more: { ...PLAIN, who: 'goes on past the number and says so', reps: (n, k) => n + (k % 2 ? 3 : 1), left: 1, rep: 3, tells: true },
  silent: { ...PLAIN, who: 'the microphone is on and hears nothing', deaf: true },
  offline: { ...PLAIN, who: 'the laptop loses the internet in the third set and gets it back nine minutes later', breaks: { '3:set': { at: 20, what: 'offline', sec: 540 } } },
  sleeper: { ...PLAIN, who: 'the laptop sleeps in a rest, again in a set, and the page is opened again near the end', breaks: { '4:rest': { at: 20, what: 'sleep', sec: 180 }, '7:set': { at: 25, what: 'sleep', sec: 420 }, '10:set': { at: 22, what: 'reload' }, '11:rest': { at: 15, what: 'reload' } } },
  notes: { ...PLAIN, who: 'says what to change while lifting, and wants none of it to get in the way', says: {
    '2:set': [[22, 'the twelve on that screen looked odd', { note: true }]], '1:rest': [[41, 'the last seconds crept up on me', { note: true }]],
    '4:rest': [[20, 'eight more would have been fine', { note: true }]], '6:set': [[3, 'the drawing faces the wrong way', { note: true }]],
    '7:rest': [[12, 'so I was thinking', { note: true }], [16, 'the rest is sort of long here', { note: true }], [21.5, 'and it could show me seven things at once', { note: true }], [27, 'or ten I do not know', { note: true }], [33, 'anyway that is the idea', { note: true }]],
    '9:set': [[30, 'I do not like that picture', { note: true }]], '11:set': [[24, 'the voice is too loud when I lie down', { note: true }]], '12:rest': [[50, 'I have an idea it could dim the lights', { note: true }]] } },
  pauser: { ...PLAIN, who: 'pauses by voice at five different moments, a minute each', pauses: { '2:set': 24, '3:rest': 20, '5:rest': 41, '6:set': 4, '10:set': 60 }, away: {} },
  misspeaks: { ...PLAIN, who: 'says a wrong number and puts it right', says: {
    '1:rest': [[14, 'I got nine'], [20, 'no, I got thirteen']], '5:rest': [[13, 'four left'], [19, 'no, two left']], '6:rest': [[12, 'make it fifty'], [20, 'no, make it fifteen', { hands: 15 }]],
    '8:rest': [[13, 'got twelve'], [19, 'I mean ten', { reps: 10 }]], '10:rest': [[15, 'I used twenty five'], [23, 'no, I used twenty', { used: 20 }]] } },
};

/** One of endless ordinary people, the same for the same seed: a body, a pace, and a few things that happen. */
export function anyone(seed: number) {
  let a = seed * 2654435761 >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const from = (lo, hi, by = 1) => lo + Math.round((rnd() * (hi - lo)) / by) * by;
  const one = (list) => list[Math.floor(rnd() * list.length)];
  const says: Loose = {};
  const breaks: Loose = {};
  const away: Loose = {};
  const add = (at, line) => { (says[at] ??= []).push(line); says[at].sort((x, y) => x[0] - y[0]); };
  const talk = ['what is next', 'how long is left', 'two left', 'that was heavy', 'more time', '!not now I am busy', '!yes ten minutes', 'say that again', 'the seven looked small', 'I would like it darker', 'three was too loud'];
  for (let n = from(3, 9); n; n -= 1) add(`${from(1, 14)}:${rnd() < 0.7 ? 'rest' : 'set'}`, [from(1, 60), one(talk)]);
  if (rnd() < 0.3) away[from(2, 12)] = from(60, 420, 10);
  if (rnd() < 0.3) breaks[`${from(2, 13)}:${rnd() < 0.6 ? 'rest' : 'set'}`] = { at: from(4, 30), what: one(['sleep', 'reload', 'reload']), sec: from(20, 500, 10) };
  const odd = Array.from({ length: 60 }, () => (rnd() < 0.25 ? from(-6, 4) : 0));
  const left = from(0, 4);
  return { ...PLAIN, who: `anyone, seed ${seed}`, start: one([usual, 'not sure', 'bench thirty', 'rows twenty five and bench forty']), setUp: from(20, 110), handy: from(0, 30), getIn: from(5, 20), rep: rnd() < 0.55 ? 'count' : from(2, 5, 0.5), reps: (n, k) => Math.max(1, n + odd[k % 60]), tells: rnd() < 0.7, left, down: from(2, 10), think: from(1, 9, 0.5), over: rnd() < 0.3, says, breaks, away, ...(rnd() < 0.15 && { quit: from(4, 12) }) };
}

/** One set as the lifter did it. lb: what was in the hands; told, toldLeft: the coach has heard the number, and how many were left. */
type Did = { k: number; lift: string; set: string; asked: number; sides: number; did: number; lb: number; left: number; told?: boolean; toldLeft?: boolean };
/** How far the lifter is, kept on the page between two turns of its clock. did: when each thing was said or done in this stretch, and how often. */
export type Gym = {
  from: number; minute: number; since?: number; log: { s: number; who: string; what: string }[]; saysAt: number; line?: string; key: string; place?: string; look?: number; films?: string[]; did: Record<string, number>;
  sets: Did[]; k: number; setName?: string; ready?: boolean; first?: number; pace?: number; doneAt?: number; secondSide?: boolean; toldLb?: number; want?: number; hands?: number; taps: number; notes: object[]; gap?: () => boolean;
  back?: boolean; wasIn?: string; broke: Record<string, boolean>; offTill?: number; pauses: number; held?: { at: number; on: boolean; was: string; back?: number }; stood?: boolean; answered?: object; said?: { reply: string; at: number; n: number; on: boolean };
};

/** Runs in the page as text, so it imports nothing. Turns the clock until something wants the outside (a picture, a break) or it is over. */
export async function live(o) {
  const r = window.rehearsal;
  const $ = (id) => document.getElementById(id);
  const shown = (e) => Boolean(e?.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) && e.getClientRects().length);
  const text = (id) => ($(id)?.innerText ?? '').replace(/\s+/g, ' ').trim();
  const g = (window.gym ??= { ...o.carry, saysAt: r.says.length, did: {}, key: '' });
  const p = o.lifter;
  const now = () => Math.round((r.now() - g.from) / 100) / 10;
  const note = (who, what, more?) => g.log.push({ s: now(), who, what, ...more });
  const say = (words, { again = false }: { again?: boolean|'gap' } = {}) => {
    const line = words.startsWith('!') ? words.slice(1) : words;
    note(words.startsWith('!') ? 'SAYS TO SOMEONE ELSE' : 'SAYS', line, again ? { again } : {});
    if (p.deaf) return;
    const had = r.ear.lost.length;
    r.ear.say(line);
    g.gap = () => r.ear.lost.length > had; // some of it fell between two sessions of the microphone, as in Chrome
  };
  const out = (o2) => ({ at: now(), ...o2 });
  const words = () => {
    const got = [];
    const part = ['summary', 'live', 'pick'].map($).find(shown);
    const walk = (n) => { for (const c of n.children) { if (!(c instanceof HTMLElement) || !shown(c)) continue; if ([...c.childNodes].some((x) => x.nodeType === 3 && (x as Text).data.trim())) got.push(c.innerText.replace(/\s+/g, ' ').trim()); else walk(c); } };
    if (part) walk(part);
    return got;
  };
  /** The same screen while only its clocks and counts move. */
  const still = (x) => x.replace(/START IN \d+|start in \d+/g, 'START IN n').replace(/\d+:\d\d/g, 'm:ss');
  // the set's own weight: beside a warm-up the page also says what it leads up to, "Warm-up 1 of 2, then 35 lb", and that one is not to be picked up yet
  const lbs = (t) => { const m = /(?<!then )(?<![\d.])(\d+(?:\.\d+)?) ?lb/i.exec(t); return m ? Number(m[1]) : null; };
  const label = () => text('label');
  const setOf = () => /(warm-up|set) (\d+) of (\d+)/i.exec(g.setName ?? '')?.slice(1, 3).join(' ').toLowerCase();

  const end = g.from + 75 * 60000;
  while (r.now() < end) {
    await r.run(250);
    for (; g.saysAt < r.says.length; g.saysAt += 1) { const x = r.says[g.saysAt]; g.log.push({ s: Math.round((x.at - g.from) / 100) / 10, who: 'COACH', what: x.text }); if (/dial (?:both|it|one)[^.]*? to ([\d.]+)|([\d.]+) pounds/i.test(x.text)) { const m = /dial (?:both|it|one)[^.]*? to ([\d.]+)|([\d.]+) pounds/i.exec(x.text); g.toldLb = Number((m[1] ?? m[2]).replace(/\.$/, '')); } }
    const screen = shown($('summary')) ? 'summary' : shown($('still')) ? 'still' : shown($('live')) ? $('live').dataset.screen : 'pick';
    const seen = words();
    const line = seen.map(still).join(' | ');
    if (line !== g.line) {
      const was = (g.line ?? '').split(' | ');
      const is = line.split(' | ');
      const come = seen.filter((x) => !was.includes(still(x)));
      const gone = was.filter((x) => !is.includes(x));
      const small = come.concat(gone).every((x) => /^\d+$|^\/ \d+\+? reps$|m:ss|^$/.test(still(x)));
      note('SCREEN', small ? '' : seen.join(' | '), { is: screen, ...(small ? { count: come.join(' ') } : { came: come, gone }) });
      if (small) g.log.pop();
      g.line = line;
    }
    const key = `${screen}|${text('exercise')}|${label().replace(/start in \d+/i, '')}|${screen === 'rest' ? text('next') : ''}|${shown($('usual')) ? 'usual' : ''}|${shown($('ask-box')) ? 'ask' : ''}`;
    if (key !== g.key) {
      const place = `${screen}|${screen === 'set' ? `${text('exercise')}${/(warm-up|set) \d+ of \d+/i.exec(label())?.[0] ?? g.setName ?? ''}` : ''}`;
      if (place !== g.place) { // a new stretch of the workout
        const was = g.place?.split('|')[0];
        g.place = place;
        g.since = r.now();
        g.did = {};
        const again = screen === 'set' && ((g.back && g.wasIn === 'set') || (was === 'still' && g.sets.at(-1)?.lift === text('exercise'))); // the same set
        const on = again && g.held && !g.held.on && r.now() - g.held.back < 15000; // after a pause it goes on from its rep
        if (again) Object.assign(g, { first: null, doneAt: null, secondSide: false, setName: /(warm-up|set) \d+ of \d+/i.exec(label())?.[0] ?? g.setName });
        if (again) note('LIFTER', on ? 'I go on with the set' : 'I do the set again from the start');
        if (screen === 'set' && !again) {
          if (was === 'set') note('OOPS', 'the next set came straight after the last, with no rest');
          g.k += 1;
          Object.assign(g, { setName: /(warm-up|set) \d+ of \d+/i.exec(label())?.[0] ?? '', first: null, doneAt: null });
          const asked = Number(/(\d+)\+? reps/.exec(text('target'))?.[1] ?? 0);
          const sides = $('target').querySelector('[data-both]') || /each side|\b(?:right|left) (?:arm|leg|side|hand)\b|\b(?:first|other) side\b/i.test($('target').textContent) ? 2 : 1;
          const onScreen = lbs($('target').textContent);
          const hands = g.hands ?? onScreen;
          if (g.hands != null && onScreen != null && g.hands !== onScreen) note('OOPS', `the set says ${onScreen} lb, and I have ${g.hands} in my hands: that is what it told me in the rest`);
          g.sets.push({ k: g.k, lift: text('exercise'), set: setOf(), asked, sides, did: p.repsFor[g.k - 1]?.[asked] ?? asked, lb: hands ?? 0, left: p.left });
          if (!g.ready && g.k > 1) note('OOPS', 'a set began and I was not ready');
          note('LIFTER', `set ${g.k} begins: ${text('exercise')}, ${g.setName}, ${asked}${sides > 1 ? ' a side' : ''} at ${onScreen ?? 'no'} lb`);
        }
        g.back = false;
        if (screen === 'rest') Object.assign(g, { ready: false, hands: null, told: false });
      }
      g.key = key;
      g.look = r.now() + (screen === 'set' ? 600 : 1500);
    }
    if (g.look && r.now() >= g.look) {
      g.look = 0;
      const lift = screen === 'rest' ? $('next')?.textContent ?? '' : text('exercise');
      const film = screen === 'rest' && /New lift/.test(lift) ? [12, 2] : screen === 'set' && /count with me/i.test(label()) ? [8, 0.5] : null; // how to do it, and one rep of it: movement can't be judged from one picture
      const name = film && `${screen} ${lift}`;
      if (film && !(g.films ??= []).includes(name)) { g.films.push(name); return out({ picture: g.key, film }); }
      return out({ picture: g.key });
    }
    if (r.now() >= g.minute) { g.minute += 60000; return out({ picture: `minute ${Math.round((r.now() - g.from) / 60000)}`, minute: true }); }

    const s = (r.now() - (g.since ?? r.now())) / 1000;
    const talking = speechSynthesis.speaking;
    const once = (id, at, fn?) => { if (s < at || g.did[id]) return false; g.did[id] = r.now(); fn?.(); return true; };
    /** A line the coach should act on: said again if nothing came of it, and in the end by hand, which costs a walk to the laptop. */
    const tell = (id, at, words2, tap) => {
      if (!(id in g.did)) { if (s >= at && (p.over || !talking)) { g.did[id] = r.now(); g.did[`${id}n`] = 1; say(words2); } return; }
      const n = g.did[`${id}n`];
      if (r.now() - g.did[id] < 9000 || talking) return;
      if (n >= 3) { if (n === 3 && tap && shown($(tap))) { note('OOPS', `it did not take “${words2}” three times: I walked over and pressed ${text(tap)}`, { tap }); g.did[`${id}n`] = 4; g.taps += 1; $(tap).click(); if (tap === 'finish') $(tap).click(); } return; }
      g.did[id] = r.now();
      g.did[`${id}n`] = n + 1;
      note('LIFTER', `nothing happened, so I say it again${g.gap?.() ? ' (the microphone was between two sessions)' : ''}`);
      say(words2, { again: g.gap?.() ? 'gap' : true });
    };
    const did = g.sets.at(-1);
    /** What I say because of who I am, and what goes wrong in the room. */
    const at = `${g.k}:${screen}`;
    for (const [i, [sec, words3, makes]] of (p.says[at] ?? []).entries()) once(`x${i}`, sec, () => { say(words3); if (makes?.reps) did.did = makes.reps; if (makes?.used) did.lb = makes.used; if (makes?.hands) g.want = makes.hands; if (makes?.note) g.notes.push({ s: now(), said: words3, lift: text('exercise') || did?.lift, set: did?.set, screen }); });
    if (g.held) { // paused: a minute off, then the same words anyone would use
      if (g.held.on && r.now() - g.held.at > 60000) { g.held.on = false; g.held.back = r.now(); say('carry on'); note('LIFTER', `back from my pause: the screen was “${g.held.was}” and is “${label() || text('clock')}”`); g.since += r.now() - g.held.at; if (g.first) g.first += r.now() - g.held.at; }
      if (g.held.on) continue;
    }
    if (p.pauses?.[at] && s >= p.pauses[at] && !(window.gymPaused ??= new Set()).has(at)) { window.gymPaused.add(at); g.held = { at: r.now(), on: true, was: label() || text('clock') }; g.pauses += 1; say('pause'); continue; }
    const b = p.breaks[at];
    if (b && s >= b.at && !g.broke[at]) { g.broke[at] = true; note('ROOM', b.what === 'sleep' ? `the laptop goes to sleep for ${b.sec} s` : b.what === 'offline' ? `the internet is gone for ${b.sec} s` : 'the page is opened again'); return out({ breaks: b }); }
    if (g.offTill && r.now() > g.offTill) { g.offTill = 0; window.gymOffline = false; note('ROOM', 'the internet is back'); }

    if (screen === 'pick') { if (g.k) return out({ over: true, why: 'back on the start page' }); continue; }
    if (screen === 'summary') { if (once('end', 25)) return out({ over: true, why: 'the summary' }); continue; }
    if (screen === 'still') { g.stood = true; const back = p.away[g.k]; if (back && s > 20) p.away[g.k] = 0; if (s > 20 || !back) tell('on', 20, 'carry on', 'still-go'); continue; }

    /** Questions, by ear. The newest one not answered yet. */
    const q = r.says.at(-1);
    const fresh = q && q.end && !q.cut && g.answered !== q && r.now() - q.end >= p.think * 1000 && r.now() - q.end < 25000;
    if (fresh && !talking) {
      const reply = /Anything hurting/.test(q.text) ? 'no' : /usually lift/.test(q.text) ? p.start : /Did you get them all/.test(q.text) ? (did.did >= did.asked ? 'yes' : 'no') : /How many did you get/.test(q.text) ? String(did.did) : /How many more could|were left/.test(q.text) ? `${p.left} left` : /How hard was it/.test(q.text) ? 'seven' : /Anything to change next time/.test(q.text) ? 'no thanks' : null;
      if (reply) { g.answered = q; g.said = { reply, at: r.now(), n: 1, on: shown($('ask-box')) || screen === 'ready' }; say(reply); if (/How many did you get/.test(q.text)) did.told = true; if (/left/.test(reply) || /left/.test(q.text)) did.toldLeft = true; continue; }
    }
    // before the first set a question that stays up is still waiting: said again, twice, then by hand
    if (g.said?.on && screen === 'ready' && r.says.at(-1) === g.answered && !talking && r.now() - g.said.at > 10000 && g.said.n < 4 && !p.deaf) {
      Object.assign(g.said, { at: r.now(), n: g.said.n + 1 });
      const no = [...document.querySelectorAll('#ask-box button')].find((x) => /^(no|not sure)$/i.test(x.textContent.trim()));
      if (g.said.n < 4) say(g.said.reply, { again: true });
      else if (no) { note('OOPS', `it did not take my answer three times: I walked over and pressed ${no.textContent.trim()}`, { tap: 'ask' }); g.taps += 1; no.click(); }
      continue;
    }
    if (p.deaf && screen === 'ready') { // the screen's own buttons: the only way on
      const no = [...document.querySelectorAll('#ask-box button')].find((x) => /^no$/i.test(x.textContent.trim()));
      if (shown(no)) once('no', 40, () => { note('OOPS', 'it does not hear me: I walked over and pressed No', { tap: 'ask' }); g.taps += 1; no.click(); });
      const light = [...document.querySelectorAll('#ask-box button, #usual-light')].find((x) => shown(x) && /not sure|start me light/i.test(x.textContent));
      if (light) once('light', 70, () => { note('OOPS', `I walked over and pressed ${light.textContent.trim()}`, { tap: 'usual' }); g.taps += 1; light.click(); });
      if (!shown(no) && !light) tell('ready', 90, 'ready', 'done');
      continue;
    }

    if (screen === 'ready') { // the first lift is on the screen, or a question
      if (shown($('ask-box')) || g.log.some((x) => x.who === 'COACH' && /usually lift/.test(x.what) && !g.log.some((y) => /^SAYS$|OOPS/.test(y.who) && y.s > x.s)) || (r.says.some((x) => /usually lift/.test(x.text)) && !g.log.some((x) => x.who === 'SAYS' && x.what === p.start) && !p.deaf)) continue;
      g.ready = true;
      tell('ready', p.setUp, 'ready', 'done');
      continue;
    }
    if (screen === 'set') {
      const blind = p.blind?.some((w) => did.lift?.toLowerCase().includes(w)); // carried on straight into a set: no lift named yet
      const v = label();
      g.ready = true;
      if (g.first == null) { // the first rep: when the count says so, or, for who can't see it, when they are in place
        const go = p.rep !== 'count' || blind || /^(warm-up|set) \d+ of \d+$/i.test(v) ? s >= p.getIn : !/start in|get ready/i.test(v);
        if (!go) continue;
        g.first = r.now();
        const pace = p.rep !== 'count' ? p.rep : /^(warm-up|set) \d+ of \d+$/i.test(v) ? 4 : null; // nothing counts: at their own pace
        g.pace = pace;
        note('LIFTER', `first rep${/start in|get ready/i.test(v) ? `, while the screen says “${v}”` : ''}`);
      }
      const need = did.did * did.sides;
      const counted = (Number($('target').querySelector('.st-n')?.textContent) || 0);
      const t = (r.now() - g.first) / 1000;
      const doneReps = g.pace ? t / g.pace - (did.sides > 1 && t / g.pace > did.did ? p.getIn / g.pace : 0) : null;
      if (did.sides > 1 && /now the/i.test(v)) g.secondSide = true;
      const over = g.pace ? doneReps >= need : /that's \d|weights to your chest|knees up/i.test(v) ? true : !/count with me/i.test(v) ? false : counted >= did.did && (did.sides === 1 || g.secondSide);
      if (over && g.doneAt == null) { g.doneAt = r.now(); g.secondSide = false; note('LIFTER', `last rep: ${did.did}${did.sides > 1 ? ' a side' : ''} done${did.did !== did.asked ? `, not ${did.asked}` : ''}${/count with me/i.test(v) ? ` (the screen counts ${counted})` : ''}`); }
      if (g.doneAt != null && r.now() - g.doneAt >= p.down * 1000) {
        const odd = p.tells && did.did !== did.asked;
        tell('done', 0, `done${odd ? `, got ${did.did}` : ''}`, 'done');
        if (odd) did.told = true;
      }
      continue;
    }
    if (screen === 'rest' || screen === 'checkin') {
      if (p.quit && g.k >= p.quit) { if (/End the workout here/.test(q?.text ?? '') && q.end) tell('yes', 0, 'yes', 'finish'); else tell('quit', 15, "I'm done for the day", 'finish'); continue; }
      const nextLb = lbs($('next')?.textContent ?? '');
      const nextLift = text('next') || $('next')?.textContent;
      const isNew = /New lift/.test($('next')?.textContent ?? '');
      const setUp = (isNew ? p.setUp : p.handy) + (p.away[g.k] ?? 0);
      if (s >= setUp && !g.ready) { g.ready = true; note('LIFTER', `I am set for ${String(nextLift).replace(/\s+/g, ' ').slice(0, 90)}`); }
      g.hands = g.want ?? nextLb; // what the screen or the coach last said goes on the dumbbells
      const waits = [$('wait'), $('skip'), $('clock')].some((e) => shown(e) && (e.id === 'skip' ? /I.m ready/ : /ready/i).test(e.textContent));
      if (g.ready && waits) { g.want = null; tell('ready', setUp, 'ready', 'skip'); }
    }
  }
  return out({ over: true, stuck: true, why: "after 75 minutes it was still going" });
}
