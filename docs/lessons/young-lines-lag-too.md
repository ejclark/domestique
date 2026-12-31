# The microphone fell behind on fresh lines too, and the line was never the cause (Dec 31, the workout report)

The first fix closed a line after eight seconds, since a long open line looked like what a browser's recogniser chokes on. The report's own times said otherwise for two scraps in three: they stood in lines younger than that. Then another job played a made-up voice to real Chrome: a good connection kept up through a line of 173 words, a slow one crawled whatever the line, and once its microphone had closed it wrote on for half a minute while nobody listened. The stand-in browser of our tests had been built from the same guess as the fix, so it agreed with it.

Rule: before a fix for something slow goes out, count in the real timings how many of the cases it reaches, and play it to the real thing once. A stand-in made from the theory can only confirm the theory.
