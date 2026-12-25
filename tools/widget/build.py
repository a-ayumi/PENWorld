#!/usr/bin/env python3
"""ウィジェットの 絵・すみかの 背景・動く フォントを つくる。

usage: python3 tools/widget/build.py [見本.png]（一覧は preview.py）
いる 物: pip install pillow fonttools。子の 絵は pets.py、描き方は kit.py

- `Art/pet_<id>.png`   ：1 種 16 コマ（8×2・1 コマ 72×68・右むき）。コマの 番号は Swift の `VPetFrame`
- `Art/seed_<系統>.png`：ほしのたね（おなじ ならび・はじめの 4 コマだけ）
- `public/pets/<id>.png`：箱庭へ ひっこした 時の 絵（おとなと ぬし・`pet_` と 同じ 物）
- `Art/cut_<系統>_<square|wide>[_night].png`：背景が すける 時の 景色（空なし。`cutout.py`）
- `Art/home_<系統>.png`：すみか 340×180
- `Fonts/PulsarWalk*.ttf` / `PulsarCare*.ttf`：数字 0〜9 が 絵の フォント。ウィジェットの タイマーの 1 の 位で 1 秒ごとに 動く
"""
import io, math, os, random, sys
from fontTools.fontBuilder import FontBuilder
from fontTools.ttLib import newTable
from fontTools.ttLib.tables._g_l_y_f import Glyph
from fontTools.ttLib.tables.sbixGlyph import Glyph as SbixGlyph
from fontTools.ttLib.tables.sbixStrike import Strike
from PIL import Image, ImageDraw

from kit import INK as LINE, frames
from cutout import SIZES, cutout, pale
from pets import PETS, SCALE

OUT = os.path.join(os.path.dirname(__file__), '../../ios/WidgetExtension/Resources')
WEB = os.path.join(os.path.dirname(__file__), '../../public/pets')
CW, CH = 72, 68
FW, FH = 104, 72  # あるく はば = うき島（52 ドット）と 同じ
IDLE, IDLE2, STEP, STEP2, JUMP, EAT, EAT2, SLEEP, ATTACK, HURT, HUNGRY, HUNGRY2, GLAD, GLAD2, ANGRY, WORRY = range(16)
FAMILIES = {
    'machine': ('#c9ced6', '#ffd23f'), 'volcano': ('#ee7f3a', '#ffd256'), 'cat': ('#c8b4ff', '#ff9ecb'), 'forest': ('#a5cc4e', '#a8643a'),
    'bird': ('#9edcff', '#fff27a'), 'water': ('#4ac8f0', '#e8ffff'), 'monster': ('#9a5ac8', '#7cff7a'),
    'snow': ('#e4f2fa', '#5c94c8'), 'desert': ('#ecc878', '#3fb0a4'),  # 箱庭の お店で コインと こうかん
}


def rgb(c, k=1.0):
    n = int(c[1:], 16)
    v = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    return tuple(max(0, min(255, int(x * k))) if k <= 1 else int(x + (255 - x) * (k - 1)) for x in v)


def mix(a, b, t):
    return tuple(int(x + (y - x) * t) for x, y in zip(a, b))


def png(im, colors=64):
    buf = io.BytesIO()
    im.quantize(colors, method=Image.Quantize.FASTOCTREE).save(buf, 'PNG', optimize=True)
    return buf.getvalue()


# ---------- ペット ----------
def pet_frames(family, index):
    return frames(PETS[family][index][1], SCALE[index])


def seed_frames(family):
    """ほしのたね：かたむいた 輪を もつ 小さな 星（ベタ塗り・1 ドット = 2×2）。4 コマで 脈うち、光が まわる"""
    base, mark = (rgb(c) for c in FAMILIES[family])
    ink = rgb(LINE)
    out = []
    for f in range(4):
        dots = {}
        cx, cy, r = 18, 20, 8 + (f in (1, 2)) * 0.6
        for y in range(34):
            for x in range(36):
                dx, dy = x - cx + 0.5, y - cy + 0.5
                d = math.hypot(dx, dy)
                u, v = dx * 0.94 - dy * 0.34, dx * 0.34 + dy * 0.94
                ring = math.hypot(u / 14, v / 4.2)
                if d < r:
                    dots[x, y] = ink if d > r - 1.1 else mark if abs(dx) + abs(dy) < 3.4 and min(abs(dx), abs(dy)) < 1 else base
                if 0.72 < ring < 1.08 and (v > 0 or d >= r):
                    a = math.atan2(v / 4.2, u / 14)
                    hot = abs((a - f * math.pi / 2 + math.pi) % (2 * math.pi) - math.pi) < 0.5
                    dots[x, y] = (255, 255, 255) if hot else mark
        for x, y in [q for q, c in dots.items() if c != ink]:
            for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                dots.setdefault(q, ink)
        im = Image.new('RGBA', (CW, CH))
        px = im.load()
        for (x, y), c in dots.items():
            for i in (0, 1):
                for j in (0, 1):
                    if 0 <= 2 * x + i < CW and 0 <= 2 * y + j < CH: px[2 * x + i, 2 * y + j] = c + (255,)
        out.append(im)
    return out + [Image.new('RGBA', (CW, CH))] * 12


def sheet(frames):
    im = Image.new('RGBA', (CW * 8, CH * 2))
    for i, f in enumerate(frames):
        im.paste(f, (i % 8 * CW, i // 8 * CH))
    return im


# ---------- 動く フォント ----------
def frame(im, x, flip=False, up=0):
    out = Image.new('RGBA', (FW, FH))
    out.alpha_composite(im.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if flip else im, (x, max(0, FH - CH - up)))
    return out


def walk_loop(f):
    """10 秒で 1 まわり：あるく → 立ちどまって あたりを 見る → とびはねる → もどる"""
    steps = [(IDLE, 0, 0, 0), (STEP, 8, 0, 0), (STEP2, 16, 0, 0), (STEP, 24, 0, 0), (IDLE2, 32, 0, 0),
             (IDLE, 32, 1, 0), (STEP, 24, 1, 0), (JUMP, 16, 1, 4), (IDLE2, 16, 1, 0), (STEP2, 8, 1, 0)]
    return [frame(f[i], x, flip, up) for i, x, flip, up in steps]


def care_loop(f):
    """こまって いる 時：その場で うったえる"""
    steps = [HUNGRY, HUNGRY2, HUNGRY, WORRY, WORRY, HUNGRY2, HUNGRY, HUNGRY2, WORRY, IDLE2]
    return [frame(f[i], 15 + (2 if k % 2 else 0), k in (4, 8)) for k, i in enumerate(steps)]


def seed_loop(f):
    return [frame(f[k % 4], 16, up=(k % 4 in (1, 2)) * 2) for k in range(10)]


def font(name, frames):
    names = ['.notdef', 'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'colon']
    adv = round(1000 * FW / FH)
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(names)
    fb.setupCharacterMap({48 + i: n for i, n in enumerate(names[1:])})
    fb.setupGlyf({n: Glyph() for n in names})
    fb.setupHorizontalMetrics({n: (0 if n in ('.notdef', 'colon') else adv, 0) for n in names})
    fb.setupHorizontalHeader(ascent=1000, descent=0)
    fb.setupNameTable({'familyName': name, 'styleName': 'Regular', 'uniqueFontIdentifier': name, 'fullName': name, 'psName': name, 'version': 'Version 1.0'})
    fb.setupOS2(sTypoAscender=1000, sTypoDescender=0, usWinAscent=1000, usWinDescent=0)
    fb.setupPost(keepGlyphNames=False)
    sbix = newTable('sbix')
    strike = Strike(ppem=FH, resolution=72)
    strike.glyphs = {n: SbixGlyph(glyphName=n) for n in names}
    for i, im in enumerate(frames):
        n = names[1 + i]
        strike.glyphs[n] = SbixGlyph(glyphName=n, graphicType='png ', imageData=png(im, 48), originOffsetX=0, originOffsetY=0)
    sbix.strikes = {FH: strike}
    fb.font['sbix'] = sbix
    fb.font['head'].created = fb.font['head'].modified = 3786912000  # いつ 作っても 同じ ファイルに なる
    fb.font.recalcTimestamp = False
    fb.save(os.path.join(OUT, 'Fonts', f'{name}.ttf'))


# ---------- すみか ----------
W, H = 340, 180
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def sky(stops):
    im = Image.new('RGB', (W, H))
    px = im.load()
    n = len(stops) - 1
    for y in range(H):
        t = min(0.999, y / (H * 0.8)) * n
        for x in range(W):
            i = int(t) + ((t % 1) > (BAYER[y % 4][x % 4] + 0.5) / 16)
            px[x, y] = rgb(stops[min(n, i)])
    return im


def ridge(im, base, amp, color, seed, top=None, rough=1.0):
    """なみうつ 山なみ。上の ふちだけ 明るい 色"""
    rng = random.Random(seed)
    waves = [(rng.uniform(0.6, 1.4) * k, rng.uniform(0, 6.3), 1 / k ** 0.9) for k in (1, 2, 3, 5, 9)]
    px = im.load()
    c, t = rgb(color), rgb(top or color)
    ys = []
    for x in range(W):
        v = sum(a * math.sin(x / W * 6.28 * k + p) for k, p, a in waves[: 3 + int(rough * 2)])
        y0 = int(base + v * amp)
        ys.append(y0)
        for y in range(max(0, y0), H):
            px[x, y] = t if y < y0 + 2 else c
    return ys


def dots(im, color, n, seed, y0, y1, shape=((0, 0),)):
    rng = random.Random(seed)
    px = im.load()
    for _ in range(n):
        x, y = rng.randrange(2, W - 3), rng.randrange(y0, y1)
        for dx, dy in shape:
            if 0 <= y + dy < H and 0 <= x + dx < W:
                px[x + dx, y + dy] = rgb(color)


GRASS = ((0, 0), (0, -1), (1, -2), (-1, -1))
PEBBLE = ((0, 0), (1, 0), (2, 0), (1, -1))
CLOUD = tuple((x, y) for y in range(-5, 3) for x in range(-14, 15) if any(((x - a) / r) ** 2 + ((y - b) / (r * 0.62)) ** 2 < 1 for a, b, r in ((-7, 0, 6), (0, -1, 8), (8, 0, 6))))


def lump(d, x, y, r, dark, mid, light):
    d.ellipse((x - r, y - r, x + r, y + r), fill=dark)
    d.ellipse((x - r + 1, y - r, x + r - 3, y + r - 4), fill=mid)
    d.ellipse((x - r * 0.6, y - r * 0.8, x + r * 0.1, y - r * 0.2), fill=light)


def tree(d, x, y, s, dark='#2f5a3c', mid='#4f8a48', light='#8ab85a', trunk='#6a4630'):
    d.rectangle((x - 2 * s, y - 14 * s, x + 2 * s, y), fill=trunk)
    for dx, dy, r in ((-8, -18, 8), (8, -18, 8), (0, -26, 11)):
        lump(d, x + dx * s, y + dy * s, r * s, dark, mid, light)


def forest():
    im = sky(['#8ec9e8', '#b4e0ec', '#e6f2dc', '#f6ecc8'])
    dots(im, '#ffffff', 5, 4, 14, 56, CLOUD)
    ridge(im, 92, 9, '#86b89a', 3, '#a4ccaa')
    ridge(im, 110, 7, '#6aa86a', 8, '#8cc278')
    d = ImageDraw.Draw(im)
    for x, s in ((34, 1.3), (292, 1.5), (322, 1.0), (78, 0.9)):
        tree(d, x, 130, s)
    # 木の 小屋と さく
    d.rectangle((226, 102, 262, 131), fill='#a8703f'); d.polygon([(220, 104), (244, 84), (268, 104)], fill='#b84a3a')
    d.rectangle((237, 112, 251, 131), fill='#4a2c20')
    for y in range(106, 130, 5): d.line((227, y, 235, y), fill='#8a5630'); d.line((253, y, 261, y), fill='#8a5630')
    for x in range(96, 220, 12): d.rectangle((x, 118, x + 2, 131), fill='#c8a070')
    d.rectangle((96, 122, 218, 124), fill='#c8a070')
    ridge(im, 131, 1.5, '#7ab85a', 5, '#a4d878')
    dots(im, '#5a9a48', 120, 6, 138, 178, GRASS); dots(im, '#c8ec90', 50, 7, 138, 178, GRASS)
    dots(im, '#fff4c0', 14, 9, 140, 176, ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)))
    return im


def volcano():
    im = sky(['#5a3a5e', '#a8544e', '#e8905a', '#f8cc88'])
    ridge(im, 74, 20, '#8a4a50', 2, '#a86058', 2); ridge(im, 98, 15, '#6a3844', 9, '#8a4c4c', 2)
    d = ImageDraw.Draw(im)
    d.polygon([(214, 128), (252, 40), (262, 36), (276, 38), (318, 128)], fill='#4e2c3a')
    d.polygon([(252, 40), (262, 36), (276, 38), (270, 46), (258, 44)], fill='#ffb040')
    for pts in ([(264, 44), (260, 66), (268, 84), (262, 112)], [(272, 44), (280, 70), (276, 92)]): d.line(pts, fill='#ff7a30', width=3)
    for x, y, r in ((262, 26, 7), (270, 16, 9), (282, 6, 11)): d.ellipse((x - r, y - r, x + r, y + r), fill='#7a4e60')
    for x, h in ((20, 58), (46, 36), (178, 26), (332, 50)):
        d.polygon([(x - 13, 134), (x - 4, 134 - h), (x + 3, 130 - h), (x + 14, 134)], fill='#54303a'); d.polygon([(x - 4, 134 - h), (x + 3, 130 - h), (x + 1, 134)], fill='#7a4844')
    ridge(im, 130, 2, '#9a6248', 5, '#c88a5c')
    dots(im, '#7a4a3c', 60, 6, 138, 178, PEBBLE); dots(im, '#e0a870', 40, 7, 138, 178, PEBBLE); dots(im, '#ffc860', 26, 8, 20, 120)
    return im


def cat():
    im = sky(['#4a5a9a', '#8a80b8', '#e0a8b0', '#f8d8b0'])
    d = ImageDraw.Draw(im)
    px = im.load()
    for y in range(12, 60):  # みかづき（空を けさない）
        for x in range(240, 294):
            if math.hypot(x - 269, y - 37) < 21 and math.hypot(x - 260, y - 31) > 19: px[x, y] = rgb('#fff2c8')
    dots(im, '#fff6d8', 26, 3, 4, 60)
    rng = random.Random(5)
    x = -8
    while x < W:  # 町の 屋根
        w, h = rng.randrange(30, 52), rng.randrange(24, 52)
        c = rng.choice(['#6a5a88', '#7a5f80', '#5c5684'])
        d.rectangle((x, 132 - h, x + w, 134), fill=c); d.polygon([(x - 3, 133 - h), (x + w / 2, 118 - h), (x + w + 3, 133 - h)], fill='#4a3e68')
        for wx in range(x + 7, x + w - 8, 12):
            if rng.random() < 0.7: d.rectangle((wx, 142 - h, wx + 5, 149 - h), fill='#ffdc88')
        x += w + 4
    # 手前は かわら屋根
    d.rectangle((0, 130, W, H), fill='#8a5a6a')
    for r, y in enumerate(range(130, H, 9)):
        d.line((0, y, W, y), fill='#6a4258')
        for tx in range(-6 + r % 2 * 7, W, 14): d.arc((tx, y - 8, tx + 13, y + 7), 10, 170, fill='#b88088')
    d.rectangle((0, 128, W, 131), fill='#c89498')
    for x in (52, 300): d.rectangle((x, 104, x + 16, 130), fill='#a8685c'); d.rectangle((x - 2, 102, x + 18, 106), fill='#d0988a')
    return im


def machine():
    im = sky(['#3c4a58', '#4c5e6a', '#5e7078', '#74847e'])
    d = ImageDraw.Draw(im)
    for x in range(0, W, 34):
        d.line((x, 0, x, 128), fill='#34424e')
        for y in (10, 60, 112): d.point([(x + 4, y), (x + 30, y)], fill='#9ab0b0')

    def gear(cx, cy, r, c, c2):
        for k in range(10):
            a = k * math.pi / 5
            d.line((cx, cy, cx + math.cos(a) * (r + 5), cy + math.sin(a) * (r + 5)), fill=c, width=6)
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=c); d.ellipse((cx - r * .62, cy - r * .62, cx + r * .62, cy + r * .62), fill=c2); d.ellipse((cx - 4, cy - 4, cx + 4, cy + 4), fill=c)
    gear(52, 52, 24, '#b8884a', '#6e5638'); gear(94, 82, 15, '#8e9a9a', '#4c5e6a'); gear(298, 96, 20, '#a8743c', '#5e4a34')
    d.rectangle((150, 22, 246, 84), fill='#26323c'); d.rectangle((154, 26, 242, 80), fill='#1c4a4c')
    pts = [(158, 54), (178, 54), (184, 40), (192, 70), (200, 48), (206, 54), (238, 54)]
    d.line(pts, fill='#7cf0c8', width=2)
    for x, c in ((160, '#ff8a5a'), (170, '#ffd23f'), (180, '#7cf0c8')): d.rectangle((x, 88, x + 5, 92), fill=c)
    d.rectangle((0, 8, W, 14), fill='#a8743c'); d.line((0, 9, W, 9), fill='#d8a868'); d.rectangle((262, 14, 268, 128), fill='#a8743c'); d.line((263, 14, 263, 128), fill='#d8a868')
    d.rectangle((0, 128, W, H), fill='#6a7478'); d.rectangle((0, 128, W, 131), fill='#a4b0ac')
    for x in range(-60, W, 30): d.polygon([(x, 137), (x + 15, 137), (x + 9, 143), (x - 6, 143)], fill='#e0b440')
    for y in (143, 160): d.line((0, y, W, y), fill='#4e585e')
    dots(im, '#8a9698', 50, 4, 146, 178, ((0, 0), (1, 0)))
    return im


def bird():
    im = sky(['#5aa8e0', '#86c8ee', '#bce4f4', '#eaf6ee'])
    dots(im, '#ffffff', 9, 11, 14, 112, CLOUD); dots(im, '#d8eefa', 7, 12, 50, 124, CLOUD)
    d = ImageDraw.Draw(im)
    for cx, cy, w in ((66, 74, 34), (276, 54, 26)):  # うかぶ 島
        d.polygon([(cx - w, cy), (cx + w, cy), (cx + w * .4, cy + 20), (cx - 2, cy + 32), (cx - w * .5, cy + 16)], fill='#8a6a5a')
        d.polygon([(cx - w, cy), (cx - w * .2, cy), (cx - 6, cy + 28), (cx - w * .5, cy + 16)], fill='#a88468')
        d.rectangle((cx - w, cy - 3, cx + w, cy + 2), fill='#7cc060'); tree(d, cx + 6, cy - 2, 0.8)
    # 手前は 大きな 枝と はっぱ
    d.rectangle((0, 134, W, 156), fill='#8a5e40'); d.rectangle((0, 134, W, 137), fill='#b88a5c'); d.rectangle((0, 152, W, 156), fill='#6a4430')
    rng = random.Random(3)
    for x in range(0, W, 9): d.line((x, 140 + rng.randrange(10), x + 6, 140 + rng.randrange(10)), fill='#70492f')
    for x in range(-4, W + 8, 15):
        y = 166 + rng.randrange(-4, 6); lump(d, x, y, 13, '#2f6a4a', '#4f9a58', '#90cc70')
    for x in (6, 330): [lump(d, x + dx, 126 + dy, 12, '#2f6a4a', '#4f9a58', '#90cc70') for dx, dy in ((0, 0), (-8, 10), (8, 10))]
    return im


def water():
    im = sky(['#7ad8e0', '#3eaccc', '#2a80b4', '#22609a'])
    px = im.load()
    for x0, w in ((40, 16), (110, 26), (210, 18), (286, 24)):  # さしこむ 光
        for y in range(0, 128):
            for x in range(x0 + y // 3, x0 + y // 3 + w):
                if x < W and (x + y) % 2 == 0: px[x, y] = mix(px[x, y], (220, 255, 250), 0.28 * (1 - y / 128))
    ridge(im, 108, 10, '#2a6a98', 4, '#3a84a8', 2)
    d = ImageDraw.Draw(im)
    for x, h, c, c2 in ((26, 44, '#e8788a', '#ffb0b0'), (302, 52, '#d868a0', '#ffa8d0'), (252, 26, '#f0a860', '#ffd8a0')):  # さんご
        for dx, k in ((0, 1), (-9, .66), (9, .74), (-16, .4), (16, .46)):
            d.line((x, 136, x + dx, 136 - h * k * .5, x + dx, 136 - h * k), fill=c, width=5); d.ellipse((x + dx - 3, 133 - h * k, x + dx + 3, 139 - h * k), fill=c2)
    for x, h in ((66, 50), (76, 34), (220, 44), (330, 58)):  # かいそう
        pts = [(x + math.sin(k * .9) * 4, 136 - k * h / 8) for k in range(9)]
        d.line(pts, fill='#2a8a6a', width=4); d.line([(a - 1, b) for a, b in pts], fill='#5cc088', width=1)
    ridge(im, 132, 2, '#d8c490', 5, '#f4e6b8')
    dots(im, '#b8a070', 60, 6, 140, 178, ((0, 0), (1, 0))); dots(im, '#fff2cc', 40, 7, 140, 178, PEBBLE)
    dots(im, '#d8fbff', 26, 8, 10, 120, ((0, -1), (-1, 0), (1, 0), (0, 1)))
    return im


def monster():
    im = sky(['#2c2648', '#46386a', '#6a4e86', '#96708c'])
    d = ImageDraw.Draw(im)
    d.ellipse((38, 14, 84, 60), fill='#e8d8a0'); d.ellipse((44, 24, 54, 34), fill='#d0bc88'); d.ellipse((62, 38, 74, 50), fill='#d0bc88')
    ridge(im, 98, 10, '#3c3058', 6, '#56447a', 2)
    d = ImageDraw.Draw(im)
    for x, s in ((130, 1), (318, 1.3), (8, 1.1)):  # はだかの 木
        for pts, w in (([(0, 0), (-2, -30), (3, -56)], 6), ([(-1, -26), (-18, -44), (-20, -58)], 3), ([(1, -36), (16, -50), (24, -50)], 3), ([(3, -54), (12, -70)], 2), ([(2, -50), (-8, -68)], 2)):
            d.line([(x + a * s, 134 + b * s) for a, b in pts], fill='#241c38', width=int(w * s))
    for x, s, c, c2 in ((208, 1.3, '#a84a8a', '#e88ac0'), (240, .8, '#4a8a90', '#8ae0d0'), (276, 1.0, '#a84a8a', '#e88ac0'), (54, .9, '#4a8a90', '#8ae0d0')):  # 大きな きのこ
        d.rectangle((x - 4 * s, 134 - 26 * s, x + 4 * s, 134), fill='#cabcc8'); d.chord((x - 20 * s, 134 - 48 * s, x + 20 * s, 134 - 12 * s), 180, 360, fill=c)
        for a, b in ((-10, -36), (2, -42), (10, -34)): d.ellipse((x + a * s - 2, 134 + b * s - 2, x + a * s + 2, 134 + b * s + 2), fill=c2)
    ridge(im, 131, 2, '#4e4468', 5, '#7a6a94')
    dots(im, '#382f50', 90, 6, 138, 178, GRASS); dots(im, '#9a88b4', 40, 7, 138, 178, GRASS); dots(im, '#9affb0', 20, 8, 60, 128, ((0, 0), (1, 0), (0, 1), (1, 1)))
    return im


def pine(d, x, y, s, leaf='#3f7a6a', cap='#ffffff'):
    """雪を のせた もみの木"""
    d.rectangle((x - 2 * s, y - 8 * s, x + 2 * s, y), fill='#6a4a3c')
    for k, (up, w) in enumerate(((6, 14), (18, 11), (29, 8))):
        d.polygon([(x - w * s, y - up * s), (x, y - (up + 18) * s), (x + w * s, y - up * s)], fill=leaf)
        d.polygon([(x - w * .5 * s, y - (up + 9) * s), (x, y - (up + 18) * s), (x + w * .5 * s, y - (up + 9) * s), (x + 1 * s, y - (up + 7) * s)], fill=cap)


def snow():
    im = sky(['#6a9cd0', '#98c4e4', '#c8e2f0', '#f4e8e4'])
    ridge(im, 78, 18, '#8cb0d0', 4, '#ffffff', 2); ridge(im, 104, 9, '#b4d0e4', 9, '#ffffff')
    d = ImageDraw.Draw(im)
    for x, s in ((26, 1.4), (62, 1.0), (196, .9), (322, 1.5)): pine(d, x, 132, s)
    # かまくらと 雪だるま
    d.chord((220, 86, 300, 178), 180, 360, fill='#eef8ff'); d.arc((220, 86, 300, 178), 180, 360, fill='#8cb4d4', width=2)
    for y, xs in ((102, (240, 258, 274)), (113, (230, 284)), (123, (226, 288))):
        for x in xs: d.line((x, y, x + 9, y), fill='#a8cce4')
    d.chord((245, 104, 275, 160), 180, 360, fill='#4a5a80'); d.rectangle((257, 121, 263, 131), fill='#ffc860'); d.rectangle((259, 118, 261, 121), fill='#ff8a4a')
    d.ellipse((122, 108, 146, 132), fill='#ffffff', outline='#8cb4d4'); d.ellipse((126, 92, 142, 110), fill='#ffffff', outline='#8cb4d4'); d.rectangle((126, 107, 142, 110), fill='#d9533f'); d.point([(131, 99), (137, 99)], fill='#30405c'); d.rectangle((134, 102, 139, 103), fill='#ee7f3a')
    ridge(im, 131, 2, '#e8f4fc', 5, '#ffffff')
    dots(im, '#b4d4ea', 80, 6, 138, 178, PEBBLE); dots(im, '#ffffff', 60, 7, 4, 130, ((0, 0), (1, 0), (0, 1), (1, 1)))
    return im


def desert():
    im = sky(['#4ca4c8', '#8cccd0', '#f0dca8', '#f8c088'])
    d = ImageDraw.Draw(im)
    d.ellipse((60, 22, 92, 54), fill='#fff4d0')
    for x, y, w, h, c in ((150, 62, 60, 60, '#d89a74'), (196, 76, 40, 46, '#c88464'), (22, 74, 46, 48, '#d89a74')):  # テーブルの 岩
        d.polygon([(x, y + h), (x + 5, y), (x + w - 5, y), (x + w, y + h)], fill=c)
        for k in (.25, .55): d.line((x + 4, y + h * k, x + w - 4, y + h * k), fill='#b87058', width=3)
    ridge(im, 108, 9, '#e8b878', 3, '#f8d8a0')
    d = ImageDraw.Draw(im)
    # 水べと やしの木・テント
    for x, h in ((42, 56), (66, 40)):
        d.line([(x, 134), (x + 3, 134 - h * .5), (x + 9, 134 - h)], fill='#8a5a3c', width=5)
        for a, b in ((-17, 6), (-13, -6), (0, -11), (13, -6), (17, 6)): d.line([(x + 9, 134 - h), (x + 9 + a * .6, 130 - h + b * .8), (x + 9 + a, 138 - h + b)], fill='#3f8a5c', width=5)
    d.polygon([(232, 134), (242, 104), (268, 86), (294, 104), (304, 134)], fill='#d9674a')
    for a, b in ((242, 250), (262, 274), (286, 294)): d.polygon([(268, 86), (a, 108), (a - 4, 134), (b + (4 if b > 268 else -2), 134), (b, 108)], fill='#f4e4c0')
    d.polygon([(260, 134), (268, 106), (276, 134)], fill='#4a3040'); d.line((268, 78, 268, 87), fill='#5a3a30', width=2); d.polygon([(269, 78), (280, 81), (269, 84)], fill='#3fb0a4')
    ridge(im, 131, 2, '#ecc880', 5, '#fce4b0')
    d = ImageDraw.Draw(im)
    d.ellipse((92, 136, 176, 152), fill='#48a8b8'); d.ellipse((96, 137, 172, 148), fill='#7cd0d0')
    dots(im, '#cc9c5c', 70, 6, 154, 178, ((0, 0), (1, 0), (2, 0), (3, -1))); dots(im, '#fff0c4', 40, 7, 154, 178, PEBBLE)
    return im


def hoshioka():
    """星ふる おか：天文台と 天の川"""
    im = sky(['#1c2450', '#2e3a74', '#54569a', '#9a7cb0'])
    rng = random.Random(8)
    px = im.load()
    for _ in range(900):  # 天の川
        t = rng.random(); x, y = int(t * W), int(96 - t * 84 + rng.gauss(0, 9))
        if 0 <= y < 110: px[x, y] = rgb(rng.choice(['#8c8cd0', '#b4a8e0', '#e8dcff']))
    dots(im, '#ffffff', 60, 3, 4, 104); dots(im, '#fff2b8', 14, 4, 6, 96, ((0, -1), (-1, 0), (0, 0), (1, 0), (0, 1)))
    d = ImageDraw.Draw(im)
    for x, y in ((92, 22), (206, 48)):  # ながれ星
        d.line((x, y, x + 24, y - 9), fill='#c8c4f8'); d.rectangle((x - 1, y - 1, x + 2, y + 2), fill='#fff8d8')
    ridge(im, 106, 10, '#3c4478', 6, '#5860a0'); ridge(im, 122, 5, '#35507a', 9, '#4c749c')
    d = ImageDraw.Draw(im)
    d.rectangle((254, 92, 304, 134), fill='#c8c4dc'); d.rectangle((254, 92, 304, 97), fill='#8c88b4'); d.pieslice((252, 64, 306, 120), 180, 360, fill='#6c78b8')
    d.polygon([(272, 68), (262, 50), (268, 46), (283, 66)], fill='#e8b04c'); d.rectangle((272, 112, 286, 134), fill='#4a4470')
    for x in (260, 292): d.rectangle((x, 104, x + 6, 112), fill='#ffdc88')
    tree(d, 32, 133, 1.4, '#2c4468', '#3f6480', '#5c8c98', '#3c304c'); tree(d, 72, 133, .8, '#2c4468', '#3f6480', '#5c8c98', '#3c304c')
    ridge(im, 131, 1.5, '#44708c', 5, '#6ca0a8')
    dots(im, '#2f5474', 110, 6, 138, 178, GRASS); dots(im, '#8cc0b8', 40, 7, 138, 178, GRASS); dots(im, '#fff2a8', 14, 9, 140, 176, ((0, 0), (1, 0)))
    return im


def ameyado():
    """あめの まちかど：雨やどりの 店さきと 水たまり"""
    im = sky(['#5c7084', '#74889a', '#90a4ac', '#acbcb8'])
    d = ImageDraw.Draw(im)
    for x, w, h, c in ((-6, 48, 66, '#66788c'), (52, 40, 48, '#728698'), (100, 46, 74, '#5e7086'), (296, 50, 60, '#66788c')):
        d.rectangle((x, 132 - h, x + w, 134), fill=c); d.polygon([(x - 3, 133 - h), (x + w / 2, 118 - h), (x + w + 3, 133 - h)], fill='#4a586c')
        for k in range(x + 8, x + w - 8, 14): d.rectangle((k, 144 - h, k + 6, 152 - h), fill='#ffdc88')
    # 店：ひさしと あかり
    d.rectangle((196, 62, 290, 134), fill='#a8705c'); d.rectangle((190, 58, 296, 65), fill='#6a4450')
    d.rectangle((204, 98, 246, 126), fill='#ffe0a0'); d.rectangle((224, 98, 226, 126), fill='#6a4450'); d.rectangle((256, 96, 280, 134), fill='#5a3c48'); d.rectangle((260, 100, 276, 116), fill='#ffe0a0')
    for k in range(8): d.polygon([(192 + k * 13, 78), (205 + k * 13, 78), (204 + k * 13.4, 92), (190 + k * 13.4, 92)], fill=('#d9533f', '#f4ead4')[k % 2])
    d.rectangle((166, 64, 169, 134), fill='#3c4658'); d.rectangle((160, 52, 175, 66), fill='#ffe69a'); d.polygon([(157, 53), (167, 44), (178, 53)], fill='#3c4658')
    d.pieslice((24, 96, 74, 146), 180, 360, fill='#e0a03c'); d.line((49, 120, 49, 134), fill='#5a3c30', width=2)  # わすれた かさ
    d.rectangle((0, 132, W, H), fill='#76848c'); d.rectangle((0, 132, W, 135), fill='#a4b0b0')
    for r, y in enumerate(range(144, H, 11)):
        d.line((0, y, W, y), fill='#64727c')
        for x in range(r % 2 * 14, W, 28): d.line((x, y, x, y + 11), fill='#64727c')
    for x, y, r in ((70, 160, 30), (226, 152, 24), (300, 170, 20)): d.ellipse((x - r, y - r * .24, x + r, y + r * .24), fill='#a8c8d4'); d.arc((x - r * .5, y - r * .14, x + r * .3, y + r * .12), 0, 360, fill='#e4f4f8')
    rng = random.Random(4)
    for _ in range(110):
        x, y = rng.randrange(W), rng.randrange(0, 150); d.line((x, y, x - 2, y + 7), fill='#c4d8e0')
    return im


# 系統の すみか + 景色だけの すみか（`STAGES`・箱庭の お店で コインと こうかん）
HOMES = {'forest': forest, 'volcano': volcano, 'cat': cat, 'machine': machine, 'bird': bird, 'water': water, 'monster': monster,
         'snow': snow, 'desert': desert, 'hoshioka': hoshioka, 'ameyado': ameyado}
STAGES = ('hoshioka', 'ameyado')


def save(name, data):
    with open(os.path.join(OUT, 'Art', name), 'wb') as f:
        f.write(data)


def export(family):
    """1 つの 系統の 絵と フォントを ぜんぶ つくる（`PETS` `FAMILIES` `HOMES` と `cutout.SCENES` に 入って いる 物）"""
    for i, (name, _) in enumerate(PETS[family]):
        f = pet_frames(family, i)
        data = png(sheet(f), 32)
        save(f'pet_{name}.png', data)
        if i >= 2:
            with open(os.path.join(WEB, f'{name}.png'), 'wb') as w:
                w.write(data)
        font(f'PulsarWalk{name.capitalize()}', walk_loop(f))
        font(f'PulsarCare{name.capitalize()}', care_loop(f))
    f = seed_frames(family)
    save(f'seed_{family}.png', png(sheet(f), 32))
    font(f'PulsarSeed{family.capitalize()}', seed_loop(f))
    export_home(family)


def export_home(family):
    """すみかの 絵だけ"""
    save(f'home_{family}.png', png(pale(HOMES[family]()).convert('RGB'), 64))
    for shape in SIZES:
        save(f'cut_{family}_{shape}.png', png(cutout(family, shape), 48))
        save(f'cut_{family}_{shape}_night.png', png(cutout(family, shape, True), 48))


def main():
    for d in (os.path.join(OUT, 'Art'), os.path.join(OUT, 'Fonts'), WEB):
        os.makedirs(d, exist_ok=True)
    for family in FAMILIES:
        export(family)
    for name in STAGES:
        export_home(name)
    if len(sys.argv) > 1:  # 見本：すみかの 上に ペットと たね
        big = Image.new('RGB', (W * 2 + 8, (H + 8) * 6))
        for k, family in enumerate(HOMES):
            pet = PETS.get(family) and family or 'forest'
            im = pale(HOMES[family]())
            im.alpha_composite(walk_loop(pet_frames(pet, k % 6))[2], (90, 92)); im.alpha_composite(seed_frames(pet)[1], (250, 92))
            big.paste(im.convert('RGB'), (k % 2 * (W + 8), k // 2 * (H + 8)))
        big.save(sys.argv[1])


if __name__ == '__main__':
    main()
