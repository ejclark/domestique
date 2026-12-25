/**
 * Ways a whole workout can go wrong although each screen looks fine. Each is page code put in before the app loads. It gets
 *   say(fn)     fn(text, ctx) => the line as it will be spoken, or null for silence
 *   text(fn)    fn(q, ctx) runs after every change of the page and may rewrite it; q(sel) is one shown element
 *   css(rule)   a style for the whole workout
 *   freeze(when, ms)  the first time when(ctx) holds, the screen stands still that long while the app goes on
 * and ctx = { screen, lift, set, next, sec } as the app itself has it.
 *
 * `slot` keeps two faults that would hide each other out of one workout. `late`: it comes after the first 14 minutes.
 */
const W = (id, kind, hurts, slot, what, js, more = {}) => ({ id, kind, hurts, slot, what, js, ...more });

export const WALK = [
  // ---- the coach says what the screen contradicts ----
  W('say-reps', 'sound', 2, 'say-reps', 'the coach says another number of reps than the screen shows', `say((t, c) => (/bench/i.test(c.lift + c.next) ? t.replace(/\\b10 reps\\b/, '15 reps') : t));`),
  W('say-weight', 'sound', 2, 'say-weight', 'the coach tells you to get another weight than the screen shows', `say((t) => t.replace(/(to|of) (20|15|8)s?( pounds| lb)?\\b/, (m, a, b) => m.replace(b, String(Number(b) + 15))));`),
  W('say-next', 'sound', 2, 'say-next', 'the coach announces another exercise than the one that comes', `say((t) => t.replace(/(One-arm row|Incline press) next/, 'Shoulder press next'));`, { late: true }),
  W('say-side', 'sound', 1, 'say-next', 'the coach says the other arm than the screen shows first', `say((t) => t.replace(/right arm, then (\\d+) left arm/, 'left arm, then $1 right arm'));`, { late: true }),
  W('mute-start', 'sound', 2, 'start', 'nothing is said when a set begins: someone who cannot see the screen does not know when to start or what to do', `say((t, c) => (c.screen === 'set' && !/^(No|Got)/.test(t) ? null : t));`),
  W('mute-next', 'sound', 2, 'say-next', 'when a new exercise comes, the coach does not say so', `say((t) => t.replace(/(Rest \\d+\\.) .* next\\..*/, '$1'));`, { late: true }),
  W('chatter', 'sound', 1, 'start', 'the coach talks on and on while you are lifting', `let k = 0; text((q, c) => { if (c.screen !== 'set' || c.count !== 'follow') return; const s = Math.floor(rehearsal.now() / 9000); if (s === k) return; k = s; speechSynthesis.speak(new SpeechSynthesisUtterance(['Remember to breathe, in on the way down and out on the way up, nice and even all the time.', 'You are building strength that lasts, and every single one of these counts for something.', 'Think about the muscle that is working and try to feel it through the whole movement.'][s % 3])); });`),
  W('praise-early', 'sound', 1, 'praise', 'the coach praises the set before it has begun', `say((t, c) => (/^(Set 1 of|Curl\\.|One-arm row\\.|Incline press\\.|Bench press\\.)/.test(t) ? 'Great set, well done! ' + t : t));`),
  W('same-tip', 'sameness', 1, 'tip', 'the same tip comes for every exercise, whatever it is', `say((t, c) => (c.screen === 'set' && c.lift && !/squat/i.test(c.lift) && /^[A-Z][^.]*\\.$/.test(t) && !/Say|reps/.test(t) ? 'Keep your chest up.' : t)); text((q, c) => { if (!/squat/i.test(c.lift + c.next)) for (const e of document.querySelectorAll('.st-pose-say, #steps li')) if (e.textContent !== 'Keep your chest up') e.textContent = 'Keep your chest up'; });`),

  // ---- time ----
  W('stale', 'time', 2, 'freeze', 'the screen stands still for a long time: the clock does not move while time goes on', `freeze((c) => c.screen === 'rest' && /bench/i.test(c.next), 70000);`),
  W('stale-late', 'time', 2, 'freeze', 'the screen of the exercise before stays up while the next one has begun', `freeze((c) => c.screen === 'rest' && /curl/i.test(c.next), 95000);`, { late: true }),
  W('no-rest', 'time', 2, 'rest', 'there is no real rest: it is over after a few seconds', `let seen = 0; text((q, c) => { const s = document.getElementById('skip'); if (c.screen === 'rest' && /^Same/.test(c.next) && s && !s.hidden && rehearsal.now() - seen > 60000) { seen = rehearsal.now(); setTimeout(() => s.click(), 5000); } });`),
  W('done-by', 'time', 1, 'left', 'the time it will be over moves later and later, and nobody says why', `let n = 0, was = ''; text((q, c) => { const e = document.getElementById('left'); if (!e) return; const key = c.screen + c.lift + c.set + c.next; if (key !== was) { was = key; n += 2; } const m = /(\\d+):(\\d\\d)$/.exec(e.dataset.own ?? e.textContent); if (e.textContent !== e.dataset.put) e.dataset.own = e.textContent; const o = /(\\d+):(\\d\\d)$/.exec(e.dataset.own ?? ''); if (!o) return; const all = Number(o[1]) * 60 + Number(o[2]) + n; const put = 'Done by ' + Math.floor(all / 60) + ':' + String(all % 60).padStart(2, '0'); if (e.textContent !== put) { e.dataset.put = put; e.textContent = put; } });`),

  // ---- order ----
  W('set-again', 'order', 2, 'label', 'the same set number comes twice: the count of sets does not go on', `text((q, c) => { const l = document.getElementById('label'); if (l && /^Set 3 of 3/.test(l.textContent)) l.textContent = l.textContent.replace('Set 3', 'Set 2'); const n = document.querySelector('.st-next-set'); if (n && /set 3 of 3/.test(n.textContent)) n.innerHTML = n.innerHTML.replace('set 3', 'set 2'); }); say((t) => t.replace(' Last set.', ''));`),
  W('skipped', 'order', 2, 'order', 'an exercise that was announced and planned never comes, and nobody says so', `let done = false; text((q, c) => { const d = document.getElementById('drop'); if (!done && c.screen === 'set' && /row/i.test(c.lift) && d) { done = true; setTimeout(() => { d.click(); setTimeout(() => { const y = [...document.querySelectorAll('#ask-box button')][0]; y?.click(); }, 300); }, 400); } }); say((t) => (/skip/i.test(t) ? null : t));`, { late: true }),
  W('next-lie', 'order', 2, 'next', 'the rest shows one exercise as next and another one comes', `text((q, c) => { const e = document.querySelector('.st-next-name'); if (e && /^New/.test(c.nextOwn) && /Incline/.test(c.nextOwn) && e.textContent !== 'Lateral raise') e.textContent = 'Lateral raise'; }); say((t) => t.replace(/Incline press next\\..*/, 'Lateral raise next.'));`, { late: true }),
  W('track-back', 'order', 1, 'track', 'the row of marks at the top goes backwards: finished sets are open again', `text((q, c) => { const d = [...document.querySelectorAll('.st-mark[data-at=done]')]; if (c.sec > 900 && d.length > 3) d.slice(3).forEach((e) => { e.dataset.at = 'todo'; }); });`, { late: true }),

  // ---- things that change on the way ----
  W('weight-jump', 'change', 2, 'weight', 'the weight more than doubles from one set to the next, and nobody says so', `text((q, c) => { if (!/bench/i.test(c.lift + c.next)) return; if (!/[23] of 3/.test(c.set + c.nextOwn)) return; for (const e of document.querySelectorAll('.st-load-mark text, #target .st-n, .st-next-target .st-n')) if (e.textContent.trim() === '20') e.textContent = '50'; });`),
  W('color-turns', 'change', 1, 'color', 'the working muscle is green at first and orange from the third exercise on', `text((q, c) => { document.documentElement.classList.toggle('plant-turn', c.sec > 860); }); css('.plant-turn #demo-fig, .plant-turn #stills, .plant-turn .st-thumbs { --mark-lime: #ff8a1f; --fig-work: #ff8a1f; }');`, { late: true }),
  W('button-moves', 'change', 1, 'button', 'the Set done button is in another place from one exercise to the next', `text((q, c) => { const d = document.getElementById('done'); if (!d) return; const s = /bench|incline|curl/i.test(c.lift); d.style.cssText = s ? 'position:fixed;left:3%;top:14%;width:22%;height:12%;z-index:6' : ''; });`),
  W('renamed', 'change', 1, 'name', 'one exercise goes by two names', `say((t) => t.replace(/^(Bench press|Same again)/, (m) => (m === 'Bench press' ? 'Chest press' : m)).replace(/Bench press next/i, 'Chest press next').replace(/\\bbench press\\b/ig, 'chest press'));`),
  W('done-vanishes', 'change', 2, 'button', 'from the third exercise on, there is no button to say that the set is over', `text((q, c) => { document.documentElement.classList.toggle('plant-nodone', c.sec > 930); }); css('.plant-nodone #done { visibility: hidden !important; }');`, { late: true }),
  W('reps-lost', 'change', 2, 'log', 'the app wrote down fewer reps than were done', `text((q, c) => { const e = document.getElementById('log-reps'); if (e && /^(10|13)$/.test(e.textContent)) e.textContent = '6'; });`),

  // ---- missing over the whole workout ----
  W('no-gear-word', 'gone', 2, 'say-weight', 'nothing says how to set the bench or what to get when the exercise changes', `say((t) => t.replace(/ (Bench:|Bench flat|Dial|Put (both|the)|Get the)[^.]*\\./g, '')); text(() => { for (const e of document.querySelectorAll('.st-gear')) if (e.textContent) e.textContent = ''; });`),
  W('no-warning', 'gone', 1, 'start', 'the end of a rest comes without a word: no sound before the next set', `say((t) => (/^(10 seconds|Same again|Get set)/.test(t) ? null : t));`),
  W('no-end', 'gone', 2, 'end', 'the workout never ends: nothing says that it is over or what was done', `say((t) => (/sets in|Last set done/.test(t) ? null : t)); css('.st-goflash, #summary { visibility: hidden !important; }');`, { late: true }),
  W('no-question', 'gone', 1, 'log', 'nobody ever asks how heavy it was, so the app cannot learn from it', `say((t) => (/How many more/.test(t) ? null : t)); css('#ask { display: none !important; }');`),
];

/** The page side: run before the app. @param {{js: string}[]} faults */
export const saboteur = (faults) => `(() => {
  const ss = [], ts = [], cs = [], fz = [];
  const say = (f) => ss.push(f), text = (f) => ts.push(f), css = (r) => cs.push(r), freeze = (when, ms) => fz.push({ when, ms, on: 0 });
  ${faults.map((f) => `{ ${f.js} }`).join('\n  ')}
  let t0 = null;
  const own = (id) => (document.getElementById(id)?.textContent ?? '').replace(/\\s+/g, ' ').trim();
  const shown = (id) => Boolean(document.getElementById(id)?.getClientRects().length);
  const ctx = () => { t0 ??= rehearsal.now(); const l = document.getElementById('live'); const on = l && shown('live'); return { screen: on ? l.dataset.screen : '', count: l?.dataset.count ?? '', lift: on && shown('exercise') ? own('exercise') : '', set: own('label'), next: on && l.dataset.screen === 'rest' ? own('next') : '', nextOwn: own('next'), sec: (rehearsal.now() - t0) / 1000 }; };
  const synth = window.speechSynthesis, speak = synth.speak.bind(synth);
  synth.speak = (u) => { let t = u.text; const c = ctx(); for (const f of ss) if (t != null) t = f(t, c); if (t === null || !t.trim()) { setTimeout(() => { u.onstart?.({}); setTimeout(() => u.onend?.({}), 300); }, 50); return; } u.text = t; speak(u); };
  let busy = false;
  const fix = () => { if (busy || !document.getElementById('live')) return; busy = true; try { const c = ctx(); const q = (s) => [...document.querySelectorAll(s)].find((e) => e.getClientRects().length); for (const f of ts) f(q, c);
    for (const z of fz) { const live = document.getElementById('live'); if (!z.on && z.when(c)) { z.on = rehearsal.now(); setTimeout(() => { const k = live.cloneNode(true); const r = live.getBoundingClientRect(); k.style.cssText += ';position:fixed;margin:0;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;z-index:50'; z.k = k; live.after(k); live.style.opacity = '0'; }, 6000); setTimeout(() => { z.k?.remove(); live.style.opacity = ''; }, 6000 + z.ms); } }
  } finally { busy = false; } };
  document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = cs.join('\\n'); document.head.append(s); new MutationObserver(fix).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'data-screen', 'data-count', 'data-at'] }); setInterval(fix, 250); });
})();`;
