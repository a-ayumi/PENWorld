"""背景が すける 時の 景色：空が 無く、山・木・家の でこぼこが そのまま ふちに なる「うかぶ 箱庭」。
はしは 丸く けずれ、下は 岩が ぎざぎざに のこる。平らな 塗り + ふちどり だけ（陰や つやは つけない）。
1 つの 景色に 4 まい：ま四角 180×180（小・大）/ 横長 340×159（中）× 昼 / 夜（まどの あかりは 夜も 明るい）"""
import math
import random

from PIL import Image, ImageDraw

INK = (30, 24, 34)
SIZES = {'square': (180, 180), 'wide': (340, 159)}


def hexed(c):
    return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) if isinstance(c, str) else tuple(c)


class Scene:
    def __init__(self, shape):
        self.wide = shape == 'wide'
        self.w, self.h = SIZES[shape]
        self.ground = 112 if self.wide else 113
        self.im = Image.new('RGBA', (self.w, self.h))
        self.glow = Image.new('RGBA', (self.w, self.h))

    def x(self, t):
        """0〜1 → 左右の 場所。横長は 右に キーが ならぶ ので、左 7 わりに あつめる"""
        return 12 + t * 212 if self.wide else 24 + min(1, t) * 132

    def layer(self, paint, line=INK):
        """1 まい かいて、まわりを ふちどって かさねる"""
        im = Image.new('RGBA', self.im.size)
        paint(ImageDraw.Draw(im))
        a = im.getchannel('A').load()
        out = im.copy()
        px = out.load()
        for y in range(self.h):
            for x in range(self.w):
                if a[x, y]:
                    continue
                if any(0 <= x + i < self.w and 0 <= y + j < self.h and a[x + i, y + j] for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    px[x, y] = hexed(line) + (255,)
        self.im.alpha_composite(out)

    def lit(self, box, color='#ffdc88'):
        ImageDraw.Draw(self.im).rectangle(box, fill=color)
        ImageDraw.Draw(self.glow).rectangle(box, fill=color)

    def hills(self, peaks, color, line, cap=None, sharp=False):
        """山なみ：peaks = (場所 0〜1, 高さ, はば)。はしへ いくほど 低い"""
        def height(x):
            best = 0
            for t, h, r in peaks:
                d = abs(x - self.x(t)) / r
                if d < 1:
                    best = max(best, h * ((1 - d) if sharp else (0.5 + 0.5 * math.cos(d * math.pi))))
            return best + (math.sin(x * 0.7) + math.sin(x * 0.31)) * (1.6 if sharp else 0.5) * (best > 4)

        def paint(d):
            for x in range(self.w):
                v = height(x)
                if v > 2:
                    top = self.ground - v
                    d.line((x, top, x, self.ground + 8), fill=color)
                    if cap:
                        limit = self.ground - cap[1] + (3 if x // 3 % 2 else 0)
                        if top < limit:
                            d.line((x, top, x, limit), fill=cap[0])
        self.layer(paint, line)

    def land(self, top, side, tuft, seed=3):
        """手前の 地面。上は 草や 砂、下は 岩"""
        rng = random.Random(seed)
        w, h, g = self.w, self.h, self.ground
        mid = h - (17 if self.wide else 20)

        def edge(x):
            return abs(x - w / 2 + 0.5) / (w / 2)

        def paint(d):
            for x in range(1, w - 1):
                e = edge(x)
                up = g + 3 * e ** 6 * 4 + math.sin(x * 0.11) * 1.2
                deep = mid + (h - 3 - mid) * (1 - e ** 5) + (math.sin(x * 0.45) + math.sin(x * 0.17 + 1)) * 2.4 - 26 * e ** 14
                deep = min(h - 2, deep)
                d.line((x, up, x, deep), fill=side)
                d.line((x, up, x, min(deep, mid - 9 * e ** 6 + (x * 7 % 5 > 2) * 2)), fill=top)
        self.layer(paint)
        d = ImageDraw.Draw(self.im)
        for _ in range(self.w // 7):
            x, y = rng.randrange(16, w - 16), rng.randrange(g + 8, mid - 8)
            for i, j in ((0, 0), (-1, -1), (1, -2)):
                d.point((x + i, y + j), fill=tuft)

    def tree(self, t, s=1.0, leaf='#4f8f4a', light='#7db858', trunk='#7a4e34'):
        x, y = self.x(t), self.ground + 5
        self.layer(lambda d: d.rectangle((x - 2.5 * s, y - 18 * s, x + 2.5 * s, y), fill=trunk))

        def crown(d):
            for i, j, r in ((-9, -20, 9), (9, -20, 9), (0, -31, 12)):
                d.ellipse((x + (i - r) * s, y + (j - r) * s, x + (i + r) * s, y + (j + r) * s), fill=leaf)
            d.ellipse((x - 8 * s, y - 39 * s, x + 2 * s, y - 31 * s), fill=light)
        self.layer(crown)

    def house(self, t, wall, roof, w=34, h=24, up=16, window=True, door=True, chimney=False):
        x, y = self.x(t) - w / 2, self.ground + 5
        if chimney:
            self.layer(lambda d: d.rectangle((x + w - 11, y - h - up - 3, x + w - 5, y - h), fill=wall))
        self.layer(lambda d: d.rectangle((x, y - h, x + w, y), fill=wall))
        self.layer(lambda d: d.polygon([(x - 5, y - h), (x + w / 2, y - h - up), (x + w + 5, y - h)], fill=roof))
        d = ImageDraw.Draw(self.im)
        if door:
            d.rectangle((x + 5, y - 15, x + 12, y), fill=INK)
        if window:
            self.lit((x + w - 13, y - h + 8, x + w - 6, y - h + 14))


def forest(s):
    s.hills([(.2, 62, 60), (.62, 80, 66), (.98, 48, 50)], '#86b89a', '#4c7a68')
    s.hills([(.0, 24, 40), (.42, 34, 56), (.85, 30, 56)], '#6aa86a', '#3f7048')
    s.tree(.02, 1.1); s.tree(.2, .8)
    s.house(.86, '#a8703f', '#b84a3a', chimney=True)
    s.tree(1.04, 1.25)
    if s.wide: s.tree(1.26, .9); s.tree(1.38, 1.2)
    s.land('#7ab85a', '#96623e', '#4f8f42')


def volcano(s):
    s.hills([(.1, 40, 44), (.4, 52, 50)], '#8a4a50', '#4e2830', sharp=True)
    s.hills([(.78, 92, 58)], '#5e3440', INK, cap=('#ff9a3a', 74), sharp=True)
    cx, g = s.x(.78), s.ground
    d = ImageDraw.Draw(s.im)
    d.line([(cx, g - 74), (cx - 4, g - 52), (cx + 4, g - 34), (cx - 1, g)], fill='#ff7a30', width=4)
    ImageDraw.Draw(s.glow).line([(cx, g - 74), (cx - 4, g - 52), (cx + 4, g - 34), (cx - 1, g)], fill='#ff7a30', width=4)
    for t, h in ((.0, 46), (.15, 30), (1.06, 34)) + (((1.3, 44),) if s.wide else ()):
        x, y = s.x(t), g + 5
        s.layer(lambda d: d.polygon([(x - 13, y), (x - 6, y - h), (x + 3, y - h + 5), (x + 13, y)], fill='#7a4844'))
    s.land('#b8744e', '#5a3a44', '#8a4e3c')


def cat(s):
    rows = [(.0, 26, 40, '#7a5f80'), (.2, 30, 24, '#6a5a88'), (.42, 32, 52, '#5c5684'), (.63, 28, 34, '#7a5f80'), (.84, 34, 58, '#6a5a88'), (1.04, 26, 30, '#5c5684')]
    if s.wide: rows += [(1.24, 30, 44, '#7a5f80'), (1.4, 26, 26, '#6a5a88')]
    for t, w, h, c in rows:
        s.house(t, c, '#4a3e68', w=w, h=h, up=15, door=h < 40, chimney=h in (40, 34))
    s.land('#a06a78', '#5a4668', '#c89098')


def machine(s):
    y = s.ground + 5
    for t, w, h, c in ((.1, 12, 74, '#8e9a9a'), (.27, 12, 56, '#8e9a9a'), (.92, 14, 84, '#a8743c')) + (((1.3, 13, 62, '#8e9a9a'),) if s.wide else ()):
        x = s.x(t)
        s.layer(lambda d: d.rectangle((x - w / 2, y - h, x + w / 2, y), fill=c))
        s.layer(lambda d: d.rectangle((x - w / 2 - 2, y - h, x + w / 2 + 2, y - h + 6), fill='#5c6a74'))
        s.lit((x - 2, y - h + 12, x + 1, y - h + 15), '#ff8a5a')
    cx, r = s.x(.56), 24

    def gear(d):
        for k in range(8):
            a = k * math.pi / 4 + .2
            d.line((cx, y - 48, cx + math.cos(a) * (r + 7), y - 48 + math.sin(a) * (r + 7)), fill='#d09a4c', width=9)
        d.ellipse((cx - r, y - 48 - r, cx + r, y - 48 + r), fill='#d09a4c')
    s.layer(gear)
    ImageDraw.Draw(s.im).ellipse((cx - 10, y - 58, cx + 10, y - 38), fill='#6e5638', outline=INK)

    def shed(d):
        n, x0, x1 = 6 if s.wide else 4, s.x(-.04), s.x(1.42 if s.wide else 1.04)
        step = (x1 - x0) / n
        for k in range(n):  # のこぎり屋根
            d.polygon([(x0 + k * step, y), (x0 + k * step, y - 38), (x0 + (k + 1) * step, y - 25), (x0 + (k + 1) * step, y)], fill='#5e7480')
    s.layer(shed)
    for k in range(6 if s.wide else 4):
        x = s.x(.06) + k * (s.w - 24) / (6 if s.wide else 4)
        s.lit((x, y - 20, x + 9, y - 13), '#8af0d0')
    s.land('#98a4a4', '#56626c', '#e0b440')


def bird(s):
    def cloud(t, up, k):
        x, y = s.x(t), s.ground - up
        s.layer(lambda d: [d.ellipse((x + (i - r) * k, y + (j - r * .8) * k, x + (i + r) * k, y + (j + r * .8) * k), fill='#f4fafc') for i, j, r in ((-12, 0, 9), (0, -5, 12), (13, 0, 10))], '#7aa4c0')
    cloud(.12, 66, 1); cloud(.9, 84, .8)
    s.hills([(.3, 40, 50), (.7, 58, 56)], '#a8d4e4', '#6a9cb8')
    s.tree(.04, 1.35, '#4f9a58', '#90cc70', '#8a5e40'); s.tree(.98, 1.8, '#3f8a58', '#80c068', '#8a5e40')
    s.house(.99, '#c89058', '#d86a4a', w=24, h=18, up=12, door=False)
    if s.wide: s.tree(1.32, 1.3, '#4f9a58', '#90cc70', '#8a5e40'); cloud(1.3, 80, .8)
    s.land('#7cc060', '#8a6a5a', '#4f9a48')


def water(s):
    s.hills([(.25, 50, 54), (.72, 66, 56)], '#3a86ac', '#235a80', sharp=True)
    y = s.ground + 5

    def coral(t, h, c, tip):
        x = s.x(t)

        def paint(d):
            for i, k in ((0, 1), (-10, .66), (11, .76), (-19, .4), (19, .46)):
                d.line((x, y, x + i, y - h * k * .5, x + i, y - h * k), fill=c, width=6)
                d.ellipse((x + i - 4, y - 4 - h * k, x + i + 4, y + 4 - h * k), fill=tip)
        s.layer(paint)

    def weed(t, h):
        x = s.x(t)
        s.layer(lambda d: d.line([(x + math.sin(k * .9) * 5, y - k * h / 8) for k in range(9)], fill='#4cae7c', width=5))
    weed(.22, 48); weed(.3, 34); weed(.72, 52); coral(.06, 58, '#e8788a', '#ffb8b8'); coral(.95, 74, '#d868a0', '#ffa8d0')
    if s.wide: weed(1.16, 50); coral(1.34, 50, '#f0a860', '#ffd8a0')
    s.land('#ecd8a0', '#3a7c90', '#c0a468')


def monster(s):
    s.hills([(.3, 54, 56), (.8, 44, 50)], '#56447a', '#2c2244')
    y = s.ground + 5

    def bare(t, k):
        x = s.x(t)

        def paint(d):
            for pts, w in (([(0, 0), (-2, -30), (3, -60)], 6), ([(-1, -26), (-15, -44), (-16, -58)], 4), ([(1, -36), (14, -50), (22, -50)], 4), ([(3, -56), (10, -72)], 3)):
                d.line([(x + a * k, y + b * k) for a, b in pts], fill='#5a4660', width=max(2, int(w * k)))
        s.layer(paint)

    def shroom(t, k, c, dot):
        x = s.x(t)
        s.layer(lambda d: d.rectangle((x - 4 * k, y - 28 * k, x + 4 * k, y), fill='#d8cad4'))
        s.layer(lambda d: d.chord((x - 21 * k, y - 50 * k, x + 21 * k, y - 10 * k), 180, 360, fill=c))
        for a, b in ((-10, -37), (1, -43), (11, -36)):
            s.lit((x + a * k - 2, y + b * k - 2, x + a * k + 1, y + b * k + 1), dot)
    bare(.04, 1.05); shroom(.24, .8, '#4a8a90', '#a8f0e0'); shroom(.66, 1.0, '#4a8a90', '#a8f0e0'); shroom(.92, 1.5, '#a84a8a', '#ffb0dc')
    if s.wide: bare(1.2, 1); shroom(1.36, 1, '#a84a8a', '#ffb0dc')
    s.land('#7a6a94', '#463a60', '#4e4468')


def snow(s):
    s.hills([(.18, 58, 46), (.6, 84, 56), (1.0, 52, 42)], '#7ca4cc', '#486c94', cap=('#ffffff', 40), sharp=True)
    y = s.ground + 5

    def pine(t, k):
        x = s.x(t)
        s.layer(lambda d: d.rectangle((x - 2 * k, y - 9 * k, x + 2 * k, y), fill='#6a4a3c'))
        for up, w in ((6, 14), (18, 11), (29, 8)):
            s.layer(lambda d: d.polygon([(x - w * k, y - up * k), (x, y - (up + 18) * k), (x + w * k, y - up * k)], fill='#4c8c7c'))
            ImageDraw.Draw(s.im).polygon([(x - w * .4 * k, y - (up + 10) * k), (x, y - (up + 16.5) * k), (x + w * .4 * k, y - (up + 10) * k)], fill='#ffffff')
    pine(.02, 1.4); pine(.2, 1.0)
    x = s.x(.82)
    s.layer(lambda d: d.chord((x - 31, y - 38, x + 31, y + 38), 180, 360, fill='#f4faff'), '#486c94')
    s.layer(lambda d: d.chord((x - 11, y - 20, x + 11, y + 20), 180, 360, fill='#4a5a80'))
    s.lit((x - 3, y - 9, x + 3, y - 2), '#ffc860')
    pine(1.1, 1.2)
    if s.wide: pine(1.36, 1.5)
    s.land('#eef8ff', '#6c8cb0', '#a8cce4')


def desert(s):
    y = s.ground + 5
    for t, w, h, c in ((.34, 54, 62, '#d89a74'), (.62, 40, 46, '#c88464')) + (((1.32, 46, 54, '#d89a74'),) if s.wide else ()):
        x = s.x(t)
        s.layer(lambda d: d.polygon([(x - w / 2, y), (x - w / 2 + 5, y - h), (x + w / 2 - 5, y - h), (x + w / 2, y)], fill=c), '#6a3c38')
        for k in (.3, .55): ImageDraw.Draw(s.im).line((x - w / 2 + 5, y - h * k, x + w / 2 - 5, y - h * k), fill='#b06a50', width=3)
    s.hills([(.0, 22, 40), (.5, 16, 50), (1.0, 20, 44)], '#f0c884', '#a8743c')

    def palm(t, h):
        x = s.x(t)
        s.layer(lambda d: d.line([(x, y), (x + 3, y - h * .5), (x + 9, y - h)], fill='#8a5a3c', width=6))
        s.layer(lambda d: [d.line([(x + 9, y - h), (x + 9 + a * .6, y - h - 4 + b * .8), (x + 9 + a, y - h + 4 + b)], fill='#4c9c68', width=6) for a, b in ((-18, 6), (-14, -6), (0, -12), (14, -6), (18, 6))])
    palm(.02, 60); palm(.17, 40)
    if s.wide: palm(1.12, 52)
    x = s.x(.86)
    s.layer(lambda d: d.polygon([(x - 28, y), (x - 21, y - 24), (x, y - 40), (x + 21, y - 24), (x + 28, y)], fill='#d9674a'))
    d = ImageDraw.Draw(s.im)
    for m in (-1, 1): d.polygon([(x, y - 38), (x + 10 * m, y - 24), (x + 12 * m, y), (x + 20 * m, y), (x + 16 * m, y - 25)], fill='#f4e4c0')
    d.polygon([(x - 7, y), (x, y - 22), (x + 7, y)], fill='#4a3040'); s.lit((x - 1, y - 9, x + 1, y - 4), '#ffc860')
    s.land('#f0cc88', '#a8683c', '#c89858')


def hoshioka(s):
    s.hills([(.2, 46, 56), (.62, 60, 60), (1.0, 40, 50)], '#6470b0', '#343c74')
    s.tree(.03, 1.3, '#4c7c94', '#7cb0b0', '#4c3c5c'); s.tree(.22, .8, '#4c7c94', '#7cb0b0', '#4c3c5c')
    x, y = s.x(.78), s.ground + 5
    s.layer(lambda d: d.polygon([(x - 6, y - 56), (x - 18, y - 78), (x - 11, y - 82), (x + 5, y - 58)], fill='#e8b04c'))
    s.layer(lambda d: d.pieslice((x - 28, y - 66, x + 28, y - 10), 180, 360, fill='#7c8cd0'))
    s.layer(lambda d: d.rectangle((x - 25, y - 38, x + 25, y), fill='#dcd8ec'))
    ImageDraw.Draw(s.im).rectangle((x - 6, y - 19, x + 6, y), fill='#4a4470')
    for a in (-19, 12): s.lit((x + a, y - 28, x + a + 7, y - 20))
    for t, up, k in ((.4, 86, 5), (.08, 74, 3.4)) + (((1.2, 80, 5),) if s.wide else ()):  # うかぶ 星
        q, v = s.x(t), s.ground - up
        star = [(q + math.sin(i * math.pi / 5) * k * (1 if i % 2 == 0 else .45) * 1.6, v - math.cos(i * math.pi / 5) * k * (1 if i % 2 == 0 else .45) * 1.6) for i in range(10)]
        s.layer(lambda d: d.polygon(star, fill='#ffe07a')); s.lit((q - 1, v - 1, q + 1, v + 1), '#fff8d8')
    if s.wide: s.tree(1.3, 1.2, '#4c7c94', '#7cb0b0', '#4c3c5c')
    s.land('#5c94a0', '#4c4878', '#8cc8b8')


def ameyado(s):
    y = s.ground + 5
    for t, w, h, c in ((.02, 32, 50, '#7488a0'), (.26, 30, 66, '#66788e'), (.46, 26, 40, '#7488a0')) + (((1.36, 34, 56, '#7488a0'),) if s.wide else ()):
        s.house(t, c, '#4a586c', w=w, h=h, up=14, door=False)
    x = s.x(.84)
    s.layer(lambda d: d.rectangle((x - 30, y - 58, x + 30, y), fill='#b87c64'))
    s.layer(lambda d: d.rectangle((x - 34, y - 62, x + 34, y - 56), fill='#6a4450'))
    s.lit((x - 24, y - 28, x + 2, y - 9), '#ffe0a0'); s.lit((x + 11, y - 26, x + 21, y - 15), '#ffe0a0')
    d = ImageDraw.Draw(s.im)
    d.rectangle((x - 12, y - 28, x - 11, y - 9), fill='#6a4450'); d.rectangle((x + 9, y - 14, x + 23, y), fill='#5a3c48')
    s.layer(lambda d: d.polygon([(x - 31, y - 46), (x + 31, y - 46), (x + 36, y - 33), (x - 36, y - 33)], fill='#f4ead4'))
    for k in range(4): ImageDraw.Draw(s.im).polygon([(x - 31 + k * 16, y - 46), (x - 23 + k * 16, y - 46), (x - 27 + k * 18, y - 33), (x - 36 + k * 18, y - 33)], fill='#d9533f')
    q = s.x(.6)
    s.layer(lambda d: d.rectangle((q - 1, y - 52, q + 2, y), fill='#3c4658')); s.layer(lambda d: d.polygon([(q - 9, y - 63), (q, y - 71), (q + 10, y - 63)], fill='#3c4658')); s.layer(lambda d: d.rectangle((q - 6, y - 63, q + 7, y - 51), fill='#ffe69a')); s.lit((q - 6, y - 63, q + 7, y - 51), '#ffe69a')
    u = s.x(.14)  # わすれた かさ
    s.layer(lambda d: d.line((u, y - 26, u, y), fill='#5a3c30', width=3))
    s.layer(lambda d: d.polygon([(u - 21, y - 22), (u - 15, y - 34), (u, y - 41), (u + 15, y - 34), (u + 21, y - 22), (u + 14, y - 25), (u + 7, y - 21), (u, y - 25), (u - 7, y - 21), (u - 14, y - 25)], fill='#f0b048'))
    s.land('#8c9ca4', '#56626c', '#b8d4dc')


SCENES = {f.__name__: f for f in (forest, volcano, cat, machine, bird, water, monster, snow, desert, hoshioka, ameyado)}


def pale(im, amount=0.42, tint=(246, 246, 240)):
    """背景を うすく する：キャラクターの 濃い ふちどりと 色が 前に 出る ように"""
    *rgb, a = im.convert('RGBA').split()
    rgb = [c.point(lambda v, t=t: int(v + (t - v) * amount)) for c, t in zip(rgb, tint)]
    return Image.merge('RGBA', (*rgb, a))


def cutout(family, shape, night=False):
    s = Scene(shape)
    SCENES[family](s)
    if not night:
        return pale(s.im)
    # 夜も 暗く しすぎない（黒い 子が 見える 明るさ）
    r, g, b, a = pale(s.im, 0.3).split()
    im = Image.merge('RGBA', (r.point(lambda v: int(v * .46 + 40)), g.point(lambda v: int(v * .46 + 44)), b.point(lambda v: int(v * .5 + 84)), a))
    # あかりは 手前の 地面に かくれた 所を のぞいて そのまま
    day, glow, out = s.im.load(), s.glow.load(), im.load()
    for y in range(s.h):
        for x in range(s.w):
            if glow[x, y][3] and glow[x, y][:3] == day[x, y][:3]:
                out[x, y] = day[x, y]
    return im


if __name__ == '__main__':
    import sys
    sheet = Image.new('RGB', (max(7, len(SCENES)) * 188, 188 * 2 + 170 * 2), (150, 176, 206))
    for i, name in enumerate(SCENES):
        for r, night in enumerate((False, True)):
            im = cutout(name, 'square', night); sheet.paste(im, (i * 188, r * 188), im)
        im = cutout(name, 'wide', i % 2 > 0).convert('RGBA'); sheet.paste(im, (i % 6 * 345, 376 + i // 6 * 165), im)
    sheet.save(sys.argv[1])
