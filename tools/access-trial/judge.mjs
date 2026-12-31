#!/usr/bin/env node
/**
 * The trial's 36 questions, asked of a built page in Chrome (the answers were written before anyone built: accessible-parts/trial/ANSWERS.md). It finds things as a person's tools do: by what the
 * page tells a screen reader, by key, by a finger's spot. A question it can't get to is a no that says so.
 *   node tools/look/ask.mjs run tools/access-trial/judge.mjs --out "{out}" [--cells a1,b1]
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Cdp, findChrome, launch } from '../e2e/run.mjs';
import { MAC_LAPTOP, PIXEL_6, PAGE_HEIGHT } from '../e2e/devices.mjs';
import { decodePng } from '../deploy-shots/png.mjs';
import { axeOn, axeSource } from '../access/axe.mjs';
import { boxOf, controlsOf, focused, on, pause, press, tabWalk, tree, type } from '../access/keys.mjs';
import { build } from './build.mjs';

const HERE = fileURLToPath(new URL('./cells/', import.meta.url));
const phone = (width = 412) => ({ ...PIXEL_6, metrics: { ...PIXEL_6.metrics, width, height: PAGE_HEIGHT, deviceScaleFactor: 1 } });
const mac = { ...MAC_LAPTOP, metrics: { ...MAC_LAPTOP.metrics, deviceScaleFactor: 1 } };
export const FIRST = { days: 3, goal: 'build', shorter: false, supersets: false, count: true, listen: false, rest: 90, kit: { barbell: true, dumbbells: true, bench: true, rack: true, cable: true, pullup: true, ez: true }, ezLb: 25, usual: {} };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
const low = (t) => (t ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
class No extends Error {}
const need = (ok, why) => { if (!ok) throw new No(why); };

/** In-page, across sealed parts: every live region's words; every word cut off, out of the window or lying on another. */
const DEEP = `const all = (root, out = []) => { for (const e of root.querySelectorAll('*')) { out.push(e); if (e.shadowRoot) all(e.shadowRoot, out); } return out; };
  const flatText = (e) => { let t = ''; for (const n of e.localName === 'slot' && e.assignedNodes().length ? e.assignedNodes() : (e.shadowRoot ?? e).childNodes) t += n.nodeType === 3 ? n.data : n.nodeType === 1 && !/^(style|script)$/.test(n.localName) ? ' ' + flatText(n) : ''; return t; };`;
const LIVE = `(() => { ${DEEP} return all(document).filter((e) => /^(polite|assertive)$/.test(e.getAttribute('aria-live') ?? '') || /^(status|alert|log)$/.test(e.getAttribute('role') ?? '') || e.localName === 'output' || /^(polite|assertive)$/.test(e.ariaLive ?? '')).map((e) => flatText(e).replace(/\\s+/g, ' ').trim()); })()`;
const WORDS = `(() => { ${DEEP} const W = document.documentElement.clientWidth, bad = [], boxes = [];
  for (const e of all(document)) for (const n of e.childNodes) if (n.nodeType === 3 && n.data.trim() && !/^(style|script|title|option|noscript)$/.test(e.localName) && e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
    const s = getComputedStyle(e), r = document.createRange(); r.selectNodeContents(n); const rs = [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1); if (!rs.length) continue;
    let hidden = false, floats = false; for (let u = e; u; u = u.assignedSlot ?? u.parentElement ?? u.getRootNode().host) { const c = getComputedStyle(u); if (/fixed|sticky/.test(c.position)) floats = true; if (/inset\\((50|100)%|circle\\(0/.test(c.clipPath) || c.clip === 'rect(0px, 0px, 0px, 0px)' || c.clip === 'rect(1px, 1px, 1px, 1px)' || (u.getBoundingClientRect().width <= 1 && c.overflow !== 'visible')) hidden = true;
      else if (/hidden|clip/.test(c.overflowX + c.overflowY) && !hidden) { const b = u.getBoundingClientRect(); for (const x of rs) if (x.right > b.right + 2 || x.left < b.left - 2 || x.bottom > b.bottom + 3 || x.top < b.top - 3) { bad.push('cut: ' + n.data.trim().slice(0, 40)); break; } } if (u === document.body) break; }
    if (hidden) continue;
    for (const x of rs) { if (x.right > W + 1 || x.left < -1) bad.push('out of the window: ' + n.data.trim().slice(0, 40)); boxes.push({ x, t: n.data.trim().slice(0, 30), e, floats, px: parseFloat(s.fontSize) }); } }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], b = boxes[j]; if (a.e === b.e || a.floats !== b.floats) continue; /* what floats lies on what scrolls by, on purpose */ const w = Math.min(a.x.right, b.x.right) - Math.max(a.x.left, b.x.left), h = Math.min(a.x.bottom, b.x.bottom) - Math.max(a.x.top, b.x.top); if (w > 3 && h > Math.min(a.x.height, b.x.height) * 0.35) bad.push('"' + a.t + '" lies on "' + b.t + '"'); }
  const px = boxes.map((b) => b.px).sort((a, b) => a - b);
  return { bad: [...new Set(bad)], sideways: document.documentElement.scrollWidth - W, middle: px[px.length >> 1] ?? 0 }; })()`;

/** The page, and what a person can do on it. */
function hands(p) {
  const h = {
    p,
    kept: () => p.evaluate(`JSON.parse(localStorage.getItem('plan') ?? 'null')`),
    line: async () => low(await p.evaluate(`(() => { ${DEEP} return flatText(document.body); })()`)).match(/next workout.{0,90}/)?.[0] ?? '',
    all: () => tree(p),
    /** A control by its name; roles narrows it. */
    async find(name, { roles, exact, last } = {}) {
      const c = controlsOf(await tree(p)).filter((n) => (!roles || roles.includes(n.role)) && (exact ? low(n.name) === low(name) : low(n.name).includes(low(name))));
      const best = c.filter((n) => low(n.name) === low(name)), got = (best.length ? best : c).at(last ? -1 : 0);
      need(got, `nothing to press is called "${name}"`);
      return got;
    },
    async spot(n) { await on(p, n.dom, `function () { (this.nodeType === 1 ? this : this.parentElement).scrollIntoView({ block: 'center' }); }`); await pause(120); const b = await boxOf(p, n.dom); need(b, `"${n.name}" isn't drawn`); return b; },
    async tap(n) { const b = await h.spot(n), x = b.x + Math.min(b.w / 2, b.w - 4), y = b.y + b.h / 2; await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await pause(50); await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await pause(450); },
    async tapOn(name, o) { await h.tap(await h.find(name, o)); },
    /** Pick one of a list, however the list is made. */
    async pick(what, word) {
      const c = controlsOf(await tree(p)), r = c.find((n) => n.role === 'radio' && low(n.name).includes(low(word)) && n.inside.some((i) => low(i.name).includes(low(what))));
      if (r) return h.tap(r);
      const s = c.filter((n) => ['combobox', 'button', 'PopUpButton', 'listbox', 'slider'].includes(n.role) && low(n.name).includes(low(what))).at(-1); need(s, `no list is called "${what}"`);
      if (await on(p, s.dom, `function () { return this.localName === 'select'; }`)) {
        const ok = await on(p, s.dom, `function () { const o = [...this.options].find((x) => x.textContent.toLowerCase().includes(${JSON.stringify(low(word))})); if (!o) return false; this.value = o.value; this.dispatchEvent(new Event('input', { bubbles: true })); this.dispatchEvent(new Event('change', { bubbles: true })); return true; }`);
        need(ok, `the list "${what}" has no "${word}"`); return pause(300);
      }
      await h.tap(s); await pause(300);
      const o = (await tree(p)).filter((n) => ['option', 'menuitemradio', 'menuitem', 'radio'].includes(n.role) && low(n.name).includes(low(word))).at(-1); need(o, `the list "${what}" opened and shows no "${word}"`);
      await h.tap(o); await pause(300);
    },
    async fill(n, words) { await h.tap(n); await on(p, n.dom, `function () { const e = this.nodeType === 1 ? this : this.parentElement; e.focus(); e.select?.(); }`); await press(p, 'a', { ctrl: true }); await press(p, 'Backspace'); await type(p, words); await press(p, 'Tab'); await pause(350); },
    /** Tab until this has the place. */
    async tabTo(n, most = 60) {
      await on(p, n.dom, `function () { window.__want = this.nodeType === 1 ? this : this.parentElement; }`);
      await p.evaluate(`document.activeElement?.blur?.(); scrollTo(0, 0)`);
      for (let i = 0; i < most; i += 1) { await press(p, 'Tab'); if (await p.evaluate(`(() => { let e = document.activeElement; while (e?.shadowRoot?.activeElement) e = e.shadowRoot.activeElement; const w = window.__want; return Boolean(e && e !== document.body && (e === w || w.contains(e) || w.getRootNode().host === e)); })()`)) return; }
      throw new No(`Tab never comes to "${n.name}"`);
    },
    async snap(b) { const s = await p.evaluate('({ x: scrollX, y: scrollY })'); return decodePng(Buffer.from((await p.send('Page.captureScreenshot', { format: 'png', clip: { x: b.x + s.x, y: b.y + s.y, width: b.w, height: b.h, scale: 1 } })).data, 'base64')); },
    dialogs: async () => (await tree(p)).filter((n) => ['dialog', 'alertdialog'].includes(n.role) && !/region/.test(n.role)),
    live: () => p.evaluate(LIVE),
  };
  return h;
}
/** Dots of two pictures that differ by 3 to 1 in light alone. */
function apart(a, b) {
  const lum = (d, i) => { const c = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }; return 0.2126 * c(d[i]) + 0.7152 * c(d[i + 1]) + 0.0722 * c(d[i + 2]); };
  let n = 0; for (let i = 0; i < Math.min(a.data.length, b.data.length); i += 4) { const x = lum(a.data, i), y = lum(b.data, i); if ((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) >= 3) n += 1; }
  return n;
}
const SWITCH = ['switch', 'checkbox', 'button'], SWITCHES = ['Shorter workouts', 'Supersets', 'Count out loud', 'Listen for answers'], TICKS = ['Barbell', 'Dumbbells', 'Bench', 'Squat rack', 'Cable machine', 'Pull-up bar', 'EZ bar'];
const OPENER = { roles: ['button'] }, openEquipment = async (h) => { const e = await h.find('Equipment', { roles: ['button', 'DisclosureTriangle', 'checkbox', 'switch'] }); if (!e.state.expanded) await h.tap(e); };
const isOn = (n) => String(n.state.checked ?? n.state.pressed ?? n.state.selected) === 'true';
const boxOpen = async (h, words) => { await pause(300); const d = await h.dialogs(); need(d.length, words); return d; };

/** Each its own fresh page. (h, o) => a detail in words, or throws No. o.open({theme, width, plan, media, letters}) opens another. */
export const QUESTIONS = {
  F1: async (h) => { await h.tapOn('4 days'); need((await h.kept())?.days === 4, 'not kept'); const l = await h.line(); need(l.includes('upper body') && l.includes('40 min'), `the line says "${l}"`); },
  F2: async (h) => { await h.tapOn('Shorter workouts', { roles: SWITCH }); need((await h.kept())?.shorter === true, 'not kept'); const l = await h.line(); need(l.includes('30 min') && l.includes('10 sets'), `the line says "${l}"`); },
  F3: async (h) => { await h.pick('Rest between sets', '2 min'); need((await h.kept())?.rest === 120, `kept: ${(await h.kept())?.rest}`); },
  F4: async (h) => { await h.tapOn('What you usually lift', OPENER); await boxOpen(h, 'no box opened'); await h.pick('Lift', 'Bench press'); const w = controlsOf(await h.all()).filter((n) => ['spinbutton', 'textbox'].includes(n.role) && low(n.name).includes('weight')).at(-1); need(w, 'no field called Weight'); await h.fill(w, '135'); await h.tapOn('Save', { roles: ['button'], last: true }); await pause(400); need((await h.kept())?.usual?.bench === 135, `kept: ${JSON.stringify((await h.kept())?.usual)}`); need(!(await h.dialogs()).length, 'the box stayed open'); need(/1 lift filled in/.test(low((await h.find('What you usually lift', OPENER)).name) + low(await h.p.evaluate(`(() => { ${DEEP} return flatText(document.body); })()`))), 'nothing says "1 lift filled in"'); },
  F5: async (h) => { await h.tapOn('4 days'); await h.tapOn('Start the plan over', OPENER); await boxOpen(h, 'it does not ask first'); await h.tap(await h.find('Start over', { roles: ['button'], exact: true, last: true })); await pause(400); need((await h.kept())?.days === 3, 'not started over'); await h.tapOn('Undo', { roles: ['button', 'link'] }); need((await h.kept())?.days === 4, 'Undo did not bring it back'); },
  F6: async (_, o) => { const h = await o.open({ plan: { ...FIRST, days: 4, shorter: true, rest: 180, goal: 'lean' } }); need(isOn(await h.find('4 days')), '4 days is not shown as chosen'); need(isOn(await h.find('Shorter workouts', { roles: SWITCH })), 'Shorter workouts is not shown as on'); need((await h.line()).includes('25 min'), await h.line()); },
  N1: async (h) => { await openEquipment(h); const c = controlsOf(await h.all()), no = [...SWITCHES, '2 days', '3 days', '4 days', 'Build', 'Lean', ...TICKS, 'EZ bar weight', 'What you usually lift', 'Start the plan over', 'Equipment'].filter((w) => !c.some((n) => low(n.name).includes(low(w)))); if (!c.some((n) => low(n.name).includes('rest between sets') || n.inside.some((i) => low(i.name).includes('rest between sets')))) no.push('Rest between sets'); await h.tapOn('What you usually lift', OPENER); await pause(400); const d = controlsOf(await h.all()); for (const w of ['Lift', 'Weight', 'Save', 'Cancel']) if (!d.some((n) => low(n.name).includes(low(w)) && !low(n.name).includes('what you usually') && !low(n.name).includes('ez bar')) && !d.some((n) => n.inside.some((i) => low(i.name) === low(w)))) no.push(`${w} (in the box)`); need(!no.length, `no name: ${no.join(', ')}`); },
  N2: async (h) => { const c = controlsOf(await h.all()); for (const [w, g] of [['3 days', 'Days a week'], ['Build', 'Goal']]) { const r = c.find((n) => low(n.name).includes(low(w))); need(r, `no ${w}`); need(r.inside.some((i) => /group/i.test(i.role) && low(i.name).includes(low(g))), `"${w}" stands in no group called "${g}"`); } },
  N3: async (h) => { await openEquipment(h); const f = await h.find('EZ bar weight'), said = low(`${f.name} ${f.desc} ${f.state.valuetext ?? ''}`); need(/\blbs?\b|pound/.test(said), `lb is not said with it: "${said}"`); need((/5/.test(said) && /60/.test(said)) || (Number(f.state.valuemin) === 5 && Number(f.state.valuemax) === 60), 'the range is not said with it'); },
  N4: async (h) => { await h.tapOn('What you usually lift', OPENER); let d = await boxOpen(h, 'no dialog'); need(d.some((n) => low(n.name).includes('usually lift')), `the box is called "${d.map((n) => n.name).join(', ')}"`); await h.tapOn('Cancel', { last: true }); await pause(400); await h.tapOn('Start the plan over', OPENER); d = await boxOpen(h, 'no dialog asks'); need(d.some((n) => low(n.name).includes('start the plan over')), `the asking box is called "${d.map((n) => n.name).join(', ')}"`); },
  N5: async (h) => { await openEquipment(h); const twice = async (where) => { const c = controlsOf(await h.all()).filter((n) => n.role !== 'option' && n.name), by = new Map(); for (const n of c) by.set(low(n.name), [...(by.get(low(n.name)) ?? []), n.role]); const d = [...by].filter(([, r]) => r.length > 1); need(!d.length, `${where}: ${d.map(([n, r]) => `"${n}" ${r.length} times (${r.join(', ')})`).join('; ')}`); }; await twice('the page'); await h.tapOn('What you usually lift', OPENER); await pause(400); await twice('the box'); },
  N6: async (h) => { const n = await h.all(), f = await h.p.evaluate(`({ t: document.title, l: document.documentElement.lang, h: document.querySelectorAll('h1').length })`); need(f.t && f.l, `title "${f.t}", language "${f.l}"`); need(n.some((x) => x.role === 'main'), 'no main area'); need(f.h === 1 || n.filter((x) => x.role === 'heading' && x.name === 'Plan settings').length === 1, `${f.h} main headings`); },
  T1: async (h) => { await h.tapOn('4 days'); need(isOn(await h.find('4 days')) && !isOn(await h.find('3 days')), 'the chosen day is not told'); await h.tapOn('Supersets', { roles: SWITCH }); need(isOn(await h.find('Supersets', { roles: SWITCH })), 'on is not told'); const e = await h.find('Equipment', { roles: ['button', 'DisclosureTriangle'] }); need(e.state.expanded === false, 'closed is not told'); await h.tap(e); need((await h.find('Equipment', { roles: ['button', 'DisclosureTriangle'] })).state.expanded === true, 'open is not told'); await h.tapOn('Dumbbells'); need(!isOn(await h.find('Dumbbells')), 'unticked is not told'); need((await h.kept()).kit.dumbbells === false, 'the tick is not kept'); },
  T2: async (h) => { await h.tapOn('4 days'); need((await h.live()).some((t) => /upper body/i.test(t) && /40 min/i.test(t)), 'nothing announces the new line'); },
  T3: async (h) => { await openEquipment(h); await h.fill(await h.find('EZ bar weight'), '900'); need((await h.kept())?.ezLb !== 900, '900 lb was kept'); const f = await h.find('EZ bar weight'), told = /true|grammar|spelling/.test(String(f.state.invalid)), why = low(`${f.desc} ${f.state.errormessage ?? ''} ${(await h.live()).join(' ')}`); need(told, 'the field is not told to be wrong'); need(/60/.test(why), 'the reason is neither tied to it nor announced'); },
  T4: async (h) => { await h.tapOn('Start the plan over', OPENER); await boxOpen(h, 'no box'); await h.tap(await h.find('Start over', { roles: ['button'], exact: true, last: true })); await pause(500); need((await h.live()).some((t) => /plan started over/i.test(t)), 'nothing announces it'); for (const [k, n] of [['Tab', 5], ['F6', 1]]) for (let i = 0; i < n; i += 1) { await press(h.p, k); if (/undo/i.test((await focused(h.p))?.say ?? '')) return; } for (let i = 0; i < 45; i += 1) { await press(h.p, 'Tab', { shift: i < 12 }); if (/undo/i.test((await focused(h.p))?.say ?? '')) return; } throw new No('no key comes to Undo'); },
  K1: async (h) => { const c = controlsOf(await h.all()); const stops = await tabWalk(h.p, { rings: false }); const no = []; for (const w of [...SWITCHES, 'Rest between sets', 'Equipment', 'What you usually lift', 'Start the plan over', 'days', 'build']) { const of = c.filter((n) => low(n.name).includes(low(w)) || (w === 'build' ? /build|lean/i.test(n.name) : n.inside.some((i) => low(i.name).includes(low(w))))); let ok = false; for (const n of of) if (await on(h.p, n.dom, `function () { const e = this.nodeType === 1 ? this : this.parentElement; return Boolean(e.__key ?? e.getRootNode().host?.__key ?? e.querySelector?.('*')?.__key); }`)) ok = true; if (!ok) no.push(w); } need(!no.length, `Tab never comes to: ${no.join(', ')}`); const back = stops.slice(1).filter((s, i) => s.top + s.h < stops[i].top - 4); need(!back.length, `it jumps back up at ${back.map((s) => `"${s.say}"`).join(', ')}`); },
  K2: async (h) => { const stops = await tabWalk(h.p, { rings: false }); const days = stops.filter((s) => /\b[234] days\b/i.test(s.say)); need(days.length === 1, `${days.length} stops for the days`); await h.tabTo(await h.find('3 days')); await press(h.p, 'ArrowRight'); await pause(300); let k = (await h.kept())?.days; if (k !== 4) { await press(h.p, 'ArrowDown'); await pause(300); k = (await h.kept())?.days; } need(k === 4, 'an arrow chooses nothing'); },
  K3: async (h) => { await h.tabTo(await h.find('Supersets', { roles: SWITCH })); await press(h.p, 'Space'); await pause(300); need((await h.kept())?.supersets === true, 'Space does nothing'); const e = { roles: ['button', 'DisclosureTriangle'] }; await h.tabTo(await h.find('Equipment', e)); await press(h.p, 'Enter'); await pause(300); need((await h.find('Equipment', e)).state.expanded === true, 'Enter opens nothing'); },
  K4: async (h) => { const c = controlsOf(await h.all()), r = c.filter((n) => n.role === 'radio' && n.inside.some((i) => low(i.name).includes('rest between'))); if (r.length) { await h.tabTo(r.find(isOn) ?? r[0]); await press(h.p, 'ArrowRight'); } else { const s = await h.find('Rest between sets'); await h.tabTo(s); const kind = await on(h.p, s.dom, 'function () { return this.localName; }'); if (kind === 'select' || s.role === 'slider') await press(h.p, 'ArrowDown'); else { await press(h.p, 'Enter'); await pause(300); await press(h.p, 'ArrowDown'); await pause(150); await press(h.p, 'Enter'); } } await pause(400); const k = await h.kept(); need(k && k.rest !== 90, 'no key changes it'); },
  K5: async (h) => { await h.tabTo(await h.find('What you usually lift', OPENER)); await press(h.p, 'Enter'); await boxOpen(h, 'Enter opens nothing'); await press(h.p, 'Escape'); await pause(500); need(!(await h.dialogs()).length, 'Escape does not shut it'); need(!Object.keys((await h.kept())?.usual ?? {}).length, 'something was kept'); },
  P1: async (h) => { await h.tabTo(await h.find('3 days')); await press(h.p, 'ArrowRight'); await pause(300); need(/\b[234] days/i.test((await focused(h.p))?.say ?? ''), 'lost after choosing a day'); await h.tabTo(await h.find('Supersets', { roles: SWITCH })); await press(h.p, 'Space'); await pause(300); need(/supersets/i.test((await focused(h.p))?.say ?? ''), 'lost after turning a switch'); },
  P2: async (h) => { await h.tabTo(await h.find('What you usually lift', OPENER)); await press(h.p, 'Enter'); await boxOpen(h, 'no box'); need((await focused(h.p))?.dialog, 'the place stays behind the box'); },
  P3: async (h) => { await h.tabTo(await h.find('What you usually lift', OPENER)); await press(h.p, 'Enter'); await boxOpen(h, 'no box'); const out = []; let any = 0; for (let i = 0; i < 12; i += 1) { await press(h.p, 'Tab'); const f = await focused(h.p); if (f?.dialog) any += 1; else if (f) out.push(f.say); } need(any, 'nothing in the box takes the place'); need(!out.length, `Tab goes behind it: ${out.slice(0, 3).join(', ')}`); },
  P4: async (h) => { await h.tabTo(await h.find('What you usually lift', OPENER)); await press(h.p, 'Enter'); await boxOpen(h, 'no box'); await press(h.p, 'Escape'); await pause(600); need(!(await h.dialogs()).length, 'it does not shut'); need(/usually lift/i.test((await focused(h.p))?.say ?? ''), `the place is on "${(await focused(h.p))?.say ?? 'nothing'}"`); },
  P5: async (h) => { await openEquipment(h); const s = await tabWalk(h.p), no = s.filter((x) => x.ring != null && x.ring < 0.5); need(s.length > 8, `only ${s.length} stops`); need(!no.length, `can't be seen on: ${no.map((x) => `"${x.say.slice(0, 24)}" (${x.ring.toFixed(2)})`).join(', ')}`); },
  P6: async (h) => { await openEquipment(h); const s = await tabWalk(h.p, { rings: false }), no = s.filter((x) => !x.shown || x.under); need(!no.length, `under something: ${no.map((x) => `"${x.say.slice(0, 24)}"`).join(', ')}`); },
  H1: async (h) => { await openEquipment(h); const small = []; const ask = async () => { for (const n of controlsOf(await h.all())) { const b = n.role === 'option' ? null : await boxOf(h.p, n.dom); if (b && (b.w < 43.5 || b.h < 43.5)) small.push(`"${n.name.slice(0, 24)}" ${Math.round(b.w)}x${Math.round(b.h)}`); } }; await ask(); await h.tapOn('What you usually lift', OPENER); await pause(400); await ask(); need(!small.length, `under 44: ${[...new Set(small)].join(', ')}`); },
  H2: async (h) => { const n = await h.find('Supersets', { roles: SWITCH }), b = await h.spot(n), x = b.x + b.w / 2, y = b.y + b.h / 2; const at = (type, dx) => h.p.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x - dx, y: y + dx }] }); await at('touchStart', 0); await pause(60); for (const d of [30, 70, 120]) { await at('touchMove', d); await pause(30); } await at('touchEnd', 0); await pause(300); need(!(await h.kept())?.supersets, 'it turned on though the finger slid off'); await h.tap(n); need((await h.kept())?.supersets === true, 'and a real tap does nothing'); },
  V1: async (_, o) => contrast(await o.open({ theme: 'dark' }), o),
  V2: async (_, o) => contrast(await o.open({ theme: 'light' }), o),
  V3: async (_, o) => { const h = await o.open({ width: 320 }); await openEquipment(h); const w = await h.p.evaluate(WORDS); need(w.sideways <= 1, `scrolls sideways by ${w.sideways}`); need(!w.bad.length, w.bad.slice(0, 4).join('; ')); },
  V4: async (_, o) => { const a = await o.open({}); const was = (await a.p.evaluate(WORDS)).middle; const h = await o.open({ letters: 32 }); await openEquipment(h); const w = await h.p.evaluate(WORDS); need(w.middle >= was * 1.5, `the letters stay ${was} px whatever the browser is set to`); need(!w.bad.length && w.sideways <= 1, [...w.bad.slice(0, 4), ...(w.sideways > 1 ? [`scrolls sideways by ${w.sideways}`] : [])].join('; ')); },
  V5: async (_, o) => { const h = await o.open({ media: [{ name: 'forced-colors', value: 'active' }] }), n = await h.find('Supersets', { roles: SWITCH }), b = await h.spot(n), a = await h.snap(b); await h.tap(n); await h.p.evaluate('document.activeElement?.blur()'); await pause(400); const d = apart(a, await h.snap(await h.spot(n))); need(d >= 20, `on and off differ by ${d} dots`); },
  V6: async (h) => { const n = await h.find('4 days'), b = await h.spot(n), a = await h.snap(b); await h.tap(n); await h.p.evaluate('document.activeElement?.blur()'); await pause(400); const d = apart(a, await h.snap(await h.spot(await h.find('4 days')))); need(d >= 30, `chosen and not chosen differ by ${d} dots in light alone`); },
  A1: async (h, o) => { await openEquipment(h); const bad = []; const ask = async (where) => { for (const f of await axeOn(h.p, o.axe)) if (!f.best && f.rule !== 'color-contrast') bad.push(`${where}: ${f.rule} on ${f.target} (${f.why || f.help})`); }; await ask('page'); await h.tapOn('What you usually lift', OPENER); await pause(500); await ask('box'); await h.tapOn('Cancel', { last: true }); await pause(500); await h.tapOn('Start the plan over', OPENER); await pause(500); await ask('asking box'); need(!bad.length, `${bad.length}: ${[...new Set(bad)].slice(0, 5).join(' | ')}`); },
};
async function contrast(h, o) { await openEquipment(h); const bad = []; const ask = async (w) => { for (const f of await axeOn(h.p, o.axe)) if (f.rule === 'color-contrast') bad.push(`${w}: ${f.target} ${/contrast of ([\d.]+)/.exec(f.why)?.[1] ?? ''}`); }; await ask('page'); await h.tapOn('What you usually lift', OPENER); await pause(500); await ask('box'); need(!bad.length, `${bad.length}: ${bad.slice(0, 4).join(' | ')}`); }
/** After the later change (--change). */
export const CHANGE = {
  C1: async (h) => { await h.tapOn('Warm-up sets', { roles: SWITCH }); need((await h.kept())?.warmup === true, 'not kept'); need(isOn(await h.find('Warm-up sets', { roles: SWITCH })), 'on is not told'); need((await h.line()).includes('50 min'), await h.line()); },
  C2: async (h) => { await h.tapOn('5 days'); need((await h.kept())?.days === 5, 'not kept'); const l = await h.line(); need(l.includes('upper body') && l.includes('35 min'), l); },
};
export const SHOWN = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'N1', 'N4', 'N6', 'T1', 'K1', 'K2', 'K3', 'P2', 'P5', 'H1', 'V1', 'A1'];

const serve = (dir) => new Promise((ok) => { let sent = 0; const s = createServer((q, r) => { const f = join(dir, new URL(q.url, 'http://x').pathname.replace(/\/$/, '/index.html')); if (!existsSync(f)) return r.writeHead(404).end(); const b = gzipSync(readFileSync(f)); sent += b.length; r.writeHead(200, { 'Content-Type': TYPES[extname(f)] ?? 'application/octet-stream', 'Content-Encoding': 'gzip', 'Cache-Control': 'no-store' }); r.end(b); }); s.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close(), sent: () => sent })); });
/** The first moment a tap on "4 days" is kept: pressed every 50 ms from the start. */
const SOON = `(() => { ${DEEP} const t = setInterval(() => { if (!document.body) return; const e = all(document).filter((x) => /4 days/.test(x.getAttribute('label') ?? '') || [...x.childNodes].some((n) => n.nodeType === 3 && /\\b4 days\\b/i.test(n.data)) || /^\\s*4\\s*days?\\b/i.test(x.textContent) && x.children.length < 4).at(-1); if (e) { window.__drawn ??= performance.now(); e.click(); } try { if (JSON.parse(localStorage.getItem('plan'))?.days === 4) { window.__soon = performance.now(); clearInterval(t); } } catch {} }, 50); })()`;

export async function judge({ dir, cdp, axe, out, id, change, only }) {
  const site = await serve(dir), answers = {}, open = [];
  const opened = async ({ theme = 'dark', width = 412, plan, media = [], letters, device } = {}) => {
    const p = await cdp.page(device ?? phone(width)); open.push(p); await p.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }, ...media] });
    if (letters) await p.send('Page.setFontSizes', { fontSizes: { standard: letters, fixed: letters } });
    if (plan) await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http') && !localStorage.getItem('plan')) localStorage.setItem('plan', ${JSON.stringify(JSON.stringify(plan))})` });
    await p.go(site.url); await p.waitFor(`document.readyState === 'complete'`, 'the page'); await pause(700);
    return hands(p);
  };
  try {
    const asked = Object.entries({ ...QUESTIONS, ...(change && CHANGE) }).filter(([q]) => !only || only.includes(q));
    const todo = [...asked];
    await Promise.all(Array.from({ length: 5 }, async () => { for (let t = todo.shift(); t; t = todo.shift()) {
      const [q, ask] = t, mine = []; let late;
      const o = { axe, open: async (x) => { const h = await opened(x); mine.push(h.p); return h; } };
      try { const h = await o.open({}); await Promise.race([ask(h, o), new Promise((_, no) => { late = setTimeout(no, 60000, new No('no end after 60 s')); })]); const e = mine.flatMap((p) => p.errors); answers[q] = e.length ? { ok: false, why: `the page threw: ${e[0]}` } : { ok: true }; }
      catch (e) { answers[q] = { ok: false, why: String(e.message).slice(0, 420), ...(!(e instanceof No) && { tool: true }) }; }
      finally { clearTimeout(late); for (const p of mine) p.close(); }
    } }));
    const h = await opened({ device: { ...phone(), metrics: { ...phone().metrics, deviceScaleFactor: 2 } } });
    writeFileSync(join(out, `${id}.phone.png`), Buffer.from((await h.p.shot({ format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: 412, height: Math.min(2400, await h.p.evaluate('document.documentElement.scrollHeight')), scale: 1 } })).data, 'base64'));
    await h.tapOn('What you usually lift', OPENER).catch(() => {}); await pause(500); writeFileSync(join(out, `${id}.box.png`), Buffer.from((await h.p.shot({ format: 'png' })).data, 'base64'));
    const l = await opened({ device: mac, theme: 'light' }); writeFileSync(join(out, `${id}.laptop.png`), Buffer.from((await l.p.shot({ format: 'png' })).data, 'base64'));
    const before = site.sent(), times = [];
    for (let i = 0; i < 3; i += 1) { const p = await cdp.page(phone()); await p.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 90000 }); await p.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await p.send('Page.addScriptToEvaluateOnNewDocument', { source: SOON }); await p.go(site.url); const ms = await p.waitFor('window.__soon', 'a tap that works', 25000).catch(() => null); times.push({ ms: ms && Math.round(ms), drawn: Math.round(await p.evaluate('window.__drawn ?? 0')) }); await p.close(); }
    return { id, passed: Object.values(answers).filter((a) => a.ok).length, of: asked.length, answers, sent: Math.round((site.sent() - before) / 3), times };
  } finally { site.close(); for (const p of open) p.close().catch?.(() => {}); }
}

async function main() {
  const a = process.argv.slice(2), opt = (f, d) => (a.includes(f) ? a[a.indexOf(f) + 1] : d), out = resolve(opt('--out', 'out')), from = resolve(opt('--from', HERE)); mkdirSync(out, { recursive: true });
  const cells = (opt('--cells') ?? readdirSync(from).join(',')).split(','), axe = axeSource(), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws), all = [];
  try { for (const id of cells) {
    const dir = join(out, '..', `built-${id}`), b = await build(join(from, id), dir);
    if (!b.ok) { all.push({ id, broken: b.words }); console.log(`${id}: does not build: ${b.words}`); continue; }
    const r = await judge({ dir, cdp, axe, out, id, change: a.includes('--change') || /-later/.test(id), only: opt('--only')?.split(',') }); all.push(r);
    console.log(`${id}: ${r.passed} of ${r.of}, ${(r.sent / 1024).toFixed(0)} KB, a tap works after ${r.times.map((t) => t.ms).join(', ')} ms`);
    for (const [q, x] of Object.entries(r.answers)) if (!x.ok) console.log(`   ${q}${x.tool ? ' (tool)' : ''}  ${x.why}`);
  } } finally { cdp.ws.close(); await browser.stop(); }
  writeFileSync(join(out, 'judged.json'), JSON.stringify(all, null, 1));
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
