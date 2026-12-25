/**
 * What a rider says on the feedback list after a ride: "drop two", "send it all", "put it back", or a new comment. A
 * command has to be the whole line, because "send it sooner after a ride" is a comment about the app. Pure.
 */
import { normal } from './talk.js';

const NTH = [['one', 'first', 'won'], ['two', 'second', 'to', 'too'], ['three', 'third'], ['four', 'fourth', 'for'], ['five', 'fifth'], ['six', 'sixth'], ['seven', 'seventh'], ['eight', 'eighth', 'ate'], ['nine', 'ninth'], ['ten', 'tenth']];
const numberOf = (w) => (/^\d+(st|nd|rd|th)?$/.test(w) ? parseInt(w, 10) : NTH.findIndex((ws) => ws.includes(w)) + 1);
const ONE = `(?:\\d{1,2}(?:st|nd|rd|th)?|${NTH.flat().join('|')})`;
const LEAD = '(?:(?:ok|okay|yes|yeah|now|please|just|and|then|actually|no) )*';
const DROP = `^${LEAD}(?:drop|remove|delete|scrap|trim|lose|skip|scratch|get rid of|take out)`;
const DROP_SOME = new RegExp(`${DROP} (?:(?:the|number|numbers|comment|comments) )*(${ONE}(?: (?:and )?(?:number )?${ONE})*)(?: ones?| comments?)?(?: please)?$`);
const DROP_LAST = new RegExp(`${DROP} (?:it|that|this|(?:the |that )?last(?: one| comment)?|that one)(?: please)?$`);
const SEND = new RegExp(`^${LEAD}(?:send|ship|submit|file|post)(?: (?:it|them|that|this|everything|all|all of it|all of them|it all|them all|the rest|the lot))?(?: off| together| now| please)*$`);
const UNDO = /^(undo|undo that|(no )?(put|bring) (it|that|that one) back|keep (it|that)( one)?)$/;
const STOP = /^((ok|okay) )?(thats (it|all|everything)|(im |all )?done|stop|stop listening|nothing else)$/;

/**
 * @param {string} text what the phone heard @param {number} n how many comments are on the list
 * @returns {{act: 'drop', at: number[]}|{act: 'send'|'undo'|'stop'}|{act: 'add', text: string}|{act: 'none', at?: number}} at: places in the
 *   list from 0; none: nothing to do, with `at` the number that isn't on the list
 */
export function spoken(text, n) {
  const t = normal(text).replace(/\b(\w+(?:st|nd|rd|th)) ones?\b/g, '$1'); // "the second one" is 2, not 2 and 1
  if (SEND.test(t)) return { act: 'send' };
  if (UNDO.test(t)) return { act: 'undo' };
  if (STOP.test(t)) return { act: 'stop' };
  if (DROP_LAST.test(t)) return n ? { act: 'drop', at: [n - 1] } : { act: 'none' };
  const some = DROP_SOME.exec(t);
  if (some) {
    const at = [...new Set(some[1].split(' ').map(numberOf).filter(Boolean))];
    const off = at.find((k) => k > n);
    return off ? { act: 'none', at: off } : { act: 'drop', at: at.map((k) => k - 1) };
  }
  const words = String(text ?? '').trim().replace(/^(feedback|add)\b[\s,:]*/i, '');
  return words.split(/\s+/).length > 1 ? { act: 'add', text: words } : { act: 'none' };
}
