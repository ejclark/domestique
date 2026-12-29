# Many pictures, fast and steady
Measured Dec 27, 2026, on four processor cores and no graphics card: 400 by 500, our upper body (about 200,000 points), three lamps, light passing through the skin.

## What costs what
| Change | Result |
|---|---|
| **Work out shapes once, add them up.** 13 bends x (relaxed + each of 5 muscle groups), then any effort at any moment is a sum | a whole rep's shapes in 6 s, after 8 min once. Middle error .1 mm, worst hundredth 2 to 5 mm |
| Light through the skin, off | half the time, and he turns to plastic: keep it |
| 24 samples to 8 | 8.6 s to 2.6 s a picture |
| 8 samples to 4 | 2.6 s to 1.4 s |
| Blender's best cleaning to its fast one | 3.4 s to 2.6 s, no difference seen |
| Film blur | about twice the time |
| One process with four cores, or four with one each | the same |
| Scene kept open between pictures | the setup, 6 s, is paid once |

## Flicker
Follow each spot of skin through ten pictures and see how much its brightness jumps, in percent.
| Drawn how | near still | fast |
|---|---|---|
| 24 samples, noise pattern changing each picture | 1.00 | .99 |
| 8 samples, changing | 1.59 | 1.44 |
| 8 samples, same pattern | .70 | 1.14 |
| 4 samples, same pattern | .80 | 1.42 |
| **4 samples, same pattern, averaged along the known path** | **.19** | **.42** |

- **Same noise pattern in every picture** (a fixed seed). It helps when he is nearly still, little when he moves fast.
- **Then average each spot over the two pictures before and after.** We made the movement, so we know exactly where each point went; nothing needs guessing from the pixels. Leave out what
  doesn't match (the weight, a shadow's edge). This does more than six times the samples do.
- An average hides change by nature, so check the detail too: compare a crop with the slow version.
- Pictures guessed in between by a computer smear the weight. Draw every one.

## Order
1. Gray, 320 wide, every fourth picture. 2. Every picture, 4 samples, small. 3. Average, measure flicker. 4. Full size once, at the end.
Draw in the background and look at one sheet a round.
