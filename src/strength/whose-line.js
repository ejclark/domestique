/**
 * Whose line was that? (ADR 0119.) Where the page knows the lifter's voice, a line in another voice goes by: not acted on, not kept.
 * Where it doesn't, and that is everywhere but the laptop with its trial on, every line goes to the coach as before.
 */

/**
 * @param {{whose: Function, words: Function}|null} ear knows their voice (tools/local/whose/ear.js), or null
 * @param {{Recognition: Function|null, words: (text: string) => void, heard: (text: string, conf: number, over: boolean) => void, other: () => void, now?: () => number}} to
 * @returns {{Recognition: Function|null, onWords: Function, onHeard: Function}} for the Listener
 */
export function onlyTheirs(ear, { Recognition, words, heard, other, now = () => Date.now() }) {
  if (!ear) return { Recognition, onWords: words, onHeard: heard };
  let line = Promise.resolve(); // one after another, in the order they were said
  let began = null, looking = false;
  const ask = (when, ends) => ear.whose(when, ends).then((w) => w.is !== 'other', () => true); // no answer: as without it
  return {
    Recognition: Recognition && ear.words(Recognition),
    onWords(text) {
      began ??= now();
      if (looking) return; // the next words ask again
      looking = true;
      const from = began;
      line = line.then(() => ask({ from, to: now() }, false)).then((theirs) => { looking = false; if (theirs) words(text); });
    },
    onHeard(text, conf, over, when) {
      began = null;
      line = line.then(() => ask({ from: when.passed - when.openMs, to: when.grew }, true)).then((theirs) => (theirs ? heard(text, conf, over) : other()));
    },
  };
}
