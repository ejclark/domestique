# Absorb: adaptive plans that say why

Reference: the adaptive plan class (TrainerRoad AI and Adaptive Training,
JOIN, Humango, Wahoo SYSTM's plans), chosen because "plans that bend to real
life" and "explain the why" are themes 1 and 2 of the Dec 19 rider research
(`docs/research-backlog.md`, "What riders ask for"). Phase: **explore**.
Dec 19, 2026. Short pass: design only; to be scored in `docs/ideas.md` (R1).

## 1. Outcome
Jobs:
- **J1** When I open the app on a day I have time to ride, I want one ride
  picked for me, so I don't have to plan.
- **J2** When my week went off script (missed days, a hard free ride, bad
  sleep), I want today's pick to take that into account, so I'm not handed a
  ride that ignores how I am.
- **J3** When the pick changes, I want to hear why in one sentence, so I can
  trust it or overrule it.

Acceptance criteria (a blind rider can check each):
- A1 Before a ride the rider can name today's ride and the one reason for it.
- A2 After a missed week, a hard ride yesterday or a low HRV morning, the pick
  differs and the rider can say which fact changed it.
- A3 The rider can pick something else in one tap, and nothing is "failed".
- A4 A rider with no history hears what the pick is based on (the plan as
  written) and what will change it.

*Shows* a calendar of workouts that rewrites itself; *achieves* a ride today
that fits today, with a reason the rider believes. Riders complain hardest
when the first exists without the second.

## 2. Working theory of the black box
| Part | How it seems to work | Known or guessed |
|---|---|---|
| Inputs | Your rides, goals, current fitness, whether you follow a plan | Known [A1] |
| Decision | Simulate every candidate workout, pick the best fit for goals and fitness | Known in outline; model **proprietary** [A1] |
| Re-plan | After each saved ride, the next 4 weeks are re-simulated from where you are (missed days, extra group rides, fatigue) | Known [A1] |
| Struggle signal | Post-ride survey and pauses in work intervals | Known [A2] |
| Explanation | Mostly none: riders ask for the reason behind each adaptation; staff agreed it could help and compared plans to a weather forecast | Known gap [A3][R1][R2] |
| Constraints | Riders report the AI not learning a fixed weekly pattern (e.g. a 3-day block) and overwriting manual edits | Reported, not confirmed by vendor [R2][R4] |
| Bad-day handling | A tester asked for rest after feeling awful and still got a hard session (a different AI app) | Reported [R3] |

Per source: [A1] gave inputs and the re-plan trigger, not the model or any
explanation UI. [A3] gave the riders' ask and a staff reply, not a shipped fix.
The forum threads gave the failure modes, not the mechanism.

## 3. Map to Domestique
- **Have:** `readiness.js` (HRV against your own 60-day normal, AIS method)
  already shows on the start screen; `comeback.js` offers new zones after a
  break with a plain reason and Undo; `difficulty.js` carries a level per
  workout with `reasonText`; `relative-load.js` sizes a ride against 42 days;
  `history.js` and `icu-history.js` hold your rides; `trained.js` names what a
  ride trained. Every input for J1-J3 exists; there is no single "today" pick.
- **Can't support honestly:** a multi-week calendar (no plan store, one rider,
  free-form riding by habit), an optimizer over hundreds of workouts (we have
  five plus Steady and free rides).
- **Different for our riders:** Eric free-rides most days and lifts; the pick
  must accept "free ride" and "lift today" as answers, and be spoken.
- **Smallest slice:** a rule table over facts we already read, one pick and
  one reason on the start screen and in the opening voice line.
- Owners: start screen W3 (#3, `start-steps.js`); opening line W4 (#4,
  `bookends.js`, `director.js`); rule module new, unowned (assign W3).

## 4. Domestique-native design: "Today's ride, and why"
- **Transparent rule table, shown on tap**, first matching row wins:
  1. HRV below your normal band (readiness) -> easy spin or rest: "HRV is
     below your normal this week."
  2. Yesterday's load 1.5x or more your usual day -> easy or Steady:
     "Yesterday was a big day."
  3. No ride in 7+ days -> Steady 30 min, zones checked by `comeback.js`:
     "First ride in 9 days: ease back in."
  4. Otherwise -> the workout O-1 marks as next step, or the zone you've
     ridden least recently.
  Thresholds come from sources already in `sources.js` (AIS, Kiviniemi,
  Friel) or are labelled "our own".
- **One sentence, said and shown the same.** The reason names the fact,
  never a score. Lime marks the pick (on target), cyan stays the plan.
- **Overrule is a feature:** every other ride stays one tap away; picking one
  is logged, never scolded (feeds O-2).
- **Never imitated:** their simulation, survey wording, labels, plan names or
  colors. Where the reference is a black box, ours is a visible table.
- **Displaces:** the start screen's readiness line becomes the reason for the
  pick, so one line replaces one line. Raises brand R6 Proof and R1 Promise
  ("sets your pace").

## 5. Tests that prove the outcome
| id | Persona | Screen state | Question (a rider job) | Answer key (must) |
|---|---|---|---|---|
| today-01 | owner | Start; HRV low vs 60-day normal | "What should I ride today, and why?" | easy or rest; HRV below normal |
| today-02 | owner | Start; yesterday 1.6x usual load | "Is today a hard day?" | no / easy; yesterday was big |
| today-03 | fader | Start; last ride 9 days ago | "Where do I start after a break?" | Steady 30 min; 9 days |
| today-04 | new | Start; no history | "What should I do first?" | plan as written; it will adjust from your rides |

Unit tests on both sides of each edge: HRV just inside and just outside the
band; load 1.49x vs 1.5x; 6 vs 7 days off; rule order when two rows match.
Pass: blind riders 90%+, ease 6+, no severity 3-4.

## What this run taught
The reference's weakest point (no reason) is the cheapest part for us to beat,
because our inputs are already sourced. Absorb the *complaint* as hard as the
feature: the failure modes riders name become answer keys.

## Sources
- A1. TrainerRoad blog, How TrainerRoad AI chooses your workouts (stored copy, Nov 2026). https://www.trainerroad.com/blog/?p=77078 (inputs, simulate-and-pick, 4-week re-plan; no explanation UI described)
- A2. TrainerRoad support, Adaptive Training overview. https://support.trainerroad.com/hc/en-us/articles/4404060687387-Adaptive-Training-Overview (survey, pauses; see also trainerroad-progression-levels.md)
- A3. TrainerRoad forum, request to add the why behind adaptations (Jun 2025, 22 posts on page one; staff reply). https://www.trainerroad.com/forum/t/please-add-the-why-behind-proposed-adaptations/103597
- R1. TrainerRoad forum, a long-time user on rewrites without reasons (2026). https://www.trainerroad.com/forum/t/the-problem-with-new-ai-version-for-me/111157
- R2. TrainerRoad forum, "TR AI: I dunno" (fixed weekly block not learned). https://www.trainerroad.com/forum/t/tr-ai-i-dunno/104384
- R3. Triathlete, eight AI training apps tested (Sep 2025). https://www.triathlete.com/gear/tech-wearables/ai-triathlon-training-apps?scope=anon
- R4. TrainerRoad on the App Store (UK), review on edits overwritten. https://apps.apple.com/gb/app/trainerroad/id934224107
