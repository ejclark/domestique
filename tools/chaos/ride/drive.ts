/**
 * One stretch of a ride in the page: legs and heart that follow what the screen asks, trouble as it comes due (trouble.ts),
 * and every second the rules that must hold on any ride (rules.mts says them in words). It judges by what the rider can
 * see and hear, never by the app's own variables: the drawn numbers, the words spoken, the saved ride.
 *
 * Handed over as text, so it can't import from this folder; the app's own plans and heart model it loads from the page.
 * @param o ride: seed.mts rideOf; truth: what is really so, carried over a closed page
 * */
export async function drive({ ride, truth: T }: {ride: Loose, truth: Loose}): Promise<{end: 'done'|'reload'|'tab', truth: Loose, found: Loose[], log: any[], t?: { kind: string }}> {
  const w = window.rehearsal;
  const c = window.chaos;
  const { PLANS, bandOf } = await import(new URL('src/plan.js', location.href).href);
  const { bodyOf, heartStep } = await import(new URL('src/heart-model.js', location.href).href);
  const body = bodyOf({ hr: 190, power: 200, lthr: 173 });
  const steps = () => PLANS[T.plan].steps;
  const found = [];
  const log = [];
  const $ = (id) => document.getElementById(id);
  const seen = (e) => Boolean(e?.getClientRects().length);
  const text = (sel) => { const e = document.querySelector(sel); return seen(e) ? e.textContent.trim() : null; };
  const secs = (t) => (t === null ? null : t.split(':').reduce((a, n) => a * 60 + Number(n), 0));
  const active = () => T.on.filter((t) => T.sec < t.until + 20).map((t) => t.kind + (t.of === null ? '' : `:${t.of}`));
  const fail = (rule, why) => {
    if (T.failed[rule]) return;
    T.failed[rule] = T.sec;
    found.push({ rule, sec: T.sec, why, amid: active() });
  };
  /** A finger on a control: only if the thing really under the finger is that control. */
  const press = async (sel, ms) => {
    const e = document.querySelector(sel);
    if (!seen(e)) return `${sel} is not on the screen`;
    const b = e.getBoundingClientRect();
    const [x, y] = [b.left + b.width / 2, b.top + b.height / 2];
    const top = document.elementFromPoint(x, y);
    if (!top || !(e === top || e.contains(top))) return `${sel} is under ${top ? `${top.tagName.toLowerCase()}#${top.id || top.className}` : 'nothing, off the screen'}`;
    const o = { bubbles: true, cancelable: true, pointerId: 1, clientX: x, clientY: y };
    top.dispatchEvent(new PointerEvent('pointerdown', o));
    await w.run(ms);
    top.dispatchEvent(new PointerEvent('pointerup', o));
    top.dispatchEvent(new MouseEvent('click', o));
    return null;
  };
  const words = () => {
    const out = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) { const n = walk.currentNode as Text; if (n.data.trim() && !/^(SCRIPT|STYLE)$/.test(n.parentElement.tagName)) out.push(n); }
    return out;
  };

  /* ---------- trouble ---------- */
  const both = (t) => (t.of === 'both' ? ['hr', 'power'] : [t.of]);
  const begin = {
    drop: (t) => both(t).forEach((k) => { c.sensors[k].inRange = false; c.sensors[k].drop(); }),
    slowlink: (t) => { const s = c.sensors[t.of]; s.hang = true; s.drop(); },
    quiet: (t) => { c.sensors[t.of].how = 'quiet'; }, frozen: (t) => { c.sensors[t.of].how = 'frozen'; }, zeros: (t) => { c.sensors[t.of].how = 'zeros'; }, spikes: (t) => { c.sensors[t.of].how = 'spikes'; },
    bursts: (t) => both(t).forEach((k) => { c.sensors[k].how = 'bursts'; }),
    offline: () => { c.net.on = false; }, claude: (t) => { c.net.claude = t.of; },
    mishear: () => { T.mishear = true; }, music: () => { T.music = true; },
    nomic: (t) => { c.mic.how = t.of; c.cutMic(); },
    voice: (t) => { c.voice.how = t.of; },
    lock: (t) => { c.hide(true); if (t.of === 'asleep') { c.sleep(t.sec); T.away += t.sec; T.gapAt = T.sec; T.gap += t.sec; if (T.paused) T.held += t.sec; } },
    call: () => { c.mic.how = 'taken'; c.cutMic(); speechSynthesis.cancel(); c.hide(true); c.voice.how = 'fails'; },
    full: (t) => { c.store.full = t.of; T.wasFull = true; },
    clock: (t) => { c.jump(t.of); T.slack += 6; T.stepSlack += 6; },
    pause: async (t) => {
      if (T.paused) return;
      const why = await press('#pause', t.of === 'long' ? 650 : 60);
      if (t.of === 'double') { await w.run(120); await press('#pause', 60); }
      await w.run(200);
      const is = document.body.dataset.paused === 'true';
      if (t.of !== 'double' && !is) fail('pause-fails', why ?? 'a tap on Pause did nothing');
      if (is) { T.paused = true; T.legs = false; }
    },
    legs: () => { T.legs = false; },
    replan: (t) => { document.querySelector(`[data-plan="${t.of}"]`)?.click(); T.plan = t.of; Object.assign(T, { reps: {}, idx: 0, into: 0, done: !PLANS[t.of].steps.length, stepAt: T.sec, stepSlack: 6, aimAt: w.now() }); },
    effort: (t) => { T.aimAt = w.now(); document.querySelector(t.of > 0 ? '#effort-up' : '#effort-down')?.click(); },
  };
  const end = {
    drop: (t) => both(t).forEach((k) => { c.sensors[k].inRange = true; }), slowlink: (t) => { c.sensors[t.of].hang = false; },
    quiet: (t) => { c.sensors[t.of].how = 'ok'; }, frozen: (t) => { c.sensors[t.of].how = 'ok'; }, zeros: (t) => { c.sensors[t.of].how = 'ok'; }, spikes: (t) => { c.sensors[t.of].how = 'ok'; },
    bursts: (t) => both(t).forEach((k) => { c.sensors[k].how = 'ok'; }),
    offline: () => { c.net.on = true; }, claude: () => { c.net.claude = 'ok'; },
    mishear: () => { T.mishear = false; }, music: () => { T.music = false; },
    nomic: () => { c.mic.how = 'ok'; }, voice: () => { c.voice.how = 'ok'; },
    lock: () => c.hide(false), call: () => { c.mic.how = 'ok'; c.voice.how = 'ok'; c.hide(false); },
    full: () => { c.store.full = null; },
    pause: async () => {
      T.legs = true;
      if (document.body.dataset.paused !== 'true') { T.paused = false; return; }
      const why = await press('#pause', 60);
      await w.run(200);
      if (document.body.dataset.paused === 'true') fail('pause-fails', why ?? 'a tap on Resume did nothing');
      T.paused = document.body.dataset.paused === 'true';
    },
    legs: () => { T.legs = true; },
  };
  // what was going on before the page closed goes on in the new one
  for (const t of T.on) if (T.sec < t.until && !['pause', 'legs', 'lock', 'replan', 'effort', 'clock', 'reload', 'tab', 'drop', 'slowlink'].includes(t.kind)) await begin[t.kind]?.(t);
  if (T.on.some((t) => t.kind === 'drop' && T.sec < t.until)) for (const t of T.on) if (t.kind === 'drop' && T.sec < t.until) both(t).forEach((k) => { c.sensors[k].inRange = false; });

  /* ---------- the ride, a second at a time ---------- */
  const heard = () => w.says.filter((s) => !s.cut || (s.end ?? w.now()) - s.at >= 1500);
  const healthy = { hr: 0, power: 0, voice: 0, mic: 0 }; // seconds since each was last in trouble
  const dark = { hr: 0, power: 0 }; // seconds since each last sent anything
  let waits = []; // what the rider said, and is still owed an answer to
  let offClock = 0;
  let offStep = 0;
  let offTarget = 0;
  let unshown = { hr: 0, power: 0 };
  let ahead = null; // the step change waiting for a word
  let voiceless = 0;
  while (T.sec < ride.sec) {
    for (const t of ride.trouble) {
      if (T.sec >= t.at && !T.started.includes(t.id)) {
        T.started.push(t.id);
        T.on.push({ ...t, until: t.kind === 'lock' && t.of === 'asleep' ? T.sec + 2 : T.sec + t.sec, ended: false });
        log.push([T.sec, 'trouble', `${t.kind}${t.of === null ? '' : `:${t.of}`} ${t.sec}s`]);
        if (t.kind === 'reload' && t.of === 'paused' && !T.paused && !await press('#pause', 60)) { // a few seconds into a pause
          for (let i = 0; i < 4; i++) { await w.run(1000); T.sec += 1; T.held += 1; }
          T.paused = true;
        }
        if (t.kind === 'reload' || t.kind === 'tab') return { end: t.kind, t, truth: T, found, log };
        await begin[t.kind]?.(t);
      }
    }
    for (const t of T.on) if (!t.ended && T.sec >= t.until) { t.ended = true; await end[t.kind]?.(t); for (const o of T.on) if (!o.ended && o !== t && ['offline', 'claude', 'nomic', 'voice', 'quiet', 'frozen', 'zeros', 'spikes', 'bursts', 'full', 'music', 'mishear'].includes(o.kind)) await begin[o.kind](o); }

    /* the legs do what the plan asks, the heart follows */
    const step = T.done ? null : steps()[T.idx];
    const [lo, hi] = step ? bandOf(step, 'power', 200) : [150, 170];
    const aim = T.legs && !T.paused ? (lo + hi) / 2 + 5 * Math.sin(T.sec / 7) : 0;
    T.watts += (aim - T.watts) * 0.4;
    if (aim === 0 && T.watts < 8) T.watts = 0;
    T.hr = heartStep(T.hr, { watts: T.watts, sec: T.sec, body });
    Object.assign(c.sensors.power, { want: T.watts, rpm: aim ? 88 : 0 });
    c.sensors.hr.want = T.hr;

    for (const l of ride.says) if (l.at === T.sec && !T.paused) {
      const s = c.speak(l.text, { mishear: T.mishear });
      const v = { ...l, at: T.sec, from: w.now(), s, wrong: T.mishear, music: T.music, strip: text('#talk-said'), lap: Number($('lap')?.textContent.match(/\d+/)?.[0] ?? 0), n: c.net.n };
      waits.push(v);
      log.push([T.sec, 'he says', `${s.line ?? l.text}${s.line ? '' : ' (nobody listening)'}`]);
    }
    if (T.music && T.sec % 5 === 0) c.speak(['everybody up out of the saddle', 'and hold it right there for me', 'three more breaths and recover', 'turn it up a little more now'][(T.sec / 5) % 4]);

    const before = w.says.length;
    await w.run(1000);
    T.sec += 1;
    for (const s of w.says.slice(before)) log.push([T.sec, 'it says', s.text]);

    /* what is true now */
    for (const k of ['hr', 'power']) {
      const s = c.sensors[k];
      const last = s.sent.at(-1);
      dark[k] = last ? (w.now() - last.at) / 1000 : T.had[k] ? dark[k] + 1 : 0;
      if (last) T.had[k] = true;
      healthy[k] = s.live && s.how === 'ok' && last && w.now() - last.at < 2500 ? healthy[k] + 1 : 0;
    }
    healthy.voice = c.voice.how === 'ok' ? healthy.voice + 1 : 0;
    healthy.mic = c.mic.how === 'ok' ? healthy.mic + 1 : 0;
    const app = document.body.dataset;
    if (T.paused && app.paused !== 'true') { T.paused = false; T.legs = true; }
    if (!T.paused && app.paused === 'true') { fail('pause-fails', 'it paused by itself'); T.paused = true; }
    const fed = c.sensors.power.sent.filter((x) => w.now() - x.at < 2500);
    T.still = T.paused || !fed.length || fed.some((x) => x.v >= 15) ? 0 : T.still + 1; // the plan waits for legs that stop, as far as the pedals tell
    if (T.still === 6) { T.stepSlack += 6; }
    const moves = !T.paused && T.still < 6;
    if (moves && !T.done) {
      if (steps()[T.idx].kind === 'work' && fed.length) { const s = ((T.reps ??= {})[T.idx] ??= { w: 0, n: 0 }); s.w += fed.at(-1).v; s.n += 1; }
      T.into += 1;
      if (T.into >= steps()[T.idx].sec) { T.into = 0; T.idx += 1; T.stepAt = T.sec; if (T.idx >= steps().length) T.done = true; }
    }
    const recent = (k, ms) => c.sensors[k].sent.filter((x) => w.now() - x.at <= ms).map((x) => x.v);

    /* RULE clock-wrong: the time ridden; it waits while paused (src/paused.ts) */
    if (T.paused) T.held += 1;
    const rode = T.sec + T.away - T.held;
    const shown = secs(text('#clock'));
    if (shown === null) offClock += 1;
    else {
      const off = shown - rode;
      offClock = Math.abs(off) > T.slack ? offClock + 1 : 0;
      if (offClock > 3) { fail('clock-wrong', `the ride clock shows ${shown} s and ${rode} s were ridden`); T.slack = Math.abs(off) + 4; }
    }
    if (shown === null && offClock > 3) fail('clock-wrong', 'no ride clock on the screen');

    /* RULE step-wrong: the step and its time left */
    if (!T.done) {
      const stack = document.querySelector('.ss-t');
      const left = secs(stack?.firstChild?.textContent ?? (document.body.innerText.match(/(\d+:\d\d)\s*left/)?.[1] ?? null)); // notes on top leave no room for the steps drawn out: then a line says it
      const real = steps()[T.idx].sec - T.into;
      const name = text('.ss-name');
      const total = (i, l) => steps().slice(0, i + 1).reduce((a, s) => a + s.sec, 0) - l;
      const wantName = { warmup: /warm/i, cooldown: /cool/i, rest: /rest/i, work: /interval/i }[steps()[T.idx].kind];
      const nearEdge = T.into < T.stepSlack || real < T.stepSlack;
      const gone = left === null || (stack && name === null);
      const over = steps().slice(T.idx).reduce((a, s) => a + s.sec, 0) - T.into < T.stepSlack; // a clock set forward ends the workout early
      const off = gone ? (over ? 0 : Infinity) : !stack || wantName.test(name) ? left - real : nearEdge ? 0 : Infinity;
      offStep = Math.abs(off) > T.stepSlack ? offStep + 1 : 0;
      if (T.follow && stack && name && wantName.test(name) && Math.abs(off) <= T.stepSlack) { T.into = Math.max(0, T.into - off); T.follow = false; } // back on the page, he rides to its clock, not to the one in his head
      if (offStep > 3) { fail('step-wrong', gone ? 'the workout is gone from the screen' : `the screen says ${name}, ${left} s left; it should be ${steps()[T.idx].kind}, ${real} s left`); T.stepSlack = 1e9; }
      void total;
      /* RULE target-wrong: the target on the screen is the one last said */
      const aimed = text('.ss-aim')?.match(/\d+/g)?.map(Number);
      const lastSaid = heard().findLast((s) => /\d+ to \d+ watts|under \d+ watts|by feel|by heart rate/.test(s.text) && !/ in \d+ seconds|Next:|stayed under/.test(s.text)); // the last is about the interval just ridden
      const line = lastSaid && lastSaid.at > (T.aimAt ?? 0) && w.now() - lastSaid.at > 3000 && w.now() - lastSaid.at < 8000 && T.sec - T.stepAt > 3 ? lastSaid.text.match(/(\d+) to (\d+) watts|under (\d+) watts/) : null;
      if (line && aimed && ride.mode === 'power') {
        const spoken = line[3] ? [Number(line[3])] : [Number(line[1]), Number(line[2])];
        offTarget = spoken.at(-1) !== aimed.at(-1) ? offTarget + 1 : 0;
        if (offTarget > 2) fail('target-wrong', `said "${lastSaid.text}", the screen asks ${text('.ss-aim')}`);
      }
    }

    /* RULES old-number, no-sign, not-back, absurd: what each sensor shows */
    const show: Loose = {};
    for (const e of document.querySelectorAll('.ov-v')) {
      if (e.classList.contains('ov-pair') || !seen(e)) continue;
      let k: Element = e;
      while (k && !k.classList.contains('ov-k')) k = k.previousElementSibling;
      const name = /heart/i.test(k?.textContent) ? 'hr' : /power/i.test(k?.textContent) ? 'power' : null;
      if (name) show[name] = e;
    }
    for (const k of ['hr', 'power']) {
      const e = show[k];
      if (!e) continue;
      const n = /^\d+$/.test(e.textContent.trim()) ? Number(e.textContent) : null;
      const lately = recent(k, k === 'hr' ? 8000 : 9000);
      if (n !== null && T.had[k] && dark[k] > 9) fail('old-number', `${k} shows ${n}, and the sensor has sent nothing for ${Math.round(dark[k])} s`);
      const wrong = n !== null && lately.length && (n > Math.max(...lately) + 4 || n < Math.min(...lately) - 4);
      T.wrong = { ...T.wrong, [k]: wrong ? (T.wrong?.[k] ?? 0) + 1 : 0 };
      if (T.wrong[k] > 4) fail('wrong-number', `${k} shows ${n}, and it sent ${Math.min(...lately)} to ${Math.max(...lately)}`);
      if (n !== null && (k === 'hr' ? n > 230 : n > 2500)) fail('absurd', `${k} shows ${n}`);
      if (T.had[k] && dark[k] > 12) {
        const sign = seen(document.querySelector(`.gear-lost [data-gear="${k}"]`)) || seen(document.querySelector(`#platform-note [data-note="${k}"]`)) || e.dataset.lost === 'true';
        if (!sign) fail('no-sign', `${k} has sent nothing for ${Math.round(dark[k])} s and nothing on the screen says so`);
      }
      // legs that stopped read "--", by design: only a sensor that sends a number right now, second after second, is one left out
      unshown[k] = n === null && healthy[k] > 12 && lately.at(-1) > 0 ? unshown[k] + 1 : 0;
      if (unshown[k] > 3) fail('not-back', `${k} has read well for ${healthy[k]} s and the screen shows "${e.textContent}"`);
      const s = c.sensors[k];
      T.near[k] = s.inRange && !s.hang && !s.live && T.had[k] ? (T.near[k] ?? 0) + 1 : 0;
      if (T.near[k] > 35 && !seen(document.querySelector(`#platform-note [data-note="${k}"]`)) && !seen(document.querySelector('.notes-more'))) fail('not-back', `${k} is back in range for ${T.near[k]} s and still not connected, with no button to tap`);
    }

    /* RULE nonsense: never NaN, undefined or a minus where a number goes */
    if (T.sec % 5 === 0) { const bad = words().find((n) => /\b(NaN|undefined|null|Infinity)\b|\[object/.test(n.data) && seen(n.parentElement)); if (bad) fail('nonsense', `the screen shows "${bad.data.trim().slice(0, 80)}"`); }
    const badly = w.says.slice(before).find((s) => /\b(NaN|undefined|null|Infinity)\b|\[object/.test(s.text));
    if (badly) fail('nonsense', `it says "${badly.text}"`);

    /* RULE unsafe-push: never "harder" with a heart at its top */
    const top = recent('hr', 4000);
    const push = w.says.slice(before).find((s) => /^(Pick it up|Push|Add a gear|Harder)/i.test(s.text));
    if (push && top.length && Math.min(...top) >= 187 && Math.max(...top) < 230) fail('unsafe-push', `heart rate ${top.at(-1)}, and it says "${push.text}"`);

    /* RULE silent-coach: a step change is said, or something says that the voice is off */
    const hushed = $('gear-voice')?.dataset.state === 'off';
    const voiceSign = seen(document.querySelector('#platform-note [data-note="voice"]')) || seen(document.querySelector('.notes-more'));
    const now = `${text('.ss-name')}`;
    if (now !== 'null' && now !== T.name) { if (T.name && !T.paused) ahead = { at: T.sec, from: w.now() }; T.name = now; } // a note on top takes the step's place for a while: the same step back is no change
    if (c.hidden) T.hiddenAt = T.sec;
    if (ahead && (T.paused || T.sec - (T.hiddenAt ?? -99) < 5)) ahead = null; // back on the screen, it draws a step that changed, and was said, while it was hidden
    if (ahead && T.sec - ahead.at > 25) {
      const said = heard().some((s) => s.at > ahead.from - 13000 && /\d|Rest|Go\.|Cool|Interval/.test(s.text));
      if (!said && !hushed && !voiceSign && healthy.voice > 25) fail('silent-coach', `the step changed ${T.sec - ahead.at} s ago and nothing was said`);
      ahead = null;
    }
    const failedLately = c.voice.how !== 'ok' && ['fails', 'drops'].includes(c.voice.tried.at(-1)?.how) && w.now() - c.voice.tried.at(-1).at < 60000; // a line that got out since, on its own or in place of a call's, is a voice that works
    voiceless = failedLately && !voiceSign && !c.hidden ? voiceless + 1 : 0;
    if (voiceless > 14) fail('silent-coach', 'the voice does not work, the coach tried to speak, and nothing on the screen says so');

    /* RULE deaf: a mic that hears nothing says so */
    const micOff = $('gear-mic')?.dataset.state;
    T.deafFor = ['taken', 'nonet'].includes(c.mic.how) && !c.hidden ? (T.deafFor ?? 0) + 1 : 0;
    if (T.deafFor > 14 && micOff === 'on') fail('deaf-coach', `nothing can be heard for ${T.deafFor} s and the microphone shows on`);
    T.earBack = c.mic.how === 'ok' && !w.ear.open ? (T.earBack ?? 0) + 1 : 0;
    if (T.earBack > 40 && !T.paused) fail('deaf-coach', `the microphone has been free for ${T.earBack} s and the coach is still not listening`);

    /* RULE unheard: what he asked is answered, or visibly missed */
    waits = waits.filter((q) => {
      const age = T.sec - q.at;
      if (q.s.lost() || q.wrong || q.music || T.paused || c.hidden || T.music) return false; // words the phone never got, or a class talking over him
      const lines = heard().filter((s) => s.at > q.from + 600).map((s) => s.text);
      const strip = text('#talk-said');
      const seenIt = strip && strip !== q.strip && $('talk-bar')?.dataset.strip !== 'quiet' ? strip : '';
      const asked = c.net.asked.filter((a) => a.n > q.n);
      const hit = (l) => /^No (power|heart rate) reading/.test(l) || (q.want === 'ANSWER' ? /^(Answer \d|Couldn|Claude|The key|This key|The answer)|Ease off|easing|near your max/i.test(l) : new RegExp(`${q.want}|^Answer`, 'i').test(l));
      if (lines.some(hit) || (seenIt && hit(seenIt)) || (seenIt && /hear|signal|reach|busy|again/i.test(seenIt))) return false;
      if ($('gear-mic')?.dataset.sign === 'missed') return false;
      if (q.want === 'lap' && Number(document.getElementById('lap')?.textContent.match(/\d+/)?.[0] ?? 0) > q.lap) return false; // marked, though not said
      if (age < 32) return true;
      fail(q.want === 'ANSWER' ? 'unheard-claude' : 'unheard', `he said "${q.text}" and for ${age} s nothing answered it (asked Claude ${asked.length} times${asked.length ? `, ${asked.map((a) => a.how).join()}` : ''}${c.net.on ? '' : ', no internet'}); it said: ${lines.slice(-3).join(' / ') || 'nothing'}`);
      return false;
    });

    /* RULE unsaved: the ride isn't being written down, and nothing says so */
    T.unsaved = c.store.full && c.store.refused ? (T.unsaved ?? 0) + 1 : 0;
    if (T.unsaved > 40 && !words().some((n) => /not (being )?saved|storage|no room|out of room|full/i.test(n.data) && seen(n.parentElement))) fail('unsaved', `for ${T.unsaved} s nothing of the ride could be written to the phone, and the screen doesn't say so`);

    /* RULE page-error */
    const err = [...c.errors, ...w.errors][0];
    if (err) fail('page-error', err.split('\n').slice(0, 3).join(' ').slice(0, 300));
  }
  return { end: 'done', truth: T, found, log };
}
