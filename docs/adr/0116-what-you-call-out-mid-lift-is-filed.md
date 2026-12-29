# 0116 What you call out in the middle of a lift is filed by itself

- Status: proposed (a held draft; the owner asked on Dec 28, 2026, that what he calls out in a workout is captured, filed, and worked on with nothing for him to do)
- Date: 2026-12-29
- Structural: the lifting page sends something out by itself for the first time, and the laptop's own server passes one more thing on
- Extends: 0053 (feedback to a public list), 0067 (a home online), 0038 (the lifting coach). Changes 0104's "never feedback"

## Context
On a ride, feedback already reaches the chat: outbox, home online, a public issue, one comment on a standing pull request. Lifting had none of it: what was said stayed in the
page's log until a tap on Copy. `tools/rehearse/remarks.mjs` followed 13 made-up remarks: none left the device, and two were gone from it (one said as the page loaded again, one after a few reloads).

## Decision
- **The same way out as a ride's** (`send-note.js`, `home/notes.js`, `ride-note.yml`), untouched. No new server, key or account.
- **The log first, then the way out** (`src/strength/send-remarks.js`). A remark is written down as it is said, and handed on 13 s after "Got it", because going on within 12 s adds
  to it. It carries an id made from itself, so a lost answer or a closed page files it once. No signal: it waits and goes when there is some.
- **One issue for what is said within five minutes**; the first goes at once, the rest at the end at the latest. Each issue wakes a chat, which costs tokens, and the server takes 20 a day.
- **Off until switched on**, in Lifting's settings, by a device that is signed in: the list is public. Nothing said before the switch goes.
- **Only words about the app leave** (`src/strength/stays.js`): a fixed list of them, and every other word becomes "…". Nothing goes when the line is about health or their own body, or when
  most of it would be blanked. The first version listed what may not go; an outside reader got 67 of 81 private lines past it in one sitting. A list of what is private has no end, one of what is said
  about an app has. The line is the lift's name, those words and the app's version: no set, weight or time. All the words stay in the report on the device.
- **What may be out of a song waits for a yes.** A note the log marks `unsure` (music was on, or it opened in words a song can have) and one that runs on from the word ("feedback on the line"), goes nowhere by itself, however long it waits. The finish page and the
  start page show what anyone would read of it, with "Send it" and "Keep it here". With music on that is every note, so then there is a tap a note; a private list would not need it.
- **He hears "Got it" and no more.** The finish page says how many are on the list, how many wait and how many stay.
- **The line begins with "note" or "feedback"**, or answers "What went wrong?". Any other that sounds like the app is kept as feedback on the device and not sent: other people are in the room.

## Options weighed
- **A private list**: the same issues in a private repository. No account, time or word is public, and the words can arrive whole, without the blanks. It needs that repository, a key that may write there,
  one changed line on the server, and the wake-up moved along. The simplest way to keep the owner's account out of it; his to pick.
- The model tells what may go: it can be talked round and costs a call.
- One issue a remark: the most wakes for the least.

## Consequences
- **Some remarks arrive with holes, some not at all**: of the reader's 55 fine ones 9 stayed. What is on the finish page says so, and Copy has every word.
- **A public issue shows who filed it and when**: the account whose key the server holds, which is the repository owner's, and the time to the second, so about when somebody lifted. The words say
  "sent by a rider", but with one person signed in that is the owner. The switch says so. A ride's feedback shows the same.
- The issue can't say who of the people invited to the home sent it. With one person that is the owner. Before a second is invited, the server has to mark whose it is, or theirs would start work too.
- Nothing starts a build or goes live by itself. The remark reaches the chat; what may ship without asking is the owner's to settle.
- What the microphone never turned into words is lost, and Chrome turns speech into words online: with no signal at all it hears nothing.
- The laptop has to load its program again once for the new way through.
- Not tried: a real phone, a real microphone, the real list from the lifting page. The server's own way to the list is live with its key set, and has filed nothing yet: the one ride sent so far went by GitHub's own page.
