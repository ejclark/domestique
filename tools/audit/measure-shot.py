"""Check the persona audit against a real screenshot: measure the cap height
of each reading (rows holding text pixels). Regions fit a 500 x 930 Focus
screenshot of a VO2 interval in Simulate; move them for another layout.
Usage: python3 tools/audit/measure-shot.py shot.png
"""
import sys
from PIL import Image
import numpy as np

img = np.asarray(Image.open(sys.argv[1]).convert('L')).astype(int)
print('size', img.shape[::-1])
regions = {
  # name: (x0, y0, x1, y1, mode) mode light = bright text, dark = dark text on pill
  'big number 129': (160, 470, 350, 580, 'light'),
  'side reading 127': (75, 612, 128, 655, 'light'),
  'cadence 84': (355, 612, 415, 655, 'light'),
  'pill 85': (215, 620, 300, 655, 'dark'),
  'target TARGET 212-240': (150, 663, 350, 693, 'light'),
  'step INTERVAL 1/3': (165, 698, 335, 728, 'colored'),
  'strip Rest in 0:34': (330, 152, 400, 182, 'light'),
  'scale 200': (318, 340, 378, 375, 'light'),
  'unit WATTS': (210, 588, 290, 610, 'light'),
}
for name, (x0, y0, x1, y1, mode) in regions.items():
    c = img[y0:y1, x0:x1]
    if mode == 'dark':
        mask = c < 90
    elif mode == 'colored':
        mask = c > 110
    else:
        mask = c > 150
    rows = np.where(mask.sum(axis=1) >= 2)[0]
    cols = np.where(mask.sum(axis=0) >= 1)[0]
    if not len(rows):
        print(name, 'no text'); continue
    # longest run of consecutive rows
    best, start, prev = (0, 0, 0), rows[0], rows[0]
    for r in list(rows[1:]) + [None]:
        if r is None or r != prev + 1:
            run = prev - start + 1
            if run > best[0]: best = (run, start, prev)
            if r is not None: start = r
        if r is not None: prev = r
    print(f'{name:24s} cap {best[0]:3d}px  rows {y0+best[1]}-{y0+best[2]}')
