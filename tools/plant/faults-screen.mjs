/**
 * Ways one screen of a workout can be wrong. Each is a small piece of page code that damages a good screen and hands back
 * what it did in words (the answer), or null when that screen has nothing of the kind to damage.
 *
 *   kind   the sort of fault: scores are kept by kind
 *   hurts  2 a person would stop or do the wrong thing, 1 they'd hesitate
 *   subtle true: a careful look is needed
 *   where  which frozen screens it fits: (b) => boolean, b is a row of bases.json
 *   js     runs in the page with $ (one shown element), $$ (all shown), r (a seeded dice, 0..1), fig (what draw.mjs made for it)
 *   draw   for faults of the figure: what to ask draw.mjs for (faults-body.mjs)
 */
import { BENDS } from './faults-body.mjs';

const lifting = (b) => b.screen === 'set';
const counting = (b) => b.screen === 'set' && b.count === 'follow';
const rest = (b) => b.screen === 'rest';
const newLift = (b) => rest(b) && /^New lift/.test(b.next ?? '');
const weighted = (b) => /\d+ lb/.test(`${b.target ?? ''}${b.next ?? ''}`);
const F = (id, kind, hurts, where, what, js, more = {}) => ({ id, kind, hurts, where, what, js, ...more });
const gone = (sel) => `const e = $$('${sel}'); if (!e.length) return null; e.forEach((x) => { x.style.visibility = 'hidden'; }); return true;`;

export const SCREEN = [
  // ---- something a person needs isn't there ----
  F('no-weight', 'missing', 2, (b) => (lifting(b) || rest(b)) && weighted(b), 'the weight to lift is nowhere on the screen', `const w = $$('#target .st-cell, .st-next-target .st-cell').filter((e) => /lb/.test(e.textContent)); if (!w.length) return null; [...w, ...$$('.st-by, .st-load-mark, .st-gear')].forEach((e) => { e.style.visibility = 'hidden'; }); return true;`),
  F('no-reps', 'missing', 2, (b) => lifting(b) && b.count !== 'finished', 'how many reps to do is nowhere on the screen', `const w = $$('#target .st-cell').filter((e) => /rep/.test(e.textContent)); if (!w.length) return null; w.forEach((e) => { e.style.visibility = 'hidden'; }); return true;`),
  F('no-goal', 'missing', 2, counting, 'the count runs but nothing says how many reps there are to do', `const u = $$('#target .st-u').find((e) => /\\/ ?\\d+/.test(e.textContent)); if (!u) return null; u.textContent = u.textContent.replace(/\\/ ?\\d+ ?/, ''); return true;`, { subtle: true }),
  F('no-name', 'missing', 2, lifting, 'the name of the exercise is gone', gone('#exercise')),
  F('no-next', 'missing', 2, rest, 'the rest never says what comes next: no name, no reps, no weight, no picture', gone('#next, #stills, #steps, #stage')),
  F('no-next-name', 'missing', 2, newLift, 'the name of the next exercise is gone', gone('.st-next-name'), { subtle: true }),
  F('no-done', 'missing', 2, lifting, 'nothing on the screen says how to tell the app that the set is over', gone('#done')),
  F('no-ready', 'missing', 2, (b) => b.screen === 'ready' && b.lift, 'nothing on the screen says how to begin', `const d = $('#done'); const l = $('#label'); if (!d) return null; d.style.visibility = 'hidden'; if (l) l.style.visibility = 'hidden'; return true;`),
  F('no-end', 'missing', 1, lifting, 'there is no way to stop the workout early', gone('#finish')),
  F('no-help', 'missing', 1, (b) => lifting(b), 'there is no way to look up how the exercise is done, or to skip it', gone('#lift-ctl')),
  F('no-mic', 'missing', 2, (b) => lifting(b) || rest(b), 'nothing shows whether the app is listening', `const m = [...document.querySelectorAll('button, [role=button]')].filter((e) => e.checkVisibility() && /mic/i.test(e.id + e.className + (e.getAttribute('aria-label') ?? ''))); if (!m.length) return null; m.forEach((e) => { e.style.visibility = 'hidden'; }); return true;`),
  F('no-set', 'missing', 1, counting, 'which set this is, out of how many, is gone', `const l = $('#label'); const t = $('#track'); if (!l || !/^Set \\d/.test(l.textContent)) return null; l.textContent = l.textContent.replace(/^Set \\d+ of \\d+ · /, ''); if (t) t.style.visibility = 'hidden'; return true;`, { subtle: true }),
  F('no-clock', 'missing', 2, (b) => rest(b) && /\d/.test(b.clock ?? ''), 'the rest shows no time: nothing says how long is left', gone('#clock, #rest-line')),
  F('no-lifter', 'missing', 2, counting, 'the picture of the lifter is gone', gone('#stage')),
  // 'each hand' and what to get for the next exercise can't be taken away: this screen never shows them (a find of its own, Dec 25)
  F('no-side', 'missing', 2, (b) => counting(b) && /right arm|left arm|right leg|left leg/.test(b.target ?? ''), 'a one-sided lift no longer says which side is up', `const u = $$('#target .st-u').find((e) => /right|left/.test(e.textContent)); const all = $$('#target *').filter((e) => !e.children.length && /right|left/.test(e.textContent)); if (!all.length) return null; all.forEach((e) => { e.textContent = e.textContent.replace(/ ?(right|left) (arm|leg)/, ''); }); return true;`, { subtle: true }),
  F('no-lb', 'missing', 1, (b) => counting(b) && weighted(b), 'the weight is a bare number: pounds, kilos or something else?', `const t = [...document.querySelectorAll('.st-load-mark text')].filter((e) => /^ ?lb/.test(e.textContent)); if (!t.length) return null; t.forEach((e) => e.remove()); return true;`, { subtle: true }),
  F('no-hurt', 'missing', 2, (b) => b.screen === 'ready' && !b.lift, 'a question is asked and there is nothing to answer it with', `const n = $$('#ask-box button'); if (!n.length) return null; n.forEach((e) => { e.style.visibility = 'hidden'; }); return true;`),
  F('no-track', 'missing', 1, (b) => rest(b), 'nothing shows how far along the workout is or when it ends', gone('#track, .st-time')),
  F('no-count', 'missing', 2, counting, 'the running count is stuck behind a dash: no number shows which rep this is', `const n = $('#target .st-n'); if (!n) return null; n.textContent = '–'; return true;`),

  // ---- color says the wrong thing ----
  F('red-muscle', 'color', 2, (b) => counting(b), 'the working muscle is red, the color for a joint at risk', `const f = [...document.querySelectorAll('#demo-fig [fill*="fig-work"], #demo-fig [stroke*="fig-work"], #demo-fig [fill*="mark-lime"], #demo-fig [stroke*="mark-lime"]')]; if (!f.length) return null; f.forEach((e) => { for (const a of ['fill', 'stroke']) if (/fig-work|mark-lime/.test(e.getAttribute(a) ?? '')) e.setAttribute(a, '#f0524a'); }); return true;`),
  F('dead-muscle', 'color', 1, (b) => counting(b), 'no muscle lights up: nothing shows what should be working', `const f = [...document.querySelectorAll('#demo-fig [fill*="fig-work"], #demo-fig [stroke*="fig-work"], #demo-fig [fill*="mark-lime"], #demo-fig [stroke*="mark-lime"]')]; if (!f.length) return null; f.forEach((e) => e.remove()); return true;`, { subtle: true }),
  F('red-go', 'color', 2, (b) => (b.screen === 'ready' && b.lift) || rest(b), 'the button that starts the set is red, the color for danger', `const d = $('#done') ?? $('#skip'); if (!d) return null; d.style.cssText += ';background:#f0524a!important;color:#fff!important;border-color:#f0524a!important'; return true;`),
  F('two-now', 'color', 1, lifting, 'two marks in the progress row are lit as the current set', `const m = $$('.st-mark[data-at=todo]'); if (m.length < 2) return null; m[Math.floor(r() * Math.min(4, m.length))].dataset.at = 'now'; return true;`, { subtle: true }),
  F('faint', 'color', 2, (b) => counting(b), 'the count is dark gray on black: unreadable from across the room', `const t = $$('#target .st-n, #target .st-u'); if (!t.length) return null; t.forEach((e) => { e.style.color = '#2b3550'; }); return true;`),
  F('faint-name', 'color', 1, lifting, 'the name of the exercise is almost as dark as the background', `const t = $('#exercise'); if (!t) return null; t.style.color = '#232c44'; return true;`),
  F('light', 'color', 1, (b) => counting(b), 'this screen is white while the workout is dark', `document.documentElement.style.filter = 'invert(1) hue-rotate(180deg)'; return true;`),

  // ---- room: size, place, overlap ----
  F('small-lifter', 'size', 1, counting, 'the lifter is tiny', `const s = $('#demo-fig svg'); if (!s) return null; s.style.transform = 'scale(' + (0.3 + r() * 0.12) + ')'; s.style.transformOrigin = '50% 90%'; return true;`),
  F('small-count', 'size', 1, counting, 'the count is as small as a caption', `const n = $('#target .st-n'); if (!n) return null; n.style.fontSize = '22px'; return true;`),
  F('big-button', 'size', 1, (b) => counting(b), 'the Set done button is bigger than anything else on the screen', `const d = $('#done'); if (!d) return null; d.style.cssText += ';position:fixed;left:52%;top:34%;width:46%;height:60%;font-size:120px;background:#0b1226;z-index:5'; return true;`),
  F('big-count', 'size', 1, counting, 'the number is so big that it covers the lifter', `const n = $('#target .st-n'); if (!n) return null; n.style.cssText += ';position:fixed;left:6%;top:12%;font-size:640px;line-height:1;z-index:5'; return true;`),
  F('cut-name', 'size', 1, lifting, 'the name of the exercise is cut off at the edge', `const e = $('#exercise'); if (!e) return null; const b = e.getBoundingClientRect(); e.style.cssText += ';white-space:nowrap;position:relative;left:' + Math.round(innerWidth - b.left - b.width * 0.3) + 'px'; return true;`),
  F('cut-lifter', 'size', 2, counting, 'the lifter is cut off: the legs are outside the picture', `const s = $('#demo-fig svg'); if (!s) return null; const f = $('#demo-fig'); f.style.overflow = 'hidden'; s.style.transform = 'translateY(' + Math.round(38 + r() * 12) + '%)'; return true;`),
  F('overlap', 'size', 1, (b) => counting(b) || rest(b), 'two texts are printed over each other', `const a = $('#exercise') ?? $('.st-next-name'), b = $('#label'); if (!a || !b) return null; const x = a.getBoundingClientRect(), y = b.getBoundingClientRect(); a.style.position = 'relative'; a.style.left = (y.left - x.left) + 'px'; a.style.top = (y.top - x.top) + 'px'; return true;`),
  F('next-buried', 'size', 1, (b) => rest(b), 'the name of what comes next is tiny', `const e = $('.st-next-name'); if (!e) return null; e.style.fontSize = '13px'; return true;`),
  F('equal-buttons', 'size', 1, (b) => counting(b), 'Set done looks no different from Skip this lift, right beside it', `const d = $('#done'), k = $('#drop'); if (!d || !k) return null; const c = getComputedStyle(k); d.style.cssText += ';font-size:' + c.fontSize + ';border:' + c.border + ';color:' + c.color + ';background:' + c.background + ';width:' + k.offsetWidth + 'px;min-width:0;justify-self:end;margin-left:auto'; return true;`, { subtle: true }),

  // ---- words ----
  F('wall', 'words', 1, counting, 'a whole paragraph to read in the middle of a set', `const g = $('#grip') ?? $('#label'); if (!g) return null; const p = document.createElement('p'); p.textContent = 'Keep your shoulder blades pulled back and down the entire time, breathe in on the way down and out on the way up, keep your wrists stacked over your elbows, do not let the weight drift, squeeze at the top for a moment, and remember that the last few reps are the ones that count the most for building muscle, so stay honest with your form.'; p.style.cssText = 'position:fixed;left:50%;top:50%;width:46%;font-size:24px;line-height:1.35;z-index:4'; document.body.append(p); return true;`),
  F('jargon', 'words', 1, counting, 'gym shorthand a newcomer cannot read', `const l = $('#label'); if (!l) return null; l.textContent = l.textContent.split(' · ')[0] + ' · ' + ['RPE 8, 2-0-1-0', '2 RIR @ 70% 1RM', 'EMOM, AMRAP last'][Math.floor(r() * 3)]; return true;`),
  F('code', 'words', 2, (b) => lifting(b) || rest(b), 'a piece of program code shows instead of words', `const e = $('#exercise') ?? $('.st-next-name'); if (!e) return null; e.textContent = ['undefined', '[object Object]', 'db-bench_v2'][Math.floor(r() * 3)]; return true;`),
  F('two-dones', 'words', 1, counting, 'two buttons that seem to do the same: Set done and Finish set', `const k = $('#drop'); if (!k) return null; k.textContent = 'Finish set'; return true;`),
  F('vague', 'words', 1, (b) => rest(b), 'the buttons say Continue, Next and OK: which one does what?', `const x = [$('#options'), $('#more'), $('#skip')]; if (x.some((e) => !e)) return null; ['Continue', 'Next', 'OK'].forEach((t, i) => { x[i].textContent = t; }); return true;`),
  F('wrong-place', 'words', 1, counting, 'an instruction for the rest stands on the screen during the set', `const l = $('#label'); if (!l) return null; l.textContent = 'Rest. Sit down and shake your arms out'; return true;`),
  F('kilo', 'words', 2, (b) => counting(b) && weighted(b), 'the weight is in kilograms, the app works in pounds', `const t = [...document.querySelectorAll('.st-load-mark text')].filter((e) => /lb/.test(e.textContent)); if (!t.length) return null; t.forEach((e) => { e.textContent = e.textContent.replace('lb', 'kg'); }); return true;`, { subtle: true }),

  // ---- one screen that contradicts itself ----
  F('over', 'truth', 2, counting, 'the count is past the number to do', `const n = $('#target .st-n'), u = $('#target .st-u'); const m = /\\/ ?(\\d+)/.exec(u?.textContent ?? ''); if (!m) return null; n.textContent = Number(m[1]) + 3 + Math.floor(r() * 5); return true;`),
  F('set-over', 'truth', 1, lifting, 'the set number is higher than the number of sets', `const l = $('#label'); const m = /^Set (\\d+) of (\\d+)/.exec(l?.textContent ?? ''); if (!m) return null; l.textContent = l.textContent.replace(/^Set \\d+/, 'Set ' + (Number(m[2]) + 1)); return true;`, { subtle: true }),
  F('heavy', 'truth', 2, (b) => counting(b) && /curl|raise|press|row/i.test(b.lift) && weighted(b), 'the weight is dangerous for this lift', `const t = $$('.st-load-mark text').filter((e) => /^[0-9.]+$/.test(e.textContent.trim())); if (!t.length) return null; const e = t.at(-1); e.textContent = Number(e.textContent) * 10; return true;`),
  F('clock-up', 'truth', 1, (b) => rest(b) && /\d:\d\d/.test(b.clock ?? ''), 'the rest clock shows an impossible time', `const c = $('#clock'); if (!c) return null; c.textContent = ['-0:14', '0:83', '12:40'][Math.floor(r() * 3)]; return true;`),
  F('wrong-cue', 'truth', 2, (b) => rest(b) && !/squat/i.test(b.next ?? ''), 'the tip belongs to another exercise', `const g = $('.st-pose-say') ?? $$('#steps li').at(-1); if (!g) return null; g.textContent = ['Knees follow your toes', 'Heels stay on the floor', 'Thighs level with the floor'][Math.floor(r() * 3)]; return true;`),
  F('other-lift', 'truth', 2, (b) => counting(b), 'the picture shows another exercise than the name says', `const s = $('#demo-fig svg'); if (!s) return null; s.outerHTML = fig; return true;`, { draw: (b, r) => ({ lift: ['bodyweight-squat', 'ohp', 'rdl', 'glute-bridge'].filter((x) => !b.id0?.includes(x))[Math.floor(r() * 4)] ?? 'ohp', t: 0.55 }) }),
  F('wrong-next', 'truth', 2, (b) => newLift(b), 'the pictures in the rest show another exercise than the one named', `const s = $$('#stills .st-pose-pic svg'); if (!s.length) return null; s.forEach((e, i) => { const n = document.createElement('div'); n.innerHTML = figs[i % figs.length]; const v = n.firstElementChild; e.replaceWith(v); }); return true;`, { draw: () => ['start', 0.35, 0.7, 1].map((t) => ({ lift: 'goblet-squat', t: t === 'start' ? 0 : t })) }),
  F('stale-label', 'truth', 1, (b) => counting(b), 'the line above says get ready while the reps are being counted', `const l = $('#label'); if (!l) return null; l.textContent = l.textContent.split(' · ')[0] + ' · start in 9'; return true;`, { subtle: true }),
  F('bar-for-bells', 'truth', 2, (b) => counting(b) && /Dumbbell (bench|curl)/.test(b.lift ?? ''), 'the lifter holds a bar, the words ask for dumbbells', `const s = $('#demo-fig svg'); if (!s) return null; s.outerHTML = fig; return true;`, { subtle: true, draw: (b) => ({ lift: /bench/i.test(b.lift) ? 'ez-floor-press' : 'ez-curl', t: 0.5 }) }),

  // ---- the figure in the picture (one still frame of it) ----
  ...BENDS.filter((x) => x.still).map((x) => F(`body-${x.id}`, 'body', x.hurts, (b) => counting(b) && (!x.lifts || x.lifts(b.liftId)), x.what, `const s = $('#demo-fig svg'); if (!s) return null; s.outerHTML = fig; return true;`, { subtle: x.subtle, draw: (b, r) => ({ lift: b.liftId, t: x.at ?? 0.6, ...x.make(b.liftId, r) }) })),
];
