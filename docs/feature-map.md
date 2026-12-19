# Domestique feature map

What leading ride and training apps offer, held against Domestique as it is
on `main` (commit 4002e1b, Dec 19, 2026). Research lane for the builder; it
touches no app code. The ranked build list is in
[research-backlog.md](research-backlog.md).

Status: **have** (built and on by default), **lab** (built, off by default),
**partial** (some of it), **missing**, **not a fit** (wrong for a phone web
app that coaches one rider on a Peloton with power pedals and an HR strap).

Pages were read on Dec 19, 2026 unless noted. Notes are our own summaries.

## 1. After the ride: was it productive, hard, accurate?

| Feature | Who does it | Domestique | Why / note |
|---|---|---|---|
| Effort word from intensity factor, load from TSS | TrainingPeaks [1] | have | `summary.js` effortWord, recoveryLine |
| Time in each power and HR zone | Peloton, Garmin, Strava | have | `summary.js` zoneSeconds |
| Power curve with records | Garmin (best power) [2], intervals.icu [3] | have | `curveSvg`, bests saved on the phone |
| Max and average power and cadence | Garmin, Peloton | have | `rideSummary` avgW, maxW, avgRpm |
| Decoupling (HR drift vs power) on steady rides, compared to your last | TrainingPeaks [4] | have | `takeaways`, steady-ride history |
| **What the ride trained** (primary benefit: base, threshold, VO2, anaerobic) | Garmin Training Effect 0-5, aerobic and anaerobic, with a primary-benefit label [5] | partial | Zone times exist; no one line that names the benefit. Garmin's model (Firstbeat, EPOC) is closed; a zone-based label on Coggan's levels is the sourced version |
| **HR-based load** (hrTSS) anchored on threshold HR | TrainingPeaks hrTSS [6], Strava Relative Effort [7], WHOOP Strain [8] | missing | Load is power-only. hrTSS uses time in zones of threshold HR; good for steady rides, understates hard intervals because HR lags [6] |
| **Is it accurate?** Data-quality report: dropouts, spikes, stale anchors, estimated vs measured | Nobody does this well in-app; DC Rainmaker's troubleshooting checklist [9] | missing | The log already records drops and which fields each sensor sends; nothing turns that into a verdict |
| Zero offset before the ride | Garmin, Wahoo head units (calibrate prompt) [9] | missing | Bluetooth Cycling Power Control Point has a Start Offset Compensation op code, so a phone can ask the pedals to zero |
| Auto-detected efforts on a free ride | intervals.icu, Athletica Interval IQ [10], WKO | missing | Free rides get drift and steady compare, not an interval story |
| Fitness, fatigue, form across rides (CTL, ATL, TSB) | Strava Fitness and Freshness [7], intervals.icu [11], TrainingPeaks | missing | Needs ride history; Banister impulse-response model applied to cycling by Coggan [7] |
| Load relative to your own recent rides | Friel via TrainingPeaks (in coaching-research.md) | missing | Needs history |
| Recovery time / readiness | Garmin, WHOOP Recovery [8] | not a fit (now) | Needs 24/7 or morning HRV; the strap is worn only on rides |

## 2. Zones as the backbone

| Feature | Who does it | Domestique | Why / note |
|---|---|---|---|
| Seven Coggan power zones | Peloton Power Zone, TrainerRoad, Zwift | have | `zones.js` |
| HR zones on threshold HR (Coggan levels) | TrainingPeaks [1] | have | Optional threshold-HR setting (`applyHrThreshold`) |
| Live zone on every view, time in target zone per interval | Peloton, Zwift, Garmin | have | Zone stripes, story rows |
| Zone levels that rise with work done (1-10 per zone) | TrainerRoad Progression Levels [12] | missing | Per-zone level climbs when you finish a workout harder than your level; drops slightly after a struggle and with time off |
| Workout difficulty level | TrainerRoad Workout Levels [12] | partial | `difficulty.js` adapts a plan's level; no labelled level per workout |
| Four-number power profile and rider type | Wahoo SYSTM 4DP (5 s, 1 min, 5 min, 20 min) [13] | partial | Power curve holds the same windows; no profile or type |
| Critical power and W' fitted from your rides | intervals.icu (eFTP, Morton 3P, Monod-Scherrer) [3] | missing | Reserve uses W' fixed at 20 kJ; coaching-research.md flags W' varies 25-39 kJ |
| FTP estimate from rides | intervals.icu eFTP [3], Garmin | have | `baselines.js`: 95% of best 20 min, from FIT imports too |

## 3. Power curve, records and gamification

| Feature | Who does it | Domestique | Why / note |
|---|---|---|---|
| Ghost of a past effort to race | Zwift HoloReplay (90-day best or most recent, free rides only) [14] | lab | Ghost of your last interval, inside one ride |
| Pacer bot at a fixed target | Zwift RoboPacers (fixed W/kg, up 10% uphill, down 20% downhill) [15] | lab | Pretend partner, Sam |
| Record callout in the moment | (none found in-ride; Garmin shows records at the end [2]) | lab | `records.js`, efforts of 1 min and up |
| Power curve against a 90-day or season best | intervals.icu season compare [3], HoloReplay's 90-day PB [14] | partial | All-time bests only; no time window |
| Badges, streaks, milestones | Peloton (1, 10, 25, 50... classes; daily and weekly streaks) [16], Garmin | missing | Meta-analysis: gamification lifts activity modestly (g 0.49, +1,610 steps/day) and the effect fades after it stops [17]. Use rewards earned from real effort, not attendance |
| XP for intervals completed | Zwift workout mode [18] | missing | |
| Leaderboards, live classes | Peloton, Zwift | not a fit (now) | Group ride (Lab) covers riding with friends |
| **Strava segment PRs as training targets** (Eric, Dec 19, low priority) | Strava Live Segments on head units | missing | See backlog item 12: Strava API needs OAuth with a server, its own app registration, and a 7-day cache cap [19][20] |

## 4. Learning in the saddle

| Feature | Who does it | Domestique | Why / note |
|---|---|---|---|
| Timed coaching text in a workout | TrainerRoad instructional text (with an alert sound) [21] | lab | `facts.js` says one sourced zone fact on easy stretches |
| Instructor cues | Peloton, SYSTM videos | partial | Voice director speaks targets and step changes |
| Sources named for every cue | (none found) | have | `sources.js` plus a test that fails on an unsourced cue |
| Review the tips after the ride | Requested by TrainerRoad users [21] | missing | Small: list what was said in the summary |

## 5. Next segment and where to be

| Feature | Who does it | Domestique | Why / note |
|---|---|---|---|
| Current target and countdown | Zwift, TrainerRoad, Garmin workouts | have | Instructions panel, corridor |
| Next step shown before it arrives | TrainerRoad, Zwift (users ask for more) [22] | have | Instructions panel, voice heads-up |
| Time left at this effort | Garmin real-time stamina | partial | Reserve chip (W' estimate) |
| Pacing for a ride of known length | (roadmap: pacing from power zones) | missing | Already on roadmap.md |
| Workout library, builder, import (.zwo, .erg) | Zwift, TrainerRoad, TrainingPeaks | partial | Five built-in workouts |
| Trainer control (ERG) | Zwift, TrainerRoad, SYSTM | not a fit | Peloton bike resistance isn't app-controllable |
| Routes, video, virtual worlds | Zwift, Rouvy | not a fit | Phone glance app, not a screen to watch |

## 6. Data in and out

| Feature | Who does it | Domestique | Why / note |
|---|---|---|---|
| Import past rides (FIT) | Most | have | `fit.js`, Garmin Export Original .zip |
| Export the ride as FIT to Garmin Connect or Strava | All head units and trainer apps | missing | JSON download only; a FIT file would put Domestique rides in Garmin's training status and Strava |
| Ride history list | Every app | missing | Last ride's summary and saved bests only (table stakes T3) |

## 7. Basics every app has

| Feature | Who does it | Domestique | Why / note |
|---|---|---|---|
| Lap button | Garmin and Wahoo head units | missing | Table stakes T1; matters most on free-form HIIT rides |
| Pause and resume | Every app | partial | Auto-holds when power stops; no pause control (T7) |
| Rider weight, W/kg | Zwift, TrainerRoad, SYSTM, Garmin | missing | T6 |
| Status voice cues, wake lock, crash-safe log | Most | have | `voice.js`, `wake.js`, `ride-log.js` |

## Sources

1. TrainingPeaks, Power training levels. https://www.trainingpeaks.com/learn/articles/power-training-levels/
2. Garmin manual, Personal Records (cycling: longest ride, most ascent, best power; shown at the end). https://www8.garmin.com/manuals/webhelp/GUID-EA668398-46E4-42E4-8163-12F6CB299F0E/EN-US/GUID-51F2755C-0909-4C39-9540-B9F4F1D3E156.html
3. intervals.icu, Power curve chart. https://www.intervals.icu/features/power-curve/
4. TrainingPeaks, Aerobic endurance and decoupling. https://www.trainingpeaks.com/learn/articles/aerobic-endurance-and-decoupling/
5. Garmin Edge 1050 manual, About Training Effect. https://www8.garmin.com/manuals-apac/webhelp/edge1050/EN-SG/GUID-4B15A633-9EF1-4D04-A993-6B434CECE7CE-2711.html
6. TrainingPeaks, TSS vs hrTSS. https://www.trainingpeaks.com/learn/articles/training-with-tss-vs-hrtss-whats-the-difference/
7. Strava support, How Fitness and Freshness is calculated. https://support.strava.com/en-us/articles/15402032-how-fitness-freshness-is-calculated
8. WHOOP, How Strain works. https://whoop.com/thelocker/how-does-whoop-strain-work-101
9. DC Rainmaker, Troubleshooting power meter and trainer accuracy. https://dcrainmaker.com/2018/12/troubleshooting-trainer-accuracy.html
10. Athletica, Interval IQ automatic interval detection. https://athletica.ai/interval-iq-automatic-interval-detection/
11. intervals.icu, Fitness chart. https://www.intervals.icu/features/fitness-chart/
12. TrainerRoad, Progression Levels. https://www.trainerroad.com/blog/progression-levels-what-they-are-and-how-to-use-them/
13. Wahoo support, 4DP rider type. https://support.wahoofitness.com/hc/en-us/articles/360021401080
14. Zwift Insider, HoloReplay. https://zwiftinsider.com/holoreplay/
15. Zwift Insider, RoboPacers. https://zwiftinsider.com/robopacers
16. Peloton, Milestones. https://www.onepeloton.com/en-GB/blog/milestones
17. Mazeas et al., JMIR 2022, gamification and physical activity, meta-analysis of 16 RCTs. https://jmir.org/2022/1/e26779
18. Zwift support, Workout mode for cycling. https://support.zwift.com/en_us/workout-mode-for-cycling-HkhS0S0F.md
19. Strava developers, 2020 segment changes. https://developers.strava.com/docs/segment-changes/
20. Strava API agreement. https://www.strava.com/legal/api_policy
21. TrainerRoad support, Audible instructional text. https://support.trainerroad.com/hc/en-us/articles/360027461012-Is-There-Audible-Instructional-Text-During-Workouts (title read from search; page not opened)
22. Zwift forums, Display upcoming interval details. https://forums.zwift.com/t/display-upcoming-interval-details-on-workout-arches/674624 (title read from search; page not opened)
