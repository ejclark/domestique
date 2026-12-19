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

## Not a fit (now)
ERG trainer control (Peloton resistance isn't app-controllable), routes and virtual worlds (Zwift, Rouvy), recovery and readiness scores (need 24/7 or morning HRV: WHOOP [8], Garmin), leaderboards and live classes.

## Sources
Numbers match [feature-map.md](feature-map.md). Added here:

23. TrainingPeaks, Thresholds 411 (threshold is about the best effort you can hold for an hour). https://www.trainingpeaks.com/learn/articles/thresholds-411/
25. TrainingPeaks help, Fitness (CTL). https://help.trainingpeaks.com/hc/en-us/articles/204071884-Fitness-CTL
26. Bluetooth SIG, Cycling Power Profile v1.1. https://www.bluetooth.com/wp-content/uploads/Files/Specification/HTML/CPP_v1.1/out/en/index-en.html
24. Buchheit 2014, Monitoring training status with HR measures (Frontiers in Physiology). https://pmc.ncbi.nlm.nih.gov/articles/PMC3936188/

## Changelog
- v1 (Dec 19): first ranking.
- v1.5 (Dec 19): brand ideas C1-C9 after wargaming; three dropped.
- v1.4 (Dec 19): added the Brand section (B1-B9) and docs/brand-rubric.md at Eric's ask.
- v1.3 (Dec 19): folded in the builder's earlier sweep (/mnt/project-files/domestique-scorecard/feature-map-draft.md): live load vs your typical ride (6a), interval stars (add-on to idea 3), drink reminder (14a). Top 5 unchanged. Wahoo RGT closed Oct 2023, so it isn't a reference.
- v1.2 (Dec 19): deeper pass on the top items confirmed specs (CTL 42 days; offset compensation in the Cycling Power Profile). Top 5 unchanged, so the research pass stops here until the builder or Eric adds a question.
- v1.1 (Dec 19): added the "Build now: table stakes" tier (T1-T7) above the ranked ideas, at Eric's ask. Lap button, rider weight and pause were missing from the map; FIT export and ride history moved up from items 10 and 4.
