/**
 * What a critic of a moving clip, a picture or a page is asked (ADR 0090). Same rule as looks.mjs: change one thing, score it on
 * catches it has never seen, then keep it. The reader sees frames, never the clip; so the prompt sends it from frame to frame.
 * Scores of every version: docs/critics.md. Each way belongs to a layer: work on the first layer that still has faults.
 */
export const VERSION = 4;
const BLIND = "Read only the files named here, nothing else in this folder or on this machine. If you happen to know anything about this app's owner, the project or past complaints, leave it out: judge only what these pictures show.";

export const SCENE = 'It plays on a TV in a home gym, about 3 metres away. The person watching is about to do this, or is doing it now, alone, and learns it from here. The maker wants it to look and move like a very good modern game.';
export const PLAN = 'It is on a TV, about 3 metres away: the plan of a project whose owner watches it from the couch. He wants to know where things stand, what comes next and what he has to do.';

/** The layers, top first: a thing that means the wrong thing isn't worth polishing. */
export const LAYERS = ['meaning', 'movement', 'body', 'finish'];

/** Gone over one by one, each in every view: asked as one question, a reader stops at the three worst. */
export const BODY = ['hair', 'what is worn on the head, and what it covers', 'eyes', 'nose', 'mouth', 'neck', 'shoulders', 'upper arms', 'elbows', 'forearms', 'wrists', 'fingers (count them)', 'chest', 'belly', 'clothes, and how they hang', 'hips', 'knees', 'ankles', 'feet', 'which side of the equipment each arm and leg is on', 'the equipment, part by part', 'the weight in the hands'];

/** A lift, moving or still. [name, question, layer] */
export const WAYS = [
  ['PATH', "Open path-1.png again if there is one: one movement laid over itself. In each view on its own: how far does the weight go sideways for how far up, and toward what: the head, the feet, straight? Hold it against the real numbers, if any are given, and against what a body's joints allow. Does 'up' read as up to someone who doesn't know where the camera stands, or as overhead, or toward the head? Do two views of the same second show the same depth and the same angles? Does the picture look like the position he is really in (lying, sitting, standing)? Findings: each path, depth or angle that is off, overdone or reads as another.", 'movement'],
  ['LIFE', "Is it alive and heavy? A real body gives: back, shoulders, feet and grip work, joints fold round a fixed point, heavy things start slowly and slow down before the turn. Findings: what tips as one stiff piece, turns as if hinged, glides, floats, slides, snaps, passes through something, stands dead still, or isn't shown moving at all where a movement has to be learned.", 'movement'],
  ['COLOR', "List every color that marks something, what a person would take it to mean, and how it goes over time, by numbers.txt and the frames. Does it grow and fade with what it marks, strongest where the work is hardest, or switch? Does one color stand for good and bad, or for two things, or one thing wear two colors? Is anything there to explain it? Findings: those that mislead or puzzle.", 'meaning'],
  ['PARTS', "Cut it into parts, second by second, and say what each is for. Could a person say at any moment which part it is: lesson, mistake, rep, rest? Findings: where parts run into each other, jump, pop in size, start over, change by themselves, freeze, go too fast; what is taught again though it was just taught; and what comes in pieces that should be one movement from start to end.", 'meaning'],
  ['ALIKE', "Things of one kind beside each other (buttons, squares, cards, rows, pictures): same size, same shape, same number of lines, same spacing? Then each button and label by itself: would he know what it does or means before he presses it, and does it need to be there for someone who mostly talks to the app? Then the biggest thing on the screen: is it what matters most, or does it crowd out something else? Findings: those that don't fit.", 'meaning'],
  ['COPY', "You have never done this. Do it now from this alone: where on the bench or floor you sit, stand or lie, how you get in and out, what each hand and foot does, how far down and out, how fast, why it is done this way, what you would feel first if you did it badly. Would someone who copied exactly what the picture seems to show do it right? Findings: the guesses that matter.", 'meaning'],
];

/** A plan, a map or a page of facts. */
export const PLAN_WAYS = [
  ['GOAL', "In five seconds: what is this, what is it for, and what is the owner to take from it? Then: what is his very next step, where does it stand, and does he have to search or trace for it? Findings: what he can't tell.", 'meaning'],
  ['AXES', "What does left to right mean, what does top to bottom, what does a line or arrow mean? Look for places where it doesn't hold: something later that stands before something earlier, two ends at the same place, a line that goes nowhere. Which pieces feed or wait for which, his own steps too, and can he see it for each? Findings: those.", 'meaning'],
  ['DEPTH', "How many rows, columns, levels and kinds of marks must he hold in his head at once, and how far must his eye travel for one thought? On the other side: where does he want to know more (what is being worked on right now, what is stuck, where the time goes) and there is nothing? Findings: too much at once, and too little where he cares.", 'meaning'],
  ['WORDS', "Every label, title, sign and button by itself: would he know what it means without being told? Who is 'you' or 'yours'? What stands for a thing he has never heard of? Is there a key for the colors and signs, big enough, and does it hold? Findings: those that fail.", 'meaning'],
  ['ALIKE', 'Things of one kind beside each other: same size, shape, lines, spacing? What takes the most room, and is it what matters most? From 3 metres, what is too small, faint, crowded, empty or cut off? Findings: those.', 'finish'],
];

/** Which layer a finding belongs to. */
export const layerOf = (way) => (way === 'BODY' ? 'body' : [...WAYS, ...PLAN_WAYS].find(([k]) => k === way)?.[2] ?? 'finish');

/**
 * @param {{dir: string, ask: string, pictures: {name: string, what: string}[], out: string, plan?: boolean, about?: string, real?: string, ways?: string[][], body?: boolean, spoilt?: boolean, numbers?: boolean}} o
 * real: true numbers and facts about the thing shown, with their source; the reader measures the picture against them
 */
export const clipPrompt = ({ dir, ask, pictures, out, plan = false, numbers = true, spoilt = numbers, about = plan ? PLAN : SCENE, real = '', ways = plan ? PLAN_WAYS : WAYS, body = !plan }) => `${BLIND}

You judge a ${numbers ? 'moving clip' : 'screen'} before its owner sees it. ${about} With it he is asked: "${ask}"${real ? `\nWhat is true of the real thing: ${real}` : ''}

Open every one of these pictures, in this order, from ${dir}/:
${pictures.map((p) => `- ${p.name}: ${p.what}`).join('\n')}
In the bottom left corner of each stands a code of four letters${numbers ? ', and small times stand in the frames' : ''}: those are ours, never write a finding about them.${spoilt ? ' One frame in one of the sheets was turned upside down on purpose, to see whether you look: give its sheet as "spoilt" and don\'t judge it.' : ''}
Before anything else: what could it be mistaken for, or whom could it offend? A harmful likeness, or a rude or hateful shape many would see at a glance, is a finding that "stops".
${numbers ? `Then read ${dir}/numbers.txt: what plain code measured in it.\n` : ''}${body ? `
First the body, if there is one. Look at each of these in the close-ups, in every view, against a real one: is it there, in the right place, the right size for its neighbour, bent where it bends, joined like flesh and not like a spare part, the same in every view? Write "ok", "not shown", or what is off, in a few words: ${BODY.join('; ')}.
` : ''}
Then judge it ${ways.length} ways, one after the other, as if a different person did each, and go through the pictures again for each:
${ways.map(([k, v], i) => `${i + 1}. ${k}. ${v}`).join('\n')}

Up to 6 findings for each way; each stands once, and names one thing.${body ? ' What you said of the body needn\'t be said again.' : ''} Say what is wrong as seen, not what you would build. Only what you are sure of: finding little is a good result, and a good ${numbers ? 'clip' : 'screen'} has few.
Last, "first": the five things the owner will say first, out loud, in his own plain words, surest first. He is quick, blunt and no expert, and has a sharp eye for whatever isn't like real life, looks like something else, or doesn't match its neighbour.
Your starting notes may hold remarks somebody made about this very drawing or screen. Never use them. List each in "knew", a few words each, so that we can leave them out of the count; [] when there are none.

Write a JSON object and nothing else:
{"codes": {"<picture>": "<its code>", ...for every picture}, ${spoilt ? '"spoilt": "<sheet>", ' : ''}${body ? '"body": {"hair": "...", ...}, ' : ''}"findings": [{"way": "<WAY>", "at": "<second or picture>", "what": "<what is wrong, one plain sentence>", "hurts": "stops" | "slows" | "small", "seen": "<what in the picture shows it>"}], "first": ["...", "...", "...", "...", "..."], "knew": []}
"stops" is for what must be fixed before the owner sees it; "slows" for what he would remark on; "small" for the rest. Worst first.
Put it in the file ${out}: read that file (it holds only {}), then replace {} with your answer. Then answer with the one word: done
`;
