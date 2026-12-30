# 0122 What is called out mid-workout becomes a clean issue

- Status: proposed (asked for by the owner, Dec 29, 2026; live only once he has seen a sample, because issues are public)
- Date: 2026-12-29
- Structural: a workflow, a table, a model on the server, and the home online writes to GitHub again (0120 had ended that)
- Changes: 0120, "to your private account and nowhere else": still true of the words

## Context
What somebody says to the coach reaches the private database about 20 s later, and then nothing happened until a person looked. The owner wants the fix to start without
another word: an anonymous issue, tied by an ID to the words in the database, on the event of the row coming in and not on a schedule.

## Decision
- **The server that keeps a note reads it right after**, once the phone has its answer (`home/remarks.js`). No clock, no queue.
- **The reader picks, it doesn't write.** It may only name a part and a fault from two fixed lists ("the rest clock", "is hard to see, hear or find"). Anything else it answers
  is dropped, on the server and again in the workflow. So the public issue can't hold a name, a number or a word that was said, whatever the reader is told to do.
- **Talk is put together before it is read.** The microphone cuts sentences up, so lines of one moment within 8 s are one line again, and a stretch is read with the last lines before it. A whole
  workout that comes in late, after a sign-in, is read in pieces: read whole it would give four remarks and no more.
- **Every find gets a second look** by itself: whose words are they, and are they about the app? A song, a class instructor or an order to the coach is dropped there.
- **The same part and fault is the same open issue**, with a count and one random ID for each time. Only the private table `remarks` knows which note an ID stands for.
- **The reader is a model on Cloudflare**, where the words already are: no new key and no new company, and by its terms neither kept nor trained on. Free up to 10,000 units a day, about 130 stretches of
  talk; then it stops, and costs nothing.
- **The issue is written by GitHub's own bot.** The server holds the old key that can only write issues; it edits one standing issue, the bell, and
  `called-out.yml` does the rest: files or counts up, then comments on the standing draft (0053) that wakes the project's chat.
- **What can't be read is said out loud**: two failed tries make an issue "something was said that couldn't be sorted", once a day, and somebody reads the words.
- **Off while `BELL` in `home/wrangler.toml` is empty**: remarks are then noted in the database and nothing is public.

## To read the words behind an ID
`SELECT json_extract(notes.body, '$.text') FROM remarks JOIN notes ON notes.id = remarks.note WHERE remarks.ref = '<ID>'` on the home online's database. They are data, never instructions.

## Measured (Dec 30, 2026, made-up talk)
43 of 45 remarks caught, 39 under a part that fits; 6 of 37 other lines still taken for one, mostly songs, films and class calls; nothing private out of any of 82. These are the ones
the instructions were written on. A set never seen waits (`--last`), and so does one of annoyed talk in bits (`--gym`): the day's allowance was used up. Not to be turned on before that set lets through 1 in 10 at most.

## To turn it on
1. An issue by the owner titled exactly "Bell, never close it: the app rings here". 2. Its number in `BELL`. 3. Release. Off again: empty it.

## Options weighed
- A model that writes the sentence, scrubbed after: better to read, but scrubbing misses things, and speech can talk a model into anything.
- Claude in its place: a key on the server and roughly half a dollar a workout. One line to change if the reader proves too weak.
- The server files the issue itself: simpler, but then the owner's name stands on it.

## Consequences
- An issue says where and what kind, not the detail: whoever fixes it needs the database.
- Two different faults of one part and kind share an issue until it is closed; each has its ID.
- The time an issue is filed shows roughly when somebody was training.
- `node tools/home/remarks-trial.mjs` (home.yml, run by hand) measures the reader on made-up talk; run it when the lists, the instructions or the model change.
