/**
 * Brand moods per product line and sweaty-hand sizes for the parts (ADR
 * 0011). A mood names the line (calm recovery, high-energy strength, warm
 * fuel) on titles only, so it must never pass for a status, zone or metric
 * colour, and every text colour the parts use must read on its panel.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contrast, deltaE } from '../../tools/audit/vision.mjs';
import { draw } from '../../src/part-catalog.js';
import { mockData } from '../../src/part-mock.js';

const theme = readFileSync(new URL('../../theme.css', import.meta.url), 'utf8');
const dayAt = theme.indexOf(':root[data-theme="day"]');
const grab = (s) => Object.fromEntries([...s.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
const night = grab(theme.slice(0, dayAt));
const day = { ...night, ...grab(theme.slice(dayAt, theme.indexOf('}', dayAt))) };
const PAL = { night, day };
const JOBS = ['ok', 'warn', 'bad', 'accent', 'power', 'hr', 'mark-lime', 'mark-cyan', 'z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7'];
const MOODS = ['mood-recovery', 'mood-strength', 'mood-fuel'];

test('"Is that pink title telling me something is wrong?" No: each line mood is >= 20 dE from every status, zone and metric colour, night and day', () => {
  for (const [mode, p] of Object.entries(PAL)) {
    for (const m of MOODS) {
      assert.ok(p[m], `${mode} --${m}`);
      for (const j of JOBS) assert.ok(deltaE(p[m], p[j]) >= 20, `${mode} --${m} ${p[m]} vs --${j} ${p[j]}: ${deltaE(p[m], p[j]).toFixed(1)}`);
    }
  }
});

test('every text colour the parts use reads on its panel at 4.5:1, night and day (moods, muted, the band words, state words)', () => {
  for (const [mode, p] of Object.entries(PAL)) {
    for (const t of [...MOODS, 'muted', 'accent', 'ok', 'warn', 'bad', 'power', 'hr', 'strong']) {
      const r = contrast(p[t], p['panel-solid']);
      assert.ok(r >= 4.5, `${mode} --${t} on panel: ${r.toFixed(2)}`);
    }
    for (const [fg, bg] of [[mode === 'day' ? 'on-accent' : 'on-bright', 'ok'], ['on-warn', 'warn'], ['on-warn', 'bad'], ['on-accent', 'accent']]) {
      const r = contrast(p[fg], p[bg]);
      assert.ok(r >= 4.5, `${mode} chip --${fg} on --${bg}: ${r.toFixed(2)}`);
    }
  }
});

test('the on-target chip in day mode uses light ink (dark ink on day lime was 3.1:1)', () => {
  const css = readFileSync(new URL('../../parts.css', import.meta.url), 'utf8');
  assert.match(css, /:root\[data-theme="day"\] \.pt-chip\[data-state="on"\] \{ color: var\(--on-accent\); \}/);
});

test('"Can I read it from the saddle?" Live numbers are at least 32 px even in small tiles, words 15 px, and gallery controls 48 px tall', () => {
  const css = readFileSync(new URL('../../parts.css', import.meta.url), 'utf8');
  const px = (sel, prop = 'font-size') => Number(css.match(new RegExp(`${sel.replace(/[.[\]"=]/g, '\\$&')}\\s*\\{[^}]*${prop}:\\s*(\\d+)px`))?.[1]);
  assert.ok(px('.pt-number.pt-small b') >= 32);
  assert.ok(px('.pt-number.pt-big b') >= 32);
  for (const sel of ['.pt-state', '.pt-target', '.pt-name']) assert.ok(Number(css.match(new RegExp(`\\${sel} \\{[^}]*font: \\d+ (\\d+)px`))?.[1]) >= 15, sel);
  assert.ok(px('.gal button', 'min-height') >= 48);
});

test('every part says which product line it belongs to, so its mood can follow it into any view', () => {
  assert.match(draw('gauge.protein', mockData('on'), {}), /data-line="fuel"/);
  assert.match(draw('cluster.recovery-today', mockData('on'), {}), /data-line="recovery"/);
  assert.match(draw('cluster.strength-set', mockData('on'), {}), /data-line="strength"/);
  assert.match(draw('screen.ride', mockData('on'), {}), /data-line="ride"/);
});

test('the ring and the bento layout draw in every state', () => {
  for (const s of ['on', 'under', 'over', 'missing']) {
    const ring = draw('gauge.sleep', mockData(s), { variant: 'ring' });
    assert.match(ring, /pt-gauge pt-ring/);
    if (s !== 'missing') assert.match(ring, /pt-ring-fill/);
  }
  assert.match(draw('template.view', mockData('on'), { variant: 'bento' }), /class="pt-bento"/);
});
