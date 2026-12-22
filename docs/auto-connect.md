# Sensors that connect by themselves

What the app does (src/sensors.js, src/sensor-ui.js):
- First time: tap the row, pick the sensor in Chrome's list. Chrome requires that tap.
- Every later opening (a refresh, a new version, a fresh start): the app asks Chrome for the sensors this page may use
  (`getDevices()`). If Chrome answers, a known strap or pedals connect with no tap. One that is asleep is looked for
  after 1, 2, 4, 8, then every 15 seconds while the page is in view, and connects when it wakes.
- If Chrome doesn't answer, nothing changes: tap and pick.

Chrome on Android keeps both halves behind switches (implementation-status.md of the Web Bluetooth group, read Dec 22,
2026 from a copy stored Nov 29):
- `chrome://flags/#enable-experimental-web-platform-features`: gives pages `getDevices()`. It also turns on other
  unfinished web features for every site.
- `chrome://flags/#enable-web-bluetooth-new-permissions-backend`: keeps a site's sensors after the page closes.

Undo: set both back to Default and relaunch. To make Chrome forget one sensor: the icon beside the address, then Permissions.

Not proven here: a pretend Bluetooth device passes the tests; only a real phone shows that both switches still exist in its
Chrome and that a real strap answers.
