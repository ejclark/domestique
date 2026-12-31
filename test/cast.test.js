/** The Chromecast test (cast.html, cast-tv.html, ADR 0132): what the TV measures and says, and what the phone's one button does. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { deviceOf, isSoft, LATE_MS, rows, SLOW_MS, smooth, smoothness, verdict } from '../src/cast-measure.js';
import { SLOW_MS as APPS } from '../src/strength/in3d.js';
import { says } from '../src/cast-phone.js';
import { RECEIVER_ID } from '../src/cast-settings.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const every = (ms, n, from = 0) => Array.from({ length: n }, (_, i) => from + i * ms);
const at30 = smoothness(every(1000 / 30, 450)), at12 = smoothness(every(1000 / 12, 180));

test('pictures a second, the longest gap and the late ones come from when each picture came up', () => {
  assert.equal(Math.round(at30.fps), 30); assert.equal(at30.late, 0); assert.equal(at30.pictures, 450);
  const hitch = smoothness([0, 20, 40, 160, 180]);
  assert.equal(hitch.longest, 120); assert.equal(hitch.late, 25); assert.equal(Math.round(hitch.fps), 22);
  assert.equal(smoothness([0, LATE_MS, LATE_MS * 2]).late, 0, 'exactly on the line isn’t late'); assert.equal(smoothness([0, LATE_MS + 0.1, 100]).late, 50);
});

test('too few pictures, or all at one moment, give no numbers', () => {
  for (const at of [[], [5], [5, 30], [5, 5, 5]]) assert.equal(smoothness(at), null);
  assert.deepEqual(rows(null, null), { fps: '–', longest: '–', late: '–', ready: '–' });
});

test('smooth means what it means on the workout page: 29 a second, and next to nothing late', () => {
  assert.equal(SLOW_MS, APPS); const line = read('src/strength/in3d.js').match(/const LATE_MS = (\d+)/); assert.equal(Number(line[1]), LATE_MS);
  assert.ok(smooth(at30)); assert.ok(!smooth(at12)); assert.ok(!smooth(null));
  assert.ok(smooth({ fps: 29, late: 1 })); assert.ok(!smooth({ fps: 28.9, late: 0 })); assert.ok(!smooth({ fps: 60, late: 1.1 }));
});

test('the TV ends on one plain line for each way it can go', () => {
  const say = (o) => { const v = verdict({ live: null, clip: null, ...o }); return [v.use, v.head]; };
  assert.deepEqual(say({ live: at30, clip: at30 }), ['live', '3D runs smoothly here']);
  assert.deepEqual(say({ live: at30, clip: null }), ['live', '3D runs smoothly here']);
  assert.deepEqual(say({ live: at12, clip: at30 }), ['clip', '3D is too slow here. The clip is smooth']);
  assert.deepEqual(say({ clip: at30, no3d: true }), ['clip', 'This device has no 3D. The clip is smooth']);
  assert.deepEqual(say({ clip: at30 }), ['clip', '3D didn’t start. The clip is smooth']);
  assert.deepEqual(say({ live: at12, clip: at12 }), ['neither', '3D is too slow here, and the clip stutters too']);
  assert.deepEqual(say({ live: at12, soft: true }), ['neither', 'No graphics chip draws the 3D here, and the clip didn’t play']);
});

test('the numbers read the same from across the room, and a rare late picture is not called none', () => {
  assert.deepEqual(rows({ fps: 29.97, longest: 66.7, late: 0.4 }, 8240), { fps: '30', longest: '67 ms', late: 'under 1 in 100', ready: '8.2 s' });
  assert.equal(rows({ fps: 30, longest: 34, late: 0 }, 0).late, '0 in 100'); assert.equal(rows(at30, 0).ready, '0.0 s');
  assert.deepEqual([1.55, 9.94, 9.95, 12].map((fps) => rows({ fps, longest: 34, late: 0 }, 0).fps), ['1.6', '9.9', '10', '12'], 'where it is slow, the half pictures count');
});

test('the TV names the device, or says that this is none', () => {
  assert.equal(deviceOf('Mozilla/5.0 (X11; Linux armv7l) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/90.0.4430.225 Safari/537.36 CrKey/1.56.500000 DeviceType/Chromecast'), 'Cast device, Chromecast, firmware 1.56.500000 · Chrome 90');
  assert.equal(deviceOf('Mozilla/5.0 (X11; Linux x86_64) Chrome/141.0.0.0 Safari/537.36'), 'Not a Cast device · Chrome 141');
  assert.ok(isSoft('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))')); assert.ok(!isSoft('PowerVR Rogue GE8300'));
});

test('the phone has one button, and says why when it has none', () => {
  const id = 'ABCD1234', at = (o) => says({ id, api: true, state: 'NOT_CONNECTED', ...o });
  assert.equal(at({ id: '' }).does, null); assert.match(at({ id: '' }).text, /Application ID/);
  assert.equal(at({ api: null }).does, null); assert.match(at({ api: false }).text, /Chrome/);
  assert.equal(at({}).does, 'open'); assert.equal(at({ state: 'NO_DEVICES_AVAILABLE' }).does, 'open'); assert.match(at({ state: 'NO_DEVICES_AVAILABLE' }).text, /same Wi-Fi/);
  assert.equal(at({ state: 'CONNECTING' }).button, ''); assert.equal(at({ state: 'CONNECTED' }).does, 'stop');
  assert.match(RECEIVER_ID, /^([0-9A-F]{8})?$/, 'an Application ID as Google writes it, or none yet');
});

test('the TV page tells the Cast software that it is up before anything else loads, in JavaScript any Chrome reads', () => {
  const page = read('cast-tv.html'), first = page.indexOf('cast_receiver_framework.js'), script = page.slice(page.indexOf('<script>') + 8, page.indexOf('</script>'));
  assert.ok(first > 0 && first < page.indexOf('src="src/cast-tv.js"')); assert.match(script, /disableIdleTimeout = true/);
  assert.doesNotMatch(script, /=>|\blet\b|\bconst\b|`|\?\./); assert.doesNotMatch(read('src/cast-tv.js'), /^await /m, 'no waiting at the top of a module: Chrome has that since 89');
});

test('the recording is one that every Chromecast generation plays, and three whole reps long', { skip: !hasFfprobe() }, () => {
  const file = new URL('../src/lifter3d/cast/curl.mp4', import.meta.url); assert.ok(existsSync(file));
  const [s] = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', file.pathname], { encoding: 'utf8' })).streams;
  assert.deepEqual([s.codec_name, s.profile, s.width, s.height, s.r_frame_rate, s.pix_fmt], ['h264', 'High', 1280, 720, '30/1', 'yuv420p']); assert.ok(s.level <= 41, 'Google lists level 4.1 for the first two generations');
  assert.equal(Number(s.duration), 15);
});
function hasFfprobe() { try { execFileSync('ffprobe', ['-version'], { stdio: 'ignore' }); return true; } catch { return false; } }
