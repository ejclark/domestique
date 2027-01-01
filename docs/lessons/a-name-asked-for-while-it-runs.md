# 550 imports moved by a script, and the lifter fell over (Dec 31)

The script that took the barrels out followed every `import { x } from`, and a list of dynamic ones. Two more ask for their file by a name put together at run time, and take `whereIs` out of what comes. All unit tests were green; the browser walks stopped the release: no 3D lifter at all.

Rule: when a name moves, look for it as a word everywhere, in text that is run in a page too, not only for imports of the file it left. And run the browser walks on the branch before marking it ready.
