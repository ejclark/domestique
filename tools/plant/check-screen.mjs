/**
 * What a person needs at each moment of a workout, checked by plain code on the open page: no model, no tokens. A judge
 * looks at what is there; something that is gone leaves no hole to look at, so the list has to exist before the look.
 *
 *   const v = await page.evaluate(NEEDS);  missing(v)   // [] or what is wrong, in words
 */

/** What has to be there, by moment. The first word is the need, the second why. */
export const LIST = {
  set: { name: 'which exercise', reps: 'how many reps', weight: 'how heavy, with its unit, or that it is empty hands', set: 'which set of how many', lifter: 'the lifter', done: 'how to say that the set is over', out: 'how to end the workout', help: 'how to look up the exercise', ear: 'whether the app is listening', far: 'how far along the workout is' },
  counting: { count: 'which rep this is' },
  oneside: { side: 'which arm or leg' },
  rest: { next: 'what comes next', nextReps: 'how many reps of it', nextWeight: 'how heavy it is, with its unit, or that it is empty hands', clock: 'how long the rest still is, or what to say to go on', go: 'how to go on', out: 'how to end the workout', ear: 'whether the app is listening', far: 'how far along the workout is' },
  ready: { name: 'which exercise', reps: 'how many reps', go: 'how to begin', out: 'how to end the workout', ear: 'whether the app is listening' },
  ask: { answer: 'something to answer the question with' },
};

/** Page code: what a person can see now, with how well. */
export const NEEDS = `(() => {
  const W = innerWidth, H = innerHeight;
  const seen = (e) => { if (!e || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest('.st-off')) return false; let o = 1; for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x); o *= Number(c.opacity); if (/inset\\(50%/.test(c.clipPath)) return false; } if (o < 0.12) return false; const r = e.getBoundingClientRect(); return r.width > 3 && r.height > 3 && r.right > 2 && r.bottom > 2 && r.left < W - 2 && r.top < H - 2; };
  const all = (s) => [...document.querySelectorAll(s)].filter(seen);
  const lum = (c) => { const m = (c.match(/[\\d.]+/g) ?? []).map(Number); if (/^color\\(srgb/.test(c)) m.forEach((x, i) => { if (i < 3) m[i] = x * 255; }); const [r, g, b] = m.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const behind = (e) => { for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x).backgroundColor; if (!/^(transparent|rgba\\(.*, 0\\))$/.test(c)) return c; } return 'rgb(4,10,22)'; };
  const fill = (e) => { const c = getComputedStyle(e); return e.closest('svg') ? c.fill : c.color; };
  const contrast = (e) => { const [a, b] = [lum(fill(e)), lum(behind(e.closest('svg')?.parentElement ?? e))].sort((x, y) => y - x); let o = 1; for (let x = e; x; x = x.parentElement) o *= Number(getComputedStyle(x).opacity); return Math.round(10 * ((a - b) * o * o + b + 0.05) / (b + 0.05)) / 10; };
  const parts = []; // every piece of text a person can see, with its place, size and contrast
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const e = n.parentElement, t = n.data.replace(/\\s+/g, ' ').trim();
    if (!t || !e || /^(SCRIPT|STYLE|TITLE)$/i.test(e.tagName) || !seen(e)) continue;
    const g = document.createRange(); g.selectNodeContents(n); const r = g.getBoundingClientRect();
    if (r.width < 3) continue;
    parts.push({ e, t, box: [r.left, r.top, r.right, r.bottom].map(Math.round), size: Math.round(e.closest('svg') ? r.height / 1.2 : parseFloat(getComputedStyle(e).fontSize) * (e.currentCSSZoom ?? 1)), contrast: contrast(e), in: e.closest('button') ? 'button' : e.closest('[id]')?.id ?? '' });
  }
  const text = (s) => parts.filter((p) => p.e.closest(s)).map((p) => p.t).join(' ');
  const live = [...document.querySelectorAll('#live')].find(seen) ?? document.getElementById('live');
  const buttons = all('button, [role=button]').map((e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return { t: (e.innerText || e.getAttribute('aria-label') || '').replace(/\\s+/g, ' ').trim(), area: Math.round(r.width * r.height), size: parseFloat(c.fontSize), bg: c.backgroundColor, mic: /mic/i.test(e.id + ' ' + e.className + ' ' + (e.getAttribute('aria-label') ?? '')) }; });
  const drawings = [...document.querySelectorAll('main svg, #live svg')].filter((e) => seen(e) && !e.closest('button')).map((e) => { const s = [...e.querySelectorAll('path,polygon,circle,polyline,line,rect,ellipse')].map((x) => x.getBoundingClientRect()).filter((r) => r.width || r.height); if (!s.length) return null; const l = Math.min(...s.map((r) => r.left)), r = Math.max(...s.map((q) => q.right)), t = Math.min(...s.map((q) => q.top)), b = Math.max(...s.map((q) => q.bottom)); const clip = e.parentElement.getBoundingClientRect(); return { fig: e.classList.contains('st-fig'), box: [l, t, r, b].map(Math.round), room: [clip.left, clip.top, clip.right, clip.bottom].map(Math.round) }; }).filter(Boolean);
  const paints = [...document.querySelectorAll('#live .st-fig [fill], #live .st-fig [stroke]')].filter((e) => e.checkVisibility()).flatMap((e) => { const c = getComputedStyle(e); const r = e.getBoundingClientRect(); return [c.fill, c.stroke].filter((x) => x && x !== 'none').map((x) => [x, r.width * r.height]); });
  const red = paints.filter(([c]) => { const [r, g, b] = (c.match(/[\\d.]+/g) ?? []).map(Number); return r > 200 && g < 110 && b < 110; }).reduce((n, [, a]) => n + a, 0) / (W * H);
  const work = paints.some(([c]) => { const [r, g, b] = (c.match(/[\\d.]+/g) ?? []).map(Number); return g > 180 && b < 110 && r < 230; });
  const loadText = text('.st-load-mark');
  const heavies = (() => { const v = all('.st-load-pic').at(-1); return v ? [...v.querySelectorAll('text')].filter((t) => seen(t) && /^[\\d.]+$/.test(t.textContent.trim())).map((t) => ({ n: Number(t.textContent), left: t.getBoundingClientRect().left, high: t.getBoundingClientRect().height })).sort((x, y) => x.high - y.high) : []; })(); // the numbers in the weight's drawing, biggest last
  const raw = (s) => document.querySelector(s)?.textContent.replace(/\\s+/g, ' ').trim() ?? ''; // also what only a screen reader gets: it says what is true
  const truth = { next: Number((raw('.st-next-target').match(/× ([\\d.]+) ?lb/) ?? [])[1]) || null, change: /\\b(Dial|Change|Swap|Take|Load|Put)\\b.*\\d ?lb/.test(raw('.st-gear')), days: ['#today-title', '#today-meta', '#start'].map((s) => (raw(s).match(/Day [A-D]|Easy day/) ?? [])[0]).filter(Boolean) };
  const say = { name: text('#exercise'), target: text('#target'), label: text('#label'), next: text('#next'), nextName: text('.st-next-name'), clock: text('#clock'), left: text('.st-time'), tip: text('#grip') + ' ' + text('.st-pose-say') + ' ' + text('#steps') };
  for (const p of parts) { p.flash = Boolean(p.e.closest('.st-goflash')); p.key = Boolean(p.e.closest('#exercise, .st-next-name')); p.drawn = Boolean(p.e.closest('svg')); delete p.e; }
  return { heavies, truth, W, H, screen: live && seen(live) ? live.dataset.screen : 'page', count: live?.dataset.count ?? '', parts, buttons, drawings, red: Math.round(red * 1000) / 10, work, marks: { all: all('.st-mark').length, now: all('.st-mark[data-at=now]').length, done: all('.st-mark[data-at=done]').length }, load: all('.st-load-mark svg').length, loadText, base: lum(getComputedStyle(document.body).backgroundColor), turned: getComputedStyle(document.documentElement).filter,
    say };
})()`;

const NONSENSE = /\b(undefined|NaN|null|Infinity)\b|\[object|[a-z]+[-_][a-z]+_|_v\d/;

/** @param {object} v what NEEDS saw @returns {{rule: string, why: string}[]} */
export function missing(v) {
  const out = [];
  const add = (rule, why) => out.push({ rule, why });
  const { say } = v;
  const has = (re) => v.buttons.some((b) => !b.mic && re.test(b.t)) || v.parts.some((p) => p.in !== 'button' && re.test(p.t));
  const heavy = /\d ?(lb|kg)/.test(v.loadText) || /medium|light|heavy|extra/i.test(v.loadText + say.target) || (v.load > 0 && !v.loadText); // a crossed-out dumbbell says empty hands
  const got = {
    name: say.name && !NONSENSE.test(say.name), reps: /\d+(\+\d+)? reps|\/ ?\d+ reps|^\d+ reps/.test(say.target) || /\d+(\+\d+)? ?reps/.test(say.target), weight: heavy,
    set: /\d+ of \d+/.test(say.label) || /arm|leg|side/.test(say.label), lifter: v.drawings.some((d) => d.fig), done: has(/^set done$|i'?m done|say .*done/i), out: has(/end workout/i), help: has(/how to do it|tell me more/i),
    ear: v.buttons.some((b) => b.mic), far: v.marks.all > 0, count: /^\d+/.test(say.target), side: /arm|leg|side/.test(`${say.target} ${say.label}`),
    next: say.nextName && !NONSENSE.test(say.nextName), nextReps: /\d+(\+\d+)? ?reps/.test(say.next), nextWeight: heavy, clock: /\d:\d\d|say|waits/i.test(say.clock) || has(/the clock waits|say .coach, ready/i), go: has(/ready|skip rest|start/i), answer: v.buttons.filter((b) => !b.mic && !/end workout/i.test(b.t)).length > 0,
  };
  const kind = v.screen === 'ready' && !say.name ? 'ask' : v.screen;
  const need = { ...LIST[kind], ...(v.screen === 'set' && v.count === 'follow' ? LIST.counting : {}), ...(v.screen === 'set' && v.count === 'follow' && /one-arm|split squat|single|kickback|lunge/i.test(say.name) ? LIST.oneside : {}) };
  for (const [k, why] of Object.entries(need)) if (!got[k]) add('needed and not there', `nothing shows ${why}`);
  // read from 3 metres: the needs only, not every caption
  for (const p of v.parts) {
    const main = p.key || (['target', 'next'].includes(p.in) && !p.drawn && /^\d+(\+\d+)?$|reps/.test(p.t));
    if (!main) continue;
    if (p.contrast < 3) add('readable', `"${p.t}" is almost as dark as what is behind it (${p.contrast} to 1)`);
    if (p.size < v.H * (/^\d/.test(p.t) && !/reps/.test(p.t) ? 0.06 : 0.033) && !/reps|arm|leg|side/.test(p.t)) add('readable', `"${p.t}" is only ${p.size} high`);
  }
  // nothing cut, nothing on top of something else
  for (const p of v.parts) if (p.box[2] > v.W + 4 || p.box[0] < -4 || (p.box[3] > v.H + 4 && p.box[1] < v.H - 6)) add('whole', `"${p.t.slice(0, 40)}" is cut off by the edge`);
  for (const d of v.drawings) if (d.fig && d.box[3] - d.box[1] > 100 && (d.box[3] > d.room[3] + 24 || d.box[3] > v.H + 24)) add('whole', 'the lifter is cut off at the bottom');
  const ink = ([l, t, r, b]) => [l, t + (b - t) * 0.24, r, b - (b - t) * 0.22];
  const over = (c, d) => { const [a, b] = [ink(c), ink(d)]; const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); return w > 6 && h > 0.45 * Math.min(a[3] - a[1], b[3] - b[1]); };
  const hit = new Set();
  v.parts.forEach((p, i) => v.parts.slice(i + 1).forEach((q) => { if (p.flash === q.flash && over(p.box, q.box) && !hit.has(p.t)) { hit.add(p.t); add('nothing on top of another', `"${p.t.slice(0, 30)}" and "${q.t.slice(0, 30)}" are printed over each other`); } }));
  const fig = v.drawings.filter((d) => d.fig).sort((a, b) => (b.box[3] - b.box[1]) - (a.box[3] - a.box[1]))[0];
  if (v.screen === 'set' && fig && (fig.box[3] - fig.box[1]) < v.H * 0.28 && (fig.box[2] - fig.box[0]) < v.W * 0.2) add('the lifter is big', 'the lifter is tiny');
  for (const p of v.parts) if (fig && v.screen === 'set' && p.size > v.H * 0.35) add('the lifter is big', `"${p.t}" is bigger than the lifter`);
  // it can be true
  const c = /^(\d+)\D+(\d+) reps/.exec(say.target);
  if (c && Number(c[1]) > Number(c[2])) add('can be true', `rep ${c[1]} of ${c[2]}`);
  const s = /(\d+) of (\d+)/.exec(`${say.label}`);
  if (s && Number(s[1]) > Number(s[2])) add('can be true', `set ${s[1]} of ${s[2]}`);
  if (/^-|\d:[6-9]\d|^\d\d:/.test(say.clock)) add('can be true', `a rest clock reads ${say.clock}`);
  const w = [...v.loadText.matchAll(/(\d+(?:\.\d+)?) ?lb/g)].at(-1);
  if (w && Number(w[1]) > 120 && /dumbbell|curl|raise|fly/i.test(`${say.name} ${say.nextName}`)) add('can be true', `${w[1]} lb for ${say.name || say.nextName}`);
  if (/kg/.test(v.loadText)) add('one unit', 'the weight is in kilograms');
  if (v.count === 'follow' && /start in|get ready/i.test(say.label)) add('can be true', `"${say.label}" while the reps are being counted`);
  if (v.screen === 'set' && /^rest\b/i.test(say.label)) add('can be true', `"${say.label}" during a set`);
  if (v.marks.now > 1) add('can be true', `${v.marks.now} sets are lit as the current one`);
  for (const p of v.parts) if (NONSENSE.test(p.t)) add('words for people', `"${p.t.slice(0, 40)}"`);
  if (v.parts.some((p) => /\b(RIR|RPE|1RM|AMRAP|EMOM|\d-\d-\d-\d)\b/.test(p.t))) add('words for people', 'gym shorthand');
  // the weight's own line: the big number is the one to take, and a change shows both
  if (v.screen === 'rest' && v.heavies?.length && v.truth.next) {
    if (v.heavies.at(-1).n !== v.truth.next) add('can be true', `the big weight says ${v.heavies.at(-1).n}, the next set is ${v.truth.next} lb`);
    if (v.truth.change && v.heavies.length < 2) add('a change shows', 'the weight changes and the screen shows only one number');
  }
  // an arrow points to the side its button leads to
  for (const p of v.parts) if (/^(‹|←)/.test(p.t) && p.box[0] > v.W * 0.6 || /(›|→)$/.test(p.t) && p.box[2] < v.W * 0.25 && p.in !== 'button') add('arrows', `"${p.t}" points away from its own side`);
  if (new Set(v.truth?.days).size > 1) add('one day', `it names ${[...new Set(v.truth.days)].join(' and ')}`);
  // little to read while lifting
  const words = v.parts.filter((p) => p.in !== 'button').flatMap((p) => p.t.split(' ')).length;
  const most = v.screen === 'rest' ? 34 : v.screen === 'set' ? { follow: 12, watch: 12 }[v.count] ?? 45 : Infinity; // a dozen while lifting is settled; good rests hold 15 to 28
  if (words > most) add('few words', `${words} words to read during a ${v.screen}, ${most} is the most`);
  // one color, one job
  if (v.red > 0.6) add('red is pain', `red covers ${v.red}% of the screen in the drawing`);
  if (v.screen === 'set' && v.count === 'follow' && fig && !v.work) add('the muscle lights up', 'no muscle is marked');
  const [main, ...rest] = [v.buttons.find((b) => /^(set done|i'?m ready|skip rest)$/i.test(b.t)), ...v.buttons.filter((b) => !b.mic && !/^(set done|i'?m ready|skip rest|\+|−|\d\+?)$/i.test(b.t))];
  if (main) {
    const m = (main.bg.match(/[\d.]+/g) ?? []).map(Number);
    if (m[0] > 200 && m[1] < 110 && m[2] < 110 && (m[3] ?? 1) > 0.5) add('red is pain', `"${main.t}" is red`);
    if (v.screen === 'set' && rest.some((b) => b.size >= main.size)) add('the main button stands out', `"${main.t}" looks no different from the rest`);
    if (main.area > v.W * v.H * 0.12) add('the lifter is big', `"${main.t}" takes ${Math.round((100 * main.area) / (v.W * v.H))}% of the screen`);
  }
  if (/invert/.test(v.turned) || v.base > 0.2) add('dark', 'the screen is light');
  return [...new Map(out.map((o) => [o.why, o])).values()];
}
