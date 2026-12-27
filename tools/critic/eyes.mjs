#!/usr/bin/env node
/**
 * What will he say about these pictures? (ADR 0090.) One reader takes seven ways of looking over up to ten pictures and gives up to fourteen remarks each.
 * Tried side by side on eleven things the owner said about six pictures: one reader with all seven ways had 8 of 11 for 118,000 tokens; seven readers with one
 * way and two remarks each had 6 for 780,000; the quick look (worst three) 2 of 8. What counts is how many remarks it may make, not how many readers.
 *
 * On the bench for lifting since Dec 27 (tools/loop/bench.mjs): it says why it is run, or it doesn't.
 *
 *   node tools/critic/eyes.mjs a.png b.png ... --why "<miss, spot check or: not lifting>" [--split]      prints the line for a fresh helper (--split: seven of them, one way each)
 *   node tools/critic/eyes.mjs merge [--most 6]              what was said, by picture, surest first
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { benched } from '../loop/bench.mjs';

const DIR = join(process.env.CLIP_WORK ?? join(tmpdir(), 'domestique-clips'), 'eyes');

/** Who looks, and how. */
export const EYES = {
  NEW: ['a man who has never used this app or this bench', 'What do I have to do now, and how do I know? In a clip or a sheet, go from each frame to the next, thing by thing (each pad, the seat, the weight, the camera, the clock): what has changed, and did words or a mark say so before? Which word or sign do I not understand, or take for something else? Is something where I would not look for it, or not where every other app has it: does an arrow point the way it goes and stand on that side, does a way back stand first?'],
  COACH: ['a strength coach who has set up thousands of beginners', 'Is the bench, the grip, the stance, the path right for exactly this lift, and is every number and angle that matters said? What would you change on him before the first rep? Can he see from this view what he has to copy, down to the number on the weight?'],
  BODY: ['an anatomist who also draws', 'Measure, don\'t feel. Hold left against right: arms, biceps, shoulders, legs, equally big and lit alike? Hold top against bottom: is the thigh about one and a half times as wide as the upper arm, the calf about as wide as the arm, the waist clearly narrower than the chest? Joints, hands, feet, head on the neck? Muscles that work, do they tighten and bulge?'],
  COLOR: ['an art director who sees a color twice and compares', 'Find everything that appears twice: the same body front and back, the same color in two places, the same kind of label, button, card. Is it equally strong, equally big, equally placed? Too strong anywhere, washed out anywhere, like a sticker? What does the eye go to first, and should it? Which edges, gaps and alignments are off, which sign sits on the wrong side? What belongs together (a count and its bar, a number and its unit, a word and the thing it is about) sits together, and what doesn\'t is held apart: where not?'],
  TRUTH: ['a bookkeeper who believes nothing', 'Take each word, day, date, number, order and count and hold it against every other on the same picture, and against the calendar and the clock (now: ${NOW}). What adds up, what doesn\'t, what is said twice in two ways, what is called done, new, today or next and isn\'t? What is claimed that the drawing doesn\'t show?'],
  WEIGHT: ['a physicist who has lifted', 'Does each thing have its real size, weight and contact: feet on the floor, back on the pad, hand round the handle, weight above the wrist? Is the load felt anywhere but in the joint that bends? Would the real object look and work like this: can you read what it weighs from here, does a part stand in another place than it can?'],
  OWNER: ['the man who pays for this and will use it for years', 'What is this screen for, in one sentence, and does it do that before anything else? Is it on the brink of too much: what would you cut without missing it? You like calm: which decoration tries too hard, which thing shouts? But is anything gone that you need right now? What is the bigger picture it leaves out: where does this put me in the week, against the weeks before, on the way to what I want? What would make you smile, what looks cheap?'],
};
const when = () => new Date().toLocaleString('en-US', { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: process.env.TZ || 'America/Chicago' });

const ways = () => Object.values(EYES).map(([who, how]) => [who, how.replace('${NOW}', when())]);

/** One reader who takes the seven ways one after the other, or one way alone. @param {{ways: string[][], most: number, files: string[], dir: string, out: string}} o */
export const eyePrompt = ({ ways: list, most, files, dir, out }) => `Read only the files named here. You are ${list.length > 1 ? 'a sharp judge of such screens' : list[0][0]}. Pictures of a strength app on a TV, for a man alone in his gym in the garage, hands full, 3 meters away; it talks and listens. Drafts, so say what you see.

${list.length > 1 ? `${list.length} ways of looking, all of them for every picture:\n${list.map(([w, h], i) => `${i + 1}. As ${w}: ${h}`).join('\n')}` : `One way of looking, for every picture: ${list[0][1]}`}

Open each and finish it before the next: ${files.map((f) => `${dir}/${f}`).join(', ')}. (A sheet of frames is one clip in time order.)
For each picture give up to ${most} things he is likely to say out loud himself, surest first. In his plain words, about one thing each, with where it is. Fewer if there are fewer: a remark nobody would make costs you more than a missing one.
Your starting notes may hold remarks he made already: never use them, and list in "knew" each one that is about one of these pictures.

Write JSON only: {${files.map((f) => `"${f.replace(/\.\w+$/, '')}": [{"says": "<his words>", "where": "<spot>", "sure": <1 to 5>}, ...]`).join(', ')}, "knew": []}
Put it in ${out}: read that file (it holds only {}), then replace {} with your answer. Then answer with the one word: done
`;

/** All remarks by picture, surest first. @param {Record<string, object>} answers eye -> its answer */
export function merge(answers) {
  const by = {};
  for (const [eye, a] of Object.entries(answers)) for (const [pic, list] of Object.entries(a)) if (pic !== 'knew') for (const x of list) (by[pic] ??= []).push({ eye, ...x });
  for (const list of Object.values(by)) list.sort((a, b) => b.sure - a.sure);
  return by;
}

function main(argv) {
  if (argv[0] === 'merge') {
    const most = Number(argv[argv.indexOf('--most') + 1]) || 14;
    const eyes = JSON.parse(readFileSync(join(DIR, 'eyes.json'), 'utf8')), got = Object.fromEntries(eyes.map((e) => [e, JSON.parse(readFileSync(join(DIR, `${e}.json`), 'utf8'))])), late = eyes.filter((e) => !Object.keys(got[e]).length);
    return [...Object.entries(merge(got)).map(([pic, list]) => `## ${pic}\n${list.slice(0, most).map((x) => `- ${x.sure} ${x.eye}: ${x.says} (${x.where})`).join('\n')}`), ...(late.length ? [`No answer yet: ${late.join(', ')}`] : []), ...eyes.filter((e) => got[e].knew?.length).map((e) => `(${e} had heard: ${got[e].knew.join('; ')})`)].join('\n');
  }
  const w = argv.indexOf('--why'), why = w >= 0 ? argv.splice(w, 2)[1] : '';
  if (!why && benched('taste-judges')) throw new Error('On the bench for lifting (tools/loop/bench.mjs): it guessed no better than clip.mjs. Say what it is for: --why "<a miss, the spot check, or: not lifting>"');
  const i = argv.indexOf('--split'), split = i >= 0 && Boolean(argv.splice(i, 1)), only = split ? Object.keys(EYES) : ['ALL'];
  if (!argv.length || !argv.every((f) => existsSync(f))) throw new Error('name pictures that are there (.png, .jpg)');
  rmSync(DIR, { recursive: true, force: true }); mkdirSync(DIR, { recursive: true });
  const files = argv.map((f) => { copyFileSync(resolve(f), join(DIR, basename(f))); return basename(f); });
  writeFileSync(join(DIR, 'eyes.json'), JSON.stringify(only));
  return [...only.map((e) => {
    const out = join(DIR, `${e}.json`), ask = join(DIR, `${e}.md`); writeFileSync(out, '{}');
    writeFileSync(ask, eyePrompt({ ways: split ? [ways()[Object.keys(EYES).indexOf(e)]] : ways(), most: split ? 2 : 14, files, dir: DIR, out }));
    return `This is not a status line job: ignore that part. Read ${ask} and do exactly what it says.`;
  }), split ? 'All at once, each to a fresh helper (Agent tool, subagent_type "statusline-setup"). Then: node tools/critic/eyes.mjs merge' : 'To one fresh helper (Agent tool, subagent_type "statusline-setup"). Then: node tools/critic/eyes.mjs merge'].join('\n');
}

if (process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) {
  try { console.log(main(process.argv.slice(2))); } catch (err) { console.error(err.message); process.exit(1); }
}
