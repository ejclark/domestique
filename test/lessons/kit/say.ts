/** What the kit says (ADR 0152): a line is seen and heard from one value, once. Written by hand, an answer stood on the screen and nobody heard it. A page's line is, letter for letter, what saidLine() writes. */
import { saidLine } from '../../../src/kit/say/said.ts';
import { bare, lineAt, places, type Found } from '../../kit/code.ts';

export const how = `the answer to a press, in its place: say(), saidLine() or saidNode() from src/kit/say/said.ts, heard by itself. A note that comes by itself, over a screen: a place in ORDER and notes.set() from src/kit/say/notes.ts.`;
export const not = /^src\/kit\/say\//;
const WORDS = '(?:Copied|Saved|Sent|Deleted|Kept|Not saved|Not sent|Done[.:]|Couldn.?t|Could not|Can.?t|Something went wrong|Try again|[\\w ]{0,24} (?:saved|copied|failed)\\b)';
/** Ways a message is written by hand: what gives each away. */
const SIGNS: [string, RegExp][] = [
  ['a live region', /(?<![\w-])aria-?live(?![\w-])(?!['"`]?\s*[=,:\]]+\s*\\?['"`]off)/gi],
  ['a live region', /(?<![\w-])role\b['"`\]]*\s*[=,:]\s*\\?['"`](?:status|alert|log)\b/g],
  ['a live region', /<output\b|(?<![.\w$])[\w$.]+\(\s*['"`]output['"`]/g],
  ['words handed to a screen reader', /\bariaNotify\b/g],
  ['named as a message', /(?:\bclass(?:Name)?|\bid)\b\s*[=:]\s*\\?["'`][^"'`<>]*?(?<![a-z])(?:toast|snack(?:bar)?|flash-?(?:note|message)|notice|notification|alert)s?(?![a-z])/gi],
  ['an answer nobody hears', new RegExp(`\\.(?:textContent|innerText|innerHTML)\\s*=\\s*['"\`](?:<[^>]*>)*${WORDS}`, 'g')],
  ['an answer nobody hears', new RegExp(`\\.(?:replaceChildren|append|prepend)\\(\\s*['"\`]${WORDS}`, 'g')],
  ['an answer nobody hears', new RegExp(`\\btextContent\\s*:\\s*['"\`]${WORDS}`, 'g')],
  ['something that goes away by a clock', /setTimeout\(\s*(?:\(\)|function ?\(\))\s*(?:=>)?\s*\{?\s*(?:void )?[\w$.?]+\.(?:remove\(\)|hidden = true|classList\.(?:remove|add)\()/g],
];

export function look(code: string, file: string): Found[] {
  const t = bare(code, file), out = file.endsWith('.css') ? [] : places(t, SIGNS);
  for (const m of t.matchAll(/<([a-z]+)((?:\s+[\w-]+="[^"]*"|\s+[\w-]+)*)>/g)) if (/\sdata-said\b/.test(m[2])) {
    const is: Parameters<typeof saidLine>[1] = { tag: m[1] as 'p', ...Object.fromEntries([...m[2].matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v])) };
    let says = '';
    try { const right = saidLine('', is); if (right !== `${m[0]}</${m[1]}>`) says = `write it as ${right}`; } catch (e) { says = (e as Error).message; }
    if (says) out.push({ line: lineAt(t, m.index), what: `${m[0]}\n  ${says}`, always: true });
  }
  return out;
}

/** What only looks like a message, or is one that the kit can't bring. */
export const known = [
  ['ride.html', 'id="boot-failed"', 'shown by the style sheet when no script of ours came to run'],
  ['strength.html', 'id="boot-failed"', 'shown by the style sheet when no script of ours came to run'],
  ['ride.html', 'id="pf-summary"', 'a reading: how many sensors are ready, with the list under it'],
  ['ride.html', 'id="voice-check-state"', 'the small line of a button, part of its words'],
  ['ride.html', 'id="rests"', 'a reading: which stretch of the curve is picked'],
  ['ride.html', 'id="talk-said"', 'the coach\'s own strip: what is said aloud, written'],
  ['ride.html', 'id="talk-check-list"', 'a list that grows with what the microphone heard'],
  ['hear.html', 'id="hear"', 'a page of one screen at a time, read whole at each step'],
  ['how-said.html', 'id="said"', 'a page of one screen at a time, read whole at each step'],
  ['src/how-said-ear.ts', 'shout.setAttribute(\'role\', \'alert\')', 'not moved yet: the talk page says that it hears nothing'],
  ['src/how-said-talk-page.ts', 'told.setAttribute(\'role\', \'status\')', 'not moved yet: the talk page says how the talk stands'],
  ['two-mics.html', 'id="two"', 'a page of one screen at a time, read whole at each step'],
  ['src/dinner/main.ts', 'id="dn"', 'the dish itself: a swipe puts the next one in its place'],
  ['src/gear.ts', 'class="gear-lost"', 'a sign in the corner: an icon and one word'],
  ['src/feedback.ts', 'offer.textContent = \'Feedback saved', 'the button that was pressed says so itself'],
  ['src/feedback.ts', '(e.target as HTMLElement).textContent = \'Copied\'', 'the button that was pressed says so itself'],
  ['src/strength/buddy-report.ts', 'quick.textContent = \'Copied, now paste it\'', 'the button that was pressed says so itself'],
  ['strength.html', 'id="buddy-state"', 'how the microphone stands, all the time'],
  ['strength.html', 'id="ask-box"', 'a question with its answers, and the coach asks it aloud'],
  ['src/strength/ask-ui.ts', 'box.setAttribute(\'role\', \'status\')', 'a question with its answers: this weight, or the safe one'],
  ['strength.html', 'id="can-say"', 'a list of what can be said, when they ask for it'],
  ['strength.html', 'class="st-set-next"', 'a reading: the next workout as the settings make it'],
  ['strength.html', 'id="body-pick"', 'the name of the part they picked, over its own page'],
  ['strength.html', 'class="st-pos-words"', 'the step of a lesson, read as it turns'],
  ['src/strength/tips.ts', 'if (many) { text.setAttribute(\'aria-live\'', 'a tip in a row of them, read as it turns'],
  ['src/strength/position-ui.ts', 'setTimeout(() => stood.remove(), MELT', 'the picture before, melting into the next'],
];

/** A reading that is known, and then says that the kit wrote it. */
export const never = [['ride.html', '<section id="rests" data-said aria-live="polite">']];

export const caught = [
  ['new.html', '<input type="file" accept="image/*"><p role="status"></p><style>/* x */</style>'],
  '<p role="status"></p>', "<p role='alert'>x</p>", '`<p class="x" role=\\"status\\">${t}</p>`', "n.setAttribute('role', 'status')", 'n.setAttribute("aria-live", "polite")', "n.ariaLive = 'assertive'", "el('p', { role: 'alert' })", "el('p', { 'aria-live': 'polite' })", "n.role = 'status'",
    '<output id="x"></output>', "doc.createElement('output')", 'el("output", {})', "document.ariaNotify('Saved')", '<div class="x-toast">', "make('div', { className: 'snackbar' })", '<p id="alert">', "said.textContent = 'Copied.'", '$("x").textContent = "Couldn\'t copy here."', "n.innerHTML = '<b>Saved</b>'", 'n.textContent = `Ride saved`',
    "box.replaceChildren('Copied')", "el('p', { textContent: 'Not saved: no room.' })", 'setTimeout(() => note.remove(), 3000)', 'setTimeout(() => { n.hidden = true; }, 4000)', "setTimeout(() => n.classList.remove('up'), 2000)",
  ['new.html', '<p data-said id="x"></p>'], ['new.html', '<p class="x" data-said role="status"></p>'],
];
/** The one price of it: a title that begins with such a word, as 'Saved workouts', has to be named. */
export const fine = ['<section aria-live="off">', "node.ariaLive = 'off'", '<div role="alertdialog">', '<button role="switch">', "// role=\"status\" was here\n", '/* aria-live="polite" */', "say(note, 'Copied.')", "action('Save', { does: 'save' })", "b.textContent = 'Save'", "const toast = (r) => many(r)", "statusOf('log')", "setTimeout(() => show(''), 3000)", 'class="alerted"', "import { say } from './kit/say/said.ts'", saidLine('', { id: 'x' })];
