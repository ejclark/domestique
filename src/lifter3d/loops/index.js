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
   "bare": "75df19ffd1cd",
   "tank": "0376f44a4b42"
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
   "bare": "9276730245a8",
   "tank": "36b42f1a5a62"
  }
 }
};
/** The other side as a still, for less motion. */
export const SIDES = {
 "row-side": {
  "shows": {
   "bare": "74bd0fca9a46",
   "tank": "0d49d16880d0"
  }
 },
 "split-squat-side": {
  "shows": {
   "bare": "d7a72c4d7863",
   "tank": "dfd933d0a216"
  }
 }
};
