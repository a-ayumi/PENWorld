"""主人公の うしろ姿の 絵（public/hero_traveler_back.png）を、まえ向きの 絵から 作る。
使い方：python3 tools/art/hero_back.py（Pillow と numpy が いる）
まえ向きの 絵の 輪郭・ランタン・手・足を そのまま 使い、顔は フードの うしろ、胸は マントの 背中に ぬりなおす。
"""
import os
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public')
src = np.array(Image.open(os.path.join(ROOT, 'hero_traveler.png')).convert('RGBA'))
hexc = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)] + [255])
LINE = hexc('#17191f')
TEAL = [hexc(h) for h in ('#1f2f42', '#29425a', '#33575f', '#40706b', '#4f8278', '#649788')]
CREAM = [hexc(h) for h in ('#8d7363', '#c9b189', '#e8d3a2')]


def inside(poly, x, y):
    c = False
    for i in range(len(poly)):
        (x0, y0), (x1, y1) = poly[i - 1], poly[i]
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0:
            c = not c
    return c


def mask(poly):
    return np.array([[inside(poly, x + .5, y + .5) for x in range(64)] for y in range(64)])


# コマごと：頭の 下の はし・首の まんなか・マントの 形・のこす 所（ランタンと 手）・えりまきの しっぽ
F = {
    (0, 0): dict(chin=27, neck=(32, 28), cape=[(24, 29), (41, 29), (45, 35), (46, 42), (45, 50), (38, 52), (30, 52), (21, 53), (14, 54), (13, 50), (17, 42), (19, 34)], keep=[(43, 35, 52, 55)], tail=[(30, 31), (34, 31), (35, 41), (31, 43), (29, 40)]),
    (1, 0): dict(chin=27, neck=(33, 28), cape=[(25, 29), (42, 29), (46, 34), (45, 42), (43, 49), (35, 51), (26, 51), (14, 52), (9, 47), (13, 40), (19, 34)], keep=[(44, 31, 55, 51)], tail=[(29, 29), (30, 32), (19, 34), (9, 32), (11, 28), (20, 30)]),
    (2, 0): dict(chin=27, neck=(33, 28), cape=[(25, 29), (42, 29), (45, 34), (45, 42), (43, 50), (35, 52), (26, 52), (16, 54), (11, 49), (15, 41), (20, 34)], keep=[(44, 36, 54, 55)], tail=[(29, 29), (30, 32), (19, 35), (10, 34), (12, 29), (20, 30)]),
    (0, 1): dict(chin=28, neck=(38, 29), cape=[(29, 30), (45, 30), (48, 35), (46, 42), (43, 47), (34, 49), (24, 47), (14, 49), (7, 46), (5, 37), (13, 34), (21, 32)], keep=[(47, 31, 60, 50)], tail=[(33, 29), (33, 32), (22, 28), (10, 27), (13, 21), (21, 22)]),
    (1, 1): dict(chin=27, neck=(33, 28), cape=[(25, 29), (42, 29), (46, 34), (47, 42), (47, 51), (39, 52), (30, 52), (21, 53), (12, 53), (13, 46), (18, 38), (20, 33)], keep=[(45, 17, 56, 31)], legs=(19, 43), tail=[(29, 29), (30, 32), (19, 35), (9, 32), (11, 29), (20, 31)]),
    (2, 1): dict(chin=27, neck=(33, 28), cape=[(25, 29), (41, 29), (45, 34), (46, 42), (45, 51), (38, 52), (29, 52), (20, 53), (11, 53), (9, 48), (14, 41), (19, 34)], keep=[(43, 12, 58, 36)], legs=(14, 41), tail=[(30, 31), (34, 31), (34, 41), (30, 43), (28, 40)]),
}


def frame(col, row):
    f = F[(col, row)]
    a = src[row * 64:row * 64 + 64, col * 64:col * 64 + 64].astype(int)
    solid = a[..., 3] > 128
    out = np.zeros((64, 64, 4), int)
    keep = np.zeros((64, 64), bool)
    for x0, y0, x1, y1 in f['keep']:
        keep[y0:y1, x0:x1] = True
    cape = mask(f['cape'])
    # 足：マントの すその 下だけ（ズボンと ブーツ）
    hem = {x: max(np.where(cape[:, x])[0], default=0) for x in range(64)}
    lx0, lx1 = f.get('legs', (8, 47))
    for y in range(44, 64):
        for x in range(lx0, lx1):
            r, g, b, _ = a[y, x]
            if solid[y, x] and not keep[y, x] and y > hem[x] and hem[x] and not (g > r + 8 or r > 190):
                out[y, x] = a[y, x]
    # ランタンと 手
    out[keep & solid] = a[keep & solid]
    # うで：ランタンを もつ 手へ のびる そで（マントの 下から 出る）
    m = cape
    xs = np.where(m.any(0))[0]
    L, R = xs.min(), xs.max()
    cx = f['neck'][0]
    for y in range(64):
        row_x = np.where(m[y])[0]
        if not len(row_x):
            continue
        l, r = row_x.min(), row_x.max()
        w = max(1, r - l)
        for x in row_x:
            u = (x - l) / w  # 0 左 … 1 右
            t = (y - 29) / 24
            # 光は 左上：背中の まんなかが 明るく、右と すそは 暗い
            v = 3.5 - 2.6 * abs(u - .38) - 1.3 * t
            # ひだ：首から すそへ ひろがる 3 本の 線
            for k, d in ((.22, -1.1), (.52, -1.3), (.78, -1.0)):
                fx = cx + (l + w * k - cx) * min(1, .25 + t)
                if t > .22 and abs(x - fx) < .75:
                    v += d
                elif t > .3 and 0 < fx - x < 2.2:
                    v += .7
            out[y, x] = TEAL[int(np.clip(round(v), 0, 5))]
    # すその ふちどり（クリーム色）
    for x in range(L, R + 1):
        h = hem[x]
        if not h:
            continue
        u = (x - L) / max(1, R - L)
        out[h - 1, x] = CREAM[2 if u < .55 else 1]
        out[h, x] = LINE
    # 頭：フードの うしろ（まえ向きの 輪郭の まま）
    head = solid.copy()
    head[f['chin'] + 1:] = False
    head &= ~keep
    ys, xs = np.where(head)
    # 胸や マントに つながる ほそい 所は のぞく：行ごとに いちばん 長い つながり
    for y in range(ys.min(), f['chin'] + 1):
        runs, s = [], None
        for x in range(65):
            on = x < 64 and head[y, x]
            if on and s is None:
                s = x
            if not on and s is not None:
                runs.append((s, x - 1))
                s = None
        if not runs:
            continue
        l, r = max(runs, key=lambda q: q[1] - q[0])
        top = (y - ys.min()) / (f['chin'] - ys.min())
        for x in range(l, r + 1):
            if x in (l, r) or y == ys.min():
                out[y, x] = LINE
                continue
            u = (x - l) / max(1, r - l)
            v = 4.3 - 4.0 * max(0, (u - .4)) ** 1.3 - 2.0 * max(0, .16 - u) * 6 - 2.4 * max(0, top - .45) ** 1.1
            # まんなかの ぬい目（てっぺんから 下へ 右に まるく）
            sx = l + (r - l) * (.56 + .10 * np.sin(top * np.pi))
            if abs(x - sx) < .6 and top > .06:
                v -= 1.3
            elif 0 < sx - x < 1.7 and top > .1:
                v += .6
            # 首もとの しわ
            if top > .8 and (x + y) % 5 == 0:
                v -= 1
            out[y, x] = TEAL[int(np.clip(round(v), 0, 5))]
    # えりまき：首の まわり + しっぽ
    nx, ny = f['neck']
    for y in range(ny - 1, ny + 3):
        for x in range(nx - 9, nx + 10):
            if abs(x - nx) > 9 - abs(y - ny - .5) * .8:
                continue
            out[y, x] = CREAM[2 if y < ny + 1 and x < nx + 3 else 1 if y < ny + 2 else 0]
    tail = mask(f['tail'])
    for y, x in zip(*np.where(tail)):
        edge = not (tail[y - 1, x] and tail[min(63, y + 1), x])
        out[y, x] = CREAM[1 if edge or (x + y) % 6 == 0 else 2]
    body = cape | tail
    # 線：形の 外がわを ぐるりと（ランタンは もとの 線が ある）
    full = out[..., 3] > 0
    res = out.copy()
    for y in range(1, 63):
        for x in range(1, 63):
            if full[y, x] or keep[y, x]:
                continue
            if body[y - 1, x] or body[y + 1, x] or body[y, x - 1] or body[y, x + 1]:
                res[y, x] = LINE
    # しっぽと マントの さかい
    for y in range(1, 63):
        for x in range(1, 63):
            if cape[y, x] and not tail[y, x] and (tail[y - 1, x] or tail[y, x - 1] or tail[y, x + 1]) and y > ny + 2:
                res[y, x] = TEAL[0]
    return res


sheet = np.zeros((128, 192, 4), np.uint8)
for (c, r) in F:
    sheet[r * 64:r * 64 + 64, c * 64:c * 64 + 64] = frame(c, r)
Image.fromarray(sheet).save(os.path.join(ROOT, 'hero_traveler_back.png'), optimize=True)
