# Domestique

A phone web app that coaches a bike ride by voice, like the teammate who sets
your pace, using live heart rate, power, cadence and speed from Bluetooth
sensors. Design: the "Live ride coach design" doc.

## Current slice: sensors-and-voice spike

One page that:

- connects the chest strap (Heart Rate 0x180D), power pedals (Cycling Power
  0x1818, which also gives cadence) and wheel speed sensor (CSC 0x1816) over
  Web Bluetooth;
- shows heart rate, 3-second power, cadence and speed in big numbers, with
  left/right power under the total when the pedals send balance;
- with no wheel sensor (indoors on the Peloton), estimates speed from power
  as `factor x watts^(1/3)`. Peloton doesn't publish its formula, so enter
  one steady reading from its screen in Settings to match it;
- after **Start ride**, speaks a status cue on a timer (default every 60 s)
  through the phone's text-to-speech, so it plays in your headphones;
- keeps the screen awake (Wake Lock);
- logs 1 Hz samples (including chest-strap RR intervals for HRV, and which
  optional fields the power pedals send) and every event (connects, drops, cues, screen on/off)
  and lets you download the ride as JSON.

A ride survives a reload: the log saves every 5 s, and on reopening the
page offers **Resume ride**, which reconnects the sensors picked before
(where Chrome allows reconnecting without the picker) and carries on the
same log. Pull-to-refresh is off, Chrome asks before leaving mid-ride, and
the page installs as an app (Chrome menu, Add to Home screen) with no
browser bar or reload button.

The sensors also broadcast ANT+, so the Edge 530 keeps recording as usual.

### What the first ride answers

1. Do all three sensors connect at once and stay connected for 90 minutes?
2. Do spoken cues keep playing with the screen off, or with another app
   (music) in front? The log marks each event with whether the page was
   hidden, and `speech-start` only appears if a cue actually played.
3. Is the cue audible over wind through bone-conduction headphones?

### Use it

Open the deployed link in **Chrome on Android**. Tap each sensor button and
pick the device, set wheel circumference in Settings if needed (2155 mm is a
700x35 hybrid tyre), then tap **Start ride**.

## Develop

No build step and no dependencies.

```sh
npm test          # parser and rate unit tests (node:test)
npm run serve     # http://localhost:8000
```

Web Bluetooth needs HTTPS or localhost. For testing on the phone, push to
`main`: CI runs the tests and deploys to GitHub Pages, and the page footer
shows the commit it is running.

## Layout

- `src/ble-parse.js` — GATT notification parsers
- `src/rates.js` — cadence/speed from revolution counters, rolling averages
- `src/sensors.js` — Web Bluetooth connect and auto-reconnect
- `src/voice.js` — speech output
- `src/cue.js` — cue wording
- `src/ride-log.js` — on-device ride log
- `src/app.js` — page wiring
- `sw.js`, `manifest.webmanifest`, `icons/` — installable app
