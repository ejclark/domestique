/**
 * Drawn dishes, for a dinner whose photo didn't load (one with no drawing gets a covered plate), and the small never-food pictures. Each drawing returns the
 * inside of a 320x320 SVG; the seeded random keeps it the same on every visit.
 */
import { el, LID, photoPlate, PHOTO, plate } from './plate.js';

const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const f1 = n => Math.round(n * 10) / 10;
const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
// a random spot inside an ellipse centred on the plate
const spot = (r, rx, ry = rx, cx = 160, cy = 160) => { const a = r() * 6.283, d = Math.sqrt(r()); return [f1(cx + Math.cos(a) * d * rx), f1(cy + Math.sin(a) * d * ry)]; };
const at = (x, y, deg, s, body) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(deg)}) scale(${s})">${body}</g>`;
const line = (d, c, w, extra = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;

const bowl = fill => el(166, 172, 150, 148, '#000', 'opacity=".2"') + `<circle cx="160" cy="160" r="150" fill="#fffdf8"/><circle cx="160" cy="160" r="144" fill="none" stroke="var(--rim)" stroke-width="11"/><circle cx="160" cy="160" r="126" fill="#d9d1c2"/><circle cx="160" cy="163" r="122" fill="${fill}"/>`;

// small pieces used by several dishes, each about 40 units wide around 0,0
const floret = '<path d="M-5 4 L-4 20 Q0 24 5 20 L6 4Z" fill="#a9c768"/><circle cx="-10" cy="0" r="9" fill="#3f7a2c"/><circle cx="10" cy="1" r="9" fill="#376e27"/><circle cx="0" cy="-8" r="11" fill="#4b8b34"/><circle cx="-3" cy="-11" r="4" fill="#6aa94c"/><circle cx="-12" cy="-3" r="3" fill="#6aa94c"/><circle cx="9" cy="-3" r="3" fill="#5b9a40"/>';
const strip = c => line('M-20 4 Q0 -10 20 3', c, 9) + line('M-17 1 Q0 -11 14 -2', '#fff', 2, 'opacity=".35"');
const onionBit = line('M-16 4 Q0 -9 16 4', '#efe0ea', 5) + line('M-16 6 Q0 -7 16 6', '#c08fb0', 1.5);
const lime = '<path d="M-18 6 A19 19 0 0 1 18 6 Z" fill="#6fae2f"/><path d="M-14 6 A14.5 14.5 0 0 1 14 6 Z" fill="#dcef9b"/><path d="M0 6V-7M0 6L-9 -3M0 6L9 -3" stroke="#a9cf55" stroke-width="2"/>';
const leaf = '<path d="M0 -18 C14 -12 14 8 0 18 C-14 8 -14 -12 0 -18Z" fill="#3f8536"/><path d="M0 -14V14M0 -4L6 -9M0 -4L-6 -9M0 5L6 0M0 5L-6 0" stroke="#79b56a" stroke-width="1.6" fill="none"/>';
const chickenBit = '<path d="M-19 -5 Q-10 -14 6 -11 Q21 -9 19 3 Q17 13 0 11 Q-18 13 -19 -5Z" fill="#d79a4e"/><path d="M-13 -5 Q0 -10 13 -5" stroke="#f2c584" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M-10 5L-4 1M0 7L6 3M9 5L13 1" stroke="#8d5520" stroke-width="2.5" stroke-linecap="round"/>';
const scallion = '<ellipse rx="6" ry="4.5" fill="#5fa53d"/><ellipse rx="3" ry="2" fill="#d8eebc"/>';
const dip = (c, dots = '') => '<circle cx="2" cy="3" r="38" fill="#000" opacity=".16"/><circle r="37" fill="#fffdf8"/><circle r="30" fill="' + c + '"/><path d="M-16 -4 Q0 -20 14 -6 Q18 8 2 9" stroke="#fff" stroke-width="4" fill="none" opacity=".5" stroke-linecap="round"/>' + dots;
const toast = (r, n, rx, ry, cx, cy, c = '#b9702a') => many(n, () => { const [x, y] = spot(r, rx, ry, cx, cy); return el(x, y, f1(3 + r() * 7), f1(2 + r() * 4), c, `opacity="${f1(.35 + r() * .4)}"`); });

const bun = patty => plate + el(160, 226, 92, 14, '#000', 'opacity=".16"') + '<path d="M74 196 H246 Q246 226 214 226 H106 Q74 226 74 196Z" fill="#d18a3c"/>' + `<rect x="66" y="172" width="188" height="28" rx="14" fill="${patty}"/>` + '<path d="M64 168 Q84 184 104 168 T144 168 T184 168 T224 168 T258 168 V160 H64Z" fill="#6fae3a"/><rect x="76" y="148" width="168" height="13" rx="6" fill="#d8402a"/><path d="M72 148 Q72 84 160 84 Q248 84 248 148Z" fill="#e2a04e"/><path d="M92 122 Q104 98 140 94" stroke="#f3c888" stroke-width="7" fill="none" stroke-linecap="round"/>' + [[130, 108], [160, 98], [190, 108], [214, 126], [172, 122], [142, 128]].map(([x, y]) => el(x, y, 5, 3, '#fff1cf')).join('');
export const ART = {
  quesadilla() {
    const r = rnd(11), R = 172;
    const wedge = `<path d="M0 0 L-62 ${R - 12} Q0 ${R + 26} 62 ${R - 12}Z" fill="#000" opacity=".16" transform="translate(5 7)"/><path d="M0 4 L-62 ${R - 8} Q0 ${R + 30} 62 ${R - 8}Z" fill="#9a5a22"/><path d="M-60 ${R - 22} L-62 ${R - 8} Q0 ${R + 30} 62 ${R - 8} L60 ${R - 22}Z" fill="#ffc226"/>` +
      many(11, i => { const t = (i + .5) / 11; return el(f1(-57 + t * 114), f1(R - 9 + 19 * Math.sin(t * 3.14)), 6, 4.6, i % 3 === 2 ? '#fff07a' : '#2c1b1a'); }) + many(4, i => { const t = (i + .7) / 4.4, x = f1(-52 + t * 104); return line(`M${x} ${f1(R - 6 + 19 * Math.sin(t * 3.14))} v${7 + i % 2 * 6}`, '#ffc226', 7); }) +
      `<path d="M0 0 L-62 ${R - 24} Q0 ${R + 12} 62 ${R - 24}Z" fill="#eebf78"/><path d="M-3 12 L-56 ${R - 30}" stroke="#fbdfa9" stroke-width="4" stroke-linecap="round"/>` + many(17, () => { const t = .3 + r() * .62, x = (r() * 2 - 1) * 50 * t; return el(f1(x), f1(t * (R - 16)), f1(4 + r() * 7), f1(3 + r() * 4), '#b06a28', `opacity="${f1(.4 + r() * .4)}"`); });
    return plate + at(152, 68, 43, .8, wedge) + at(160, 64, 0, .84, wedge) + at(168, 68, -43, .8, wedge) + at(88, 74, 0, .7, dip('#c8331d', many(7, i => el(-14 + i * 5, (i * 7) % 15 - 6, 3, 2.4, i % 2 ? '#7cb342' : '#f08a6c')))) + at(160, 258, 0, 1.25, lime);
  },
  fajitas() {
    const r = rnd(29), cols = ['#d5301f', '#f2b21b', '#4c9a35'];
    const pep = c => line('M-26 5 Q0 -12 26 4', '#00000030', 12, 'transform="translate(1 3)"') + line('M-26 5 Q0 -12 26 4', c, 10) + line('M-20 1 Q0 -11 18 -2', '#fff', 2.2, 'opacity=".4"');
    const meat = '<path d="M-30 -2 Q-28 -11 -12 -10 L18 -11 Q31 -9 30 1 Q28 11 12 10 L-16 11 Q-30 9 -30 -2Z" fill="#9a5a1e" transform="translate(1 3)"/><path d="M-30 -2 Q-28 -11 -12 -10 L18 -11 Q31 -9 30 1 Q28 9 12 8 L-16 9 Q-30 8 -30 -2Z" fill="#edc07e"/><path d="M-19 -9 L-23 7M-7 -10 L-11 8M5 -10 L1 8M17 -10 L13 8" stroke="#8a4a18" stroke-width="4" stroke-linecap="round"/>';
    const wrap = () => '<ellipse cx="6" cy="8" rx="66" ry="112" fill="#000" opacity=".18"/><ellipse rx="66" ry="112" fill="#e2b56a"/><ellipse rx="62" ry="108" fill="#f8e3b4"/>' + many(16, () => { const side = r() > .5 ? 1 : -1; return el(f1(side * (44 + r() * 12)), f1((r() * 2 - 1) * 62), f1(4 + r() * 4), f1(4 + r() * 6), '#c98a3c', 'opacity=".4"'); }) + '<ellipse rx="41" ry="103" fill="#d9a052"/>' +
      many(9, i => at((i % 2 ? 9 : -9), -82 + i * 20.5, 14 + r() * 40, .92, pep(cols[i % 3]))) + many(5, i => at((i % 2 ? -14 : 14), -66 + i * 33, r() * 60 - 30, 1.2, onionBit)) + many(6, i => at((i % 2 ? 7 : -7), -74 + i * 30, -34 + r() * 28, .98, meat)) + many(6, i => at((i % 2 ? -16 : 16), -76 + i * 30, 30 + r() * 40, .78, pep(cols[(i + 1) % 3])));
    return plate + at(103, 160, -8, 1, wrap()) + at(217, 160, 6, 1, wrap()) + at(160, 268, 0, 1.3, lime) + at(160, 58, 30, .7, leaf) + at(174, 66, 80, .6, leaf);
  },
  tacos() {
    const r = rnd(31);
    const taco = '<path d="M-74 26 A74 70 0 0 1 74 26Z" fill="#000" opacity=".15" transform="translate(4 6)"/>' + many(34, i => { const a = Math.PI * (i + .5) / 34, k = .93 + r() * .1; return el(f1(-Math.cos(a) * 73 * k), f1(26 - Math.sin(a) * 69 * k), f1(6 + r() * 6), f1(5 + r() * 4), ['#8a4b26', '#74391b', '#ffcf4a', '#8a4b26', '#c8452b', '#a55f34'][i % 6], `transform="rotate(${Math.round(r() * 60 - 30)} ${f1(-Math.cos(a) * 73 * k)} ${f1(26 - Math.sin(a) * 69 * k)})"`); }) + many(9, i => { const a = Math.PI * (i + .6) / 9.2; return at(-Math.cos(a) * 71, 26 - Math.sin(a) * 67, Math.round(a * 57.3 - 90), 1, line('M-9 2 Q0 -6 10 3', i % 2 ? '#ffd95e' : '#ffc42e', 5)); }) +
      '<path d="M-70 26 A70 64 0 0 1 70 26 Q0 34 -70 26Z" fill="#e9a743"/><path d="M-56 18 A58 50 0 0 1 20 -28" stroke="#ffd688" stroke-width="6" fill="none" stroke-linecap="round"/>' + toast(r, 16, 48, 18, 0, 0, '#a75d1c');
    return plate + at(142, 96, -8, 1.02, taco) + at(150, 156, -4, 1.06, taco) + at(146, 218, 2, 1.02, taco) + at(246, 218, 0, .95, dip('#f7d9c2', many(6, i => el(-12 + i * 5, (i * 11) % 17 - 8, 1.8, 1.8, '#c8452b')))) + at(252, 106, 24, 1.15, lime);
  },
  pizza() {
    const r = rnd(41);
    const loaf = '<rect x="-50" y="-122" width="100" height="244" rx="46" fill="#000" opacity=".16" transform="translate(5 7)"/><rect x="-50" y="-122" width="100" height="244" rx="46" fill="#c98136"/><rect x="-43" y="-115" width="86" height="230" rx="40" fill="#efc27a"/><path d="M-32 -84 Q-36 -104 0 -105 Q35 -103 33 -80 L35 78 Q34 104 0 105 Q-36 103 -34 78Z" fill="#c92f1b"/>' +
      many(30, () => { const [x, y] = spot(r, 27, 92, 0, 0); return el(x, y, f1(8 + r() * 9), f1(7 + r() * 8), r() > .3 ? '#ffe9ad' : '#ffd673'); }) + many(13, () => { const [x, y] = spot(r, 25, 88, 0, 0); return el(x, y, 4, 2.5, '#c67a2c', 'opacity=".7"'); });
    const ring = c => `<ellipse rx="13" ry="11" fill="none" stroke="${c}" stroke-width="5"/>`;
    const shroom = '<path d="M-13 1 Q-13 -13 0 -13 Q13 -13 13 1 Q8 4 4 2 L5 12 Q0 15 -5 12 L-4 2 Q-8 4 -13 1Z" fill="#efe0c8" stroke="#a98c68" stroke-width="2"/>';
    const tops = (s ) => many(4, i => at((i % 2 ? 14 : -14) + r() * 6, -72 + i * 46, r() * 90, 1, ring(i % 2 ? '#4c9a35' : '#d5301f'))) + many(4, i => at((i % 2 ? -14 : 14), -52 + i * 44, r() * 70, 1.05, shroom));
    return plate + at(108, 162, -14, .93, loaf + tops()) + at(214, 160, -10, .93, loaf + tops());
  },
  meatballs() {
    const r = rnd(53);
    const ball = '<circle cx="3" cy="5" r="27" fill="#000" opacity=".22"/><circle r="26" fill="#74391d"/><circle cx="-4" cy="-5" r="20" fill="#8d4a27"/>' + many(8, () => { const [x, y] = spot(r, 18, 18, 0, 0); return el(x, y, 3, 2.2, '#5a2a13'); }) + '<path d="M-15 -9 Q-6 -21 9 -17" stroke="#d08a5c" stroke-width="4.5" stroke-linecap="round" fill="none"/>';
    return bowl('#b98226') + many(74, i => { const R = 26 + (i % 25) * 3.7 + r() * 3, a = r() * 360, k = 70 + r() * 100, p = d => `${f1(160 + Math.cos(d / 57.3) * R)} ${f1(162 + Math.sin(d / 57.3) * R)}`; const d = `M${p(a)} A${f1(R)} ${f1(R)} 0 0 1 ${p(a + k)}`; return line(d, '#a8741f', 7.4) + line(d, ['#f9e09a', '#f2cf74', '#fdebb6'][i % 3], 4.8); }) +
      '<path d="M88 150 Q84 94 146 92 Q214 78 230 134 Q250 190 200 218 Q150 246 108 214 Q80 190 88 150Z" fill="#c22d17"/><path d="M104 140 Q112 108 150 107" stroke="#ea6a4b" stroke-width="6" fill="none" stroke-linecap="round"/>' +
      [[124, 142], [186, 124], [208, 176], [152, 194], [166, 154]].map(([x, y]) => at(x, y, r() * 60, 1, ball)).join('') + many(34, () => { const [x, y] = spot(r, 70, 62); return at(x, y, r() * 180, 1, '<rect x="-4" y="-1.3" width="8" height="2.6" rx="1" fill="#fff4cf"/>'); }) + at(214, 112, 40, .72, leaf) + at(232, 126, 90, .62, leaf);
  },
  potatoes() {
    const r = rnd(61);
    const slice = '<ellipse cx="2" cy="4" rx="31" ry="25" fill="#8d5a17" opacity=".35"/><ellipse rx="31" ry="25" fill="#ecb440"/><ellipse cx="-1" cy="-2" rx="27" ry="21" fill="#fbe39a"/>';
    let rows = ''; for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) { const X = 58 + x * 37 + (y % 2) * 16, Y = 101 + y * 30; if (((X - 160) / 122) ** 2 + ((Y - 162) / 84) ** 2 < .86) rows += at(X, Y, r() * 30 - 15, .96, slice); }
    return el(166, 178, 152, 112, '#000', 'opacity=".2"') + '<rect x="0" y="142" width="26" height="40" rx="12" fill="var(--rim)"/><rect x="294" y="142" width="26" height="40" rx="12" fill="var(--rim)"/>' + el(160, 162, 150, 110, 'var(--rim)') + el(160, 160, 137, 98, '#fffdf8') + el(160, 163, 130, 92, '#e8a92f') + rows +
      many(26, () => { const [x, y] = spot(r, 112, 76, 160, 163); return el(x, y, f1(7 + r() * 13), f1(4 + r() * 7), r() > .55 ? '#ffcb3d' : '#d98a24', 'opacity=".8"'); }) + toast(r, 22, 108, 74, 160, 163, '#8f4a12') + many(16, () => { const [x, y] = spot(r, 104, 70, 160, 163); return el(x, y, 2.4, 1.8, '#4f7d2b'); });
  },
  friedrice() {
    const r = rnd(73), grain = c => `<rect x="-6.5" y="-2.6" width="13" height="5.2" rx="2.6" fill="${c}"/>`;
    return bowl('#d5a457') + many(300, i => { const [x, y] = spot(r, 114, 114, 160, 163); return at(x, y, r() * 180, 1, grain(['#fbe9c3', '#f3d7a0', '#fff4da', '#e9c587'][i % 4])); }) +
      many(11, () => { const [x, y] = spot(r, 96, 96); return at(x, y, r() * 180, 1, '<path d="M-14 -4 Q-6 -13 4 -9 Q17 -9 14 2 Q8 12 -5 8 Q-17 8 -14 -4Z" fill="#ffd23c"/><path d="M-7 -4 Q2 -8 9 -3" stroke="#fff0a8" stroke-width="3" fill="none"/>'); }) +
      many(24, () => { const [x, y] = spot(r, 104, 104); return `<circle cx="${x}" cy="${y}" r="6" fill="#5aa233"/><circle cx="${f1(x - 2)}" cy="${f1(y - 2)}" r="2" fill="#a5d676"/>`; }) +
      many(20, i => { const [x, y] = spot(r, 104, 104); return at(x, y, r() * 90, 1, `<rect x="-5.5" y="-5.5" width="11" height="11" rx="2" fill="${i % 3 ? '#f08423' : '#d5301f'}"/><rect x="-5.5" y="-5.5" width="11" height="4" rx="2" fill="#fff" opacity=".25"/>`); }) +
      many(18, () => { const [x, y] = spot(r, 96, 96); return at(x, y, r() * 180, 1.1, scallion); });
  },
  lomein() {
    const r = rnd(83);
    return bowl('#cf9147') + many(84, i => { const [x, y] = spot(r, 64, 64, 160, 163), a = r() * 180, d = ['M-52 10 C-26 -30 14 30 52 -10', 'M-50 -4 Q0 34 50 -6', 'M-46 14 C-40 -34 40 -34 46 14'][i % 3]; return at(x, y, a, 1, line(d, '#8f5a1f', 8.2) + line(d, ['#e8b264', '#d99c48', '#f2c883'][i % 3], 5.4)); }) +
      many(7, i => { const [x, y] = spot(r, 78, 78); return at(x, y, r() * 180, 1.05, strip(i % 2 ? '#d5301f' : '#ef7f1a')); }) + many(7, () => { const [x, y] = spot(r, 84, 84); return at(x, y, r() * 30, 1, '<circle r="13" fill="#f08423"/><circle r="9" fill="#ffa64a"/><circle r="3.5" fill="#f08423"/>'); }) +
      [[104, 116], [214, 104], [158, 158], [94, 200], [222, 204], [164, 236]].map(([x, y]) => at(x, y, r() * 80 - 40, 1.35, floret)).join('') + many(12, () => { const [x, y] = spot(r, 60, 60); const d = `M${x} ${y} q26 -28 50 8`; return line(d, '#8f5a1f', 8.2) + line(d, '#f2c883', 5.4); }) + many(12, () => { const [x, y] = spot(r, 90, 90); return at(x, y, r() * 180, 1, scallion); });
  },
  honeychicken() {
    const r = rnd(97);
    const chunk = '<path d="M-22 2 L-17 -15 L-3 -20 L14 -16 L23 -3 L18 14 L2 20 L-15 15Z" fill="#6b2c06" opacity=".5" transform="translate(3 5)" stroke-linejoin="round" stroke="#6b2c06" stroke-width="5"/><path d="M-22 2 L-17 -15 L-3 -20 L14 -16 L23 -3 L18 14 L2 20 L-15 15Z" fill="#c4661a" stroke="#c4661a" stroke-width="5" stroke-linejoin="round"/><path d="M-17 -12 L-3 -18 L13 -14 L18 -4 L3 0 L-14 -1Z" fill="#ee9f3c" stroke="#ee9f3c" stroke-width="4" stroke-linejoin="round"/><path d="M-10 -10 L4 -13" stroke="#ffe6b0" stroke-width="4" stroke-linecap="round"/>';
    return plate + el(112, 142, 76, 84, '#efe8d8') + many(300, i => { const [x, y] = spot(r, 72, 80, 110, 138); return at(x, y, r() * 180, 1, `<rect x="-6" y="-2.3" width="12" height="4.6" rx="2.3" fill="${['#ffffff', '#fbf6ea', '#ffffff'][i % 3]}" stroke="#d5cbb5" stroke-width=".7"/>`); }) +
      '<path d="M128 104 Q190 58 246 112 Q278 176 226 230 Q168 270 122 226 Q150 176 128 104Z" fill="#c9701b"/>' + [[162, 110], [206, 104], [240, 138], [170, 150], [212, 152], [246, 182], [164, 194], [206, 196], [150, 230], [198, 236], [234, 220]].map(([x, y]) => at(x, y, r() * 180, 1.03, chunk)).join('') +
      many(15, () => { const [x, y] = spot(r, 54, 70, 200, 168); return at(x, y, r() * 180, 1.15, scallion); }) + many(38, () => { const [x, y] = spot(r, 54, 72, 200, 168); return at(x, y, r() * 180, 1, '<ellipse rx="3.4" ry="1.9" fill="#fff1cf"/>'); });
  },
  mac() {
    const r = rnd(101);
    const elbow = i => line('M-13 9 Q-12 -11 8 -10', '#c97a10', 15.5) + line('M-13 9 Q-12 -11 8 -10', ['#ffc02c', '#ffb01c', '#ffcd4d'][i % 3], 12.5) + line('M-11 2 Q-8 -10 5 -11', '#fff0b0', 2.5, 'opacity=".8"') + '<ellipse cx="10" cy="-10" rx="3" ry="5" fill="#b8690a"/>';
    return bowl('#f6a417') + many(135, i => { const [x, y] = spot(r, 106, 106, 160, 163); return at(x, y, r() * 360, .95, elbow(i)); }) + many(26, () => { const [x, y] = spot(r, 100, 100); return el(x, y, 1.7, 1.5, '#7a3b12'); });
  },
  soup() {
    const r = rnd(113);
    return bowl('#f4ab33') + '<path d="M58 140 Q110 82 178 92 Q246 104 260 160" stroke="#ffd07a" stroke-width="10" fill="none" stroke-linecap="round" opacity=".75"/><path d="M78 224 Q150 262 226 220" stroke="#d98518" stroke-width="8" fill="none" stroke-linecap="round" opacity=".5"/>' +
      many(12, () => { const [x, y] = spot(r, 92, 92, 160, 165); return at(x, y, r() * 90, 1, '<ellipse rx="13" ry="9" fill="#e06d12"/><ellipse cy="-1.5" rx="9.5" ry="6" fill="#ff973a"/>'); }) +
      [[112, 126], [196, 116], [226, 168], [152, 176], [98, 192], [190, 226], [146, 98]].map(([x, y]) => at(x, y, r() * 70 - 35, 1.4, floret)).join('') +
      many(36, () => { const [x, y] = spot(r, 38, 34, 176, 158); return at(x, y, r() * 180, 1, line('M-13 0 Q0 -5 13 1', r() > .5 ? '#ffd95e' : '#ffc42e', 4)); }) + many(16, () => { const [x, y] = spot(r, 100, 100); return el(x, y, 1.7, 1.7, '#5a2f0f'); });
  },
  tomatopasta() {
    const r = rnd(127);
    const penne = i => '<path d="M-24 -8 L18 -8 L26 8 L-16 8Z" fill="#8f2c12" opacity=".4" transform="translate(2 4)"/>' + `<path d="M-24 -8 L18 -8 L26 8 L-16 8Z" fill="${['#fbd3a0', '#f8c78c', '#fddcb0'][i % 3]}"/><path d="M-18 -3H18M-15 2H21" stroke="#d98d50" stroke-width="1.6"/><path d="M-20 -6.5H14" stroke="#fff0d8" stroke-width="2.4"/><ellipse cx="22" cy="0" rx="3.4" ry="8.4" fill="#a93e1a" transform="rotate(-26 22 0)"/>`;
    const bit = '<path d="M-10 -5 Q0 -12 10 -5 Q12 8 0 9 Q-12 8 -10 -5Z" fill="#cf2a17"/><path d="M-5 -4 Q0 -7 5 -4" stroke="#f58268" stroke-width="3" fill="none" stroke-linecap="round"/>';
    return bowl('#cf4a22') + many(34, i => { const [x, y] = spot(r, 96, 96, 160, 163); return at(x, y, r() * 180, .98, penne(i)); }) + many(14, () => { const [x, y] = spot(r, 88, 88); return at(x, y, r() * 180, 1, bit); }) + many(13, () => { const [x, y] = spot(r, 88, 88); return at(x, y, r() * 360, 1.05, leaf); }) +
      many(9, i => { const [x, y] = spot(r, 74, 74); return at(x, y, r() * 180, .98, penne(i)); }) + many(30, () => { const [x, y] = spot(r, 86, 86); return at(x, y, r() * 180, 1, '<rect x="-4" y="-1.3" width="8" height="2.6" rx="1" fill="#fff4cf"/>'); });
  },
  burger: () => bun('#6b3a1e'),
  bbburger: () => bun('#3a2420'),
};

/** One dish as a picture that says what it is. */
export const dish = (id, label) => `<svg viewBox="0 0 320 320" role="img" aria-label="${PHOTO[id] ? 'Photo' : 'Drawing'} of ${label}">${PHOTO[id] ? photoPlate(PHOTO[id]) : ART[id] ? ART[id]() : plate + LID}</svg>`;

/** Never-food pictures, 48x48. */
export const ICON = {
  fish: '<path d="M4 24 Q16 9 33 21 L44 12 Q41 24 44 36 L33 27 Q16 39 4 24Z" fill="#4f9fc4" stroke="#2c6b8a" stroke-width="2.5" stroke-linejoin="round"/><circle cx="13" cy="22" r="2.4" fill="#12303f"/><path d="M20 17 Q24 24 20 31" stroke="#2c6b8a" stroke-width="2.2" fill="none"/>',
  mushrooms: '<path d="M6 25 Q6 8 24 8 Q42 8 42 25 Q34 30 28 27 L30 40 Q24 44 18 40 L20 27 Q12 30 6 25Z" fill="#e2cba8" stroke="#8f704c" stroke-width="2.5"/>',
  onions: '<path d="M24 5 Q27 12 34 16 Q44 22 41 32 Q38 42 24 42 Q10 42 7 32 Q4 22 14 16 Q21 12 24 5Z" fill="#c25a93"/><path d="M24 12 Q14 24 21 41M24 12 Q34 24 27 41" stroke="#f4cfe2" stroke-width="2.5" fill="none"/>',
  peppers: '<path d="M22 13 Q8 7 6 22 Q5 40 17 42 Q24 38 31 42 Q43 40 42 22 Q40 7 26 13Z" fill="#d5301f"/><path d="M24 14 Q23 6 29 4" stroke="#3c7a2b" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M12 20 Q12 15 17 15" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".6"/>',
  broccoli: '<g transform="translate(24 21) scale(1.15)">' + floret + '</g>',
  spinach: '<g transform="translate(24 24) scale(1.12) rotate(28)">' + leaf + '</g>',
  beans: '<g fill="#3a2224"><ellipse cx="17" cy="17" rx="11" ry="7.5" transform="rotate(-28 17 17)"/><ellipse cx="32" cy="25" rx="11" ry="7.5" transform="rotate(24 32 25)"/><ellipse cx="18" cy="35" rx="11" ry="7.5" transform="rotate(-8 18 35)"/></g><path d="M11 17 L17 13M27 21 L33 22M12 33 L18 31" stroke="#b79a9a" stroke-width="2.5" stroke-linecap="round"/>',
  corn: '<path d="M24 4 Q35 12 33 30 Q30 42 24 44 Q18 42 15 30 Q13 12 24 4Z" fill="#ffcc2e"/><path d="M18 14H30M16 21H32M16 28H32M18 35H30M21 8V40M27 8V40" stroke="#d9940f" stroke-width="1.8"/><path d="M10 22 Q12 42 24 45 Q10 46 6 34Z M38 22 Q36 42 24 45 Q38 46 42 34Z" fill="#5a9d3a"/>',
  tomatoes: '<circle cx="24" cy="27" r="17" fill="#dd3420"/><path d="M24 12 L17 9 L20 14 L12 17 L21 18 L24 24 L27 18 L36 17 L28 14 L31 9Z" fill="#3f8536"/><path d="M12 25 Q13 19 17 18" stroke="#fff" stroke-width="3" fill="none" opacity=".5" stroke-linecap="round"/>',
  olives: '<ellipse cx="17" cy="20" rx="11" ry="9" fill="#33302b"/><ellipse cx="17" cy="20" rx="4" ry="3" fill="#c9bfa6"/><ellipse cx="31" cy="31" rx="11" ry="9" fill="#4a463c"/><ellipse cx="31" cy="31" rx="4" ry="3" fill="#e0d6bd"/>',
  pineapple: '<path d="M24 17 L14 4 L22 9 L24 1 L26 9 L34 4Z" fill="#4a9138"/><ellipse cx="24" cy="30" rx="13" ry="16" fill="#f5b521"/><path d="M14 22 L34 38M12 30 L28 44M20 15 L37 30M34 22 L14 38M36 30 L20 44M28 15 L11 30" stroke="#b97508" stroke-width="1.8"/>',
  cilantro: '<path d="M24 45 V22M24 32 L13 24M24 30 L35 22" stroke="#5d9c44" stroke-width="3" fill="none" stroke-linecap="round"/><g fill="#3f8536"><circle cx="24" cy="12" r="6"/><circle cx="18" cy="18" r="6"/><circle cx="30" cy="18" r="6"/><circle cx="9" cy="20" r="5"/><circle cx="12" cy="27" r="4"/><circle cx="39" cy="18" r="5"/><circle cx="37" cy="25" r="4"/></g>',
  spicy: '<path d="M31 13 Q41 18 34 31 Q26 44 7 42 Q22 36 23 24 Q23 14 31 13Z" fill="#dc2f1b"/><path d="M31 14 Q31 6 38 4" stroke="#3c7a2b" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M29 20 Q30 28 24 34" stroke="#fff" stroke-width="2.6" fill="none" opacity=".55" stroke-linecap="round"/>',
  eggs: '<path d="M24 5 Q38 14 38 29 Q37 43 24 43 Q11 43 10 29 Q10 14 24 5Z" fill="#fff6e6" stroke="#c9a877" stroke-width="2.5"/><circle cx="24" cy="29" r="8" fill="#ffb91f"/>',
  cheese: '<path d="M5 29 L31 10 Q43 14 43 29Z" fill="#ffd44a"/><path d="M5 29H43V41H5Z" fill="#f5b01d"/><circle cx="16" cy="35" r="3.5" fill="#c97f08"/><circle cx="31" cy="36" r="3" fill="#c97f08"/><circle cx="31" cy="22" r="3.6" fill="#dc970f"/>',
  chicken: '<path d="M8 40 Q4 36 8 33 L18 25 Q14 9 29 6 Q45 8 42 22 Q38 34 24 31 L15 39 Q13 45 8 40Z" fill="#cf8436"/><path d="M8 40 Q4 36 8 33 L13 30 L18 36 L15 39 Q13 45 8 40Z" fill="#fff3df"/><path d="M23 16 Q26 11 32 12" stroke="#f5c98a" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
  beef: '<path d="M6 24 Q7 9 24 9 Q43 9 42 24 Q42 36 31 37 Q26 37 22 40 Q8 42 6 24Z" fill="#a82c22"/><path d="M6 24 Q7 9 24 9 Q43 9 42 24" fill="none" stroke="#f3d3c4" stroke-width="4"/><path d="M15 22 Q22 16 27 24M24 32 Q30 26 36 29" stroke="#e9a596" stroke-width="2.5" fill="none" stroke-linecap="round"/>',
  pork: '<path d="M5 17 Q10 36 26 37 Q40 37 43 25" stroke="#a1492b" stroke-width="14" fill="none" stroke-linecap="round"/><path d="M8 17 Q13 31 27 31" stroke="#dc8c64" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
  turkey: '<ellipse cx="24" cy="38" rx="20" ry="5" fill="#d8d0c0"/><path d="M8 32 Q6 12 25 11 Q42 12 40 30 Q36 39 24 39 Q12 39 8 32Z" fill="#b86a2a"/><path d="M31 32 Q42 31 45 20" stroke="#fff3df" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M14 22 Q18 16 26 16" stroke="#e8a765" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
};
