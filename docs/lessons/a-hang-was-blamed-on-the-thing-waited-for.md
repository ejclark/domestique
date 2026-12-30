# A hang was blamed on the thing waited for (Dec 30, a browser test on two devices)

"Timed out waiting for Google's button" read as Google not answering, and the ask was for a stand-in. There had been one from the start. Once the message also said the step and what the page showed, one more failure gave the cause: an empty page, because the browser's store never answered right after its data was cleared.

Rule: a check that times out says which step it was at and what the page showed, not only what it waited for; look at that before believing the name in the message.
