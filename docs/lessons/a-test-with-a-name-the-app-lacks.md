# Three tests set a weight under a name the app doesn't have, and passed (Jan 2, the strict types)

Two tests of copying a workout to another device, and one of a saved lift, wrote the weight as `lb`; the app calls it `weight`. They passed for weeks, because the code between only carries whatever it is given. So they proved that something arrives, never that a weight the app can read does. Nothing said so until the lift's own numbers were written down as a type: then each of the three was one red line.

Rule: a made-up row in a test is built with the app's own type (`const row: Row = madeUp({ … })`), never as a loose object, so a field that the app doesn't have can't be set.
