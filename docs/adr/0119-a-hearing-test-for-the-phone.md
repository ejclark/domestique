# 0119 A three-minute hearing test, to find out whether a phone can listen for itself

- Status: accepted, a trial (the owner said yes on Dec 29, 2026, to a separate test page going live: about 60 MB on his press, nothing in his workouts, no sound kept or sent)
- Date: 2026-12-29
- Structural: a page of its own that no menu shows, a speech model that runs in the page, 60 MB of files that join the site while it is built
- Extends: 0038 (the lifting coach)

## Context
The coach takes whatever the microphone hears: a song, another voice. Telling whose voice it was takes the sound, and Chrome on Android gives a page only the words.
Most people have only a phone. So the page would have to listen by itself: one recording gives the words and, later, whose they are, and the lifter's speech no longer goes to Google.
Measured on public recordings (one word at a time, held against the phrases that make sense at that moment, 2 in 100 stray words let in): "go" and "stop" in a rest 92 of 100 in quiet, 78 over a beat
as loud as the voice, 60 beside an exercise bike. Two things no recording tells: how fast a real phone does it, and whether music in a Bluetooth headset goes on when a page opens the microphone,
which Android may take for a call.

## Decision
- **`hear.html`: one button, then it leads,** and it ends on one verdict to take a screenshot of. It opens the phone's own microphone with nothing done to the sound first, then the same one by its earpiece name, and the headset's last, and stops at the first that leaves the music as it was.
- **The reader is NVIDIA's Conformer-CTC Small** (46 MB, CC BY 4.0), run by Microsoft's onnxruntime-web (15 MB). It chooses among a moment's phrases (`src/hear.js`), never among all of English.
- **The files join the site while a deploy is built** (`tools/hear/fetch.mjs`), from the makers' release pages, checksums pinned there and again in the page. Never in the repository. A fetch that fails is a
  warning: the rest of the site goes live and the page says that it stopped.
- **Nothing is kept:** no sound, no result, and the service worker lets the 60 MB pass.
- **It goes the day it is answered:** the page, its files and its walks come out in one change. If the answer is yes, `src/hear.js` stays and gets a decision of its own.

- **It never opens the default microphone if it can be helped, and it lets go afterwards.** On the first real phone all twelve words were right with the song in the headset, and the song turned thin: with a headset on, Chrome's default
  is the headset's microphone, which is call sound, and Chromium tells Android to let go of a microphone only if it was opened as a call (`media/audio/android`). So the page opens the phone's own one as a call and closes it at once.
  Read in Chromium's code, not yet heard on a phone.

## Rejected
- A private page at claude.ai: its frame refuses the microphone.
- The files in the repository: every clone would carry 60 MB for good.
- Reading them from the makers' pages in the phone: a release page at GitHub doesn't let another site's page read it, as far as we know.

## What it costs
Each deploy fetches 95 MB, about 10 seconds, and uploads 60 MB more, until the page goes.
