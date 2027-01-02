# 188,000 screens were compared, and hardly one of them was the phone's (Jan 1, taking draw() apart)

Before draw() was taken apart, every screen that the page's own tests draw was written down, on five shapes of window. The phone's one layout gave 16,500 of them where a laptop gave 67,000, and that looked like less to draw. It was a pretend page with no `prepend`: each draw threw halfway, the same way before and after, so the two agreed on half a screen. One draw that emptied a line in another order gave it away. With `prepend` the phone has 68,000 screens too, and they agree.

The release check then went red on tests that read a line of draw() as text, which the comparison can't know of.

Rule: a comparison of before and after says how much it compared, for each kind of screen, and a draw that threw counts as not compared. Before code moves, run every test that reads its file as text (`grep -rl "strength/main.ts" test | xargs grep -l readFileSync`).
