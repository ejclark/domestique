/**
 * The parts contract (src/parts.js, ADR 0011): every piece declares the data
 * it reads and reads exactly that, renders in every state with words beside
 * every mark, writes no colour value, and a pick at one level shows
 * everywhere the piece is used (the LEGO swap). Answer keys in test names.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATALOG, draw } from '../../src/part-catalog.js';
import { DATA, checkCatalog, tracked, view, readsOf } from '../../src/parts.js';
import { mockData, MOCK_STATES } from '../../src/part-mock.js';

const pieces = Object.values(CATALOG);
const built = pieces.filter((p) => p.level !== 'atom');
const ctxFor = (picks = {}) => ({
  slot: (id, opts) => draw(id, mockData('on'), { picks, opts }),
  atom: (id, args) => draw(id, args, { picks }),
});

test('the catalog is sound: ids, levels, questions, defaults, slots, and every read key is in DATA', () => {
  assert.deepEqual(checkCatalog(CATALOG), []);
});

test('every DATA key says its unit, what it is, where it comes from and its product line, and some piece reads it', () => {
  const used = new Set(built.flatMap((p) => p.reads));
  for (const [k, d] of Object.entries(DATA)) {
    for (const f of ['unit', 'what', 'from', 'line']) assert.ok(d[f], `${k}.${f}`);
    assert.ok(used.has(k), `${k} is read by no piece`);
  }
});

test('each piece reads only what it declares, and every declared key is read by some variant in some state', () => {
  for (const p of built) {
    const all = new Set();
    for (const [name, v] of Object.entries(p.variants)) {
      for (const s of p.states) {
        const { data, seen } = tracked(mockData(s));
        v.render(data, ctxFor(), {});
        for (const k of seen) {
          assert.ok(p.reads.includes(k), `${p.id} ${name} read ${k}, undeclared`);
          all.add(k);
        }
      }
    }
    assert.deepEqual([...all].sort(), [...p.reads].sort(), `${p.id}: declared but never read`);
  }
});

test('a piece is handed only its declared keys: view() drops everything else', () => {
  const v = view(mockData('on'), ['live.power', 'target.power']);
  assert.deepEqual(Object.keys(v), ['live', 'target']);
  assert.deepEqual(Object.keys(v.live), ['power']);
  assert.equal(v.rider, undefined);
});

test('a cluster or screen reads the union of its own keys and its slots\u2019 keys', () => {
  const r = readsOf(CATALOG['screen.ride'], CATALOG);
  for (const k of ['ride.inBand', 'coach.lead', 'live.power', 'live.hr', 'live.cadence', 'target.power']) assert.ok(r.includes(k), k);
});

test('every piece renders in every state and variant: no NaN, no "undefined", tagged with its id, no colour value written', () => {
  for (const p of pieces) {
    for (const name of Object.keys(p.variants)) {
      const inputs = p.level === 'atom' ? p.samples : p.states.map(mockData);
      for (const input of inputs) {
        const html = draw(p.id, input, { variant: name });
        assert.doesNotMatch(html, /NaN|undefined|Infinity/, `${p.id} ${name}`);
        assert.doesNotMatch(html, /#[0-9a-f]{3,8}\b|rgba?\(|hsl\(/i, `${p.id} ${name} writes a colour`);
        if (p.level !== 'atom') assert.match(html, new RegExp(`data-part="${p.id.replace('.', '\\.')}"`), `${p.id} ${name}`);
      }
    }
  }
});

test('"Is that dash a zero?" With no reading a gauge shows a dash and says so, never 0', () => {
  for (const p of pieces.filter((x) => x.level === 'molecule')) {
    for (const name of Object.keys(p.variants)) {
      const html = draw(p.id, mockData('missing'), { variant: name });
      assert.match(html, /<b>–<\/b>/, `${p.id} ${name}`);
      assert.doesNotMatch(html, /<b>0<\/b>/, `${p.id} ${name}`);
      assert.match(html, /class="pt-state[^"]*" data-state="(missing|lost)"/, `${p.id} ${name} names the missing reading`);
    }
  }
});

test('"Am I on target?" Every gauge state comes with words, and the words match the state', () => {
  const words = { plan: /more/, on: /on target|in your|in the range|within target|go: next set/, under: /under|below|short|to go|go: next set/, over: /over|above|more than|past|slower|s more/ };
  for (const p of pieces.filter((x) => x.level === 'molecule')) {
    for (const s of ['on', 'under', 'over']) {
      const html = draw(p.id, mockData(s), { variant: 'number' });
      const m = html.match(/class="pt-state[^"]*" data-state="([a-z]+)">([^<]+)</);
      assert.ok(m, `${p.id} ${s}: a state word`);
      if (m[1] === 'none') { // an average but no range (resting heart rate): where it sits against the usual, no verdict
        assert.match(m[2], /usual/, `${p.id} ${s}: words against the usual`);
        continue;
      }
      assert.match(m[2], words[m[1]] ?? /./, `${p.id} ${s} (${m[1]}): "${m[2]}"`);
    }
  }
});

test('LEGO swap: picking the dial for power changes it in the cluster and the screen, and heart rate keeps its own pick', () => {
  const picks = { 'gauge.power': 'arc' };
  for (const id of ['cluster.effort-now', 'screen.ride']) {
    const html = draw(id, mockData('on'), { picks });
    assert.match(html, /pt-gauge pt-arc[^"]*" data-part="gauge\.power"/, id);
    assert.match(html, /pt-gauge pt-bar[^"]*" data-part="gauge\.hr"/, id);
  }
  const dots = draw('cluster.effort-now', mockData('on'), { picks: { 'atom.state': 'dot' } });
  assert.equal((dots.match(/pt-state pt-dot/g) ?? []).length, 3, 'an atom pick reaches all three gauges');
});

test('the coached metric leads: coaching by heart rate puts heart rate first and big', () => {
  const html = draw('cluster.effort-now', mockData('over'), {});
  assert.ok(html.indexOf('data-part="gauge.hr"') < html.indexOf('data-part="gauge.power"'));
  assert.match(html, /pt-big" data-part="gauge\.hr"/);
});

test('"My strap died: does it look like it still works?" A lost live sensor says which one in red-state words, greys the graphic and gives the next step', () => {
  for (const [id, what] of [['gauge.power', 'power'], ['gauge.hr', 'heart rate'], ['gauge.cadence', 'cadence']]) {
    for (const name of Object.keys(CATALOG[id].variants)) {
      const html = draw(id, mockData('missing'), { variant: name });
      assert.match(html, new RegExp(`data-state="lost">no ${what} reading<`), `${id} ${name}`);
      assert.match(html, /class="pt-fix">Check the [^<]+ paired\.</, `${id} ${name}`);
    }
  }
  assert.doesNotMatch(draw('gauge.sleep', mockData('missing'), {}), /data-state="lost"/, 'recovery data missing is not a lost sensor');
});

test('"Under or over: which way do I go?" Live gauges say what the live zone rows say: which way, then how far', () => {
  const under = draw('gauge.power', mockData('under'), {});
  assert.match(under, />below target: go harder</);
  assert.match(under, /class="pt-cue" data-state="under">\u25B2 17 W more</);
  assert.match(draw('gauge.power', mockData('over'), {}), />above target: ease off<[\s\S]*\u25BC 38 W less</);
  assert.match(draw('gauge.cadence', mockData('under'), {}), />9 rpm under: spin faster</);
  assert.match(draw('gauge.power', mockData('on'), {}), />on target: hold it</);
});

test('"Is ▲ 4 W an order?" The trend is hidden by default and comes back only as a pick', () => {
  assert.doesNotMatch(draw('gauge.power', mockData('on'), {}), /pt-trend/);
  assert.match(draw('gauge.power', mockData('on'), { picks: { 'atom.trend': 'words' } }), /up 4 W in 10 s/);
});

test('mock states are the four the gallery promises', () => {
  assert.deepEqual(MOCK_STATES, ['on', 'under', 'over', 'missing']);
  for (const p of built) for (const s of p.states) assert.ok(MOCK_STATES.includes(s), `${p.id} ${s}`);
});

test('parts.css uses theme tokens only, so day mode darkens every part', () => {
  const css = readFileSync(new URL('../../parts.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|hsl\(/i);
});

test('the gallery page deploys: build-site.sh copies parts.html and stamps its assets', () => {
  const repo = fileURLToPath(new URL('../..', import.meta.url));
  const out = join(tmpdir(), `domestique-parts-${process.pid}`);
  try {
    execFileSync('bash', [join(repo, '.github/workflows/build-site.sh'), repo, out, 'abc1234def'], { stdio: 'pipe' });
    assert.ok(existsSync(join(out, 'parts.html')));
    const page = readFileSync(join(out, 'parts.html'), 'utf8');
    assert.match(page, /href="parts\.css\?v=abc1234"/);
    assert.match(page, /src="src\/parts-page\.js\?v=abc1234"/);
    assert.match(readFileSync(join(out, 'src/part-catalog.js'), 'utf8'), /from '\.\/part-gauges\.js\?v=abc1234'/);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test('one vocabulary: the coach bar, the trace pill, the zone rows and the gauges use the same words for the same state', async () => {
  const { coachedWords } = await import('../../src/state-words.js');
  const cw = coachedWords({ dir: 'up', gap: 17, unit: 'W' });
  const gauge = draw('gauge.power', mockData('under'), {});
  assert.ok(gauge.includes(`>${cw.say}<`) && gauge.includes(cw.pill));
  const { readFileSync } = await import('node:fs');
  for (const f of ['src/panels.js', 'src/trace.js', 'src/zone-bars.js']) assert.doesNotMatch(readFileSync(f, 'utf8'), /Under your band|Over your band|In your band'/, f);
});

test('the ride story uses the parts chip: filled only when an interval asks for action, quiet when on target; missed words get their own row', async () => {
  const { StepLog, storyRows, storyHtml } = await import('../../src/story.js');
  const { Plan } = await import('../../src/plan.js');
  const plan = new Plan([{ kind: 'work', sec: 60, rep: 1 }, { kind: 'rest', sec: 60, rep: 1 }, { kind: 'work', sec: 60, rep: 2 }]);
  const log = new StepLog();
  for (let i = 0; i < 60; i++) log.add(0, { watts: 230, hr: 160 }, [212, 240], 'work', i * 1000); plan.advance();
  for (let i = 0; i < 60; i++) log.add(1, { watts: 100, hr: 140 }, [0, 110], 'rest', i * 1000); plan.advance();
  for (let i = 0; i < 60; i++) log.add(2, { watts: 190, hr: 170 }, [212, 240], 'work', i * 1000);
  const html = storyHtml(storyRows(plan, log, 200, 190, null), 200, 190);
  assert.match(html, /class="sy-chip pt-state pt-chip" data-v="ok" data-state="on" data-weight="quiet"/);
  assert.match(html, /data-v="under" data-state="under" data-final/);
  const { readFileSync } = await import('node:fs');
  const css = readFileSync('story.css', 'utf8');
  assert.match(css, /"detail detail" "miss miss"/);
  assert.match(css, /\.sy-detail\.sy-miss \{ grid-area: miss; \}/);
});
