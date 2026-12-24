"""ウィジェットの 子を 描く 道具：32×32 の 大きな ドット・太い ふち・ベタ塗り（かげも ひかりも 描かない）。

1 匹 = 関数 f(p, s, b)：s は あしの 前後（-1 / 0 / 1）、b は 体の 上下。目と 口は p.eye() / p.mouth() で 描くと 表情が つく。
右むき・地面は y = 30。p.k で 大きさを かえる（赤ちゃんは 小さい）。
"""
from PIL import Image, ImageDraw

N, K, PAD = 40, 10, 4
INK, W, C = '#1a191d', '#ffffff', '#f1e5c7'
RED = '#d9533f'


def hexc(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def spline(pts, n=10):
    out, m = [], len(pts)
    for i in range(m):
        a, b, c, d = (pts[(i + j) % m] for j in (-1, 0, 1, 2))
        for s in range(n):
            t = s / n
            out.append(tuple(.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t
                                   + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in (0, 1)))
    return out


# 目：big = まるい / sly = つよい / dot = 小さい（むこうがわの 目）
EYES = {
    'big': {
        'normal': ['.kk.', 'kwkk', 'kkkk', 'kkkk', '.kk.'], 'blink': ['....', '....', '....', 'kkkk'], 'happy': ['....', '.kk.', 'k..k', 'k..k'],
        'sad': ['....', 'kkk.', 'kwkk', 'kkkk', '.kk.'], 'angry': ['kk..', 'kkkk', 'kwkk', 'kkkk', '.kk.'], 'hurt': ['k..k', '.kk.', '.kk.', 'k..k'],
    },
    'sly': {
        'normal': ['kkk..', 'wkkkk', 'wwkwk', 'wwkkk', '.kkk.'], 'blink': ['.....', '.....', '.....', 'kkkkk'], 'happy': ['.....', '.kkk.', 'k...k', 'k...k'],
        'sad': ['.....', '..kkk', 'kkkwk', 'wwkkk', '.kkk.'], 'angry': ['kk...', 'kkkkk', '.wkwk', '.wkkk', '..kk.'], 'hurt': ['k...k', '.k.k.', '..k..', '.k.k.', 'k...k'],
    },
    'dot': {
        'normal': ['kk', 'wk', 'kk'], 'blink': ['..', '..', 'kk'], 'happy': ['..', 'kk', '..'], 'sad': ['..', 'kk', 'kk'], 'angry': ['k.', 'kk', 'kk'], 'hurt': ['kk', '..', 'kk'],
    },
}
MOUTH = {'normal': ['kkk'], 'blink': ['kkk'], 'happy': ['k..k', 'krrk', '.kk.'], 'sad': ['.kk.', 'k..k'], 'angry': ['kkkk', 'kwwk'], 'hurt': ['.kk.', 'krrk', '.kk.'],
         'eat': ['kkkk', 'krrk', 'krrk', '.kk.']}


class Pic:
    def __init__(self, face='normal', mouth=None, k=1.0):
        self.px, self.face, self.lips, self.k = {}, face, mouth or face, k

    def at(self, x, y):
        return (16 + (x - 16) * self.k, 30 + (y - 30) * self.k)

    def draw(self, f, c, line=True):
        im = Image.new('L', (N * K, N * K))
        f(ImageDraw.Draw(im))
        p = im.resize((N, N), Image.BOX).load()
        m = {(x - PAD, y - PAD) for x in range(N) for y in range(N) if p[x, y] > 125}
        if line:  # かさなる 所にも おなじ 太さの 線
            for x, y in m:
                for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if q not in m and q in self.px:
                        self.px[q] = INK
        for q in m:
            self.px[q] = c

    def _t(self, pts):
        return [((x + PAD) * K, (y + PAD) * K) for x, y in (self.at(*q) for q in pts)]

    def blob(self, pts, c, **o):
        self.draw(lambda d: d.polygon(self._t(spline(pts)), fill=255), c, **o)

    def poly(self, pts, c, **o):
        self.draw(lambda d: d.polygon(self._t(pts), fill=255), c, **o)

    def box(self, x, y, x2, y2, c, **o):
        self.poly([(x, y), (x2, y), (x2, y2), (x, y2)], c, **o)

    def oval(self, x, y, rx, ry, c, **o):
        self.draw(lambda d: d.ellipse(self._t([(x - rx, y - ry), (x + rx, y + ry)])[0] + self._t([(x + rx, y + ry)])[0], fill=255), c, **o)

    def limb(self, pts, w, c, **o):
        r = max(w * self.k, 1.3) / 2 * K

        def f(d):
            q = self._t(pts)
            for a, b in zip(q, q[1:]):
                for j in range(25):
                    x, y = (a[i] + (b[i] - a[i]) * j / 24 for i in (0, 1))
                    d.ellipse([x - r, y - r, x + r, y + r], fill=255)
        self.draw(f, c, **o)

    def rows(self, x, y, rows, **pal):
        pal = {'k': INK, 'w': W, 'c': C, 'r': RED, **pal}
        x, y = (round(v) for v in self.at(x, y))
        for j, r in enumerate(rows):
            for i, ch in enumerate(r):
                if ch in pal:
                    self.px[x + i, y + j] = pal[ch]

    def eye(self, x, y, kind='big'):
        self.rows(x, y, EYES[kind][self.face])

    def led(self, x, y, kind='normal', c='#8fe3c8'):
        """きかいの 目：くらい 画面の あかり"""
        rows = {'normal': ['.gg.', 'gggg', 'gggg', '.gg.'], 'angry': ['g...', 'ggg.', 'gggg', '....'], 'blink': ['....', '....', 'gggg', '....'],
                'happy': ['.gg.', 'g..g', 'g..g', '....'], 'sad': ['...g', '.ggg', 'gggg', '....'], 'hurt': ['g..g', '.gg.', '.gg.', 'g..g']}
        self.rows(x, y, rows[kind if self.face == 'normal' else self.face], g=c)

    def mouth(self, x, y, rows=None):
        self.rows(x, y, rows if rows and self.lips == 'normal' else MOUTH[self.lips])

    def foot(self, x, y, c, w=5):
        """あしと つめ"""
        self.box(x, y, x + w, 30, c)
        if self.k > 0.8:
            a, e = round(self.at(x, 0)[0]), round(self.at(x + w, 0)[0])
            for i in range(e - 1, a + 1, -1):
                if (i, 29) in self.px:
                    self.px[i, 29] = C if (e - i) % 2 else INK

    def cell(self, dx=0, dy=0, w=72, h=68):
        """1 ドット = 2×2 で 1 コマに"""
        full = dict(self.px)
        for x, y in self.px:
            for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                full.setdefault(q, INK)
        im = Image.new('RGBA', (w, h))
        px = im.load()
        for (x, y), c in full.items():
            for i in (0, 1):
                for j in (0, 1):
                    u, v = 4 + (x + dx) * 2 + i, h - 62 + (y + dy) * 2 + j
                    if 0 <= u < w and 0 <= v < h:
                        px[u, v] = hexc(c) + (255,)
        return im


# Swift の VPetFrame の 順（表情, 口, あし, 体の 上下, ずらし）
POSES = [
    ('normal', None, 0, 0, 0, 0), ('blink', None, 0, 1, 0, 0), ('normal', None, 1, -1, 0, 0), ('normal', None, -1, 0, 0, 0),
    ('happy', None, 1, -1, 0, -2), ('normal', 'eat', 0, 0, 1, 0), ('happy', 'blink', 0, 1, 1, 0), ('blink', 'blink', 0, 2, 0, 0),
    ('angry', None, 1, 0, 2, 0), ('hurt', None, -1, 1, -1, 0), ('sad', None, 0, 1, 0, 0), ('sad', 'eat', 0, 2, 0, 0),
    ('happy', None, 0, 0, 0, 0), ('happy', None, -1, -1, 0, -1), ('angry', None, 0, 0, 0, 0), ('sad', 'sad', 0, 1, -1, 0),
]


def fits(p, dx, dy):
    """ふちまで 1 コマに 入るか（よこ 36・たて 34 ドット）"""
    xs, ys = [x + dx for x, _ in p.px], [y + dy for _, y in p.px]
    return min(xs) > -2 and max(xs) < 33 and min(ys) > -3


def frames(f, k=1.0):
    """16 コマ。はみ出す 子は 入る 大きさまで 少しずつ 小さく する"""
    while True:
        out, ok = [], True
        for face, mouth, s, b, dx, dy in POSES:
            p = Pic(face, mouth, k)
            f(p, s, b)
            ok = ok and fits(p, 0, dy)
            dx = min(dx, 32 - max(x for x, _ in p.px))
            out.append(p.cell(max(dx, -1 - min(x for x, _ in p.px)), dy))
        if ok or k < 0.7:
            return out
        k -= 0.02
