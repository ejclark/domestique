/**
 * What the home online handed over (home/remarks.ts) wakes the project's chat, and what the chat then finds to be about the app goes on the public list, as GitHub's
 * own bot (ADR 0122). Run by .github/workflows/called-out.yml. It writes from the two lists in home/remarks.ts and copies nothing: a text that isn't exactly ours writes nothing.
 *   BELL='[{"ref":"abcd2345","app":"lift","what":"rest hard","build":"1a2b3c4"}]' node tools/home/called-out.mts --dry     prints how it would wake the chat
 *   FILE='<the same>' node tools/home/called-out.mts --dry                                                                  prints the issue it would write
 */
import { APPS, FAULTS, PARTS, UNREAD, isRemark } from '../../home/remarks.ts';
import type { Remark } from '../../home/remarks.ts';

/** An issue, as far as this needs one, and GitHub's own answers to what is asked here. */
type Issue = { number: number, title: string, body?: string|null, pull_request?: object };
type Write = { title?: string, body?: string, labels?: string[] };
export type GitHub = (method: string, path: string, body?: Write) => Promise<unknown>;

/** The standing draft whose comments reach the chat: never merged, never closed. */
const INBOX = 52;
const BOT = 'github-actions[bot]';

/** One name of a list, by its key: '' for a key that isn't on it, and isRemark lets none of those by. */
const named = (list: Record<string, string|string[]>, k = '') => (Object.hasOwn(list, k) ? [list[k]].flat()[0] : '');
export function titleOf({ app, what }: {app: string, what: string}) {
  const [part, fault] = what.split(' ');
  return `${named(APPS, app)}: ${part === UNREAD ? 'something was said that couldn’t be sorted' : `${named(PARTS, part)} ${named(FAULTS, fault)}`}`;
}
const row = (r: Remark) => `- \`${r.ref}\`${r.build ? `, version ${r.build}` : ''}`;
/** @param rows one for every time it was called out */
export const bodyOf = (rows: string[]) => [`Called out ${rows.length === 1 ? 'once' : `${rows.length} times`} in a workout or on a ride:`, '', ...rows, '',
  'The app writes this by itself, from a fixed list of its own words. What was said is not here and never goes public: whoever fixes it looks it up by the letters above, in the app’s own database (docs/adr/0122).'].join('\n');

/** What the bell says, or [] when any of it isn't ours. */
export function heard(text: string): Remark[] {
  try {
    const all = JSON.parse(text);
    return Array.isArray(all) && all.length <= 8 && all.every(isRemark) ? all : [];
  } catch { return []; }
}

/**
 * One problem is one open issue: called out again, it counts up. A closed one that comes back is a new one.
 * @returns the issues written on
 */
export async function file(all: Remark[], github: GitHub): Promise<number[]> {
  const open = (await github('GET', `/issues?state=open&creator=${encodeURIComponent(BOT)}&per_page=100`) as Issue[]).filter((i) => !i.pull_request);
  const on = new Set<number>();
  for (const r of all) {
    const title = titleOf(r), is = open.find((i) => i.title === title);
    if (!is) {
      const made = await github('POST', '/issues', { title, body: bodyOf([row(r)]), labels: ['flow: queued'] }) as Issue;
      await github('PUT', `/issues/${made.number}/lock`); // whoever fixes it reads this page: nobody else may write there
      open.push(made);
      on.add(made.number);
      continue;
    }
    const rows = (is.body ?? '').split('\n').filter((l) => l.startsWith('- `'));
    if (rows.some((l) => l.includes(r.ref))) continue; // the bell rang twice for it
    is.body = bodyOf([...rows, row(r)]);
    await github('PATCH', `/issues/${is.number}`, { body: is.body });
    on.add(is.number);
  }
  return [...on];
}

/**
 * The chat is told that something was called out, by its letters alone: it reads the words in the database and decides. A song or a film taken for a remark ends there,
 * and never stands on a public list.
 */
export async function wake(all: Remark[], github: GitHub): Promise<void> {
  if (!all.length) return;
  await github('DELETE', `/issues/${INBOX}/lock`); // locked, so that no stranger can wake the chat there
  try {
    await github('POST', `/issues/${INBOX}/comments`, { body: `Called out just now, nobody has looked at it yet: ${all.map((r) => `\`${r.ref}\``).join(' ')}. What to do: docs/adr/0122, "The last look".` });
  } finally {
    await github('PUT', `/issues/${INBOX}/lock`); // and once more at the end of the workflow, whatever happened
  }
}

if (import.meta.main ?? process.argv[1]?.endsWith('tools/home/called-out.mts')) {
  const dry = process.argv.includes('--dry');
  let n = 9000;
  const pretend: GitHub = async (method, path, body) => {
    if (method === 'GET') return [];
    console.log(`${method} ${path}${body ? `\n${body.title ? `# ${body.title}\n` : ''}${body.body}\n` : ''}`);
    return { number: ++n, ...body };
  };
  const real: GitHub = async (method, path, body) => {
    const res = await fetch(`https://api.github.com/repos/ejclark/domestique${path}`, { method, body: body && JSON.stringify(body), headers: { authorization: `Bearer ${process.env.GH_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' } });
    if (!res.ok) throw new Error(`${method} ${path}: GitHub said ${res.status}`);
    return res.status === 204 ? null : res.json();
  };
  const filing = Boolean(process.env.FILE), all = heard((filing ? process.env.FILE : process.env.BELL) ?? ''), github = dry ? pretend : real;
  if (!all.length) console.log('nothing of ours in it');
  else if (filing) console.log(`${dry ? 'would write' : 'wrote'} on ${(await file(all, github)).join(', ') || 'nothing new'}`);
  else await wake(all, github);
}
