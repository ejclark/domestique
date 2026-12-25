# Absorb: talk to a coach about your own data

Reference: the "ask your data" class: Strava Athlete Intelligence (written
summaries of each activity), riders' own LLM bridges to intervals.icu (e.g.
Montis.icu), and the AI chat riders ask TrainerRoad and Zwift for. Theme 3 of
the Dec 19 rider research (`docs/research-backlog.md`). Phase: **explore**.
Dec 19, 2026. Short pass: design only; to be scored in `docs/ideas.md` (R2).

## 1. Outcome
Jobs:
- **J1** When a number on my summary puzzles me, I want to ask about it in
  my own words, so I understand my ride without learning the jargon.
- **J2** Before a ride, I want to ask "what should I do today?" and get an
  answer that knows my week, sleep and lifting, so the coach feels like mine.
- **J3** After a ride, I want a short debrief I can question, so I learn
  something each time (Eric: "absorb knowledge in the process").

Acceptance criteria:
- A1 The rider can ask a question by voice or text and get an answer built
  only from their own data and sourced facts.
- A2 Every number in an answer matches the app's own numbers (no new math by
  the language model).
- A3 Each answer says which ride or day it read and offers the source of any
  claim; when it doesn't know, it says so.
- A4 Nothing leaves the phone without the rider turning it on.

*Shows* a chat box; *achieves* answers you can trust about your own riding.
The research says the trust part is where incumbents fail (theme 6:
shallow, wrong or preachy AI).

## 2. Working theory of the black box
| Part | How it seems to work | Known or guessed |
|---|---|---|
| Strava inputs | The activity plus relevant past ones (e.g. 30 days for Relative Effort), your stated focus; pace, HR and zones, not power or cadence | Known [S1] |
| Strava output | Short summary under the stats, a "say more" deeper read; feedback ratings; can be hidden | Known [S1]; whether you can ask questions not stated |
| Strava model | Generative AI; prompt and model **proprietary** | Known that it exists [S1] |
| Strava failures | Wrong place and terrain, pep talks restating stats | Reported [F1][R5] |
| DIY bridge inputs | OAuth to intervals.icu; code computes weekly, 90-day and wellness metrics; LLM only interprets a structured report | Known [M1] |
| DIY bridge failures | Report too large, wrong numbers from edge cases (one metric read 0.00, a chart duplicated a day), no planned workouts | Reported [M1] |
| What riders want | Whole picture (other sports, HRV, how they feel), pre-ride pick, mid-ride check-in, post-ride debrief; fear confident wrong answers and bad math | Reported [T1] |

Per source: [S1] gave inputs, outputs, opt-out; not accuracy checks or
question-asking. [M1] gave the code-computes, LLM-interprets split; not cost
or privacy. [T1] gave the wish list and the fears, no design.

## 3. Map to Domestique
- **Have:** every number an answer needs is already computed and sourced:
  `summary.js`, `trained.js`, `trust.js`, `relative-load.js`, `load-check.js`,
  `hr-at-power.js`, `readiness.js`, `power-curve.js`, `history.js`, and
  `sources.js` for each fact. Speech input exists in the strength page
  (`src/strength/heard.js`), not on the ride.
- **Can't support honestly yet:** a hosted language model. It needs an API
  key, a small server and money: an owner decision (owner check-in
  rule). Strava's API terms bar feeding its data to AI; intervals.icu data
  that came through Strava can't be read anyway.
- **Different for our riders:** voice first; mid-ride questions must be
  short and answered in one sentence.
- **Smallest slice (no AI service):** a fixed menu of 6-8 questions riders
  actually ask ("Was that ride hard for me?", "Can I trust these numbers?",
  "What did it train?", "Should I ride hard today?", "Am I getting fitter?"),
  each answered by a template over our computed facts, spoken and shown,
  with the source tap. This proves J1/J3 and the trust bar before any model.
- Owners: summary questions W2/W0 (`summary.js`, `story.js`); voice in W4
  (#4); new question module unowned (assign W4).

## 4. Domestique-native design: "Ask your rides"
- **Code computes, words explain:** the answer layer never does arithmetic;
  it picks from facts our modules already return (the split the DIY bridge
  found works). A later model only rephrases and routes; its output is
  checked against the facts before it's spoken (mismatch -> template).
- **Every answer ends with where it came from:** "From today's ride and your
  last 42 days" plus the source tap (raises R6 Proof).
- **"I don't know" is an answer:** no HR strap -> "No heart rate on this
  ride, so I can't say."
- **Tone:** matter-of-fact, no cheering (counter to the r/Strava finding that
  veterans found praise patronizing).
- **Never imitated:** their summary wording, button names, ratings scale or
  brand. Mechanic only: questions in, sourced answers out.
- **Displaces:** nothing mid-ride (questions after the ride or at start);
  adds one "Ask" control to the summary.

## 5. Tests that prove the outcome
| id | Persona | Screen state | Question (a rider job) | Answer key (must) |
|---|---|---|---|---|
| ask-01 | new | Summary; 45 min, mostly Z2 | "Was that a hard ride for me?" | moderate / below usual; names the load comparison |
| ask-02 | owner | Summary; HR strap dropped 4 min | "Can I believe the heart-rate numbers?" | mostly; 4 min gap named |
| ask-03 | owner | Start; HRV low | "Should I go hard today?" | no / easy; HRV below normal |
| ask-04 | fader | Summary; no HR at all | "How hard was my heart working?" | can't say; no heart rate recorded |

Answer-key unit tests: every number in each template answer equals the
module's value; "don't know" fires exactly when its input is missing.
Pass: blind riders 90%+, ease 6+, no severity 3-4, and zero answers whose
numbers differ from the summary's.

## What this run taught
When the reference's risk is the model itself (hallucination), absorb the
safest architecture that riders already proved (code computes, words
explain) and ship the template version first; the model is a later swap
behind the same tests.

## Sources
- S1. Strava support, Athlete Intelligence on Strava. https://support.strava.com/en-us/articles/15401629-athlete-intelligence-on-strava
- M1. intervals.icu forum, an LLM coach bridge for intervals.icu (Montis.icu; 959 posts per research file). https://forum.intervals.icu/t/yet-another-ai-chatgpt-coach/117856
- T1. TrainerRoad forum, AI chatbot for discussing training (Dec 2025). https://www.trainerroad.com/forum/t/ai-chatbot-for-discussing-training-planning-etc/106823
- F1. Forbes, Strava's AI insights criticized (Oct 2024). https://www.forbes.com/sites/cyrusfarivar/2024/10/12/strava-upsets-fans-with-new-ai-feature-that-promises-insights-but-provides-bland-pep-talks/
- R5. arXiv, study of r/Strava reactions to AI insights (DIS '26). https://arxiv.org/html/2604.23830
