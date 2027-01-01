# The type check was faster because it remembered, and it remembered wrong (Jan 1, clearing the old complaints)

The ratchet on types kept the checker's own notes between runs to save 1.5 s. After a few hundred mended lines it still listed some of them, and two mistakes I had just made were not there: 4,645 where a clean read had 4,584. It looked healthy the whole time, because the number moved in the right direction. Found by running the checker once by hand, without its notes, and getting another number.

Rule: a check that keeps something from its last run to go faster gets compared with a clean run before its answer is trusted, and again after any big change; if the two differ once, take the memory out.
