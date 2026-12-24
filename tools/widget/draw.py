"""ウィジェットの 子を 描く：32×32 の 大きな ドット・太い ふち・ベタ塗り（かげも ひかりも なし）・1 匹 3〜4 色"""
import math, sys
from PIL import Image, ImageDraw, ImageFont
N, K = 32, 12
INK = '#1a191d'; W = '#ffffff'; C = '#f1e5c7'
G = '#4b9a5c'; Y = '#f2b63c'; B = '#a8643a'; L = '#a5cc4e'; S_ = '#8d9aa5'; T = '#3f8f9c'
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
    def draw(s, f, c, line=True):
        im = Image.new('L', (N * K, N * K)); f(ImageDraw.Draw(im)); p = im.resize((N, N), Image.BOX).load()
        m = {(x, y) for x in range(N) for y in range(N) if p[x, y] > 125}
        if line:
            for x, y in m:
                for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if q not in m and q in s.px: s.px[q] = INK
        for q in m: s.px[q] = c
    def blob(s, pts, c, **k): s.draw(lambda d: d.polygon([(x * K, y * K) for x, y in spline(pts)], fill=255), c, **k)
    def poly(s, pts, c, **k): s.draw(lambda d: d.polygon([(x * K, y * K) for x, y in pts], fill=255), c, **k)
    def oval(s, x, y, rx, ry, c, **k): s.draw(lambda d: d.ellipse([(x - rx) * K, (y - ry) * K, (x + rx) * K, (y + ry) * K], fill=255), c, **k)
    def limb(s, pts, w, c, **k):
        def f(d):
            for a, b in zip(pts, pts[1:]):
                for j in range(21):
                    x, y = (a[q] + (b[q] - a[q]) * j / 20 for q in (0, 1)); d.ellipse([(x - w / 2) * K, (y - w / 2) * K, (x + w / 2) * K, (y + w / 2) * K], fill=255)
        s.draw(f, c, **k)
    def rows(s, x, y, rows, **pal):
        pal = {'k': INK, 'w': W, 'c': C, **pal}
        for j, r in enumerate(rows):
            for i, ch in enumerate(r):
                if ch in pal: s.px[x + i, y + j] = pal[ch]
    def image(s):
        im = Image.new('RGBA', (N, N)); p = im.load()
        for x, y in list(s.px):
            for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if q not in s.px and 0 <= q[0] < N and 0 <= q[1] < N: p[q] = hexc(INK) + (255,)
        for (x, y), c in s.px.items():
            if 0 <= x < N and 0 <= y < N: p[x, y] = hexc(c) + (255,)
        return im
SLY = ['kkk..', 'wkkkk', 'wwkwk', 'wwkkk', '.kkk.']  # つよい目
BIG = ['.kk.', 'kwkk', 'kkkk', 'kkkk', '.kk.']  # まるい目
def foot(p, x, y, c, w=5):  # あしと 3 本の つめ
    p.poly([(x, y), (x + w, y), (x + w, y + 3), (x, y + 3)], c)
    for i in range(w - 1, 0, -2): p.px[x + i, y + 2] = C; p.px[x + i - 1, y + 2] = INK if i > 1 else p.px[x + i - 1, y + 2]

def seedling(st):
    p = Pic(); b = st
    p.limb([(15, 11 + b), (15, 7 + b)], 1.4, B); p.blob([(15, 7 + b), (10, 2 + b), (4, 4 + b), (8, 8 + b)], L); p.blob([(16, 7 + b), (20, 1 + b), (26, 2 + b), (23, 7 + b)], L)
    for x in (9 - st, 18 + st): p.poly([(x, 27), (x + 5, 27), (x + 5, 30), (x, 30)], B)
    p.blob([(15, 10 + b), (24, 13 + b), (27, 21 + b), (23, 28), (8, 28), (4, 21 + b), (7, 13 + b)], B)
    p.blob([(17, 17 + b), (24, 15 + b), (27, 21 + b), (23, 27), (14, 26), (13, 21 + b)], C, line=False)
    p.rows(14, 17 + b, BIG); p.rows(22, 17 + b, BIG); p.rows(19, 23 + b, ['kkk'])
    return p
def cub(st):  # 葉っぱの しっぽ・小さな つの
    p = Pic(); b = -st
    p.blob([(10, 26 + b), (4, 24 + b), (1, 16 + b), (7, 18 + b), (11, 22 + b)], L)
    p.limb([(20, 26 - st), (20 + st, 28)], 4, B)
    p.blob([(12, 17 + b), (21, 17 + b), (23, 24 + b), (21, 28 + b), (12, 28 + b), (9, 24 + b)], B); p.blob([(17, 18 + b), (22, 19 + b), (22, 26 + b), (17, 27 + b)], C, line=False)
    foot(p, 11 - st, 27, B); foot(p, 19 + st, 27 - st, B)
    p.poly([(9, 11 + b), (4, 2 + b), (14, 5 + b)], B); p.poly([(20, 5 + b), (26, 0.5 + b), (27, 10 + b)], B)
    p.blob([(8, 9 + b), (13, 4 + b), (21, 4 + b), (26, 9 + b), (28, 14 + b), (24, 18 + b), (12, 18 + b), (7, 14 + b)], B)
    p.blob([(19, 13 + b), (28, 11 + b), (29, 15 + b), (25, 18 + b), (18, 18 + b)], C, line=False)
    p.poly([(11, 5 + b), (13, 1 + b), (16, 3 + b), (18, 0 + b), (20, 3 + b), (22, 5 + b), (21, 8 + b), (18, 6 + b), (16, 9 + b), (13, 7 + b), (11, 9 + b)], G)
    p.rows(15, 8 + b, BIG); p.rows(23, 8 + b, ['kk', 'wk', 'kk']); p.rows(27, 11 + b, ['kk', 'kk']); p.rows(21, 15 + b, ['k...k', '.kkk.'])
    p.limb([(17, 21 + b), (21, 22 + b + st)], 2.6, B)
    return p
def brute(st):  # ちから：丸太の こぶし
    p = Pic(); b = -st
    p.limb([(21, 25), (22 + st, 26)], 5, B)
    p.blob([(5, 20 + b), (7, 11 + b), (17, 9 + b), (24, 14 + b), (24, 24 + b), (17, 27 + b), (8, 26 + b)], B); p.blob([(16, 17 + b), (23, 15 + b), (24, 23 + b), (17, 26 + b)], C, line=False)
    foot(p, 7 - st, 27, B, 6); foot(p, 19 + st, 27 - st, B, 6)
    p.poly([(2, 17 + b), (4, 9 + b), (9, 5 + b), (17, 7 + b), (16, 12 + b), (12, 11 + b), (11, 16 + b), (7, 14 + b), (6, 20 + b)], G)
    p.oval(13.5, 4 + b, 2, 2, B)
    p.blob([(12, 7 + b), (17, 3 + b), (25, 4 + b), (30, 10 + b), (28, 15 + b), (18, 16 + b), (12, 12 + b)], B); p.blob([(21, 11 + b), (29, 8 + b), (31, 12 + b), (27, 16 + b), (20, 16 + b)], C, line=False)
    p.rows(18, 5 + b, SLY); p.rows(28, 8 + b, ['kk', 'kk']); p.rows(21, 12 + b, ['kkkkkkk', '..w..w.'])
    p.limb([(9, 16 + b), (10 + st, 20 + b)], 5, B); p.oval(12 + st, 22 + b, 5, 5, C); x = 12 + st
    p.oval(x, 22 + b, 3, 3, C); p.oval(x, 22 + b, 1.2, 1.2, B)
    return p
def hill(st):  # まもり：灯ろうを せおう いのしし
    p = Pic(); b = -st
    p.poly([(1, 10 + b), (10, 2 + b), (20, 10 + b)], S_); p.poly([(5, 11 + b), (16, 11 + b), (16, 18 + b), (5, 18 + b)], S_); p.poly([(8, 12 + b), (13, 12 + b), (13, 17 + b), (8, 17 + b)], Y)
    p.rows(10, 12 + b, ['k'] * 5); p.rows(8, 14 + b, ['kkkkk'])
    for x in (9 + st, 21 - st): p.poly([(x, 25), (x + 4, 25), (x + 4, 30), (x, 30)], B)
    p.blob([(2, 22 + b), (5, 18 + b), (18, 17 + b), (25, 20 + b), (24, 27 + b), (6, 27 + b)], B); p.poly([(2, 21 + b), (5, 17 + b), (18, 17 + b), (18, 20 + b), (15, 23 + b), (13, 20 + b), (9, 24 + b), (7, 21 + b), (4, 24 + b)], G)
    foot(p, 4 - st, 27, B); foot(p, 17 + st, 27, B)
    p.poly([(18, 16 + b), (17, 10 + b), (23, 14 + b)], B)
    p.blob([(17, 18 + b), (21, 13 + b), (27, 14 + b), (31, 19 + b), (30, 25 + b), (22, 26 + b), (17, 23 + b)], B); p.poly([(27, 18 + b), (31, 18 + b), (31, 24 + b), (27, 24 + b)], C)
    p.rows(20, 15 + b, SLY); p.rows(29, 19 + b, ['k', '.', 'k']); p.poly([(23, 25 + b), (23, 20 + b), (25, 21 + b), (26, 25 + b)], C)
    return p
def deer(st):  # こころ：灯の 実を さげた つの
    p = Pic(); b = -st
    def horn(x, s): p.limb([(x, 9 + b), (x - 2 * s, 5 + b), (x - 1 * s, 1 + b)], 1.5, Y); p.limb([(x - 2 * s, 5 + b), (x - 6 * s, 3 + b)], 1.5, Y)
    p.poly([(7, 18 + b), (1, 14 + b), (3, 21 + b)], C)
    for x in (9 + st, 19 - st): p.poly([(x, 24), (x + 2.5, 24), (x + 2.5, 30), (x, 30)], T)
    p.blob([(4, 19 + b), (9, 16 + b), (19, 16 + b), (23, 14 + b), (24, 21 + b), (20, 25 + b), (6, 25 + b)], T); p.blob([(18, 17 + b), (23, 13 + b), (24, 21 + b), (20, 25 + b)], C, line=False)
    for x in (5 - st * 2, 21 + st * 2): p.poly([(x, 24), (x + 3, 24), (x + 3, 30), (x, 30)], T); p.rows(int(x), 28, ['kkk', 'kkk'])
    p.rows(8, 18 + b, ['c..c', '..c.']); horn(24, -.7); p.poly([(18, 10 + b), (12, 9 + b), (17, 13 + b)], T)
    p.blob([(17, 11 + b), (20, 7 + b), (25, 8 + b), (30, 13 + b), (27, 17 + b), (19, 17 + b)], T); p.blob([(24, 13 + b), (30, 12 + b), (29, 16 + b), (23, 17 + b)], C, line=False); horn(20, 1)
    p.rows(20, 9 + b, BIG); p.rows(29, 12 + b, ['kk', 'k.']); p.rows(25, 15 + b, ['kkk'])
    p.oval(13.5, 6.5 + b, 1.6, 1.6, '#e8663c')
    return p
def elder(st):  # ぬし：せなかに 大木
    p = Pic(); b = -st
    p.limb([(9, 18 + b), (9, 9 + b)], 3, B); p.blob([(1, 7 + b), (3, 2.5 + b), (9, 1 + b), (15, 2.5 + b), (17.5, 7 + b), (13, 10.5 + b), (5, 10.5 + b)], L); p.rows(6, 3 + b, ['r....r', '......', '..r...', '......', 'r....r'], r='#e8663c')
    for x in (9 + st, 20 - st): p.poly([(x, 24), (x + 4, 24), (x + 4, 30), (x, 30)], B)
    p.blob([(1, 21 + b), (5, 16 + b), (17, 16 + b), (24, 14 + b), (26, 21 + b), (22, 27 + b), (4, 27 + b)], B); p.poly([(1, 20 + b), (5, 16 + b), (17, 15 + b), (20, 17 + b), (16, 22 + b), (13, 19 + b), (9, 24 + b), (6, 20 + b), (3, 23 + b)], G); p.blob([(20, 18 + b), (25, 15 + b), (26, 21 + b), (22, 27 + b)], C)
    foot(p, 3 - st, 27, B, 6); foot(p, 18 + st, 27, B, 6)
    def horn(x, s): p.limb([(x, 10 + b), (x - 2 * s, 6 + b), (x - 1 * s, 1 + b)], 2, Y); p.limb([(x - 2 * s, 6 + b), (x - 4 * s, 3 + b)], 1.6, Y)
    horn(27, -.8)
    p.blob([(18, 13 + b), (21, 8 + b), (27, 9 + b), (31, 14 + b), (29, 19 + b), (20, 19 + b)], B); p.blob([(24, 15 + b), (31, 13 + b), (30, 18 + b), (24, 19 + b)], C, line=False); horn(22, .7)
    p.rows(21, 10 + b, SLY); p.rows(29, 13 + b, ['kk', 'kk']); p.rows(25, 17 + b, ['kkkk'])
    return p
FORMS = [('うまれたて', seedling), ('こども', cub), ('おとな：ちから', brute), ('おとな：まもり', hill), ('おとな：こころ', deer), ('ぬし', elder)]
if __name__ == '__main__':
    out, old, f = sys.argv[1:4]; font = ImageFont.truetype(f, 20); Z = 8; w = N * Z
    o = Image.new('RGB', (w * 6 + 20, 2 * w + 40), '#8a9a80'); d = ImageDraw.Draw(o)
    for i, (n, fn) in enumerate(FORMS):
        d.text((20 + i * w, 6), n, fill=INK, font=font)
        for r in (0, 1): im = fn(r).image().resize((w, w), 0); o.paste(im, (10 + i * w, 32 + r * w), im)
    o.save(out)
