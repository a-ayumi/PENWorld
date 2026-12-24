"""描いた 子の 一覧。usage: python3 tools/widget/preview.py out.png [コマ番号 …] / 1 系統の ぜんぶの コマは --family forest"""
import sys
from PIL import Image
from kit import frames
from pets import PETS, SCALE
a = sys.argv[2:]
Z = 2
if a[:1] == ['--family']:
    rows = [frames(f, k) for (_, f), k in zip(PETS[a[1]], SCALE)]
else:
    pick = [int(v) for v in a] or [0]
    rows = [[frames(f, k)[i] for (_, f), k in zip(v, SCALE) for i in pick] for v in PETS.values()]
o = Image.new('RGB', (len(rows[0]) * 74 * Z, len(rows) * 72 * Z), '#8a9a80')
for y, r in enumerate(rows):
    for x, im in enumerate(r):
        im = im.resize((72 * Z, 68 * Z), 0); o.paste(im, (x * 74 * Z, y * 72 * Z), im)
o.save(sys.argv[1])
