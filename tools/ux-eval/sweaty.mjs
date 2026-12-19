/**
 * Sweaty-hand criteria: the standing checks for a rider who is mid-effort,
 * sweaty, one hand on the bars and glancing (CLAUDE.md, "Humans first").
 * Expert riders apply all five every round (render.mjs puts SWEATY_PRIMER in
 * the expert primer); `npm run audit` measures the ones a render can show
 * (`audit` says how). The phone is the owner's Pixel 6 in Chrome
 * (tools/e2e/devices.mjs). Docs: docs/ux-eval.md, "Sweaty-hand criteria".
 */

/** @type {Array<{id: string, name: string, bar: string, source: string, audit: string|null}>} */
export const SWEATY = [
  { id: 'S1', name: 'tap targets', bar: 'every control used mid-ride is at least 48 CSS px tall; nothing off the bike under 24 px', source: 'Material Design 48 dp touch target; Apple HIG 44 pt; WCAG 2.2 SC 2.5.5 (AAA, 44 px) and WCAG 2.2 SC 2.5.8 (AA floor, 24 px)', audit: 'tap target rows (tools/audit/targets.mjs): min-height from index.html and its stylesheets, while riding; npm run e2e measures the rendered first-visit choices on the Pixel 6' },
  { id: 'S2', name: 'contrast', bar: 'text at least 4.5:1 on its panel by night and by day; colours that mean different things at least 20 dE apart (10 for colour-blind riders)', source: 'WCAG 2.2 SC 1.4.3 (AA); CIE76 dE; one colour, one job (brand rubric R4)', audit: 'zone words, colour jobs and line moods rows (tools/audit/run.mjs); test/contrast.test.js, test/parts/mood.test.js' },
  { id: 'S3', name: 'one-handed reach', bar: 'mid-ride controls sit in the lower part of the screen a thumb reaches without letting go of the bars; nothing mid-ride needs two hands', source: 'Hoober, "How Do Users Really Hold Mobile Devices?" (UXmatters, 2013): about half of observed users held the phone in one hand', audit: null },
  { id: 'S4', name: 'glance under a second', bar: 'one primary instruction at a time: the lines that tell the rider to act agree, and the number acted on reads at 16 arcmin from the saddle', source: 'ISO 9241-303 character height; NN/g glanceable design; Nielsen H8', audit: 'instructions-agree and size rows (tools/audit/page.mjs)' },
  { id: 'S5', name: 'voice first mid-effort', bar: 'anything the rider must act on mid-effort is also spoken, so a rider who never looks still acts right; reading is for before and after', source: 'owner principle (CLAUDE.md: prefer voice and big visuals mid-ride); car-navigation rule in docs/brand-rubric.md', audit: null },
];

/** The lines the expert rider reads: what to look for, logged as friction with an S tag. */
export const SWEATY_PRIMER = [
  'Sweaty-hand check: this rider is mid-effort, sweaty, one hand on the bars, glancing at a phone about 75 cm away (a Pixel 6 in Chrome on Android, 412 CSS px wide). Log any of these you hit as friction too, starting its "note" with the tag:',
  ...SWEATY.map((s) => `- ${s.id} ${s.name}: ${s.bar}.`),
].join('\n');
