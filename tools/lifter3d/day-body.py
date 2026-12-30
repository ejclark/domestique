"""The start screen's two pictures from the sheet day-body.js draws: python3 tools/lifter3d/day-body.py <sheet.png> src/strength/day-body"""
import sys
import numpy as np
from PIL import Image
W, H, CUT = 566, 1155, 15  # CUT: empty beside his hands
sheet = np.asarray(Image.open(sys.argv[1]).convert('RGBA')).astype(float) / 255
for i, name in enumerate(['front', 'back']):
    him = sheet[:H, i * W + CUT:(i + 1) * W - CUT]
    rgb, light = him[..., :3].copy(), (him[..., :3] @ np.array([.3, .59, .11]))[..., None]
    skin, dark = np.clip((rgb[..., :1] - rgb[..., 2:]) * 8, 0, 1), np.clip((.42 - light) / .25, 0, 1)
    rgb = rgb * (1 - .45 * skin * dark) + (light * np.array([1.12, .99, .88])) * (.45 * skin * dark)  # his own shadows are brown, not sore
    cool, light = np.clip((rgb[..., 2:] - rgb[..., :1]) * 6, 0, 1), (rgb @ np.array([.3, .59, .11]))[..., None]
    rgb = rgb * (1 - cool) + (light + (rgb - light) * .8) * .84 * cool  # this lamp is bluer than the workout's: his shorts and shoes as they are there
    Image.fromarray((np.dstack([np.clip(rgb, 0, 1), him[..., 3]]) * 255).astype('uint8')).save(f'{sys.argv[2]}/{name}.webp', 'WEBP', quality=84, method=6, alpha_quality=80)
