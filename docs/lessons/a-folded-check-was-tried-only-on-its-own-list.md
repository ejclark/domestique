# A folded check was tried only on its own list

- **What happened** (Jan 1, 2027): ten tests became ten judges under one runner. Every old planted mistake, put in real files 5,792 times, was stopped. A fresh reader then found about 20
  pieces of code that the old tests refuse and the new ones let through: an excuse that had grown wider, two kinds of find in one count, a comment stripper that also took code.
- **Why**: the planted mistakes came along with the move, so they only asked what both versions already knew. What had changed was the excuses, the files that are read and what is skipped.
- **Rule**: when a check is moved or joined, run the old one and the new one side by side on code made for the parts that changed (its exceptions, its file list, what it skips), and look for old red, new green.
