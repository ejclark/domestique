/** Written by tools/lifter3d/loops.mjs: what each film shows, how long its round is, and the words that stand on it. */
export const LOOPS = {
 "row-angles": {
  "sec": 10,
  "says": "One-arm row, going round: one rep from the front, the elbow close to the ribs, then one from the side, the weight back and up and the elbow level with the back.",
  "words": [
   {
    "text": "elbow close to your ribs",
    "x": 0.544,
    "y": 0.86,
    "from": 0.633,
    "to": 2.9
   },
   {
    "text": "elbow level with your back",
    "x": 0.5,
    "y": 0.867,
    "from": 5.9,
    "to": 7.3
   }
  ],
  "views": [
   {
    "text": "From the front",
    "from": 9.75,
    "to": 3.85
   },
   {
    "text": "From the side",
    "from": 4.75,
    "to": 8.85
   }
  ],
  "shows": {
   "bare": "2f95f975cd66",
   "tank": "70bf21e44745"
  }
 },
 "split-squat-angles": {
  "sec": 10,
  "says": "Split squat, going round: one rep from the front, each foot under its own hip, then one from the side, the back knee under the hip.",
  "words": [
   {
    "text": "feet under hips",
    "x": 0.513,
    "y": 0.882,
    "from": 0.583,
    "to": 3.65
   },
   {
    "text": "knee under hip",
    "x": 0.489,
    "y": 0.882,
    "from": 6.633,
    "to": 8.217
   }
  ],
  "views": [
   {
    "text": "From the front",
    "from": 9.75,
    "to": 3.85
   },
   {
    "text": "From the side",
    "from": 4.75,
    "to": 8.85
   }
  ],
  "shows": {
   "bare": "094b2a15bd7e",
   "tank": "259ae9a9764d"
  }
 }
};
/** The other side as a still, for less motion. */
export const SIDES = {
 "row-side": {
  "shows": {
   "bare": "5c091db65d0b",
   "tank": "a832eb3a3aa5"
  }
 },
 "split-squat-side": {
  "shows": {
   "bare": "2081fc887a06",
   "tank": "eb9b7a9725b9"
  }
 }
};
