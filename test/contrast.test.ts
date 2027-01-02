/**
 * Contrast every round (scorecard v5): the colours text is drawn in must reach
 * WCAG AA (4.5:1) on the ride panels, by night and by day. Read from the
 * stylesheets, so a new colour that fails is caught before a rider squints.
 * Opacity and blinking on text are checked by eye in the screenshots.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const token = (src, block, name) => {
  const body = src.slice(src.indexOf(block)).split('}')[0];
  return body.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i'))?.[1];
};

test('text colours reach 4.5:1 on the ride panel by night and by day', () => {
  const theme = css('theme.css');
  const styles = css('styles.css');
  const night = { panel: token(theme, ':root', 'panel-solid'), muted: token(theme, ':root', 'muted'), accent: token(theme, ':root', 'accent'), ok: token(theme, ':root', 'ok'), warn: token(theme, ':root', 'warn') };
  const dayAt = theme.indexOf('[data-theme="day"]');
  const day = { panel: token(theme.slice(dayAt), '{', 'panel-solid'), muted: token(theme.slice(dayAt), '{', 'muted'), accent: token(theme.slice(dayAt), '{', 'accent'), ok: token(theme.slice(dayAt), '{', 'ok'), warn: token(theme.slice(dayAt), '{', 'warn') };
  for (const [mode, t] of [['night', night], ['day', day]] as const) {
    for (const k of ['muted', 'accent', 'ok', 'warn']) {
      assert.ok(t[k] && t.panel, `${mode} ${k} found`);
      assert.ok(ratio(t[k], t.panel) >= 4.5, `${mode} ${k} ${t[k]} on ${t.panel}: ${ratio(t[k], t.panel).toFixed(2)}`);
    }
  }
  // the workout card's step colour (INTERVAL 1 OF 3): a theme token, so day mode darkens it
  const kc = (re) => styles.match(re)?.[1];
  for (const re of [/\.plan\[data-kind="work"\] \{ --kc: var\(--([a-z-]+)\)/, /\.plan\[data-kind="warmup"\].*?--kc: var\(--([a-z-]+)\)/]) {
    const name = kc(re);
    assert.ok(name, `step colour is a token: ${re}`);
    assert.ok(ratio(token(theme, ':root', name), night.panel) >= 4.5, `night --${name}`);
    assert.ok(ratio(token(theme.slice(dayAt), '{', name) ?? token(theme, ':root', name), day.panel) >= 4.5, `day --${name}`);
  }
  // the metric colours (power, heart rate, cadence) as text, night and day
  for (const m of ['power', 'hr', 'cadence']) {
    assert.ok(ratio(token(theme, ':root', m), night.panel) >= 4.5, `night --${m}`);
    assert.ok(ratio(token(theme.slice(dayAt), '{', m), day.panel) >= 4.5, `day --${m}`);
  }
});

test('no text on the workout card blinks (a blink halves its contrast)', () => {
  const styles = css('styles.css');
  assert.doesNotMatch(styles, /\.plan-next \{[^}]*animation: blink/);
});
