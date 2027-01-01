# A screen that threw while it was drawn left the one before standing (Dec 31)

The shared button refused a name that was `undefined`, so dinner's last screen never came. Every unit test was green: none draws that screen, and the page catches the fault by itself. The browser walk could only say that it had waited.

Rule: when a part may refuse its values, draw every screen that hands it some once, with data that gets there, before the push (a pretend page in Node is enough); and leave a value out (`...(on && { named })`), never hand over `undefined`.
