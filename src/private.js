/**
 * What never goes to Claude unless "coach" came right before it (ADR 0100): a long run of digits, a card, an account, a code, a password, an address.
 * A hard rule and no score: a call in the same room can say any of them right after a line that sounded meant for the coach.
 * Weights, reps, seconds and a list of sets are ordinary: "35 for 10, 10 and 8" is no card number.
 */
/** The phone, where every line is the lifter's: said instead of an answer. In a room nobody may have asked, and it says nothing. */
export const PRIVATE_LINE = "I won't send that one. Ask me again without it.";

const ONES = { oh: 0, zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
const TEENS = { ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const TIMES = { double: 2, triple: 3 };
/** Said between the digits of one number. */
const BETWEEN = new Set(['and', 'then', 'dash', 'hyphen', 'uh', 'um', 'er']);

const WORDS = /\b(cards?|accounts?|codes?|passcodes?|zipcodes?|pass ?words?|address(es)?|(pin|routing|social security|passport|licen[cs]e) (number|is)|(my|the|your|her|his) pin|social security|iban)\b/;
/** An address by its shape: "42 Elm Street", "sam at example dot com". Never "10 minutes on the road". */
const PLACE = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|\w+ty) ((?!(the|a|an|my|this|that|on|of|then|leg|more|reps?|sets?|seconds?|minutes?|pounds)\b)\w+ ){1,3}(street|road|avenue|lane|boulevard|drive|court)\b/;
const MAIL = /\S@\S|\b(at|dot) \w+ dot (com|net|org|edu|gov|io|co|uk|de)\b|\bat \w+(mail|look|cloud)\b/;

/** The runs of numbers in a line, as they would be written: "four four one twenty five" is ['4', '4', '1', '25']. @param {string} text @returns {string[][]} */
export function runs(text) {
  const out = [[]];
  let open = null; // a number still being said: "twenty" may go on as "twenty five", "one" as "one hundred"
  let times = 1;
  const close = () => { if (open !== null) out.at(-1).push(String(open.n)); open = null; };
  const words = text.toLowerCase().replace(/(\d)\.(\d)/g, '$1p$2').replace(/(\d),(\d{3})\b/g, '$1$2').replace(/[^a-z0-9]+/g, ' ').trim().split(' ');
  for (const w of words) {
    const one = ONES[w];
    if (/^\d+(p\d+)?$/.test(w)) { close(); for (let i = 0; i < times; i += 1) out.at(-1).push(w.split('p')[0]); times = 1; }
    else if (one !== undefined) {
      if (open?.room > 9 && one) open = { n: open.n + one, room: 0 };
      else { close(); for (let i = 1; i < times; i += 1) out.at(-1).push(String(one)); open = { n: one, room: 0, one: true }; }
      times = 1;
    } else if (TEENS[w] || TENS[w]) {
      const n = TEENS[w] ?? TENS[w];
      if (open?.room > 99) open = { n: open.n + n, room: TENS[w] ? 10 : 0 };
      else { close(); open = { n, room: TENS[w] ? 10 : 0 }; }
    } else if (w === 'hundred' && open?.one) open = { n: open.n * 100, room: 100 };
    else if (TIMES[w]) { close(); times = TIMES[w]; }
    else if (!BETWEEN.has(w)) { close(); times = 1; if (out.at(-1).length) out.push([]); }
  }
  close();
  return out.filter((r) => r.length);
}

/** One long number, or several said one after another that are no list of reps: all but the first (the weight) from 5 to 30, and five at most. */
function long(run) {
  if (run.some((n) => n.length > 3)) return true;
  if (run.length <= 5 && run.slice(1).every((n) => Number(n) >= 5 && Number(n) <= 30)) return false;
  return run.length > 3 || run.join('').length > 6;
}

/** @param {string} text @returns {boolean} */
export function isPrivate(text) {
  const t = text.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9@.]+/g, ' ').replace(/\.(?!\w)/g, ' ').replace(/ +/g, ' ').trim();
  return WORDS.test(t) || PLACE.test(t) || MAIL.test(t) || runs(text).some(long);
}
