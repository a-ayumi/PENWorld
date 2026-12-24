"""前の ウィジェットの タッチ（太い こい ふち・平らな 塗り・3 段の かげ・少ない 色）で 描く 道具と 見本"""
import math, sys
from PIL import Image, ImageDraw, ImageFont
N, K = 48, 10
INK = (16, 24, 28)
RAMP = {  # くらい・ふつう・あかるい
    'moss': ('#2f5a3c', '#4f8a4a', '#86b85a'), 'leaf': ('#3f7d3a', '#74ad45', '#b5d465'), 'bark': ('#5a3526', '#8a5433', '#b87a48'),
    'cream': ('#c9ae7f', '#efdfb8', '#fff6dc'), 'stone': ('#4a5560', '#7a8792', '#aab6bb'), 'rust': ('#93391f', '#cf5a2c', '#ee8a4a'),
    'gold': ('#b27a1e', '#f0b33a', '#ffe08a'), 'teal': ('#1f5158', '#35828a', '#6fb9b4'), 'dark': ('#2a1f22', '#43302f', '#5e4640'),
}
hexc = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
def spline(pts, n=10):
    out = []; m = len(pts)
    for i in range(m):
        a, b, c, d = (pts[(i + j) % m] for j in (-1, 0, 1, 2))
        for s in range(n):
            t = s / n
            out.append(tuple(.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in (0, 1)))
    return out
class Pic:
    def __init__(s): s.px = {}
    def mask(s, f):
        im = Image.new('L', (N * K, N * K)); f(ImageDraw.Draw(im)); im = im.resize((N, N), Image.BOX); p = im.load()
        return {(x, y) for x in range(N) for y in range(N) if p[x, y] > 120}
    def put(s, m, ramp, sh=2, li=1, line=True):
        lo, mid, hi = (hexc(c) for c in RAMP[ramp])
        if line:  # 重なる 所の 中の 線（ふちより すこし うすい）
            ink = tuple(int(c * .45) for c in lo)
            for x, y in m:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    q = (x + dx, y + dy)
                    if q not in m and q in s.px: s.px[q] = ink
        for x, y in m:
            dark = any((x + d, y + d) not in m for d in range(1, sh + 1)) or (x, y + sh) not in m
            light = li and any((x - d, y - d) not in m for d in range(1, li + 1)) and (x, y - li - 1) not in m
            s.px[x, y] = hi if light else lo if dark else mid
    def blob(s, pts, ramp, **k): s.put(s.mask(lambda d: d.polygon([(x * K, y * K) for x, y in spline(pts)], fill=255)), ramp, **k)
    def poly(s, pts, ramp, **k): s.put(s.mask(lambda d: d.polygon([(x * K, y * K) for x, y in pts], fill=255)), ramp, **k)
    def oval(s, x, y, rx, ry, ramp, **k): s.put(s.mask(lambda d: d.ellipse([(x - rx) * K, (y - ry) * K, (x + rx) * K, (y + ry) * K], fill=255)), ramp, **k)
    def limb(s, pts, w0, w1, ramp, **k):
        def f(d):
            for i in range(len(pts) - 1):
                for j in range(31):
                    t = j / 30; u = (i + t) / (len(pts) - 1); r = (w0 + (w1 - w0) * u) / 2
                    x, y = (pts[i][q] + (pts[i + 1][q] - pts[i][q]) * t for q in (0, 1))
                    d.ellipse([(x - r) * K, (y - r) * K, (x + r) * K, (y + r) * K], fill=255)
        s.put(s.mask(f), ramp, **k)
    def dots(s, pts, c):
        for x, y in pts: s.px[x, y] = hexc(c)
    def rows(s, x, y, rows, pal):
        for j, r in enumerate(rows):
            for i, ch in enumerate(r):
                if ch in pal: s.px[x + i, y + j] = hexc(pal[ch])
    def image(s):
        im = Image.new('RGBA', (N, N)); p = im.load()
        for (x, y) in list(s.px):
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                q = (x + dx, y + dy)
                if q not in s.px and 0 <= q[0] < N and 0 <= q[1] < N: p[q] = INK + (255,)
        for (x, y), c in s.px.items():
            if 0 <= x < N and 0 <= y < N: p[x, y] = c + (255,)
        return im
EYE = {'k': '#10181c', 'w': '#ffffff', 'o': '#f0b33a'}
def leaf(p, x, y, dx, dy, w=3, ramp='leaf'):
    nx, ny = -dy, dx; l = math.hypot(dx, dy); nx, ny = nx / l * w, ny / l * w
    p.blob([(x, y), (x + dx * .4 + nx, y + dy * .4 + ny), (x + dx, y + dy), (x + dx * .4 - nx, y + dy * .4 - ny)], ramp)

def seedling(st):  # うまれたて：どんぐりの ような まるい子
    p = Pic(); b = st
    p.limb([(24, 24 + b), (24, 16 + b)], 2, 2, 'moss'); leaf(p, 24, 17 + b, -9, -4); leaf(p, 24, 17 + b, 9, -5)
    for x in (18 - st, 30 + st): p.oval(x, 42, 3, 2, 'bark')
    p.blob([(24, 23 + b), (35, 27 + b), (36, 36 + b), (30, 42), (18, 42), (12, 36 + b), (13, 27 + b)], 'cream')
    p.blob([(24, 20 + b), (34, 23 + b), (37, 29 + b), (30, 30 + b), (24, 28 + b), (18, 30 + b), (11, 29 + b), (14, 23 + b)], 'bark')
    for x in (23, 31): p.rows(x, 32 + b, ['kk', 'wk', 'kk'] if False else ['wk', 'kk', 'kk'], EYE)
    p.dots([(27, 36 + b), (28, 36 + b)], '#10181c'); p.dots([(21, 36 + b), (22, 36 + b), (34, 36 + b)], '#ee8a4a')
    return p
def cub(st):  # こども：葉っぱの しっぽの 子
    p = Pic(); b = -st
    leaf(p, 13, 33, -9, -13, 5); p.dots([(11, 30), (10, 27), (9, 25), (8, 23)], '#3f7d3a')
    for x, f in ((17, -2), (31, 2)): p.limb([(x, 34), (x + f * st, 42)], 6, 5, 'dark')
    p.blob([(12, 32 + b), (17, 26 + b), (28, 26 + b), (34, 31 + b), (32, 38 + b), (22, 40 + b), (13, 38 + b)], 'bark')
    for x, f in ((20, 2), (28, -2)): p.limb([(x, 35), (x + f * st, 42)], 6, 6, 'bark'); p.oval(x + f * st + 1, 42.5, 3, 1.6, 'cream', sh=1)
    p.poly([(21, 17 + b), (20, 7 + b), (28, 13 + b)], 'bark'); p.poly([(33, 13 + b), (39, 6 + b), (40, 17 + b)], 'bark')
    p.blob([(20, 20 + b), (25, 12 + b), (35, 11 + b), (41, 18 + b), (43, 25 + b), (38, 30 + b), (26, 30 + b), (20, 26 + b)], 'bark')
    p.blob([(31, 24 + b), (37, 21 + b), (44, 24 + b), (42, 29 + b), (35, 30 + b)], 'cream')
    p.blob([(25, 13 + b), (30, 10 + b), (36, 12 + b), (35, 17 + b), (31, 15 + b), (27, 18 + b)], 'moss')
    leaf(p, 31, 12 + b, 2, -8, 2.4)
    p.rows(29, 19 + b, ['wkk', 'kkk', 'kkk', 'kkk'], EYE); p.rows(39, 19 + b, ['wk', 'kk', 'kk'], EYE)
    p.rows(42, 23 + b, ['kkk', '.k.'], EYE); p.dots([(37, 27 + b), (38, 28 + b), (39, 28 + b), (40, 27 + b)], '#10181c')
    return p
def brute(st):  # ちから：木の こぶしの 大ぐま
    p = Pic(); b = -st
    p.limb([(16, 30), (13 - 2 * st, 42)], 9, 8, 'dark'); p.limb([(38, 20 + b), (43 + st, 31)], 7, 9, 'dark')
    p.blob([(8, 26 + b), (10, 13 + b), (22, 8 + b), (34, 13 + b), (36, 26 + b), (31, 36 + b), (18, 38 + b), (10, 34 + b)], 'bark')
    p.blob([(22, 24 + b), (31, 20 + b), (35, 27 + b), (30, 35 + b), (22, 34 + b)], 'cream')
    p.limb([(26, 34), (28 + 2 * st, 42)], 9, 9, 'bark'); p.oval(30 + 2 * st, 43, 5, 2, 'cream', sh=1)
    p.blob([(7, 20 + b), (11, 8 + b), (22, 5 + b), (29, 10 + b), (24, 14 + b), (19, 13 + b), (15, 20 + b), (10, 25 + b)], 'moss')
    leaf(p, 13, 9 + b, -6, -6, 2.5); leaf(p, 18, 7 + b, 0, -6, 2.5)
    p.blob([(24, 12 + b), (30, 7 + b), (39, 9 + b), (44, 15 + b), (41, 21 + b), (31, 22 + b), (25, 18 + b)], 'bark')
    p.oval(28, 8 + b, 3, 3, 'bark'); p.blob([(35, 16 + b), (41, 13 + b), (46, 16 + b), (43, 21 + b), (36, 21 + b)], 'cream')
    p.rows(33, 12 + b, ['kk..', 'wwkk', '.wk.'], EYE); p.rows(44, 14 + b, ['kk', 'kk'], EYE)
    p.dots([(38, 19 + b), (39, 20 + b), (40, 20 + b), (41, 20 + b), (42, 19 + b)], '#10181c'); p.dots([(40, 21 + b)], '#ffffff')
    p.limb([(17, 19 + b), (20 + 2 * st, 28 + b)], 9, 9, 'bark'); p.blob([(14 + 2 * st, 27 + b), (20 + 2 * st, 24 + b), (27 + 2 * st, 27 + b), (27 + 2 * st, 35 + b), (20 + 2 * st, 38 + b), (14 + 2 * st, 34 + b)], 'dark')
    for r, c in ((5.2, 'cream'), (3.2, 'gold'), (1.6, 'cream')): p.oval(20.5 + 2 * st, 31 + b, r, r, c, sh=1, li=0)
    return p
def hill(st):  # まもり：石の 灯ろうを せおう いのしし
    p = Pic(); b = -st
    p.limb([(6, 31 + b), (2, 27 + b), (4, 24 + b)], 2.4, 1.8, 'dark')
    for x, f in ((14, -2), (29, 2)): p.limb([(x, 34), (x + f * st, 42)], 7, 6, 'dark')
    # 灯ろう
    p.oval(18, 5 + b, 2.4, 2.6, 'stone'); p.poly([(5, 15 + b), (11, 9 + b), (18, 6 + b), (25, 9 + b), (31, 15 + b), (27, 16 + b), (9, 16 + b)], 'stone')
    p.poly([(11, 15 + b), (25, 15 + b), (25, 24 + b), (11, 24 + b)], 'stone'); p.poly([(14, 17 + b), (22, 17 + b), (22, 23 + b), (14, 23 + b)], 'gold', sh=1)
    p.dots([(18, y + b) for y in range(17, 23)] + [(x, 20 + b) for x in range(14, 22)], '#4a5560')
    p.poly([(8, 23 + b), (28, 23 + b), (30, 27 + b), (6, 27 + b)], 'stone')
    p.blob([(20, 7 + b), (26, 9 + b), (32, 15 + b), (28, 18 + b), (25, 14 + b), (21, 13 + b)], 'moss')
    p.blob([(4, 32 + b), (9, 26 + b), (28, 25 + b), (37, 26 + b), (38, 35 + b), (30, 39 + b), (10, 39 + b)], 'bark')
    p.blob([(5, 29 + b), (10, 25 + b), (22, 25 + b), (30, 24 + b), (34, 28 + b), (28, 31 + b), (22, 28 + b), (16, 32 + b), (10, 28 + b)], 'moss')
    for x, f in ((11, 2), (31, -2)): p.limb([(x, 35), (x + f * st, 42)], 7.5, 7, 'bark'); p.oval(x + f * st + .6, 43, 4, 1.6, 'stone', sh=1)
    p.poly([(31, 24 + b), (31, 17 + b), (37, 22 + b)], 'bark')
    p.blob([(29, 27 + b), (34, 21 + b), (41, 22 + b), (46, 28 + b), (45, 34 + b), (38, 37 + b), (31, 35 + b)], 'bark')
    p.blob([(40, 29 + b), (45, 27 + b), (47, 31 + b), (45, 35 + b), (40, 35 + b)], 'cream')
    p.limb([(38, 35 + b), (43, 34 + b), (44, 30 + b)], 2.6, 1.6, 'cream', sh=1)
    p.rows(35, 25 + b, ['kk..', 'wwkk', '.wk.'], EYE); p.dots([(46, 29 + b), (46, 31 + b)], '#10181c')
    return p
def antler(p, x, y, s, ramp='bark', w=2.2):
    p.limb([(x, y), (x - 3 * s, y - 6), (x - 2 * s, y - 13)], w + .6, w - .6, ramp); p.limb([(x - 3 * s, y - 6), (x - 8 * s, y - 10)], w, w - .8, ramp); p.limb([(x - 2.4 * s, y - 9), (x + 3 * s, y - 13)], w, w - .8, ramp)
def deer(st):  # こころ：灯の 実を さげた しか
    p = Pic(); b = -st
    antler(p, 36, 15 + b, -.8)
    leaf(p, 9, 25 + b, -6, -5, 2.6, 'cream')
    for x, f in ((13, -4), (27, 5)): p.limb([(x, 31), (x + f * st, 36), (x + f * st * 1.2, 43)], 4.4, 2.6, 'dark')
    p.blob([(8, 26 + b), (14, 22 + b), (26, 23 + b), (32, 18 + b), (36, 21 + b), (33, 31 + b), (26, 34 + b), (12, 34 + b)], 'teal')
    p.blob([(27, 24 + b), (33, 20 + b), (36, 24 + b), (33, 31 + b), (28, 32 + b)], 'cream')
    for x, f in ((11, 4), (30, -4)): p.limb([(x, 31), (x + f * st, 37), (x + f * st * .8, 43)], 5, 2.8, 'teal'); p.oval(x + f * st * .8 + .5, 43.4, 2, 1.4, 'dark', sh=1)
    leaf(p, 31, 14 + b, -7, 0, 2, 'teal')
    p.blob([(30, 14 + b), (34, 10 + b), (39, 11 + b), (45, 17 + b), (43, 20 + b), (36, 21 + b), (31, 19 + b)], 'teal')
    p.blob([(39, 17 + b), (43, 15 + b), (46, 18 + b), (43, 20 + b), (39, 20 + b)], 'cream')
    antler(p, 33, 12 + b, 1)
    p.rows(36, 13 + b, ['kk', 'wk', 'kk'], EYE); p.dots([(45, 16 + b)], '#10181c')
    for x, y in ((25, 4), (31, 3)): p.dots([(x, y + b)], '#5a3526'); p.oval(x + .5, y + 2.6 + b, 2, 2, 'gold', sh=1)
    p.dots([(14, 26 + b), (18, 25 + b), (21, 28 + b), (16, 29 + b)], '#fff6dc')
    return p
def elder(st):  # ぬし：背中に 大木を のせた 森の あるじ
    p = Pic(); b = -st
    p.limb([(17, 25 + b), (15, 14 + b)], 5, 3.6, 'dark')
    for x, y, r, c in ((8, 13, 6, 'moss'), (22, 12, 6, 'moss'), (15, 7, 7, 'leaf'), (10, 9, 4.4, 'leaf')): p.oval(x, y + b, r, r * .82, c)
    for x, y in ((9, 15), (20, 13), (15, 9), (23, 10)): p.dots([(x, y + b), (x + 1, y + b)], '#f0b33a')
    for x, f in ((10, -3), (28, 4)): p.limb([(x, 32), (x + f * st, 43)], 6.5, 5, 'dark')
    p.blob([(4, 29 + b), (9, 22 + b), (20, 21 + b), (29, 17 + b), (35, 21 + b), (34, 33 + b), (26, 37 + b), (9, 37 + b)], 'bark')
    p.blob([(5, 26 + b), (11, 20 + b), (21, 20 + b), (28, 16 + b), (33, 20 + b), (28, 25 + b), (22, 23 + b), (17, 28 + b), (12, 24 + b), (7, 30 + b)], 'moss')
    p.blob([(27, 25 + b), (33, 21 + b), (37, 26 + b), (35, 34 + b), (31, 38 + b), (28, 33 + b)], 'cream')
    for x, f in ((13, 3), (31, -3)): p.limb([(x, 33), (x + f * st, 43)], 7, 6.4, 'bark'); p.oval(x + f * st + .6, 43.6, 3.8, 1.6, 'gold', sh=1)
    antler(p, 40, 15 + b, -.8, 'gold', 2.6)
    p.blob([(29, 16 + b), (34, 12 + b), (40, 13 + b), (46, 19 + b), (44, 24 + b), (37, 25 + b), (31, 22 + b)], 'bark')
    p.blob([(38, 21 + b), (43, 18 + b), (47, 21 + b), (44, 25 + b), (39, 25 + b)], 'cream')
    antler(p, 33, 14 + b, 1, 'gold', 2.6)
    p.rows(35, 16 + b, ['kk..', 'ookk', '.ok.'], EYE); p.dots([(46, 19 + b), (45, 19 + b), (41, 23 + b), (42, 23 + b), (43, 23 + b)], '#10181c')
    return p
FORMS = [('うまれたて', seedling), ('こども', cub), ('おとな：ちから', brute), ('おとな：まもり', hill), ('おとな：こころ', deer), ('ぬし', elder)]
if __name__ == '__main__':
    S = sys.argv[1]; old = sys.argv[2]
    font = ImageFont.truetype(sys.argv[3], 20) if len(sys.argv) > 3 else None
    Z = 5; W = N * Z
    o = Image.new('RGB', (W * 6 + 20, 3 * W + 60), '#8a9a80'); d = ImageDraw.Draw(o)
    for i, (n, f) in enumerate(FORMS):
        for r in (0, 1):
            im = f(r).image().resize((W, W), 0); o.paste(im, (10 + i * W, 26 + r * W), im)
        d.text((20 + i * W, 4), n, fill='#10181c', font=font)
    d.text((20, 2 * W + 30), 'まえの 絵（くらべる ため）', fill='#10181c', font=font)
    for i, k in enumerate(['sp_dragon_idle', 'sp_wolf_idle', 'sp_ghost_idle', 'sp_knight_idle', 'evo_guard_idle', 'monster_idle']):
        im = Image.open(f'{old}/{k}.png').convert('RGBA').resize((W, W), 0); o.paste(im, (10 + i * W, 2 * W + 56), im)
    o.save(S)
