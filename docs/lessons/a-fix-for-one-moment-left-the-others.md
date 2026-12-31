# The weight could be changed after a set, and at no other moment (Dec 30, rest and set screens)

The first fix covered the rest after a set, where the complaint came from. Before the first set, in a warm-up and in a set the weight still couldn't be changed by hand, though the voice always could. Then a weight picked during a set went back up when the next question was answered: its test stopped at "done", one tap too early. And the lifter stood still for half a minute before every new lift, which no check saw, because each looked at a still picture.

Rule: list every moment a thing can be wanted and walk each one at every size (`tools/e2e/lift-weights.mjs`), then make the next tap a lifter would make, and only then compare. What has to move is measured over seconds, not on one picture (`tools/e2e/lift-rest-words.mjs`).
