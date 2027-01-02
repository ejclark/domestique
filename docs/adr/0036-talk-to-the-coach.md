# 0036 Talk to the coach: the page calls Claude with the rider's own key

- Status: accepted
- Date: 2026-12-22
- Structural: a new outside service (api.anthropic.com) and a second key kept on the phone

## Context
Eric wants to talk with the coach mid-ride ("that's essentially the interface with voice") and asked for the GitHub Pages
to Claude connection first. The site is static with no build and no server (ADR 0008), so no back end can hold a key.

## Options
- **The rider's own API key, called from the page** (chosen): no server, works on Pages today. Anthropic's docs advise
  against a key in a web page, because a page's code is public; here the key is never in the code, only in this phone's
  storage. What remains: anyone who can open Chrome on the phone, or any page on the same address, could read it.
- **A small back end holding one key**: safer for more than one rider, but a new server, bill and sign-in.
- **Sign in with Claude**: login only; it doesn't carry plan usage.

## Decision
- `src/talk-claude.ts`: plain fetch (no SDK, ADR 0008) with the `anthropic-dangerous-direct-browser-access` header,
  `claude-sonnet-5-6` (Eric's pick), low effort, no retries. Settings recommends a separate key
  with a spending limit and says plainly where the key and the sound go.
- `src/talk.ts`: questions the ride can answer (power, zone, hold time, heart rate, time left, next) are answered on the
  phone, free and at once. Only the rest go to Claude, with one line of live numbers.
- `src/talk-session.ts`: safety wins. Coach cues cut in on an answer (`Director.answer`, lowest priority, no quiet gap);
  near max heart rate the only answer is to ease off, and a late reply is replaced by it.
- **Open mic** (Eric, Dec 21: "just have the mic hot out of the gate with a ride"; it began as opt in, an hour earlier): with
  a key saved it comes on when a real ride starts. The ride screen says so and has a one-tap off switch the phone
  remembers; no key, no microphone. Practice rides start with it off: that is where the app is shown to other people. `src/talk-listen.ts` restarts the
  recogniser, slower when it keeps failing. `judge()` in `src/talk.ts` drops noise, the coach's own voice and a class on
  the phone; what gets through may still be met with SKIP or NOTED, which are never spoken. A free listening check in
  Settings shows each judgment with no call. 160 calls a ride at most, 120 of them from the open mic.
- **No separate voice detector.** On Android Chrome only one of a page's own microphone stream and speech recognition
  gets sound, and handing recognition an audio track is desktop only, so a detector would deafen it. The recogniser
  returns only words, which does that job. An Android app could run both.
- **No sensors is a real ride**: with no reading, the question goes to Claude with what the rider read out loud.
- The event log and diagnostics never hold the key or what was said: only the kind of question and token counts.
- **The coach speaks first** (Eric, Dec 21: "I have a hard time with conversation starters"): `src/talk-starter.ts` asks one
  easy question 15 s into a ride and another after 3 quiet minutes on an easy stretch, 4 when effort isn't known, slower
  each time nobody answers. Hard efforts (zone 4 up, by sensor or by the numbers read out) get a short line that "yep"
  ends; "not yet" buys 10 minutes. Never near max heart rate, in a pause, before a step change or while over the band.
  Ready-made questions are free and their answers land in the report; after a real answer, Claude words the next one.
- **A report the rider sends** (Eric, Dec 21: "we need an event to kind of pick that up", so it can "drive that learning
  loop"): `src/talk-log.ts` keeps the last 3 listening checks and rides with the words, each judgment, reply, error,
  timing and token count, in this phone's storage only. It leaves by the rider's tap on Copy or the share sheet, the
  screen says it holds their words, and the key is taken out twice over. Never commit one: the repo is public.
- **Each key box turns down the other's key** (Eric pasted his Claude key into the intervals.icu box, Dec 21, so it was kept
  and sent to the wrong company): `src/key-kind.ts`. Nothing is kept or sent, and one already misplaced is dropped unsent.
- With no key saved nothing listens or calls out, but the mic still shows, crossed out, with what is missing: on the
  ride and first in Preflight (Eric, Dec 21: "the option should still be there, even if it's not physically working").
  No test calls the real API.

- **A voice that fails is tried again**: twice, the last time with another English voice on the phone, then a warning chime
  and buzz, so a silent coach is never taken for a quiet one. Diagnostics and the report keep the kind of error. A page
  left open says when a newer version is live; it never reloads by itself.
- **A voice check before the ride** (Eric, Dec 21: "I was talking to what felt like myself"): one tap on the voice line
  in Preflight, then hands off. That line always shows and says when the key is missing: hidden, it hid the reason too. The coach asks aloud, says back what it heard and what Claude answered, or names the link that broke
  (`src/voice-check.ts`). One small call. Built to be one item of a spoken pre-flight later. The listening check stays silent.
- **A ride whose mic is off or deaf says so aloud** (Eric, three rides on Dec 21 with nobody listening): off or a practice ride
  at 6 s, trouble after 10 s, and not one word a minute after the mic opened, because Android gives a page silence while a
  call has the microphone (`src/mic-watch.ts`). Turn mic off lasts for that ride; only Settings keeps it off.
- **The rider comes first** (Eric's first real ride, Dec 21: 18 of 34 lines dropped, and he stopped at six minutes):
  - Talking over the coach never costs the rider a line. Only words that match what the coach is saying, in order, are its
    own voice; every line it speaks, cues too, is known to `EchoGuard`. At the rider's first three words, or "wait", it stops
    (`Talk.words`). A class can stop it too, so after two wrong stops it finishes its lines until spoken to again.
  - On a computer the coach's voice reaches the microphone, and Chrome writes it and the rider down as one line. `src/two-voices.ts`
    gives each word to whoever said it, so the coach stops for the rider's part and answers only that. Judged whole, as it was until
    Dec 22, such a line was "its own voice": it talked on and threw the rider's words away.
  - What the rider goes on to say while Claude thinks is added up, and nothing is answered until they have finished: then it asks
    once more with all of it (three times at most, so a halting question can cost up to four calls).
  - Tapping the mic's icon on stops the coach, holds its cues for the first words and takes the next line as meant for it.
  - Cues wait while the rider talks (`Director.yielding`), a step for its turn, said as things stand by then. Near max heart
    rate nothing waits and nothing stops the coach. Talk with no pause for 20 s is a class, and cues go ahead.
  - **Feedback mode** (`src/talk-notes.js`): "feedback", or Claude hearing some, and the coach writes down every word with the
    ride's numbers, no judging and no call, until 6 s of quiet (2.5 s for a whole thought Claude took for feedback, since Dec 23); then "Got it". Notes sit in the report as `feedback` lines
    and outlast later rides. Since ADR 0053 one small call makes the point a short line, said back, which the rider can send.
  - Lines nobody answered go along with the next question, so the coach knows what was said. That sends Claude more of
    what the microphone hears, a class included: at most six lines from the last two minutes.
- **Answers to tap** (Eric, Dec 21: on a hard effort his voice may not be picked up): while a question of the coach's is on
  screen, one tap swaps it for up to three written answers (`src/talk-canned.ts`), in the coach's strip (ADR 0037). A tapped
  answer goes the way the spoken words would. On the phone only so far; the watch hasn't been looked into.
- **A strap reading too low to believe counts as lost** (one read far below the watch worn with it, and the coach would have said "Pick
  it up"): `src/strap-check.ts`. Power leads until it reads sense; the reading stays in the ride log as `hrDoubted`.

- **An answer comes as soon as it can** (Eric's ask, Dec 22). A real reply takes about a second; the rest of the wait was ours. Cues still wait 1.5 s of quiet, but an answer was asked for, so it
  waits 0.6 s (1.5 when the line stops short: "and", "because"). A line the phone is sure of settles in 0.2 s, not 0.6; while lifting, an order it is sure of at once (Jan 1). A line sent twice
  is no new words. Going on while Claude thinks asks again at once with all of it. Answering sooner may cost two calls more in one stretch of
  talk, and no more (Eric's yes, Dec 22): after the third call it waits for 1.5 s of quiet and asks once. An answer that starts in a pause for
  thought stops at the rider's first word, not the third. Other people talking hold an answer 2 s, not 20, and one cut for nothing is then said to its
  end unless the rider says stop. "Should I…" skips the gap after a class line; it used to be dropped and answered with a later question.
- **Replies are not streamed.** In real reports a longer reply takes hardly longer, so speaking the first sentence early would save
  a fifth of a second at best, for a reply that could no longer be checked whole (SKIP, NOTED, FEEDBACK, near max heart rate). Look again if replies grow.
- **The wait is measured on every ride**: `lag` lines and one `answers:` line in the report hold its parts, never the words.
  `tools/rehearse/lag.mts` sweeps pretend delays for a before and after. The phone's own delay before it finishes a line is the largest
  unknown; if real rides show it is long, start thinking on words that have stopped growing. `micGapMs` is what Chrome takes to open again.

## What a real ride showed (Dec 23)
On a real ride the wait felt like 10 to 30 seconds, and silence read as nobody listening. The report said half within 1.7 s. Both were right. Claude took 0.6 to 2.2 s. Counted from his last word to an answer he could hear, the
middle wait was 8 s, and 10 of 22 were over 10 s. Where it went, measured on that ride unless marked:

| Wait | Best | Worst seen | What we did |
|---|---|---|---|
| An answer cut off as it begins, by words that come in late, and never said again (7 of 24) | 0 | 64 s, until the next answer | said again once he is done, to its end (`talk-reply.ts`) |
| Feedback Claude heard in plain talk: 6 s of quiet, then the summing up | 7.8 s | 17 s | 2.5 s of quiet when the thought is whole |
| Silence on purpose (NOTED, SKIP), looking like a dead microphone | none | no answer | the icon says it was heard |
| The coach's own line still going, by an estimate that runs long | 0 | 4.6 s | its turn ends when the voice does; a tap ends the last answer |
| The phone keeping a line open while music or a class plays | not measured | about 5 s, by reasoning from two lines | words still for 1.2 s are taken as said (`STILL_MS`), except from a class that talks on, where each would cost a call |
| Chrome's signal dropping, or no words for a long stretch | 0.6 s | 88 s, he or the phone: unknown | a `silence` line says what the phone heard |

These add up: a cut answer, then feedback, then a cue in the way is how 30 s happens. Our earlier sweep (`lag.mts`) missed it because its phone is
tidy and it stops the clock at the first sound. `tools/rehearse/rough.mts` is a phone like his and counts only an answer he can
hear; it gates the push (`test/acceptance/heard.test.ts`). The report now holds an `answered` line for each wait, silence and cut-offs included.

**He can see it** (`Talk.signal`, gear.ts): the icon he used is lit. Three dots, an answer is coming; the microphone, it is being
said; a tick, got it and nothing to say. A tap lights the coach's button the same way, until the whole answer has been said; the
room can't cut that one off, and a second tap on the way asks nothing new. The button says what it asks.

**What Claude is sent beyond before:** a fixed sentence when his last answer was cut off before he heard it; a line whose words stopped growing, so one
thought can be two calls; and, on a tap while another line is with Claude, that line again as something heard just before.

**Other shapes, read Dec 23.** None is built; the two voice services need the owner's yes, an account and his voice sent there.

| Shape | What it would change | Cost | Read |
|---|---|---|---|
| Stream the reply, speak its first sentence | the last few tenths: replies are one sentence, and SKIP and FEEDBACK must be read first | none | [Claude docs][c1] |
| Tap to talk | certain start and end, but takes a hand off the bar; a tap on the microphone already clears the way | none | |
| Recognition on the phone itself | no signal needed | none | [not in Chrome for Android 159][c2] |
| A page can't set how much silence ends a line, or see when words were said | why `STILL_MS` is ours | none | [spec][c3], [timestamps, a prototype][c4] |
| OpenAI Realtime 1.5 | hears the sound itself, one trip instead of three | $32 and $64 a million audio tokens in and out, 600 and 1,200 a minute: about $0.70 for 20 minutes with 3 of talk, by our sum | [price][c5], [tokens][c6] |
| Gemini Live 3.1 Flash (preview) | the same; its option to ignore talk not meant for it isn't in this model | $0.005 and $0.018 a minute: from $0.15 for the same ride | [price][c7], [guide][c8] |

Today's shape costs about $0.17 for 20 minutes. If a ride's report still shows long waits in the phone's part, a voice service is the next step, not more timers.

[c1]: https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
[c2]: https://caniuse.com/mdn-api_speechrecognition_processlocally
[c3]: https://webaudio.github.io/web-speech-api
[c4]: https://groups.google.com/a/chromium.org/g/blink-dev/c/r78IyGSnclg
[c5]: https://developers.openai.com/api/docs/models/gpt-realtime-1.5
[c6]: https://developers.openai.com/api/docs/guides/realtime-costs
[c7]: https://ai.google.dev/gemini-api/docs/pricing
[c8]: https://ai.google.dev/gemini-api/docs/live-api/capabilities

### His own coach talked over his answers (Dec 24)
Made-up rides in the real page, with no trouble in them (`tools/chaos/ride`), lost about one answer in nine to the coach's own
lines: a heads-up cut an answer off as it began, or a rest's long first line outlasted the 8 seconds an answer waited, and
nothing was said or shown. Only his own words cutting one off gave it back. Now a cue does too, once, after the cue; behind
the coach's own line an answer waits `OWED_MS` (15 s), not 8; one that still never gets its turn is written to read. It is
worked out again as it comes back, since the cue may have changed the step; "stop", a tap to talk and a heart near its max let
it go. And when Claude can't be reached, a line that calls the coach by name is told so aloud, once until one gets through;
one that only sounds like his ("should I") is written, because a class says that too.

## Consequences
- First check on Eric's Pixel (Dec 21, quiet room, no class or fans): the microphone and the words were good and Chrome
  never dropped out, but 5 of 7 lines would have gone to Claude and he expected to hear a reply. So remarks that aren't about
  the ride or the body stay on the phone, and the check says it is silent. He rides with fans aimed at him: untested.
- Still unproven: whether Chrome used the headset's microphone, beeps on a restart, or hears the class or the fans.
  One app at a time gets the microphone, so a phone call or voice call likely blocks it.
- Another product line that calls Claude should reuse `talk-claude.ts`, not add a second key.
- Later, a report that sends itself needs somewhere to go: a private repo through a second, narrow token on the phone; a
  small relay we run; or an Android app. Each holds words off the phone, so each needs Eric's yes and a new record.
- More than one rider means the back end option; write a new record then.

Dec 22: the key can also be pasted on the preflight row (Eric: "so you don't have to dig through the settings"). Both places use one function
(`tryClaude`): the key is tested first, a refused one is never kept, and the box is no form, so Chrome doesn't offer to keep it with the passwords.
