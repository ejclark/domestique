# 0054 A few short questions during a trainer ride, asked and graded on the phone

- Status: accepted (Eric, Dec 22, on putting them in the first pilot ride: "weave them in because the sooner we start training, the sooner we can adapt")
- Date: 2026-12-22
- Structural: a test method (what a real ride tells the simulated riders), and what the phone keeps of a ride (`ride-coach:quiz`)
- Extends: ADR 0036 (talk to the coach), 0037 (the strip), 0052 (a closed page loses nothing)

## Context
Simulated riders answer as if rested. Eric: "a true ride is really the best metric", but a ride can also carry questions, asked
when heart rate is high, to "gauge my ability to respond". His rules: congruent with the ride, softball, never leading; wind on
the microphone can look like tiredness; talking in a rest may hold his heart rate up. He expects voice to give out at the top
and taps to take over, and wants that tested, not assumed.

## Decision
- **Trainer only.** The first question of a ride is "trainer or road". Without "trainer" nothing more is asked; "road" also stops
  the coach's other questions. The phone can't tell by itself (no speed sensor indoors or out proves it), and a remembered answer
  would be wrong the first warm day.
- **About five** (`src/quiz.js`): how long is left (graded against the clock) and how hard, one to ten, both fresh and again in a
  hard part; and "what do you feel most right now" in a rest. Fresh answers are the control for the microphone.
- **Rests**: every other one is asked in, 40% of the way through and only with heart rate 8 beats down; the ones between are silent,
  no cheers or chat either, and the order swaps each ride. Heart rate is kept every 5 s through each.
- **Say it or tap it**: answers come up in the strip by themselves once the question has been said. The true time is one of three,
  in no fixed place.
- **It gives way**: in a workout, no question with a step cue due within 18 s; on any ride none near max heart rate, paused or with a choice on screen. One of the
  coach's own lines cutting in means it wasn't asked, and one that plays while he answers is noted beside the answer. A request, a
  symptom or feedback said while a question waits comes first. A hushed coach (`director.hushed`) shows the question to tap and
  says nothing. Silence or "skip" ends that stretch, "no more questions" the ride's.
- **No verdicts and no reply** but a tick, so nothing leads and he can breathe. No call to Claude, now or later in the ride's
  talk, so it is free and his answers stay on the phone.
- **Results** are `question` and `rest` lines in the coach's report (ADR 0036): on the phone, out only by his tap. The finish screen
  gets one or two plain lines. Time to answer counts from the end of the voice to the first word the phone gives back, so it still
  holds the phone's speech delay; compare it with the fresh answers, never by itself.

## Options weighed
- Let Claude word the questions: no two rides alike, and it costs.
- "What's giving out first?": it assumes something is.
- Ask in every rest: nothing to compare with.

## Consequences
- One ride is a hint. Tuning the simulated riders waits for real ones.
- With a class on the phone's speaker, an instructor's number can be taken for an answer; every line heard is in the report.
