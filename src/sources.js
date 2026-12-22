/**
 * Where each piece of training guidance in the app comes from (Eric, Dec 19:
 * "that type of direction in training is backed by research and/or respected
 * sources"). Every cue a rider sees or hears by default names an entry here,
 * and test/sources.test.js fails when one doesn't. Rules with no source yet
 * live in Lab (UNSOURCED) until research backs them. Pages were read on
 * Dec 19; the notes are our own summary, see coaching-research.md.
 */
export const SOURCES = {
  'chest-pain': {
    url: 'https://www.heart.org/en/health-topics/house-calls/what-does-chest-pain-mean',
    note: 'American Heart Association: call 911 for chest pain, especially if sudden or severe, or with nausea, dizziness or shortness of breath. Used for what the coach answers when a rider says they feel unwell (talk.js).',
  },
  'sleep-athlete': {
    url: 'https://experts.arizona.edu/en/publications/sleep-and-the-athlete-narrative-review-and-2021-expert-consensus-/',
    note: 'Walsh et al. 2021, Br J Sports Med 55(7): athletes are prone to sleep problems, defined as habitually under 7 hours or poor quality; a night or more without sleep cuts performance; recommends an individualised approach over a fixed 7 to 9 hours. Readiness holds a hard call to moderate after under 6 h, or an hour under your usual (our own floors).',
  },
  detraining: {
    url: 'https://pubmed.ncbi.nlm.nih.gov/10966148/',
    note: 'Mujika and Padilla 2000, Sports Med, Detraining Part I: in highly trained athletes, VO2max declines rapidly within 4 weeks of insufficient training, and endurance performance falls with it. Used for comeback zones after 28 days without a ride with power, and the past-rides line after a break of 2 weeks or more (trend.js gapText).',
  },
  'hrv-ais': {
    url: 'https://www.ais.gov.au/__data/assets/pdf_file/0013/1130260/HRV-BPG_FINAL.pdf',
    note: 'Australian Institute of Sport HR/HRV best practice (2023): compare the 7-day rolling average of ln rMSSD (at least 3 readings) with the rolling 60-day average; a meaningful change leaves that average plus or minus 0.5 x the within-athlete CV. Read in context of training and sleep.',
  },
  'hrv-guided': {
    url: 'https://pubmed.ncbi.nlm.nih.gov/17849143/',
    note: 'Kiviniemi et al. 2007: in the HRV-guided group, an increase or no change in HRV meant high-intensity training that day; a clear decrease meant low intensity or rest. That group improved maximal running velocity and VO2peak.',
  },
  'power-levels': {
    url: 'https://www.trainingpeaks.com/learn/articles/power-training-levels/',
    note: "Coggan's 7 power levels as % of FTP, and how long efforts last in each: level 4 in blocks of 10 to 30 min, level 5 intervals of 3 to 8 min, level 6 of 30 s to 3 min.",
  },
  'hr-zones': {
    url: 'https://www8.garmin.com/manuals-apac/webhelp/forerunner945/EN-SG/GUID-6CC225C9-01C6-4B58-A40D-6B1A80091092-1111.html',
    note: "Garmin's default heart-rate zones as % of max: 50-60, 60-70, 70-80, 80-90, 90-100.",
  },
  'hr-engine': {
    url: 'https://www.trainingpeaks.com/learn/articles/power-training-levels/',
    note: 'Which engine and how it feels per zone; heart rate tracks lactate threshold only roughly as % of max, and is no guide in the shortest, hardest efforts.',
  },
  'training-load': {
    url: 'https://www.trainingpeaks.com/learn/articles/applying-the-numbers-part-2-training-stress-score/',
    note: 'Training stress score: an hour at FTP scores 100.',
  },
  'ride-intensity': {
    url: 'https://www.trainingpeaks.com/learn/articles/normalized-power-intensity-factor-training-stress/',
    note: 'Intensity factor ranges by kind of ride (under 0.75 recovery up to over 1.05 short, very hard efforts) and what a ride\'s TSS means for recovery: under 150 low, 150-300 medium, 300-450 high, over 450 very high.',
  },
  'mean-max-power': {
    url: 'https://www.trainingpeaks.com/learn/articles/power-training-levels/',
    note: 'Best efforts as best average power over a set time, the measure the power levels are built on.',
  },
  'glance-time': {
    url: 'https://www.transportation.gov/briefing-room/us-dot-releases-guidelines-minimize-vehicle-distractions',
    note: "NHTSA's distraction guidelines: no single glance over two seconds, twelve seconds in all for a task. Focus is built so each question is answered in one glance.",
  },
  'interval-display': {
    url: 'https://support.trainerroad.com/hc/en-us/articles/201974500-Live-Workout-Display-Explained',
    note: "TrainerRoad's live workout display: current and target power, time left in the interval, a dot for the interval's average power, and a summary after each interval.",
  },
  'hr-load': {
    url: 'https://www.trainingpeaks.com/learn/articles/estimating-training-stress-score-tss/',
    note: "Friel's table of TSS an hour by heart rate zone (zone 1 30, zone 2 50 to 60, zone 3 70, zone 4 80, zone 5a 100, 5b 120, 5c 140), and that a workout over an hour can't average 100 an hour.",
  },
  'threshold-hour': {
    url: 'https://www.trainingpeaks.com/learn/articles/thresholds-411/',
    note: 'Threshold (functional threshold power, and the same idea for heart rate and pace) is, for most trained athletes, similar to the maximum effort they can maintain for an hour.',
  },
  'power-zero': {
    url: 'https://the5krunner.com/2017/08/15/review-assioma-from-favero-part-1-installation-calibration-maintenance-of-bepro-v2/',
    note: 'A zero offset is done with the pedals still and touching nothing, takes about 5 seconds, and is recommended before a ride (review of Favero Assioma power pedals).',
  },
  'cps-control-point': {
    url: 'https://anibalbastias.medium.com/how-to-use-bluetooth-low-energy-devices-for-android-bike-fitness-application-5ee024a35f3d',
    note: 'Calibrating a crank power meter writes 0x0C to the Cycling Power Control Point; the Cycling Power Service test spec (CPS.TS 1.1.2) configures the control point for indications first; Start Offset Compensation is the 12th procedure in the service table; the Cycling Power Profile 1.1 (bluetooth.com) says the Collector enables indications first and a success response carries a SINT16 raw force or torque offset.',
  },
  'fit-activity': {
    url: 'https://www.npmjs.com/package/@garmin/fitsdk',
    note: "Garmin's FIT SDK: an activity file is file id, timer events, per-second records, laps, one session and one activity message; each export was decoded with the SDK's own decoder, which passed its integrity check.",
  },
  'friel-hr-zones': {
    url: 'https://www.trainingpeaks.com/learn/articles/joe-friel-s-quick-guide-to-setting-zones/',
    note: "Friel's cycling heart rate zones as a share of threshold heart rate: under 81%, 81 to 89, 90 to 93, 94 to 99, 100 to 102, 103 to 106, over 106.",
  },
  decoupling: {
    url: 'https://www.trainingpeaks.com/learn/articles/aerobic-endurance-and-decoupling/',
    note: 'Heart rate against power, first half vs second half of a steady ride: under 5% good, 5 to 10% some, over 10% a lot.',
  },
  'heat-thirst': {
    url: 'https://pubmed.ncbi.nlm.nih.gov/1447078/',
    note: 'Montain and Coyle 1992: in 2 h of cycling in heat, heart rate rose in step with dehydration.',
  },
  reserve: {
    url: 'https://pubmed.ncbi.nlm.nih.gov/22382171/',
    note: "Skiba's W' balance model, the reserve above FTP.",
  },
  'tss-vs-hrtss': {
    url: 'https://www.trainingpeaks.com/learn/articles/training-with-tss-vs-hrtss-whats-the-difference/',
    note: 'Power load (TSS) gives the most accurate picture; heart-rate load (hrTSS) is best on steady efforts and falls away on short, intense ones, because heart rate responds too slowly to weight efforts above threshold.',
  },
  'load-vs-fitness': {
    url: 'https://www.trainingpeaks.com/learn/articles/applying-the-numbers-part-2-training-stress-score/',
    note: "Fitness is the average daily load over the last 42 days. Friel's ballpark for one workout against it: easy about 25% under, moderate about 25% over, hard 50 to 100% over; not carved in stone.",
  },
  'ftp-estimate': {
    url: 'https://help.trainingpeaks.com/hc/en-us/articles/204071934-How-to-Calculate-Threshold-Values-for-Power-Heart-Rate-or-Pace',
    note: 'Estimate FTP from your best recent 20-minute power times 95% (a test, or a hard enough effort in a race or workout), or from a recent best 45 to 60 minute power; threshold heart rate is the average heart rate of a recent 45 to 60 minute all-out effort.',
  },
  'hr-at-power': {
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3936188/',
    note: 'Buchheit 2014: heart rate in submaximal exercise settles in 3 to 4 minutes and is read over the last 30 to 60 seconds of a 4 to 5 minute bout; it varies about 3% day to day; a lower heart rate at the same work goes with better fitness, a higher one does not on its own mean worse.',
  },
  'kj-calories': {
    url: 'https://trainingpeaks.com/blog/how-accurate-is-that-calorie-reading',
    note: 'TrainingPeaks: the body turns only about 20-25% of food energy into work at the pedals, and one Calorie is 4.184 kJ, so "generally 1 kilojoule equating to 1 Calorie is widely accepted in cycling"; power-based calorie estimates run about 5% accurate, heart-rate-based ones 10-20%.',
  },
  'road-power-model': {
    url: 'https://scilit.com/publications/4d91ee7a424ea6330a325a7e9e4ff0f5',
    note: 'Martin, Milliken, Cobb, McFadden and Coggan 1998, J Appl Biomech, Validation of a mathematical model for road cycling power: modelled power matched measured power (R squared 0.97, standard error 2.7 W). On flat ground air drag dominates, so speed grows with about the cube root of power; the indoor speed estimate (rates.js) follows that shape with typical rider values.',
  },
};

/** The guidance a rider meets by default, and the source behind each. */
export const CUES = {
  'talk unwell': 'chest-pain',
  'zone-meaning-power': 'power-levels',
  'zone-meaning-hr': 'hr-engine',
  'hr-zone-edges': 'hr-zones',
  'strap-too-low': 'hr-zones',
  'strap-work': 'power-levels',
  'power-zone-edges': 'power-levels',
  'workout-load': 'training-load',
  'drift-bands': 'decoupling',
  'drift-words': 'heat-thirst',
  'reserve-tank': 'reserve',
  'after-ride-effort': 'ride-intensity',
  'after-ride-recovery': 'ride-intensity',
  'best-efforts': 'mean-max-power',
  'zone-facts': 'power-levels',
  'interval-average': 'interval-display',
  'after-ride-drift': 'decoupling',
  'live-records': 'mean-max-power',
  'hr-load-table': 'hr-load',
  'hr-load-zones': 'friel-hr-zones',
  'focus-glance': 'glance-time',
  'load-check': 'tss-vs-hrtss',
  'load-check-anchors': 'threshold-hour',
  'load-check-heat': 'heat-thirst',
  'relative-load': 'load-vs-fitness',
  'hr-at-power': 'hr-at-power',
  'summary-calories': 'kj-calories',
  'summary-distance': 'road-power-model',
  'fitness-trend': 'hr-at-power',
};

/** Coaching rules with no source yet: each stays an off-by-default Lab experiment. */
export const UNSOURCED = { pivots: 'mid-interval choices', carry: 'difficulty carried to the next ride', drift: 'live heart-rate creep tip' };
