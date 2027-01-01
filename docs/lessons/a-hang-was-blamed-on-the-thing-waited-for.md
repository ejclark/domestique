# A hang was blamed on the thing waited for (Dec 30, a browser test on two devices)

"Timed out waiting for Google's button" read as Google not answering. There had been a stand-in button from the start. Once the message also said the step and what the page showed, it was an empty page: the browser's store never answered right after the test had wiped it. Then the app was made to ask again, and one lucky batch (1 of 40) looked like a cure; the next (5 of 39) was as bad as before (3 of 28). The fault was in how the test wipes a browser.

Rule: a check that times out says its step and what the page showed; a fix for a fault that comes 1 time in 10 is believed after two batches of 40, not one.
