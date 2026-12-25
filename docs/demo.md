# Demo: Show me a ride

A 2-minute guided ride for someone holding the phone for the first time.
No sensors, any phone (iPhone Safari included). It runs the real coach,
voice and after-ride summary on a scripted rider (src/show.js), and saves
nothing to history.

## Run it in 3 steps
1. Open https://ejclark.github.io/domestique/ and turn the volume up.
2. Under **Ride** on the Bike coach tile, tap **New here? Try a 2-minute demo**. Hand over the phone.
3. Watch and listen for about 2 minutes (a sped-up preview of the 47-minute
   5 × 3 min VO2 workout):
   - 0:00 warm-up, then 0:20 "Go": the first interval (a step change)
   - 0:20-0:55 held on target (lime), and the voice says "on target"
   - 0:55 the rest is ridden too hard: the screen turns amber and the voice
     says to ease 40 watts; the rider eases ("Back in your band")
   - 1:25 the second interval, 2:00 its verdict, then the ride stops
     itself on the real after-ride summary.

The show coaches by power and puts the rider's own coaching mode back
afterwards. Its heart rate rides on the phone's own numbers (src/heart-model.js:
threshold heart rate at FTP, about 25 s behind power, never past max), so on
the owner's 190 max and 173 threshold it tops out near 175 at the end of the
second interval and never shows a near-max line.

## Export the feedback
After the show, the summary offers **Quick feedback**: four tasks (done or
not done, ease 1 very hard to 7 very easy) and "What would make you use
this?". Save keeps it on the phone (localStorage `ride-coach:feedback`,
every tester); then **Share** or **Copy** gives one JSON record. Nothing is
sent anywhere.

The record's `rows` are ready-made `docs/ux-scores.csv` lines
(`date,commit,task,persona,pass,ease,method`, method `live`; pass is done;
persona is `owner` when the tester trains with zones, else `new`). The task
ids are bank tasks (test/ux/tasks.json), so they line up with blind scores:

```sh
pbpaste > feedback.json        # or save the shared text
jq -r '.rows[]' feedback.json >> docs/ux-scores.csv
jq -r '.open' feedback.json    # the open answer, for the backlog
```
