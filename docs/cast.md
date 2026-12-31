# Casting to a Chromecast: the test, and how to run it

Can a Chromecast draw the 3D lifter smoothly, or does the TV get recordings? Why it is built this way: ADR 0132.

| File | What it is |
|---|---|
| `cast-tv.html`, `src/cast-tv.js` | what the TV opens: 15 s live 3D, 15 s recording, both numbers side by side |
| `cast.html`, `src/cast-phone.js` | the phone's one button |
| `src/cast-settings.js` | the Application ID from Google, the only place it stands |
| `src/cast-measure.js` | how smooth, and the line the TV ends on |
| `tools/cast/clip.mjs`, `tools/cast/try.mjs` | draws the recording; runs the TV page in a computer's Chrome (no word on a Chromecast) |

The address to register is `https://ejclark.github.io/domestique/cast-tv.html?cast`. `?cast` has the page load Google's file even on a device whose browser doesn't say that it is one.

## Setting it up (the account's owner)
From Google's [Registration](https://developers.google.com/cast/docs/registration), read Dec 31, 2026.
1. Open the [Cast developer console](https://cast.google.com/publish) in Chrome on a computer, on the Chromecast's Wi-Fi. Accept its terms, pay the $5 (once, not refundable). The account's email address can't be changed later.
2. **Add New Application**, **Custom Receiver**: a name and the address above. Save. The Application ID goes into `src/cast-settings.js`.
3. **Add New Device**: the serial number. Casting the console's own page to the Chromecast shows it on the TV and reads it out. With Google TV it is the software serial number for Cast, in the TV's settings (Settings > System > Cast, or Device Preferences > Google Cast), and a factory reset changes it.
4. Wait 15 minutes, until the device says "Ready for Testing". Then unplug the Chromecast and plug it in again.
5. Open `cast.html` in Chrome on the phone, on the same Wi-Fi.

Not published, the TV page opens on registered devices only. Publishing opens it to every Chromecast, needs the rest of the console's form, and is for later.
