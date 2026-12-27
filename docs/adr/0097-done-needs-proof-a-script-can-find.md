# 0097 A task is called done only with proof a script can find

- Status: proposed
- Date: 2026-12-25, `loose.mjs` and the end of the conversation added 2026-12-27

## Context
33 tasks read "ready to close" on the strength of their own done notes. Read against the code, the shared files and the live
site, 2 were finished, 7 waited on a ride or phone, and 24 had something open. Closing them would have hidden the open ends.
Three causes a script can see: work merged into another draft and called finished, steps still open, and open ends the note
itself admits without saying who has them. ADR 0071 asks a reader about a push; nothing asked about a whole task.

## Decision
`tools/kit/task-done.mjs --task <file>` answers `clear`, `his` (live, waits on the owner's ride or phone) or `open`, for free:
- Every proof is looked up: a commit or a file on `origin/main`, or a kept file. "Merged" on a pull request is no proof.
- Every step is ticked.
- Each sentence of the note that admits something open needs a row: an open task that isn't about to close too, or why it's dropped.
- **The end of its conversation is read** (`--thread <file>`, its newest messages). Every step left open there, question, offer and "can still"
  needs a row that quotes it. Without the thread there is no pass, and `--audit` doesn't count one. Nothing goes on a list of tasks to close before that.
- "Not on a real phone yet" is never done. It's "live, waiting on him", until the task says how we know he tried it.

`--audit <task list>` names the tasks that read ready with no pass on file, for whoever holds the list to run.

Why the conversation: on Dec 27, 23 tasks were closed on code and files alone. Read again to the end of their threads, 4 of them had work left: a fault
only the last report named, a setting only a checklist held, a draft that never went out. Tried on those four endings, it stopped all four, and
flagged three of four good ones for something small ("not on a real phone"), which costs one row each.

**Then somebody has to look again.** All 24 parked tasks sat untouched for two days. Looked at again on Dec 27, 28 of their 66 open ends had
been closed by later work, and no one knew. So every open end is one row in `loop/loose.jsonl` with what would show it closed, and
`tools/kit/loose.mjs` looks at them all, for free. It is meant for the morning catch-up, which the channel sets up; no routine of its own:
- Proof there: the row closes itself, ours or the owner's. A task with no open end left is named for seven days, and `task-done.mjs` still decides whether it is ready.
- Ours and unmoved for two days: it comes up with its next step, to be finished or dropped with a reason.
- His: three at a time, the oldest first. A ride's or a workout's: named, never closed by code.
- Before new work in an area: `--area <lane>` says what is still open there, and writes nothing.
- A row of ours that nothing could close, or that is true already, is refused. A row that comes back replaces the old one whole.

The number to watch: how many closed without him in seven days, and how many were opened again. Both print with every look.

It lives in Build & test on the app map: it's only for making the app, so riders never meet it.

## What it can't do
- **Stop anyone.** Cloud threads don't run this repo's hooks (tested Dec 23), and marking a task is a tool call in the chat. The
  command refuses only whoever runs it. The audit finds the rest afterwards.
- **Know that the thread it is given is whole and new.** Whoever fetches it reads it too: leftovers are found by their words.
- **See what nobody wrote.** On the 33 it held 27 of the 31 that weren't finished and let 4 through. For 7 of the 27 it only said
  "waits on him" and missed that something was open too. It held 1 of the 2 finished ones for no reason.
- **Tell good proof from bad.** A real commit that does the wrong thing passes. That takes a reader (ADR 0071) or the owner.
- The words were tuned on those same 33, so expect worse on new ones. On 15 pull request texts it hadn't seen, it first missed
  "Not done:" and "Known gap:"; both are in now.
- **Judge a row's proof.** A row closes on what its writer said would show it. A careless `until` closes a real gap.
- **Two machines writing in the same second** may lose a row on the shared folder. Adding reads the ledger back; a lost closing is made again.

## Options weighed
- A reader for every task: found what the script can't, at about 48,000 tokens a task. Keep it for what he will notice.
- Scanning each job's working notes too: found three more real open ends and many old lines that were no longer true.
- A plugin hook that refuses the tool call itself: the only thing that could truly block. Whether one runs in a cloud thread isn't
  tested, and it would load in every session of the account.


## Keep it or remove it
`loose.mjs`, after two weeks: if in its last seven days fewer than half closed without him, or one in five was opened again, the rows are written badly:
mend how they are written, or take it out.
After 20 tasks: how many it held that did have something open, how many it held for nothing, and what came back after a pass.
If it holds more for nothing than for cause, take the word check out and keep the proof lookup.
