/**
 * What the home online handed over (home/remarks.js) goes on the public list, as GitHub's own bot, and wakes the project's chat (ADR 0122). Run by
 * .github/workflows/called-out.yml. It writes from the two lists in home/remarks.js and copies nothing: a bell text that isn't exactly one of ours writes nothing.
 *   BELL='[{"ref":"abcd2345","app":"lift","what":"rest hard","build":"1a2b3c4"}]' node tools/home/called-out.mjs --dry     prints what it would write
 */
import { APPS, FAULTS, PARTS, UNREAD, isRemark } from '../../home/remarks.js';

/** The standing draft whose comments reach the chat: never merged, never closed. */
const INBOX = 52;
const BOT = 'github-actions[bot]';

/** @param {{app: string, what: string}} r */
export function titleOf({ app, what }) {
  const [part, fault] = what.split(' ');
  return `${APPS[app]}: ${part === UNREAD ? 'something was said that couldn’t be sorted' : `${PARTS[part][0]} ${FAULTS[fault][0]}`}`;
}
const row = (r) => `- \`${r.ref}\`${r.build ? `, version ${r.build}` : ''}`;
/** @param {string[]} rows one for every time it was called out */
export const bodyOf = (rows) => [`Called out ${rows.length === 1 ? 'once' : `${rows.length} times`} in a workout or on a ride:`, '', ...rows, '',
  'The app writes this by itself, from a fixed list of its own words. What was said is not here and never goes public: whoever fixes it looks it up by the letters above, in the app’s own database (docs/adr/0122).'].join('\n');

/** What the bell says, or [] when any of it isn't ours. @param {string} text */
export function heard(text) {
  try {
    const all = JSON.parse(text);
    return Array.isArray(all) && all.length <= 8 && all.every(isRemark) ? all : [];
  } catch { return []; }
}

/**
 * One problem is one open issue: called out again, it counts up. A closed one that comes back is a new one.
 * @param {ReturnType<typeof heard>} all @param {(method: string, path: string, body?: object) => Promise<any>} github @returns {Promise<number[]>} the issues written on
 */
export async function file(all, github) {
  const open = (await github('GET', `/issues?state=open&creator=${encodeURIComponent(BOT)}&per_page=100`)).filter((i) => !i.pull_request);
  const on = new Set();
  for (const r of all) {
    const title = titleOf(r), is = open.find((i) => i.title === title);
    if (!is) {
      const made = await github('POST', '/issues', { title, body: bodyOf([row(r)]), labels: ['flow: queued'] });
      await github('PUT', `/issues/${made.number}/lock`); // whoever fixes it reads this page: nobody else may write there
      open.push(made);
      on.add(made.number);
      continue;
    }
    const rows = is.body.split('\n').filter((l) => l.startsWith('- `'));
    if (rows.some((l) => l.includes(r.ref))) continue; // the bell rang twice for it
    is.body = bodyOf([...rows, row(r)]);
    await github('PATCH', `/issues/${is.number}`, { body: is.body });
    on.add(is.number);
  }
  if (on.size) {
    await github('DELETE', `/issues/${INBOX}/lock`); // locked, so that no stranger can wake the chat there
    try {
      await github('POST', `/issues/${INBOX}/comments`, { body: `Called out just now: ${[...on].map((n) => `https://github.com/ejclark/domestique/issues/${n}`).join(' ')}` });
    } finally {
      await github('PUT', `/issues/${INBOX}/lock`); // and once more at the end of the workflow, whatever happened
    }
  }
  return [...on];
}

if (import.meta.main ?? process.argv[1]?.endsWith('tools/home/called-out.mjs')) {
  const dry = process.argv.includes('--dry');
  let n = 9000;
  const pretend = async (method, path, body) => {
    if (method === 'GET') return [];
    console.log(`${method} ${path}${body ? `\n${body.title ? `# ${body.title}\n` : ''}${body.body}\n` : ''}`);
    return { number: ++n, ...body };
  };
  const real = async (method, path, body) => {
    const res = await fetch(`https://api.github.com/repos/ejclark/domestique${path}`, { method, body: body && JSON.stringify(body), headers: { authorization: `Bearer ${process.env.GH_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' } });
    if (!res.ok) throw new Error(`${method} ${path}: GitHub said ${res.status}`);
    return res.status === 204 ? null : res.json();
  };
  const all = heard(process.env.BELL ?? '');
  console.log(all.length ? `${dry ? 'would write' : 'wrote'} on ${(await file(all, dry ? pretend : real)).join(', ') || 'nothing new'}` : 'nothing of ours in it');
}
