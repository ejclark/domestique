# Domestique research backlog (ranked)

Version 1, Dec 19, 2026. Written by the research lane so the builder can
spend its rounds building. Docs only: no app code here. What each app does,
with sources, is in [feature-map.md](feature-map.md).

**How it's ranked.** Value against Eric's priorities, in his words where we
have them:
1. The after-ride story: "was that a productive, hard ride, and is it accurate?"
2. Zones central: threshold HR 173, his usual 90 min at 173-175 bpm, free-form HIIT riding.
3. Power curve, personal records, natural gamification (ghost rider).
4. Learning in the saddle, with sourced facts.
5. Signals for the next segment and where to be.

Cost is rough: **S** one round, **M** two or three, **L** more, or needs
something outside the app. Every item ships Lab-first unless it only adds
words to the after-ride summary, and every claim it makes names a source in
`sources.js`.

## Build now: table stakes
Things nearly every leading ride app or head unit has that Domestique lacks
(Eric, Dec 19: obvious features should be found and built, not just listed).
These go ahead of the ranked ideas. Ordered by fit with Eric's riding.

| # | Feature | Who has it | Domestique today | Cost | Build notes |
|---|---|---|---|---|---|
| T1 | **Lap button** | Every Garmin and Wahoo head unit; Peloton and Zwift split rides into segments | None | S | Big target, or a double tap anywhere on the ride screen; voice says "lap 3". Each lap gets a row in the Data story like a workout step. Free-form HIIT is where Eric needs it; item 3 (auto-found efforts) can later fill laps he didn't mark |
| T2 | **HR load when power is missing** | TrainingPeaks hrTSS [6], Strava Relative Effort [7], Garmin, WHOOP [8] | Load is power-only, so a ride with a dead pedal battery has no load | S | Same code as top item 2. Anchored on threshold HR |
| T3 | **Ride history** | Every app | Only the last ride's summary and saved bests | M | A list of past rides (date, length, load, effort word), each reopening its summary. IndexedDB. Unlocks fitness, ghosts of past rides and zone levels |
| T4 | **Export the ride as a FIT file** (Garmin Connect, Strava) | Every head unit and trainer app | JSON download only | M | FIT activity with records (time, HR, power, cadence, speed) and laps from T1. Garmin's FIT SDK documents the format; `fit.js` already reads it |
| T5 | **Zero the pedals before the ride** | Head units prompt for it; DC Rainmaker says do it every ride [9] | None | S-M | Cycling Power Control Point, Start Offset Compensation (verify op code 0x0C and the feature bit). Keep the offsets to spot a jump |
| T6 | **Rider weight and W/kg** | Zwift, TrainerRoad, Wahoo SYSTM, Garmin | No weight setting | S | One setting; W/kg beside FTP and in the power curve. Needed by item 12 (segments) and 13 (power profile) |
| T7 | **Pause** | Every app | Auto-holds when power stops; no pause control | S | A pause that stops the clock and the log, with a resume. Hold-to-confirm like Stop |

Evidence note: T1, T3, T4, T6 and T7 are standard across the apps in the
feature map; their help pages weren't re-read for this list.

## Top 5 ideas (after the table stakes)

### 1. "Can you trust these numbers?" after the ride  (value: very high, cost: S)
Answers the third half of Eric's question, which nothing in the app does yet.
One short block in the summary, three lines at most, worst first:
- **Sensor gaps:** seconds with no HR or no power, from the log's drop events and 1 Hz gaps. Over ~2% of moving time: say which sensor and when.
- **Spikes thrown out:** samples over `MAX_SANE_W`, and second-to-second jumps of ~50 W or more at steady cadence. DC Rainmaker treats ~50 W jumps between readings as a fault sign, not normal noise [9].
- **Anchors:** FTP and threshold HR, and how old they are. Flag when the ride itself argues with them: an hour at or above threshold HR means threshold is probably set low, because threshold is "similar to the maximum effort they can maintain for an hour" [23]. Eric's own 90 minutes at 173-175 bpm with threshold set at 173 is exactly this case, so the first real ride will likely trip it.
- **Estimated, not measured:** speed from power, breathing rate, W' reserve. Already labelled "est." in places; collect them here.
- **Cross-check:** power load vs HR load (item 2). When they disagree by a lot on a steady ride, one sensor or one anchor is off.

Pre-ride half (M, can follow): offer **Zero the pedals** in preflight when the power meter supports it. The Cycling Power Control Point characteristic (0x2A66) has a Start Offset Compensation procedure. The Bluetooth Cycling Power Profile makes it mandatory for any sensor that sets the Offset Compensation Supported feature bit; the app enables indications on the Control Point, writes the op code, and waits for the response code [26]. Some meters also set an Offset Compensation Indicator flag in each measurement when they want a re-zero [26]. The op code value (0x0C) comes from the service spec, not read today: confirm before building. DC Rainmaker: zero before every ride, and a big day-to-day jump with nothing else changed means trouble [9]. Store each offset so a jump can be shown.

Pitfalls: don't cry wolf. A verdict that's always "fine" is a check that can't fail; one that always complains gets ignored. Test it on the demo ride with injected gaps and spikes.

### 2. "What this ride trained" plus heart-rate load  (value: very high, cost: S)
Answers "was it productive?" in one line, the way Garmin's Training Effect primary benefit does [5], but on published zones instead of Garmin's closed model.
- **Primary benefit line:** pick the highest Coggan level with meaningful time, using each level's typical dose [1]: e.g. 20+ min in L4 reads "Threshold: the 10 to 30 minute blocks that raise FTP", 10+ min in L5 reads "VO2 max", mostly L2 reads "Aerobic base". Word it as what was trained, not as a promise of gains.
- **HR load (hrTSS-style)** next to power TSS, anchored on threshold HR. TrainingPeaks doesn't publish its hrTSS formula; it scales time in threshold-HR zones so an hour at threshold HR is 100 [6]. A per-second sum of (HR / threshold HR)^2 is a fair, stated approximation; label it an estimate. TrainingPeaks warns it understates hard intervals because HR lags [6], so show it as the main load only when power is missing, and as the cross-check for item 1 otherwise.
- Strava does the same pairing: power load where there's power, HR-based Relative Effort where there isn't, and it learns the link between them after 10 rides with both [7].

Pitfalls: Garmin's 0-5 scale is theirs; don't imitate it (summary.js already says so). For a 90-minute ride at 173-175 bpm, the HR load lands near 150; TrainingPeaks reads 150+ as a ride that needs a day or two to recover, which is a useful sanity check for Eric.

### 3. Efforts found on a free ride  (value: high, cost: M)
Eric rides free-form HIIT. Today a free ride gets drift and a steady-ride compare, while a structured workout gets the full interval story. Detect the efforts and give a free ride the same story rows.
- **After the ride (first):** smooth power, find stretches above a threshold (e.g. L4 and up, 20 s or longer), merge efforts split by a short dip, keep stops separate. Athletica's Interval IQ works the same way: smooth, change-point segments, merge similar ones, split short spikes out, stops kept apart [10]. Each effort gets length, average power, zone, average and peak HR, and HR recovery in the minute after.
- **The story:** "6 efforts, 3 to 4 min, Z5. Effort 6 was 8% under effort 1" (fade), and how quickly HR came down between them.
- **Live (second, Lab):** number each effort as it starts ("effort 4"), and put the ghost of effort 1 behind it. This reuses the Lab ghost of your last interval for free rides.

Add-on (S): a star for each interval on target and "7 of 8 on target" in the summary, as Zwift's workout mode does per segment (builder's sweep, DC Rainmaker). Works for workout steps too.

Pitfalls: thresholds that split one effort into three; keep the merge rule tunable and test it on the demo ride. HR recovery after one effort is noisy (typical error ~25%); use it within a ride, not as a fitness marker [24].

### 4. Ride history, then fitness and form  (value: high, cost: M to L)
"Productive" means more once it's measured against Eric's own recent riding, which is how Friel sizes a workout (coaching-research.md). Also unlocks items 5, 6 and 9.
- **Ride history** on the phone (IndexedDB): one summary row per ride (date, length, TSS, HR load, zone seconds, bests, anchors at the time) and the 1 Hz log for recent rides. Roadmap stage 2, item 8.
- **Seed it from Garmin:** `fit.js` already reads Garmin's Export Original .zip for FTP; the same import can fill months of history on day one.
- **Fitness, fatigue, form:** the Banister impulse-response model that Coggan applied to cycling, as Strava [7] and intervals.icu [11] show it. Fitness is a slow average of daily load, fatigue a fast one, form the difference. TrainingPeaks' fitness (CTL) is an exponentially weighted average of daily load over 42 days [25]; fatigue is 7 days in TrainingPeaks' Performance Management Chart per the builder's sweep (https://www.trainingpeaks.com/learn/articles/what-is-the-performance-management-chart/), and intervals.icu makes both configurable [11].
- **The one line that pays off:** "Today's load was about 1.5 times your usual day" in the summary.

Pitfalls: phone storage can be cleared; offer an export of the history. Don't show a fitness number until there are a few weeks of data.

### 5. Race yourself: best and last time  (value: high, cost: M)
Natural gamification Eric asked for. Zwift's HoloReplay replays your 90-day best or your most recent effort on the same route, visible only to you [14].
- **Same workout, last time:** when a workout runs again, its last run's power trace sits behind yours in the trace and story, labelled "last time". Lab already draws a ghost of the last interval; this is the same drawing with history behind it.
- **Power curve against 90 days, not just all-time:** a record now and then for a rider coming back from a break; all-time bests alone stop firing. intervals.icu compares seasons [3].
- **Record callouts** (already Lab, `records.js`) graduate when real rides show they fire at the right moments.

Pitfalls: a ghost line can read as a second rider (wargame already noted: faint dashed line, labelled). Gamification lifts activity modestly and fades when it stops, per a meta-analysis of 16 trials [17], so tie rewards to real effort, not to opening the app.

## The rest, ranked

| # | Item | Value | Cost | Evidence and note |
|---|---|---|---|---|
| 6a | **Live load against your typical ride**: on a free ride, load so far beside "your usual 90-min ride: 140" | High | S (needs T3) | Peloton shows Typical Strive for similar classes and grows it live; WHOOP tracks strain toward a target (builder's sweep, feature-map-draft.md). Gives a free ride a goal without a workout |
| 6 | **Zone levels, 1 to 10 per zone**, climbing when you finish work above your level, easing after a struggle or time off | High | M (needs 4) | TrainerRoad Progression Levels [12]. Turns zones into the game: "Threshold level 4.2". Needs workout levels first |
| 7 | **Learning library**: grow `facts.js` past zone facts (pacing, cadence, HR lag, drift, why rests matter), each sourced; list what was said in the summary | Medium-high | S per batch | TrainerRoad timed workout text with an alert sound [21]; users ask to reread tips after the ride [21] |
| 8 | **Fit W' (and CP) from your rides** so the reserve chip stops assuming 20 kJ | Medium (accuracy) | M (needs 4) | intervals.icu fits Morton 3P and Monod-Scherrer [3]; W' ranged 25-39 kJ across riders (coaching-research.md) |
| 9 | **HR at your usual power, ride to ride**: e.g. bpm at 200 W on steady stretches | Medium | S (needs 4) | Submaximal exercise HR has the best signal-to-noise of HR measures: typical error ~3%, smallest worthwhile change ~1% lower [24]. Better than HR recovery for tracking fitness |
| 10 | **Export the ride as a FIT file** for Garmin Connect and Strava | Medium | M | Puts Domestique rides into Garmin's training status and Strava; JSON only today |
| 11 | **Pacing for a ride of known length** | Medium | M | Already on roadmap.md under zones |
| 12 | **Strava segment PRs as training targets** (Eric's idea, Dec 19, low priority) | Low (per Eric) | L via Strava; S-M without | See below |
| 13 | **Four-number power profile** (5 s, 1 min, 5 min, 20 min) and rider type | Low-medium | S | Wahoo 4DP [13]; the power curve already holds these windows |
| 14 | **Milestones and streaks** | Low | S | Peloton milestone and streak badges [16]; attendance rewards fade [17] |
| 14a | **Drink reminder on long rides** | Low-medium | S | Garmin Edge eat and drink alerts by time or conditions (builder's sweep). Fits 90-min threshold rides; source the interval before speaking it |
| 15 | **Workout builder or .zwo import** | Low-medium | M | Free-form riding plus item 3 covers most of Eric's use |

### Item 12 in detail: Strava segment PRs
What Eric pictured: a session built around beating a segment PR. What it takes:
- **Strava API:** OAuth needs a client secret, so a static GitHub Pages app needs a small token server; Eric would register his own Strava API app (his step). Personal records and segment efforts inside activities stay available without a Strava subscription, but `/segment_efforts` listings are subscriber-only [19]. Data may be cached at most 7 days, shown only to that rider, and may not be fed to any AI system [20], which matters if coaching ever uses an LLM.
- **Matching indoors:** a Peloton has no gradient or GPS, so the ride can't "be on" the segment. Instead turn the segment into power: length, average grade and PR time, plus rider and bike weight, give the watts that would beat it on the standard physics model (`wind.js` already has one). Then build a workout at that power for that long, and say "that pace beats your PR on Mill Road by 6 s".
- **Cheaper first step (no API):** Eric types the segment's length, grade and PR time; the app builds the workout. If he likes it, the API comes later.
- Pitfalls: real segments vary in grade, wind and drafting, so the target is an estimate; say so.

## Brand (Eric, Dec 19)
Rubric and today's score (12 of 27) are in [brand-rubric.md](brand-rubric.md). Ranked by how much each raises the rubric for the cost. Logo choice stays deferred (Eric).

| # | Opportunity | Raises | Value | Cost | Note |
|---|---|---|---|---|---|
| B1 | **Same mark everywhere**: the page's Echelon mark draws all four bars in hard-coded cyan; the app icon lights the lead rider lime. Use the icon's version, colored from tokens | R2, R3 | High | S | Cheap, clearly good. Matches Eric's Echelon pick (domestique on front lit lime) |
| B2 | **Link preview**: page description and a preview image (the mark on navy) so a link sent to a coworker isn't a bare title | R7, R2 | Medium-high | S | Cheap, clearly good. `<meta name="description">` plus Open Graph tags; no app behavior changes |
| B3 | **One color, one job, on the ride screen too**: green is both zone 3 and "on target", blue zone 2 sits beside cyan "the plan"; power and heart rate use purple and crimson from outside the brand | R4, R3, R2 | High | M | Do it inside the rebuild's step 2 (tokens plus one sheet per screen). About 64 hard-coded colors sit outside theme.css. Zone colors may need their own scale that avoids lime and cyan |
| B4 | **Freeze the core assets** in writing: name, Echelon mark (lime lead), navy night, lime/amber/cyan jobs, Space Grotesk numerals, the voice. Evolve, don't replace | R9, R2 | Medium-high | S (docs) | Romaniuk: 3 to 5 core assets kept for years. Stops round-to-round restyling of the brand itself |
| B5 | **After-ride share card**: one image with the mark, the effort word, what it trained and the power curve, made on the phone | R7, R1 | High | M | Strava's recap drew 2.6M shares. Needs top idea 2 for the "trained" line |
| B6 | **Make "sourced" visible**: a small source tap on facts and takeaways; it becomes the brand's proof point | R6, R5 | Medium | S | Trust explained ~52% of desirability in NN/g's tone study |
| B7 | **Voice chart in the code**: the draft chart in brand-rubric.md checked against every spoken and written line; jargon like "in guide" goes | R5, R3 | Medium | S | |
| B8 | **A signature sound**: one chime that means "ready" and "record", used nowhere else | R2, R8 | Low-medium | S | Sounds count as brand assets (Romaniuk); fits a voice-led app |
| B9 | **Logo test when the time comes**: show candidates without the name beside Strava's and Peloton's marks and ask which app each is | R2 | Later | S | Fame and uniqueness test, before Eric picks |

## Brand ideas: content and identity (Eric, Dec 19: "ideate on more ways to build the brand")
Each idea was dreamed up, wargamed against the rubric in [brand-rubric.md](brand-rubric.md), and kept only for its useful piece. The brand's truth to build from: a domestique is the teammate who works for the leader, and here the rider is the leader. It shelters you, sets the pace, speaks only when it counts, and backs every word.

| # | Idea | Raises | Cost | Wargame and verdict |
|---|---|---|---|---|
| C1 | **Ride art share card.** Indoor rides have no map to show off, so the ride's own shape is the art: the power trace drawn as wind streaks in zone colors, with the Echelon mark, date, effort word and what it trained | R7, R2 | M | Strava's route art and orange screens spread on social feeds, and its recap drew 2.6M shares. Risk: pretty but empty. Fix: every line on the card is a real number from the ride. **Keep, top pick** |
| C2 | **Fixed opening and closing voice lines**, plain and the same every ride (e.g. "Rolling. I'll call the changes." and "Ride done. Your summary is ready.") | R2, R5 | S | A spoken phrase heard every ride becomes a sound asset. Risk: corny; NN/g found playful copy cost trust in serious fields. Fix: matter-of-fact wording, no jokes. **Keep, cheap** |
| C3 | **Ride titles in the brand's voice**, made from the story ("Six hard efforts at threshold", "90 steady minutes, low drift") | R5, R7 | S (after top idea 3) | Gives history, summary and share card a headline. Risk: generic. Fix: built only from the ride's facts. **Keep** |
| C4 | **"Why Domestique" screen** under More: what a domestique does, the three promises (sets your pace, speaks only when it counts, every cue sourced) and where sources live | R1, R6 | S | Rapha built on a true story about the sport; this is ours. Risk: nobody opens it. Fix: link it from the tagline and the source taps. **Keep, cheap** |
| C5 | **Show mode** for demos: a 60-second guided Simulate ride with voice, made for handing the phone to a coworker | R7, R1 | S-M | Eric shows Domestique to coworkers; today Simulate starts cold. Risk: a demo path that rots. Fix: it runs the real ride code on scripted data, like Simulate does now. **Keep** |
| C6 | **"Pulls" for hard efforts on free rides** ("6 pulls, the last one 8% down") | R2, R5 | S (with top idea 3) | A word that's true to the name gives a verbal asset. Risk: jargon to a new rider breaks "name things by what they do". Fix: "6 hard efforts (pulls)" until testers show it reads. **Keep, test first** |
| C7 | **Field notes**: the sourced facts library published as short notes on the site (e.g. why heart rate lags a 30-second sprint), the same text the voice uses | R6, R1 | M (writing) | Rapha's films and magazine are content as brand; ours is sourced know-how, which matches Eric's ask to learn in the saddle. Risk: content upkeep. Fix: generate from `sources.js` entries, one note per fact. **Keep, later** |
| C8 | **Paceline rotation in group ride**: riders take turns "on the front"; the app says whose turn it is and tracks each rider's pulls | R1, R2 | M-L (stage 3) | The name, the mark and the feature become one idea. Zwift grew from the group riding its founder missed. **Keep for stage 3** |
| C9 | **Month and year recap** ("Your year in the wind") from ride history | R7 | M (needs T3) | Strava's Year in Sport: 2.6M shares in 2024. **Keep, after history** |

Dropped after wargaming:
- **A mascot or cartoon rider** (Duolingo-style). Playful characters cost trust in serious fields (NN/g), and it adds an asset instead of strengthening the core.
- **The logo as a live on-target light.** It would show on-target twice. Revisit only if it replaces an existing indicator.
- **Merch, social accounts, an influencer roster.** Need accounts and money; Eric's call, not a build item.

## What riders ask for (Dec 19 research)
Three voice-of-rider passes merged: training-app reviews and press (43
sources), indoor-platform feature boards (61 threads: Zwift, Wahoo SYSTM,
Garmin, Peloton) and open training forums (66 threads: TrainerRoad,
intervals.icu, Zwift, Slowtwitch, Weight Weenies, Garmin). Raw files:
`/mnt/project-files/domestique/voice-of-rider/`. **Reddit was unreachable**,
so younger, casual and outdoor-first voices are missing; the forums lean
toward experienced, data-heavy riders and TrainerRoad's Jan 2026 AI launch.

**How it's merged and ranked.** Overlapping themes across the three files
are folded together; a thread cited by two files is counted once (known
overlaps: two TrainerRoad threads, two Zwift voice threads, five review
sources shared by the AI-quality and tone themes). Rank = sources
first; recency (share of activity in 2025-26) and engagement move a theme up
at most two places. Votes are Zwift's official board only; likes are
Discourse likes summed over a thread. **AI**: yes = only practical with
current AI, partly = helps, no = irrelevant. **We do it**: yes / partly /
no, with the file. **Score** (`docs/ideas.md`) = expected movement (points on
named tasks) x confidence / cost (S=1, M=3, L=8).

| # | Theme (merged) | Sources | Votes / likes | Recency | AI | We do it | Goes to |
|---|---|---|---|---|---|---|---|
| 1 | **Plans that bend to real life**: missed days, illness, travel, tired days, edits that stick | 37 | 671 votes, ~915 likes, 507 posts | 2018-2026, most 2025-26 | yes | partly: `readiness.js`, `comeback.js`, `difficulty.js` adapt per ride; no "today" pick | **R1** (new), O-1; absorb [adaptive-plan-with-reasons](absorb/adaptive-plan-with-reasons.md) |
| 2 | **Explain the why**: adaptive changes with no reason lose trust | 18 | 2,080 likes; 698-voter poll split 315 worse / 310 better | 9 of 11 forum threads 2025-26 | yes | partly: every fact sourced (`sources.js`, Why screen), `reasonText`, comeback reason | R1 (reason line), B6 source taps |
| 3 | **Talk to a coach about my own data**: riders wiring LLMs to their history | 18 | ~1,200 likes, 57.6k views; one bridge thread 959 posts | all 2025-26 | yes | no (voice out only; speech in only on the strength page) | **R2** (new); absorb [ask-your-own-data](absorb/ask-your-own-data.md) |
| 4 | **Targets that fit me**: FTP or zones wrong, AI FTP distrusted, dial down on a tired day | 23 | ~1,000 likes | 2021-2026, most 2025-26 | partly | yes, mostly: `trust.js` flags anchors the ride argues with, `comeback.js` uses intervals.icu's estimate with Undo, "easier" mid-ride | built (top ideas 1); keep in W2 #2 tests |
| 5 | **Count everything I do**: outdoor and free rides, rides without power, strength, other devices | 22 | 189 votes, ~601 likes | 2018-2026 | partly | partly: Garmin rides via `icu-history.js`, HR load when power is missing (`load-check.js`), `efforts.js` on free rides; lifting and Strava-only rides not counted | **R3** (new), W6 #6 |
| 6 | **Guardrail: shallow, wrong or preachy AI**: restated stats, hallucinations, patronizing cheer, auto opt-in | 14 | r/Strava study 5,692 comments; 417-comment DC Rainmaker post | Oct 2024-Dec 2026 | yes (risk) | yes by principle: sourced facts, no AI service, `director.js` speaks events not chatter | **G1** (new), W1 #1 |
| 7 | **Steer the trainer / ride to heart rate**: type a wattage, ERG as cruise control, hold a target HR | 19 | 309 votes, 768 posts | half the ERG threads opened in 2026 | partly | HR: yes by voice (`coach.js` HR band, cue by feel); trainer control: not a fit (Peloton resistance isn't app-controlled) | W4 #4; "Not a fit" stays |
| 8 | **Talk to me / let me talk**: spoken cues, audio for accessibility, voice commands | 13 | 109 votes, ~148 likes; #1 Zwift request of the past year (Sep 2026) | 2018-2026 | yes | yes (core: `voice.js`, `director.js`); voice commands no on the ride | W4 #4; **R4** (new) |
| 9 | **Plain words for my numbers**: jargon, overload, "should I ride?", preview what's coming | 13 | ~594 likes, 73k views | 2016-2026 | yes | partly: `purpose.js` headline, `trained.js`, `relative-load.js`, story rows | built (top idea 2); R2 answers the rest |
| 10 | **Motivation, community, accountability** | 16 | Zwift 4.7 from 22K ratings, SYSTM 4.7 from 2.6K (whole-app) | 2022-2026 | partly | partly: Lab group ride (`duo.js`), `records.js`, `last-time.js` | W8 #8, W6 #6 |
| 11 | **Bring my coach's plan in** (intervals.icu, TrainingPeaks) | 6 | 533 votes | 2019-2026 | yes | no | **R5** (new), low |
| 12 | Price and subscription fatigue | 13 | Zwift +38% (2024), Peloton tiers +85% | 2017-2026 | no | n/a: free, no account | Brand R1, not a build item |
| 13 | Connectivity and sync bugs | 11 | ~40 of 60 listed Zwift Companion negatives | to Dec 2026 | no | partly: `trust.js` dropouts, `diag.js` | W3 #3, ship safety |
| 14 | Sleep, HRV, readiness change today's session | 5 | small | 2023-2026 | yes | yes: `readiness.js` on the start screen | R1 uses it |
| 15 | Fuelling and weight-loss plans | 5 | ~266 likes (one SYSTM thread 220) | 2022-2025 | partly | no | 14a; meal-prep product line (vision Doc). Never food-equivalent calories (a 112-like thread says it harms riders with eating disorders) |

Narrow but material: Strava's Nov 2024 API change barred AI use of its data
(the most-liked thread in the forum set, 2,437 likes); it's why our
Strava-only rides are unreadable and why R2 reads Garmin data only.

**Representative sources** (paraphrased):
- A rider who travels for work keeps losing locked workouts and asks for a
  pause or "no deadlines" mode ([Zwift, 481 votes](https://forums.zwift.com/t/please-improve-training-plan-schedule-flexibility/14036)).
- A long-time user says the new AI rewrites upcoming workouts after every
  ride and never says why ([TrainerRoad forum](https://www.trainerroad.com/forum/t/the-problem-with-new-ai-version-for-me/111157)).
- Riders ask for a chatbot that knows their week, sleep and fuelling and
  debriefs after rides ([TrainerRoad forum](https://www.trainerroad.com/forum/t/ai-chatbot-for-discussing-training-planning-etc/106823)).
- A head unit suggested intervals at 240 W to a rider whose FTP is near
  185 W ([Garmin forum](https://forums.garmin.com/sports-fitness/cycling/f/edge-1050/398152/1050-daily-suggested-workout-ftp-values-are-way-too-high)).
- A visually impaired rider asks for spoken cues at sprints and climbs
  ([Zwift, 69 votes](https://forums.zwift.com/t/accessibility-feature-request-audio-cues-for-sprints-koms-and-approaching-riders-visually-impaired-cyclist/671315)).
- An AI summary placed an Iowa runner in China and called a flat run hilly
  ([Forbes](https://www.forbes.com/sites/cyrusfarivar/2024/10/12/strava-upsets-fans-with-new-ai-feature-that-promises-insights-but-provides-bland-pep-talks/)).

### New backlog entries from the research
| id | Entry | Moves | Conf. | Cost | Score | Stream |
|---|---|---|---|---|---|---|
| G1 | **No-hollow-words check**: task-bank and lint checks that every spoken or written claim carries a number from the ride or a source, and that praise never appears without one | guards all tasks; ~10 pts of severity-3 findings avoided | 0.7 | S | **7.0** | W1 #1, W4 #4 |
| R1 | **Today's ride, and why**: one pick on the start screen and in the opening line, from a visible rule table (HRV, yesterday's load, days off, next step), one tap to overrule | ~30 pts on new today-01..04 | 0.6 | M | **6.0** | W3 #3 (new module), W4 #4 |
| R4 | **Hands-free ride commands**: "lap", "how long left", "easier", reusing the strength page's optional speech input; buttons always work | ~10 pts on eyes-off tasks | 0.5 | S | **5.0** | W4 #4 |
| R2 | **Ask your rides**: 6-8 fixed questions answered from our own computed facts, spoken and shown, with sources; a language model only later, behind the same tests (needs a key, server and money: owner decision) | ~25 pts on new ask-01..04 | 0.4 | M | **3.3** | W4 #4, W0 summary |
| R3 | **Credit for rides and lifts done elsewhere**: Garmin rides and strength-page sessions count in usual-day load and R1's rules | ~15 pts on load and summary tasks | 0.5 | M | **2.5** | W6 #6 |
| R5 | **Bring planned workouts in from intervals.icu's calendar** | ~10 pts | 0.3 | M | **1.0** | W6 #6 |

### Ours (nobody asked)
- **O-2 Overrule to teach.** When the rider picks something other than
  today's pick, log it with the reason row it overruled. After three
  overrules that share a pattern (e.g. always hard on Tuesday), offer to
  change the visible rule and show the before and after. Answers "the AI
  never learns my weekly block" without a black box: the rider edits the
  coach's rule by riding. Score: ~10 pts on today-* x 0.4 / M = 1.3; build
  after R1. ([ideas.md](ideas.md))
- **O-3 Receipts.** Any coach claim, spoken or shown ("drift 6%", "effort 6
  faded 8%"), opens the exact seconds behind it highlighted on the trace.
  Sources show where a rule comes from; receipts show the ride agreed. The
  research's loudest complaint about AI coaching is confident claims nobody
  can check. Score: ~15 pts on summary tasks x 0.5 / M = 2.5. W0/W6.
  ([ideas.md](ideas.md))

## From the "standout fitness app" reference (Dec 19)
The owner pasted a generic web answer on what makes a standout fitness app
(not his spec). Weighed against our evidence and his goals ("maximize time",
bulk and lean out, "make the process fun so it doesn't feel like work").
Kept: sweaty-hand ergonomics, now standing criteria S1-S5 in
[ux-eval.md](ux-eval.md) and the audit; mood per line, in
[brand-rubric.md](brand-rubric.md); the platform question, in
[ADR 0014](adr/0014-pwa-or-native-shell.md). Already built: rings and the
bento layout in the parts library (ADR 0011), the 2-minute sensor-free first
ride (ADR 0012), design tokens with day and night (`theme.css`). Not taken
as givens: Figma, Rive or Lottie, React Native or Flutter. The rest:

| id | Entry | Moves | Conf. | Cost | Score | Stream |
|---|---|---|---|---|---|---|
| F1 | **Forgiving streak and habit loop**: the streak counts active *weeks*, and a planned rest day or a recovery-suggested easy day keeps it, so a rest never reads as a miss; the loop is cue (start screen's one question), routine (today's ride or lift), reward (what it trained, item 2). Grows item 14 (milestones and streaks), whose risk stands: attendance rewards fade [17]. Spark P-66 | ~10 pts on new habit-* tasks; owner's "fun" goal | 0.4 | S-M | **2.0** | W3 #3, W6 #6 |
| F2 | **Time to first pedal stroke, measured**: Show me a ride already starts in one tap; track taps and seconds from open to a moving ride (new rider, returning rider, strength page's first set) in the e2e run and the start tasks, and cut whatever adds a step | guards start-* tasks; push-to-ride as a tracked number | 0.6 | S | **3.0** | W3 #3, e2e |
| F3 | **Celebration for real events only**: a new best, a finished block or a streak week gets one short moment (the chime B8, one haptic, the number lit once), never confetti loops or praise without a number (G1). Complements P-65 (state-change micro-interaction) | ~5 pts; R7 share moment | 0.4 | S | **2.0** | W2 #2, W4 #4 |
| F4 | **Glanceable week, bento**: one screen for the week across lines (rides and their load, lifts and weekly sets, sleep and readiness), each tile one question answered in words, built from the parts library's bento template. Overlaps P-74 (week of effort dots) | ~10 pts on new week-* tasks | 0.4 | M | **1.3** | W6 #6, parts |
| F5 | **Muscle-group heatmap for strength**: weekly sets per muscle group (the strength program's S3 weekly sets) drawn on a simple front and back body, shaded by sets against the target range, with the number in each region; answers "what have I neglected this week?" | ~10 pts on strength tasks | 0.4 | M | **1.3** | strength |
| F6 | **Custom iconography**: a small set of drawn icons (each lift, each workout type, the four lines), one stroke weight, from tokens, each paired with its word; drop any icon a blind rider misreads. Raises R2, risk of sprawl (rubric) | ~3 pts; brand R2, R3 | 0.3 | M | **0.3** | brand |
| F7 | **Done Dec 19.** **Line moods for colour-blind riders**: apply the searched mood set in [brand-rubric.md](brand-rubric.md) (day fuel and lime collapse for deutan riders today) after before/after screenshots | clears 4 sev-2 audit rows | 0.7 | S | **0.7** | parts |

## Not a fit (now)
ERG trainer control (Peloton resistance isn't app-controllable), routes and virtual worlds (Zwift, Rouvy), recovery and readiness scores (need 24/7 or morning HRV: WHOOP [8], Garmin), leaderboards and live classes.

## Sources
Numbers match [feature-map.md](feature-map.md). Added here:

23. TrainingPeaks, Thresholds 411 (threshold is about the best effort you can hold for an hour). https://www.trainingpeaks.com/learn/articles/thresholds-411/
25. TrainingPeaks help, Fitness (CTL). https://help.trainingpeaks.com/hc/en-us/articles/204071884-Fitness-CTL
26. Bluetooth SIG, Cycling Power Profile v1.1. https://www.bluetooth.com/wp-content/uploads/Files/Specification/HTML/CPP_v1.1/out/en/index-en.html
24. Buchheit 2014, Monitoring training status with HR measures (Frontiers in Physiology). https://pmc.ncbi.nlm.nih.gov/articles/PMC3936188/

## Changelog
- v1.7 (Dec 19): entries F1-F7 from the owner's pasted "standout fitness app" reference; sweaty-hand criteria, line moods and the platform ADR noted.
- v1.6 (Dec 19): "What riders ask for" from three voice-of-rider passes (Reddit unreachable); new entries G1, R1-R5, ours O-2 and O-3; absorbs for adaptive plans with reasons and asking your own data.
- v1 (Dec 19): first ranking.
- v1.5 (Dec 19): brand ideas C1-C9 after wargaming; three dropped.
- v1.4 (Dec 19): added the Brand section (B1-B9) and docs/brand-rubric.md at Eric's ask.
- v1.3 (Dec 19): folded in the builder's earlier sweep (/mnt/project-files/domestique-scorecard/feature-map-draft.md): live load vs your typical ride (6a), interval stars (add-on to idea 3), drink reminder (14a). Top 5 unchanged. Wahoo RGT closed Oct 2023, so it isn't a reference.
- v1.2 (Dec 19): deeper pass on the top items confirmed specs (CTL 42 days; offset compensation in the Cycling Power Profile). Top 5 unchanged, so the research pass stops here until the builder or Eric adds a question.
- v1.1 (Dec 19): added the "Build now: table stakes" tier (T1-T7) above the ranked ideas, at Eric's ask. Lap button, rider weight and pause were missing from the map; FIT export and ride history moved up from items 10 and 4.
