# A second that came early was skipped (Jan 1, the laptop that follows the phone)

A page looked once a second and asked the home online only when a full second had gone by. On a quiet machine a browser's second is 1,000 ms to the dot, so ten watched runs showed nothing wrong. On a busy one it is 997 or 1,003, and each early one was left out: the laptop asked every two seconds in 6 of 8 runs. It had gone red once in 158, and the test's made-up clock always stepped exactly 1,000.

Rule: a timer that checks "has it been N ms?" every N ms needs some slack, and its test needs a clock that comes a few ms early. Before calling a late answer a slow machine, write down what each side did and when.
