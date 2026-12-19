# 0014 Stay a web app now; a thin native shell only when evidence asks

- Status: proposed (pending the owner)
- Date: 2026-12-19

## Context
ADR 0008 made Domestique a static site with no build. A generic "standout
fitness app" answer the owner pasted lists native skills (HealthKit, Health
Connect, BLE, watch apps, 60-120 fps, background tracking). That list is a
reference, not his spec, so this weighs it against what he needs soon:

| Need (soonest first) | Static web app today |
|---|---|
| Real Peloton ride next week: heart rate strap and power pedals over Bluetooth on an Android phone | Works: Web Bluetooth in Chrome on Android (`src/sensors.js`) |
| Garmin as source of truth (rides, FTP, sleep, HRV) | Works: intervals.icu's API (ADR 0004); no HealthKit or Health Connect needed |
| Show it to others; any phone | Works: Show me a ride needs no sensors (ADR 0012) |
| Strength and Recovery lines (ADR 0007) | Works: pages in the same site (`strength.html`) |
| Sensors on an iPhone | Gap: no iPhone browser has Web Bluetooth (all use Apple's engine) |
| Voice with the screen locked or the phone in a pocket | Gap: a hidden page's timers and speech are throttled or stopped; today the wake lock keeps the screen on instead (`src/wake.js`) |
| A watch, later | Gap for phone-to-watch messaging; a Garmin Connect IQ app on the watch itself doesn't depend on this choice |

The owner tracks push-to-live time and wants the live site demo-safe
(ADR 0001: gate, smoke, auto-revert, one-step rollback).

## Options weighed
1. **Static web app as is (ADR 0008).**
   Unlocks: nothing new. Keeps: seconds from push to live, no build, no
   accounts, auto-rollback, any old commit rebuilds. Cost: the three gaps.
2. **Web app plus stopgaps.** iPhone riders use a third-party browser that
   implements Web Bluetooth (for example Bluefy); screen stays on by wake
   lock; Android could also ship to the Play Store as a Trusted Web Activity
   (the same Chrome engine, so store presence only).
   Unlocks: iPhone sensors for a tester willing to install that browser.
   Cost: a browser we don't control; no lock-screen voice.
3. **Thin Capacitor shell around the same web code.** The site stays the
   product; a native wrapper adds plugins: Bluetooth LE on iPhone and
   Android, background audio and Bluetooth (iOS background modes, an Android
   foreground service) for lock-screen voice, HealthKit and Health Connect
   reads, and the phone side of watch messaging.
   Cost: a build step and native toolchains (Xcode on a macOS runner for
   iPhone, slow and paid minutes), an Apple Developer account (yearly fee:
   money, so the owner's call) and TestFlight or store review for each
   binary, Play Console for Android or a sideloaded APK. A binary can't be
   auto-reverted; that is kept small by having the shell load the web code
   the site serves, so ordinary pushes still go live in seconds and only
   plugin changes need a new binary. Web code needs a small adapter where it
   calls `navigator.bluetooth`, speech and wake lock.
4. **Cross-platform rewrite (React Native or Flutter).**
   Unlocks: the same as 3, plus native rendering. Cost: rewrite every
   screen and test, lose the no-build loop and fake-DOM and headless-Chrome
   tests, every change ships through a build. Our data arrives about once a
   second and screens are SVG and canvas; nothing measured asks for native
   frame rates.
5. **Fully native (Swift and Kotlin), two apps.**
   Unlocks: everything, watch apps included. Cost: two codebases, two
   reviews, the parallel-builder loop rebuilt from scratch.

| Option | Push to live | Demo-safe rollback | iPhone sensors | Lock-screen voice | Health stores | Watch link |
|---|---|---|---|---|---|---|
| 1 Web | seconds | yes | no | no | via intervals.icu | no |
| 2 Web + stopgaps | seconds | yes | via another browser | no | via intervals.icu | no |
| 3 Capacitor shell | seconds for web code; build and review for the shell | web yes, shell no | yes | yes | yes | yes (phone side) |
| 4 RN / Flutter | build every change | no | yes | yes | yes | yes |
| 5 Native | build every change | no | yes | yes | yes | yes |

## Decision (proposed)
Stay a static web app (option 1, ADR 0008 holds) for the Peloton ride and
the Strength and Recovery lines: nothing they need is native. Keep the code
shell-ready: sensors, speech and wake lock stay behind their own modules,
so a Capacitor shell (option 3) can swap them without touching screens.
Rule out options 4 and 5 unless option 3 is tried and measured short.

## What would change it
- **The real-ride debrief shows the screen-on workaround failing** (phone
  sleeps, voice cut, battery drain) or the strength page needs voice with
  the phone pocketed: spike option 3 on Android first (no Apple account,
  sideloaded), outside the main CI gate, judged by eyes-off tasks.
- **The owner, or riders he wants, ride with an iPhone and sensors:**
  option 2 for one tester, then option 3 for iPhone (needs his yes for the
  Apple account).
- **A need intervals.icu can't meet** (for example HealthKit-only data):
  option 3 with a health plugin.
- **A watch that talks to the phone mid-ride:** option 3 for the phone side
  (a Garmin Connect IQ app alone doesn't need it).
- **Measured jank** (frame time over 16 ms on a mid-range Android phone in
  the deploy traces) would reopen option 4; no evidence of it yet.

## Consequences
The fast, rollback-safe loop the owner tracks stays as it is. iPhone
sensors and lock-screen voice stay gaps, named on screen (today's "No Web
Bluetooth here" note) until a trigger above fires. Any shell spike lives in
its own folder with its own ADR, never in the live site's gate.
