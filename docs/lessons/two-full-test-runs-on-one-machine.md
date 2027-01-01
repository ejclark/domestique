# Two full test runs at once were cut off, and two tests were red with nothing wrong (Dec 31, tools)

To compare the code before a change with the code after it, both full test runs were started on the same four cores. Five of six parts hit their time limit, and two tests that measure time failed in the untouched copy.

Rule: one full test run a machine, in its three parts. A time-out or a slow answer with another run beside it says nothing about the code: run that test again alone first.
