"""ウィジェットの 子 7 系統 × 6 すがた（ぜんぶ オリジナル）。

ならび：うまれたて → こども → おとな（ちから / まもり / こころ）→ ぬし。番号は Swift の `VPetForm` と 同じ。
**実在の キャラに 似せない**：背びれの ある 恐竜・背中に 木や 山の ある 亀・しっぽに 火の ある 子 などは つくらない。
"""
import math

from kit import C, INK, RED

G, L, Y, B, S, T = '#4b9a5c', '#a5cc4e', '#f2b63c', '#a8643a', '#8d9aa5', '#3f8f9c'
# とげとげの まる（けだま・たてがみ）
RING = [(math.cos(i * math.pi / 11), math.sin(i * math.pi / 11)) for i in range(22)]


# ---------- もり ----------
def konomi(p, s, b):
    p.limb([(15, 11 + b), (15, 6 + b)], 1.6, B)
    p.blob([(15, 7 + b), (10, 1 + b), (3, 3 + b), (7, 9 + b)], L); p.blob([(16, 7 + b), (20, 0 + b), (28, 1 + b), (24, 8 + b)], L)
    for x in (8 - s, 18 + s): p.box(x, 27, x + 6, 30, B)
    p.blob([(15, 10 + b), (24, 13 + b), (28, 21 + b), (24, 28.4), (7, 28.4), (3, 21 + b), (7, 13 + b)], B)
    p.blob([(17, 16 + b), (24, 14 + b), (28, 21 + b), (24, 27.4), (14, 27), (12, 21 + b)], C, line=False)
    p.eye(12, 16 + b); p.eye(22, 17 + b, 'dot'); p.mouth(18, 24 + b)


def happara(p, s, b):
    p.blob([(10, 26 + b), (4, 24 + b), (1, 16 + b), (7, 18 + b), (11, 22 + b)], L)
    p.blob([(12, 17 + b), (21, 17 + b), (23, 24 + b), (21, 28 + b), (12, 28 + b), (9, 24 + b)], B); p.blob([(17, 18 + b), (22, 19 + b), (22, 26 + b), (17, 27 + b)], C, line=False)
    p.foot(11 - s, 27, B); p.foot(19 + s, 27 - (s > 0), B)
    p.poly([(9, 11 + b), (4, 2 + b), (14, 5 + b)], B); p.poly([(20, 5 + b), (26, .5 + b), (27, 10 + b)], B)
    p.blob([(8, 9 + b), (13, 4 + b), (21, 4 + b), (26, 9 + b), (28, 14 + b), (24, 18 + b), (12, 18 + b), (7, 14 + b)], B)
    p.blob([(19, 13 + b), (28, 11 + b), (29, 15 + b), (25, 18 + b), (18, 18 + b)], C, line=False)
    p.poly([(11, 5 + b), (13, 1 + b), (16, 3 + b), (18, b), (20, 3 + b), (22, 5 + b), (21, 8 + b), (18, 6 + b), (16, 9 + b), (13, 7 + b), (11, 9 + b)], G)
    p.eye(14, 8 + b); p.eye(23, 8 + b, 'dot'); p.rows(27, 11 + b, ['kk', 'kk']); p.mouth(21, 15 + b)
    p.limb([(17, 21 + b), (21, 22 + b + s)], 2.6, B)


def marutaguma(p, s, b):
    p.blob([(5, 20 + b), (7, 11 + b), (17, 9 + b), (24, 14 + b), (24, 24 + b), (17, 28), (8, 28)], B); p.blob([(16, 17 + b), (23, 15 + b), (24, 23 + b), (17, 27)], C, line=False)
    p.foot(7 - s, 27, B, 6); p.foot(19 + s, 27 - (s > 0), B, 6)
    p.poly([(2, 17 + b), (4, 9 + b), (9, 5 + b), (17, 7 + b), (16, 12 + b), (12, 11 + b), (11, 16 + b), (7, 14 + b), (6, 20 + b)], G)
    p.oval(13.5, 4 + b, 2, 2, B)
    p.blob([(12, 7 + b), (17, 3 + b), (25, 4 + b), (30, 10 + b), (28, 15 + b), (18, 16 + b), (12, 12 + b)], B); p.blob([(21, 11 + b), (29, 8 + b), (31, 12 + b), (27, 16 + b), (20, 16 + b)], C, line=False)
    p.eye(18, 5 + b, 'sly'); p.rows(28, 8 + b, ['kk', 'kk']); p.mouth(22, 12 + b, ['kkkkkk', '.w..w.'])
    x = 12 + s * 1.5
    p.limb([(9, 16 + b), (10 + s, 20 + b)], 5, B); p.oval(x, 22 + b, 5, 5, C); p.oval(x, 22 + b, 3, 3, C); p.oval(x, 22 + b, 1.2, 1.2, B)


def tourojishi(p, s, b):
    p.poly([(1, 10 + b), (10, 2 + b), (20, 10 + b)], S); p.box(5, 11 + b, 16, 18 + b, S); p.box(8, 12 + b, 13, 17 + b, Y)
    p.rows(10, 12 + b, ['k'] * 5); p.rows(8, 14 + b, ['kkkkk'])
    for x in (9 + s, 21 - s): p.box(x, 25, x + 4, 30, B)
    p.blob([(2, 22 + b), (5, 18 + b), (18, 17 + b), (25, 20 + b), (24, 28), (6, 28)], B)
    p.poly([(2, 21 + b), (5, 17 + b), (18, 17 + b), (18, 20 + b), (15, 23 + b), (13, 20 + b), (9, 24 + b), (7, 21 + b), (4, 24 + b)], G)
    p.foot(4 - s, 27, B); p.foot(17 + s, 27, B)
    p.poly([(18, 16 + b), (17, 10 + b), (23, 14 + b)], B)
    p.blob([(17, 18 + b), (21, 13 + b), (27, 14 + b), (31, 19 + b), (30, 25 + b), (22, 26 + b), (17, 23 + b)], B); p.box(27, 18 + b, 31, 24 + b, C)
    p.eye(20, 15 + b, 'sly'); p.rows(29, 19 + b, ['k', '.', 'k']); p.poly([(23, 25 + b), (23, 20 + b), (25, 21 + b), (26, 25 + b)], C)


def hinomijika(p, s, b):
    def horn(x, m):
        p.limb([(x, 9 + b), (x - 2 * m, 5 + b), (x - m, 1 + b)], 1.5, Y); p.limb([(x - 2 * m, 5 + b), (x - 6 * m, 3 + b)], 1.5, Y)
    p.poly([(7, 18 + b), (1, 14 + b), (3, 21 + b)], C)
    for x in (9 + s, 19 - s): p.box(x, 24, x + 2.5, 30, T)
    p.blob([(4, 19 + b), (9, 16 + b), (19, 16 + b), (23, 14 + b), (24, 21 + b), (20, 25 + b), (6, 25 + b)], T); p.blob([(18, 17 + b), (23, 13 + b), (24, 21 + b), (20, 25 + b)], C, line=False)
    for x in (5 - s * 2, 21 + s * 2): p.box(x, 24, x + 3, 30, T); p.rows(x, 28, ['kkk', 'kkk'])
    p.rows(8, 18 + b, ['c..c', '..c.']); horn(24, -.7); p.poly([(18, 10 + b), (12, 9 + b), (17, 13 + b)], T)
    p.blob([(17, 11 + b), (20, 7 + b), (25, 8 + b), (30, 13 + b), (27, 17 + b), (19, 17 + b)], T); p.blob([(24, 13 + b), (30, 12 + b), (29, 16 + b), (23, 17 + b)], C, line=False); horn(20, 1)
    p.eye(20, 9 + b); p.rows(29, 12 + b, ['kk', 'k.']); p.mouth(24, 15 + b); p.oval(13.5, 6.5 + b, 1.6, 1.6, RED)


def morinushi(p, s, b):
    p.limb([(9, 18 + b), (9, 9 + b)], 3, B); p.blob([(1, 7 + b), (3, 2.5 + b), (9, 1 + b), (15, 2.5 + b), (17.5, 7 + b), (13, 10.5 + b), (5, 10.5 + b)], L); p.rows(6, 3 + b, ['r....r', '......', '..r...', '......', 'r....r'])
    for x in (9 + s, 20 - s): p.box(x, 24, x + 4, 30, B)
    p.blob([(1, 21 + b), (5, 16 + b), (17, 16 + b), (24, 14 + b), (26, 21 + b), (22, 28), (4, 28)], B)
    p.poly([(1, 20 + b), (5, 16 + b), (17, 15 + b), (20, 17 + b), (16, 22 + b), (13, 19 + b), (9, 24 + b), (6, 20 + b), (3, 23 + b)], G); p.blob([(20, 18 + b), (25, 15 + b), (26, 21 + b), (22, 27)], C)
    p.foot(3 - s, 27, B, 6); p.foot(18 + s, 27, B, 6)

    def horn(x, m):
        p.limb([(x, 10 + b), (x - 2 * m, 6 + b), (x - m, 1 + b)], 2, Y); p.limb([(x - 2 * m, 6 + b), (x - 4 * m, 3 + b)], 1.6, Y)
    horn(27, -.8)
    p.blob([(18, 13 + b), (21, 8 + b), (27, 9 + b), (31, 14 + b), (29, 19 + b), (20, 19 + b)], B); p.blob([(24, 15 + b), (31, 13 + b), (30, 18 + b), (24, 19 + b)], C, line=False); horn(22, .7)
    p.eye(21, 10 + b, 'sly'); p.rows(29, 13 + b, ['kk', 'kk']); p.mouth(25, 17 + b)


# ---------- かざん ----------
R, O, F = '#5b5563', '#ee7f3a', '#ffd256'


def hinokoro(p, s, b):  # やけた 小石
    p.blob([(15, 9 + b), (11, 6 + b), (14, 1 + b), (17, 3 + b), (20, 0 + b), (22, 6 + b), (18, 10 + b)], F)
    for x in (8 - s, 18 + s): p.box(x, 27, x + 6, 30, R)
    p.poly([(9, 10 + b), (20, 8 + b), (27, 14 + b), (29, 23 + b), (24, 28.4), (7, 28.4), (3, 22 + b), (4, 14 + b)], R)
    p.poly([(4, 16 + b), (8, 18 + b), (7, 21 + b), (11, 23 + b), (9, 27), (6, 27), (3, 22 + b)], O)
    p.eye(12, 14 + b); p.eye(22, 15 + b, 'dot'); p.mouth(18, 22 + b)
    p.poly([(20, 9 + b), (23, 11 + b), (22, 13 + b), (18, 11 + b)], O, line=False)


def moguma(p, s, b):  # あつい 所が すきな もぐら
    p.blob([(8, 22 + b), (10, 14 + b), (21, 14 + b), (25, 21 + b), (22, 28), (10, 28)], R); p.blob([(16, 18 + b), (23, 17 + b), (23, 25 + b), (16, 27)], O, line=False)
    p.foot(9 - s, 27, R); p.foot(18 + s, 27, R)
    p.blob([(7, 13 + b), (10, 5 + b), (20, 4 + b), (26, 9 + b), (26, 16 + b), (18, 19 + b), (9, 18 + b)], R)
    p.poly([(11, 5 + b), (13, 0 + b), (16, 3 + b), (19, -1 + b), (20, 5 + b)], F)
    p.blob([(23, 9 + b), (31, 10 + b), (32, 13 + b), (24, 15 + b)], C); p.oval(31, 11.5 + b, 1.8, 1.8, O)
    p.eye(15, 8 + b); p.mouth(20, 15 + b)
    for x, m in ((8, -1), (22, 1)):  # 大きな つめの 手
        p.oval(x, 21 + b + s * m, 3.2, 2.6, O); p.rows(x - 1 + (m > 0), 23 + b + s * m, ['ckc'])


def dokango(p, s, b):  # げんこつの さる
    p.foot(8 - s, 26, R, 6); p.foot(18 + s, 26, R, 6)
    p.blob([(5, 14 + b), (12, 8 + b), (23, 9 + b), (27, 16 + b), (23, 26 + b), (9, 26 + b)], R); p.blob([(15, 15 + b), (23, 14 + b), (22, 23 + b), (15, 24 + b)], C, line=False)
    p.limb([(26, 13 + b), (29, 19 + b), (28 + s, 24 + b)], 5, R); p.oval(28 + s, 25 + b, 3.6, 3.6, O)
    p.poly([(12, 4 + b), (13, -1 + b), (16, 1 + b), (19, -2 + b), (21, 1 + b), (25, 0 + b), (24, 5 + b)], F)
    p.blob([(10, 8 + b), (13, 3 + b), (23, 2 + b), (28, 7 + b), (27, 14 + b), (19, 16 + b), (11, 14 + b)], R); p.blob([(17, 7 + b), (28, 6 + b), (28, 12 + b), (22, 15 + b), (16, 12 + b)], C, line=False)
    p.eye(17, 5 + b, 'sly'); p.eye(25, 6 + b, 'dot'); p.mouth(20, 11 + b, ['kkkkkk', 'k.w..k'])
    p.limb([(6, 14 + b), (4, 20 + b), (6 - s, 24 + b)], 5.4, R); p.oval(7 - s, 25 + b, 4.2, 4, O); p.rows(5 - s, 25 + b, ['k.k.k'])


def iwayoro(p, s, b):  # 岩の よろいの アルマジロ
    p.limb([(5, 26 + b), (0, 28)], 2.6, R)
    for x in (10 + s, 20 - s): p.box(x, 25, x + 4, 30, O)
    p.blob([(2, 25 + b), (3, 14 + b), (11, 6 + b), (20, 8 + b), (25, 17 + b), (24, 28), (4, 28)], R)
    for pts in ([(8, 8 + b), (9, 17 + b), (7, 27)], [(14, 6.5 + b), (16, 16 + b), (14, 27)], [(20, 8 + b), (22, 17 + b), (21, 27)]): p.limb(pts, 1.2, F, line=False)
    p.foot(5 - s, 27, O); p.foot(17 + s, 27, O)
    p.poly([(19, 15 + b), (20, 9 + b), (24, 14 + b)], O)
    p.blob([(18, 19 + b), (22, 14 + b), (28, 15 + b), (33, 22 + b), (29, 25 + b), (20, 25 + b)], O); p.poly([(18, 17 + b), (22, 12 + b), (28, 14 + b), (27, 17 + b)], R)
    p.eye(23, 17 + b, 'dot'); p.rows(32, 21 + b, ['kk']); p.mouth(26, 23 + b)


def hinohitsuji(p, s, b):  # 火の 毛の ひつじ
    for x in (9 + s, 19 - s): p.box(x, 24, x + 3, 30, R)
    for x, y, r in ((6, 19, 5), (6, 14, 4), (12, 11, 5), (18, 12, 5), (20, 19, 5), (13, 21, 6)): p.oval(x, y + b, r, r, O)
    p.blob([(4, 17 + b), (9, 10 + b), (18, 11 + b), (22, 18 + b), (18, 24 + b), (7, 23 + b)], O, line=False)
    p.rows(7, 14 + b, ['f..f', '....', '..f.', 'f...', '...f'], f=F)
    for x in (5 - s * 2, 20 + s * 2): p.box(x, 24, x + 3.4, 30, R)
    p.blob([(19, 11 + b), (22, 7 + b), (27, 8 + b), (31, 15 + b), (28, 19 + b), (22, 18 + b)], R)
    p.blob([(16, 6 + b), (20, 2 + b), (25, 3 + b), (26, 8 + b)], F)
    p.limb([(21, 8 + b), (16, 8 + b), (14, 13 + b), (18, 16 + b), (20, 13 + b)], 3, C); p.eye(23, 9 + b); p.mouth(26, 16 + b); p.rows(30, 14 + b, ['k'])


def yougan(p, s, b):  # ぬし：とぐろを まく 溶岩の りゅう
    p.limb([(4, 20 + b), (1, 15 + b - s), (4, 11 + b)], 2.6, F)
    p.blob([(2, 24), (8, 19 + b), (24, 19 + b), (30, 24), (26, 30), (6, 30)], R); p.poly([(5, 26), (28, 26), (26, 29), (7, 29)], O, line=False)
    p.blob([(6, 19 + b), (11, 14 + b), (22, 14 + b), (25, 18 + b), (21, 22 + b), (10, 22 + b)], R); p.poly([(9, 19 + b), (23, 18 + b), (21, 21 + b), (11, 21 + b)], O, line=False)
    p.limb([(15, 17 + b), (12, 11 + b), (16, 7 + b)], 7, R); p.limb([(17, 17 + b), (15, 12 + b)], 2, O, line=False)
    for x, y in ((8, 12), (8, 7), (12, 2)): p.poly([(x + 3, y + 3 + b), (x - 3, y - 1 + b), (x + 2, y - 2 + b)], F)
    p.limb([(20, 4 + b), (18, -2 + b)], 1.8, C); p.limb([(24, 4 + b), (25, -2 + b)], 1.8, C)
    p.blob([(13, 7 + b), (18, 2 + b), (26, 3 + b), (33, 9 + b), (30, 13 + b), (18, 14 + b)], R); p.poly([(20, 12 + b), (31, 11 + b), (28, 14 + b), (20, 14.5 + b)], O)
    p.eye(19, 4 + b, 'sly'); p.rows(31, 7 + b, ['k']); p.limb([(29, 11 + b), (33, 15 + b + s)], 1.2, F)


# ---------- ねこ ----------
P, PK = '#8272c0', '#f2a3bb'


def kedama(p, s, b):
    for x in (9 - s, 18 + s): p.box(x, 27, x + 5, 30, P)
    p.poly([(5, 14 + b), (5, 5 + b), (13, 10 + b)], P); p.poly([(18, 10 + b), (26, 5 + b), (27, 14 + b)], P)
    pts = [(15 + (13 if i % 2 else 10.4) * c, 19 + b + (10.6 if i % 2 else 8.6) * q) for i, (c, q) in enumerate(RING)]
    p.poly([(x, min(y, 29)) for x, y in pts], P)
    p.eye(9, 15 + b); p.eye(20, 16 + b, 'dot'); p.rows(16, 21 + b, ['nn'], n=PK); p.mouth(16, 23 + b)


def suzuko(p, s, b):  # 大きな すずの 子
    p.limb([(9, 25 + b), (3, 23 + b), (2, 16 + b), (5, 13 + b + s)], 3, P)
    p.blob([(10, 20 + b), (21, 19 + b), (23, 26 + b), (20, 28.4), (10, 28.4)], P)
    p.foot(9 - s, 27, P); p.foot(18 + s, 27, P)
    p.poly([(7, 9 + b), (6, 0 + b), (14, 4 + b)], P); p.poly([(19, 4 + b), (26, 0 + b), (27, 9 + b)], P); p.poly([(8, 6 + b), (8, 3 + b), (11, 5 + b)], PK, line=False)
    p.blob([(6, 11 + b), (10, 4 + b), (22, 4 + b), (28, 10 + b), (26, 17 + b), (17, 19 + b), (8, 17 + b)], P); p.blob([(17, 13 + b), (27, 11 + b), (25, 17 + b), (18, 18 + b)], C, line=False)
    p.eye(13, 8 + b); p.eye(23, 8 + b, 'dot'); p.rows(24, 12 + b, ['nn'], n=PK); p.mouth(21, 14 + b)
    p.box(11, 18 + b, 23, 20 + b, RED); p.oval(18, 22 + b, 3.6, 3.6, Y); p.rows(16, 22 + b, ['kkkk', '.kk.'])


def tsumemaru(p, s, b):  # 大きな 手の けんかねこ
    p.limb([(8, 24 + b), (2, 24 + b), (1, 17 + b + s)], 3, P)
    p.foot(8 - s, 26, P, 6); p.foot(18 + s, 26, P, 6)
    p.blob([(8, 15 + b), (22, 14 + b), (24, 22 + b), (20, 28), (10, 28)], P); p.poly([(8, 21 + b), (24, 21 + b), (24, 24 + b), (8, 24 + b)], RED)
    p.poly([(8, 8 + b), (6, -1 + b), (14, 3 + b)], P); p.poly([(19, 3 + b), (25, -1 + b), (27, 8 + b)], P)
    p.blob([(7, 9 + b), (11, 3 + b), (22, 3 + b), (28, 9 + b), (26, 15 + b), (16, 17 + b), (8, 15 + b)], P); p.blob([(18, 11 + b), (28, 9 + b), (26, 15 + b), (18, 16 + b)], C, line=False)
    p.eye(14, 6 + b, 'sly'); p.eye(23, 7 + b, 'dot'); p.rows(26, 10 + b, ['nn'], n=PK); p.mouth(20, 12 + b, ['kkkkkk', 'w....w'])
    p.rows(10, 5 + b, ['k.k', 'k.k'])
    for x, y in ((8, 20), (26, 19)):
        y += b + (s if x > 16 else -s); p.oval(x, y, 4.6, 4.2, C); p.rows(x + 1, y - 2, ['kk.', '...', 'kk.'])


def kawaraneko(p, s, b):  # かわら屋根を せおう
    p.limb([(5, 26 + b), (0, 24 + b), (1, 19 + b)], 3, P)
    for x in (9 + s, 19 - s): p.box(x, 26, x + 4, 30, P)
    p.blob([(3, 24 + b), (7, 18 + b), (22, 18 + b), (25, 24 + b), (22, 28.6), (6, 28.6)], P)
    p.poly([(0, 20 + b), (4, 12 + b), (17, 12 + b), (22, 20 + b)], T)
    for y, x0 in ((15, 3), (18, 2)): p.rows(x0, y + b, [('k...' if y == 15 else '..k.') * 5])
    p.box(5, 9 + b, 16, 12 + b, S); p.rows(0, 20 + b, ['kkkkkkkkkkkkkkkkkkkkkkk'])
    p.foot(5 - s, 27, P); p.foot(16 + s, 27, P)
    p.poly([(18, 13 + b), (17, 6 + b), (23, 10 + b)], P); p.poly([(26, 10 + b), (32, 6 + b), (32, 14 + b)], P)
    p.blob([(16, 16 + b), (20, 10 + b), (28, 10 + b), (33, 16 + b), (31, 22 + b), (24, 24 + b), (17, 21 + b)], P); p.blob([(23, 18 + b), (33, 16 + b), (30, 22 + b), (24, 23 + b)], C, line=False)
    p.eye(20, 13 + b); p.eye(28, 13 + b, 'dot'); p.rows(29, 17 + b, ['nn'], n=PK); p.mouth(26, 20 + b)


def yomineko(p, s, b):  # しっぽに 三日月を さげた 黒ねこ
    D = '#4c4672'
    p.limb([(8, 24 + b), (3, 20 + b), (4, 12 + b), (8, 8 + b)], 2.2, D)
    p.oval(7, 5 + b + s * .5, 4.4, 4.4, F); cut(p, 9.4, 3.6 + b + s * .5, 3.6)
    for x in (12 + s, 19 - s): p.box(x, 24, x + 2.6, 30, D)
    p.blob([(7, 23 + b), (12, 17 + b), (22, 15 + b), (25, 20 + b), (22, 26 + b), (9, 27 + b)], D); p.rows(12, 20 + b, ['f...f', '..f..'], f=F)
    for x in (8 - s * 2, 21 + s * 2): p.box(x, 24, x + 3, 30, D)
    p.poly([(16, 10 + b), (15, 1 + b), (21, 6 + b)], D); p.poly([(24, 6 + b), (30, 1 + b), (31, 10 + b)], D)
    p.blob([(15, 12 + b), (18, 6 + b), (27, 5 + b), (32, 11 + b), (30, 17 + b), (23, 19 + b), (16, 17 + b)], D)
    p.oval(20.5, 11.5 + b, 3, 3, F); p.oval(28.5, 11.5 + b, 2, 3, F); p.eye(19, 9 + b); p.eye(28, 10 + b, 'dot'); p.rows(26, 14 + b, ['nn'], n=PK); p.mouth(24, 16 + b)


def cut(p, x, y, r):
    """まるく ぬく（三日月）"""
    for q in [q for q in p.px if ((q[0] + .5 - x) ** 2 + (q[1] + .5 - y) ** 2) < r * r]: del p.px[q]


def yanegami(p, s, b):  # ぬし：たてがみと 2 本の しっぽ
    for d, c in ((0, P), (5, PK)): p.limb([(6, 24 + b), (0 + d, 20 + b), (0 + d, 13 + b), (3 + d, 9 + b - s)], 3, c)
    for x in (10 + s, 21 - s): p.box(x, 25, x + 4, 30, P)
    p.blob([(3, 22 + b), (8, 17 + b), (22, 16 + b), (27, 21 + b), (24, 28.4), (5, 28.4)], P)
    p.foot(4 - s, 27, P, 6); p.foot(19 + s, 27, P, 6)
    p.poly([(21 + (12.6 if i % 2 else 9.6) * c, 11 + b + (12.4 if i % 2 else 9.4) * q) for i, (c, q) in enumerate(RING)], PK)
    p.poly([(14, 7 + b), (13, 0 + b), (19, 3 + b)], P); p.poly([(23, 3 + b), (29, 0 + b), (30, 7 + b)], P)
    p.blob([(13, 10 + b), (17, 4 + b), (26, 4 + b), (31, 10 + b), (29, 17 + b), (21, 19 + b), (14, 16 + b)], P); p.blob([(20, 13 + b), (31, 11 + b), (29, 17 + b), (21, 18 + b)], C, line=False)
    p.eye(17, 7 + b, 'sly'); p.eye(26, 8 + b, 'dot'); p.rows(28, 11 + b, ['nn'], n=PK); p.mouth(23, 14 + b, ['kkkkkk', 'w....w'])
    p.oval(22, 21.5 + b, 2.6, 2.6, Y)


# ---------- きかい ----------
M, BR, GL, DK = '#9aa7b0', '#d9a441', '#8fe3c8', '#3c4650'


def nejikko(p, s, b):
    p.box(10, 1 + b, 21, 6 + b, BR); p.box(14, 1 + b, 17, 3 + b, INK, line=False); p.box(13, 6 + b, 18, 10 + b, M)
    p.rows(13, 8 + b, ['kkkkk'])
    for x in (9 - s, 18 + s): p.box(x, 26, x + 5, 30, BR)
    p.poly([(6, 10 + b), (25, 10 + b), (28, 13 + b), (28, 24 + b), (25, 27 + b), (6, 27 + b), (3, 24 + b), (3, 13 + b)], M); p.box(9, 13 + b, 27, 23 + b, DK)
    p.led(10, 15 + b); p.led(19, 15 + b)


def denkyu(p, s, b):  # あたまが でんきゅう
    for x in (10 - s, 18 + s): p.box(x, 25, x + 4, 30, DK)
    p.box(8, 18 + b, 24, 27 + b, BR); p.box(12, 21 + b, 20, 25 + b, DK); p.rows(13, 22 + b, ['g.g.gg', 'ggg.g.'], g=GL)
    p.limb([(7, 20 + b), (4, 24 + b + s)], 2.4, M); p.limb([(25, 20 + b), (28, 24 + b - s)], 2.4, M)
    p.blob([(8, 9 + b), (11, 1 + b), (21, 1 + b), (25, 9 + b), (20, 16 + b), (12, 16 + b)], F if p.face != 'blink' else M); p.box(11, 14 + b, 21, 18 + b, M); p.rows(11, 16 + b, ['kkkkkkkkkk'])
    p.eye(13, 5 + b); p.eye(20, 5 + b); p.mouth(17, 11 + b)


def hanmaro(p, s, b):
    p.foot(8 - s, 26, DK, 6); p.foot(18 + s, 26, DK, 6)
    p.poly([(7, 12 + b), (24, 12 + b), (26, 18 + b), (22, 27 + b), (9, 27 + b), (5, 18 + b)], RED); p.box(12, 17 + b, 20, 23 + b, BR); p.rows(14, 19 + b, ['k.k.k', '.k.k.'])
    p.box(8, 1 + b, 25, 11 + b, M); p.box(12, 4 + b, 25, 9 + b, DK); p.led(14, 4 + b, 'angry'); p.led(20, 4 + b, 'angry'); p.box(13, -2 + b, 18, 1 + b, BR)
    for x, m in ((4, -1), (28, 1)):
        y = 20 + b + s * m; p.limb([(x + (3 if m < 0 else -3), 14 + b), (x, y - 1)], 2.6, DK); p.box(x - 5, y, x + 5, y + 6, M); p.box(x - 5, y, x - 3, y + 6, BR); p.box(x + 3, y, x + 5, y + 6, BR)


def kinkoro(p, s, b):  # あるく きんこ
    for x in (4 - s, 12, 21 + s): p.box(x, 26, x + 6, 30, DK)
    p.box(1, 6 + b, 31, 27 + b, M); p.box(4, 9 + b, 28, 24 + b, T); p.box(-1, 11 + b, 2, 15 + b, BR); p.box(-1, 19 + b, 2, 23 + b, BR)
    p.led(9, 11 + b, 'normal', C); p.led(20, 11 + b, 'normal', C)
    p.oval(16, 19 + b, 4, 4, BR); p.rows(14 + s, 17 + b, ['k...k', '.k.k.', '..k..', '.k.k.', 'k...k'])
    p.poly([(8, 5 + b), (10, 1 + b), (22, 1 + b), (24, 5 + b), (21, 5 + b), (20, 3 + b), (12, 3 + b), (11, 5 + b)], BR)


def orugon(p, s, b):  # うかぶ オルゴール
    b += s - 1
    p.limb([(23, 8 + b), (28, 1 + b)], 1.4, M); p.oval(28, 1 + b, 1.8, 1.8, RED)
    p.poly([(4, 10 + b), (27, 10 + b), (30, 14 + b), (28, 24 + b), (22, 28 + b), (9, 28 + b), (3, 24 + b), (1, 14 + b)], '#a77bc4')
    p.poly([(4, 10 + b), (8, 4 + b), (22, 4 + b), (27, 10 + b)], BR); p.box(7, 12 + b, 26, 20 + b, DK); p.led(10, 13 + b); p.led(19, 13 + b)
    for i in range(6): p.box(8 + i * 3, 22 + b, 9.6 + i * 3, 26 + b - (i + s) % 3, GL, line=False)
    p.limb([(1, 17 + b), (-2, 17 + b), (-2, 13 + b - s)], 1.6, M); p.rows(0 if s else 31, 5 + b, ['.kk', '.k.k', 'kk..', 'kk..'])


def daikarakuri(p, s, b):  # ぬし：時計の からくり
    p.foot(6 - s, 26, DK, 7); p.foot(19 + s, 26, DK, 7)
    p.poly([(5, 11 + b), (27, 11 + b), (30, 16 + b), (25, 28 + b), (7, 28 + b), (2, 16 + b)], BR); p.oval(16, 19 + b, 6, 6, C); p.rows(16, 15 + b, ['k', 'k', 'k', 'k', 'kkk' if s else 'k']); p.rows(12, 19 + b, ['....'])
    for x, y in ((15.5, 14), (20, 18.5), (15.5, 23), (11, 18.5)): p.rows(x, y + b, ['r'])
    for i, (x, y) in enumerate(((3, 11), (29, 11))):
        for dx, dy in ((0, -5), (5, 0), (0, 5), (-5, 0)): p.box(x + dx - 1, y + b + dy - 1, x + dx + 1, y + b + dy + 1, M)
        p.oval(x, y + b, 4.4, 4.4, M); p.oval(x, y + b, 1.6, 1.6, DK)
    p.limb([(2, 16 + b), (1, 22 + b + s)], 4, M); p.limb([(30, 16 + b), (31, 22 + b - s)], 4, M)
    p.poly([(9, 1 + b), (12, -4 + b), (14, 0 + b), (16, -4 + b), (18, 0 + b), (21, -4 + b), (23, 1 + b)], Y); p.box(8, 1 + b, 24, 11 + b, M); p.box(10, 4 + b, 24, 9 + b, DK); p.led(12, 4 + b, 'angry'); p.led(19, 4 + b, 'angry')


# ---------- とり ----------
SK, WH, BK = '#5aa6dc', '#f7f4ea', '#f2a53c'


def legs(p, s, c=BK, x=(11, 19), y=26):
    for i, a in enumerate(x):
        a += s if i else -s; p.limb([(a, y), (a, 29)], 1.4, c); p.box(a - 1, 28.6, a + 3, 30, c)


def maruhina(p, s, b):
    legs(p, s)
    p.poly([(13, 8 + b), (11, 3 + b), (15, 5 + b), (17, 1 + b), (18, 8 + b)], SK)
    p.blob([(15, 7 + b), (25, 10 + b), (28, 18 + b), (23, 27 + b), (8, 27 + b), (3, 18 + b), (6, 10 + b)], SK); p.blob([(17, 15 + b), (27, 14 + b), (25, 25 + b), (15, 26 + b)], WH, line=False)
    p.poly([(26, 15 + b), (32, 18 + b), (26, 20 + b)], BK); p.eye(17, 12 + b); p.blob([(5, 18 + b), (11, 16 + b), (13, 21 + b - s * 2), (6, 23 + b)], SK)


def chunta(p, s, b):  # マフラーの すずめ
    legs(p, s, y=25)
    p.poly([(8, 20 + b), (-1, 17 + b), (0, 24 + b), (8, 25 + b)], B)
    p.blob([(6, 20 + b), (11, 14 + b), (22, 14 + b), (25, 20 + b), (20, 27 + b), (9, 27 + b)], WH); p.blob([(6, 19 + b), (11, 15 + b), (18, 17 + b), (15, 24 + b - s), (8, 24 + b)], B)
    p.blob([(9, 9 + b), (13, 3 + b), (22, 3 + b), (27, 9 + b), (24, 15 + b), (12, 15 + b)], WH); p.blob([(9, 8 + b), (13, 2 + b), (22, 2 + b), (27, 7 + b), (18, 7 + b)], B)
    p.poly([(26, 8 + b), (32, 11 + b), (25, 13 + b)], BK); p.eye(18, 7 + b); p.oval(14, 11.6 + b, 1.6, 1.4, INK, line=False)
    p.box(9, 15 + b, 25, 18 + b, RED); p.poly([(10, 16 + b), (2, 11 + b - s), (3, 16 + b - s), (9, 18 + b)], RED)


def hayataka(p, s, b):  # つばさを ひろげた たか
    up = -4 if s > 0 else 2 if s < 0 else 0
    legs(p, s, y=24); D = '#3d6fa8'
    p.poly([(11, 24 + b), (5, 30 + b), (12, 29 + b), (15, 25 + b)], D)
    p.poly([(12, 13 + b), (6, 8 + b + up), (-3, 6 + b + up), (0, 10 + b + up), (-3, 13 + b + up), (1, 15 + b + up), (0, 19 + b + up / 2), (5, 19 + b), (12, 23 + b)], SK)
    p.poly([(21, 14 + b), (26, 10 + b + up), (34, 9 + b + up), (32, 13 + b + up), (34, 16 + b + up), (29, 18 + b), (21, 22 + b)], D)
    p.blob([(11, 13 + b), (21, 12 + b), (24, 18 + b), (18, 27 + b), (11, 23 + b)], WH); p.rows(15, 18 + b, ['k.k', '...', '.k.'])
    p.poly([(12, 5 + b), (7, 1 + b), (14, 1 + b)], D)
    p.blob([(11, 8 + b), (14, 2 + b), (22, 1 + b), (27, 6 + b), (24, 13 + b), (13, 13 + b)], SK); p.poly([(25, 4 + b), (32, 6 + b), (31, 11 + b), (28, 9 + b), (24, 10 + b)], BK); p.eye(18, 4 + b, 'sly')


def fukuroo(p, s, b):  # つばさが たての ふくろう
    legs(p, s, x=(10, 18))
    p.blob([(5, 10 + b), (9, 3 + b), (22, 3 + b), (27, 10 + b), (28, 20 + b), (23, 28), (8, 28), (3, 20 + b)], B); p.blob([(11, 17 + b), (24, 16 + b), (24, 25 + b), (12, 27)], C, line=False)
    p.rows(14, 21 + b, ['k..k..k', '.......', '.k..k..'])
    p.poly([(5, 9 + b), (4, 0 + b), (12, 4 + b)], B); p.poly([(20, 4 + b), (28, 0 + b), (27, 9 + b)], B)
    p.oval(13, 10 + b, 5, 5, C); p.oval(23, 10 + b, 5, 5, C); p.eye(12, 8 + b); p.eye(22, 8 + b); p.poly([(16.5, 12 + b), (20, 12 + b), (18, 16 + b)], BK)
    p.blob([(1, 15 + b + s), (8, 14 + b + s), (12, 19 + b + s), (8, 27 + b), (2, 24 + b)], T); p.oval(6.5, 20 + b + s, 2, 2, Y)


def onagahime(p, s, b):  # 長い 尾の つる
    for i, a in enumerate((13, 18)): p.limb([(a + (s if i else -s), 23), (a + (s if i else -s), 29)], 1.4, RED); p.box(a + (s if i else -s) - 1, 28.8, a + (s if i else -s) + 3, 30, RED)
    for d, c in ((0, SK), (4, PK), (8, SK)): p.limb([(10, 18 + b), (3, 14 + b + d), (-2, 18 + b + d + s)], 2.4, c)
    p.blob([(7, 18 + b), (12, 13 + b), (22, 15 + b), (22, 22 + b), (14, 25 + b)], WH); p.blob([(6, 17 + b), (12, 14 + b), (17, 17 + b), (13, 22 + b - s), (7, 21 + b)], SK)
    p.limb([(20, 18 + b), (24, 13 + b), (21, 8 + b)], 3.2, WH); p.blob([(17, 6 + b), (20, 2 + b), (26, 3 + b), (27, 8 + b), (21, 10 + b)], WH); p.blob([(17, 4 + b), (20, 0 + b), (25, 1 + b), (24, 4 + b)], RED)
    p.poly([(26, 4 + b), (34, 7 + b), (26, 8 + b)], BK); p.eye(21, 4 + b, 'dot')


def soraootori(p, s, b):  # ぬし：雲を まとう おおとり
    up = -4 if s > 0 else 2 if s < 0 else 0
    p.limb([(10, 22 + b), (2, 24 + b), (-2, 29)], 3, Y); p.limb([(11, 24 + b), (6, 28), (3, 31)], 3, PK)
    p.poly([(12, 12 + b), (8, 5 + b + up), (-1, 0 + b + up), (0, 5 + b + up), (-4, 8 + b + up), (0, 11 + b + up), (-3, 15 + b + up), (3, 17 + b + up / 2), (3, 20 + b), (12, 22 + b)], SK)
    p.poly([(3, 17 + b + up / 2), (3, 20 + b), (12, 22 + b), (12, 17 + b)], WH)
    p.poly([(22, 13 + b), (28, 8 + b + up), (35, 6 + b + up), (34, 11 + b + up), (36, 15 + b + up), (30, 19 + b), (22, 21 + b)], SK)
    p.blob([(10, 14 + b), (22, 13 + b), (25, 19 + b), (18, 27 + b), (11, 23 + b)], WH)
    for x, y in ((4, 28), (11, 29), (18, 28), (25, 28)): p.oval(x + s * .5, y, 4.4, 2.4, WH)
    for x, y in ((12, -2), (17, -4), (22, -3)): p.poly([(16, 4 + b), (x - 1, y + b), (x + 2, y + b), (20, 4 + b)], Y)
    p.blob([(12, 9 + b), (14, 3 + b), (22, 2 + b), (28, 7 + b), (25, 14 + b), (14, 14 + b)], SK); p.poly([(26, 6 + b), (34, 8 + b), (32, 12 + b), (29, 11 + b), (25, 12 + b)], BK); p.eye(18, 5 + b, 'sly')


# ---------- みず ----------
A, CO, NV = '#56bcd6', '#f0806e', '#3d6aa6'


def awatama(p, s, b):
    b += s
    for x in (8, 14, 20): p.limb([(x, 24 + b), (x + s, 29)], 2.6, A)
    p.blob([(15, 6 + b), (25, 9 + b), (28, 18 + b), (24, 26 + b), (7, 26 + b), (3, 18 + b), (6, 9 + b)], A); p.oval(9, 12 + b, 2, 2.4, WH, line=False)
    p.eye(12, 14 + b); p.eye(22, 15 + b, 'dot'); p.mouth(18, 21 + b); p.oval(27, 4 + b - s, 2, 2, WH)


def fuguru(p, s, b):  # とげとげの ふぐの 子
    p.poly([(7, 18 + b), (-1, 12 + b + s), (1, 18 + b), (-1, 24 + b - s)], CO)
    for x, y in ((8, 6), (15, 3), (22, 6), (4, 11)): p.poly([(x - 2, y + 4 + b), (x, y - 1 + b), (x + 3, y + 3 + b)], Y)
    p.box(10 - s, 26, 14 - s, 30, CO); p.box(18 + s, 26, 22 + s, 30, CO)
    p.blob([(4, 17 + b), (8, 9 + b), (17, 6 + b), (26, 10 + b), (29, 17 + b), (24, 26 + b), (10, 27 + b)], A); p.blob([(8, 21 + b), (18, 19 + b), (28, 18 + b), (24, 25 + b), (11, 26 + b)], WH, line=False)
    p.eye(17, 11 + b); p.eye(25, 11 + b, 'dot'); p.rows(23, 18 + b, MOUTH_O if p.lips == 'normal' else [''], c=CO); p.lips != 'normal' and p.mouth(22, 18 + b)
    p.blob([(8, 16 + b), (13, 15 + b), (13, 20 + b + s), (8, 21 + b)], CO)


MOUTH_O = ['.kk.', 'kcck', '.kk.']


def hasamiza(p, s, b):  # 大ばさみの かに
    for i, x in enumerate((7, 12, 19, 24)): p.limb([(x, 24 + b), (x + (-2 if x < 16 else 2) + (s if i % 2 else -s), 29.5)], 2.2, CO)
    p.limb([(6, 18 + b), (1, 15 + b)], 2.6, CO); p.limb([(26, 18 + b), (30, 15 + b)], 2.6, CO)
    for x, y, m, r in ((2, 9 + b - s, 1, 5), (28, 7 + b + s, 1, 6.4)):
        p.oval(x, y, r, r * .95, CO); p.poly([(x - 1.4, y - r - 2), (x + 2.4, y - r - 2), (x + .6, y)], INK, line=False)
        for q in list(p.px):
            if p.px[q] == INK and q[1] < y - r * .4 and abs(q[0] + .5 - x) < 1.2: del p.px[q]
    p.blob([(4, 19 + b), (9, 13 + b), (23, 13 + b), (28, 19 + b), (23, 26 + b), (9, 26 + b)], CO); p.poly([(8, 22 + b), (25, 22 + b), (22, 25 + b), (10, 25 + b)], C, line=False)
    p.eye(12, 14 + b, 'sly'); p.eye(20, 14 + b, 'sly'); p.mouth(16, 21 + b, ['kkkk', '.w.w'])


def makigai(p, s, b):  # 大きな まき貝の やどかり
    p.blob([(1, 22 + b), (3, 12 + b), (10, 5 + b), (17, 9 + b), (22, 17 + b), (20, 27 + b), (5, 27 + b)], C); p.poly([(7, 7 + b), (4, -1 + b), (13, 5 + b)], CO)
    p.limb([(4, 15 + b), (12, 12 + b), (18, 16 + b)], 1.4, CO, line=False); p.limb([(2, 21 + b), (10, 18 + b), (20, 22 + b)], 1.4, CO, line=False); p.rows(8, 9 + b, ['kkkk'])
    for i, x in enumerate((8, 14, 20, 25)): p.limb([(x, 25 + b), (x + (s if i % 2 else -s), 29.5)], 2.4, NV)
    p.limb([(23, 16 + b), (22, 9 + b)], 1.6, A); p.limb([(28, 16 + b), (29, 10 + b)], 1.6, A); p.oval(22, 8 + b, 2, 2, WH); p.oval(29.5, 9 + b, 2, 2, WH)
    if p.face == 'blink': p.rows(21, 8 + b, ['kkk']); p.rows(28, 9 + b, ['kkk'])
    else: p.rows(22, 7 + b, ['kk', 'kk']); p.rows(29, 8 + b, ['kk', 'kk'])
    p.blob([(17, 20 + b), (22, 15 + b), (30, 16 + b), (32, 22 + b), (27, 27 + b), (18, 27 + b)], A); p.mouth(25, 20 + b)
    p.oval(18, 24 + b + s, 3.6, 3, NV); p.rows(18, 23 + b + s, ['kkk'])


def tsukikurage(p, s, b):  # 月の くらげ
    b += s - 1
    for i, x in enumerate((6, 11, 16, 21, 25)): p.limb([(x, 15 + b), (x + (2 if (i + s) % 2 else -2), 21 + b), (x, 27 + b + (i % 2))], 1.8, PK if i % 2 else A)
    p.blob([(1, 15 + b), (4, 5 + b), (15, 0 + b), (27, 5 + b), (31, 15 + b), (24, 18 + b), (16, 17 + b), (7, 18 + b)], A); p.oval(9, 6 + b, 3.4, 3.4, F, line=False); paint(p, 10.8, 4.8 + b, 2.8, A)
    p.eye(14, 8 + b); p.eye(23, 8 + b); p.mouth(19, 13 + b)
    p.rows(28, 22 + b, ['.f.', 'fff', '.f.'], f=F)


def paint(p, x, y, r, c):
    for q in p.px:
        if ((q[0] + .5 - x) ** 2 + (q[1] + .5 - y) ** 2) < r * r: p.px[q] = c


def toudaikujira(p, s, b):  # ぬし：とうだいを のせた くじら
    b += s
    p.poly([(12, 14 + b), (13, 3 + b), (20, 3 + b), (21, 14 + b)], WH); p.poly([(12.6, 8 + b), (20.4, 8 + b), (20.8, 11 + b), (12.4, 11 + b)], RED, line=False); p.box(13, -1 + b, 20, 3 + b, F); p.poly([(11, -1 + b), (16.5, -5 + b), (22, -1 + b)], RED)
    if s >= 0: p.poly([(22, -1 + b), (30, -3 + b), (30, 4 + b), (22, 2 + b)], F, line=False)
    p.poly([(5, 21 + b), (-1, 20 + b), (-4, 12 + b), (1, 13 + b), (4, 9 + b), (6, 15 + b)], NV)
    p.blob([(1, 20 + b), (9, 14 + b), (24, 13 + b), (33, 18 + b), (32, 25 + b), (22, 29.4), (9, 28)], NV); p.blob([(12, 25 + b), (22, 23 + b), (33, 22 + b), (30, 26 + b), (22, 29), (13, 28)], WH, line=False)
    p.rows(17, 25 + b, ['k..k..k', 'k..k..k']); p.eye(24, 16 + b); p.mouth(28, 22 + b); p.poly([(12, 23 + b), (18, 23 + b), (13, 30 + s)], NV)


# ---------- おばけ ----------
U, SL, DU = '#a07cc8', '#c8e26a', '#463c5c'


def powan(p, s, b):
    b += s
    p.poly([(5, 28 + b), (3, 16 + b), (7, 8 + b), (14, 5 + b), (19, 0 + b), (21, 6 + b), (26, 11 + b), (28, 19 + b), (27, 28 + b), (23, 25 + b), (19, 29 + b), (15, 25 + b), (10, 29 + b), (8, 25 + b)], WH)
    p.eye(11, 12 + b); p.eye(21, 13 + b, 'dot'); p.mouth(16, 20 + b); p.rows(7, 20 + b, ['nn'], n=PK); p.rows(23, 20 + b, ['nn'], n=PK)


def kasabon(p, s, b):  # からかさの 子
    p.limb([(16, 20 + b), (16, 28)], 3, C); p.box(12, 27.6, 21, 30, B)
    p.poly([(16, -1 + b), (20, 3 + b), (29, 19 + b), (25, 21 + b), (21, 19 + b), (16, 22 + b), (11, 19 + b), (7, 21 + b), (3, 19 + b), (12, 3 + b)], U)
    p.limb([(16, 1 + b), (16, -2 + b)], 2, B); p.poly([(12, 3 + b), (20, 3 + b), (21.6, 6 + b), (10.4, 6 + b)], SL)
    p.oval(17, 11 + b, 4.4, 4.2, WH); p.eye(16, 9 + b); p.mouth(16, 17 + b); p.rows(18, 18 + b, ['rr', 'rr', 'rr']) if p.lips == 'normal' else None
    p.limb([(6, 20 + b), (3, 24 + b - s)], 1.6, C); p.limb([(27, 20 + b), (30, 24 + b + s)], 1.6, C)


def onigoro(p, s, b):  # かみなりだいこの おに
    p.limb([(26, 20 + b), (30, 12 + b - s * 2)], 4, RED); p.limb([(29, 14 + b - s * 2), (32, 3 + b - s * 2)], 5, DU); p.rows(30, 5 + b - s * 2, ['c.', '..', '.c', '..', 'c.'])
    p.foot(8 - s, 26, RED, 6); p.foot(18 + s, 26, RED, 6)
    p.blob([(5, 17 + b), (12, 12 + b), (22, 12 + b), (27, 17 + b), (23, 27), (9, 27)], RED); p.poly([(8, 21 + b), (24.6, 21 + b), (23, 27), (9, 27)], Y); p.rows(10, 22 + b, ['kk..kk..kk', '.k...k...k'])
    for x, d in ((11, -3), (22, 3)): p.poly([(x - 2, 4 + b), (x + d, -3 + b), (x + 2, 3 + b)], C)
    p.blob([(7, 9 + b), (11, 3 + b), (22, 3 + b), (27, 9 + b), (25, 15 + b), (17, 17 + b), (9, 15 + b)], RED); p.poly([(7, 8 + b), (9, 1 + b), (13, 3 + b), (17, 0 + b), (20, 3 + b), (25, 1 + b), (27, 7 + b), (21, 5 + b), (14, 6 + b)], DU)
    p.eye(14, 7 + b, 'sly'); p.eye(23, 8 + b, 'dot'); p.mouth(18, 13 + b, ['kkkkkk', 'w....w']); p.limb([(6, 17 + b), (5, 23 + b + s)], 4.4, RED)


def dorokabe(p, s, b):  # あるく つちかべ
    p.foot(5 - s, 26, B, 7); p.foot(19 + s, 26, B, 7); p.limb([(30, 16 + b), (33, 20 + b + s)], 4, B)
    p.poly([(2, 5 + b), (6, 2 + b), (27, 3 + b), (31, 6 + b), (30, 27 + b), (3, 27 + b)], '#c4966a'); p.poly([(2, 5 + b), (6, 2 + b), (15, 2.5 + b), (13, 6 + b), (9, 5 + b), (7, 9 + b), (3, 9 + b)], G)
    p.rows(5, 21 + b, ['kkkkk', 'k....', 'k....']); p.rows(23, 5 + b, ['k...', 'kkkk', '...k']); p.rows(22, 22 + b, ['..k.', 'kkkk'])
    p.eye(11, 11 + b, 'sly'); p.eye(21, 11 + b, 'sly'); p.mouth(15, 18 + b, ['kkkkkkk']); p.limb([(3, 16 + b), (0, 20 + b - s)], 4.4, B)


def chouchinbi(p, s, b):  # ちょうちんの おばけ
    b += s - 1
    p.blob([(3, 10 + b), (0, 5 + b - s), (4, 1 + b), (7, 6 + b)], U); p.blob([(29, 12 + b), (33, 7 + b + s), (30, 2 + b), (27, 7 + b)], U)
    p.box(11, 0 + b, 21, 3 + b, DU); p.blob([(10, 3 + b), (22, 3 + b), (28, 10 + b), (27, 18 + b), (21, 24 + b), (11, 24 + b), (5, 18 + b), (4, 10 + b)], F if p.face != 'blink' else C)
    for y in (6, 21): p.rows(9 if y == 6 else 9, y + b, ['kkkkkkkkkkkkkkk'])
    p.box(11, 24 + b, 21, 26 + b, DU); p.limb([(16, 26 + b), (16 + s, 31 + b)], 1.6, RED)
    p.eye(12, 9 + b); p.eye(20, 9 + b); p.mouth(16, 15 + b); p.rows(18, 16 + b, ['rrr', 'rrr', 'rrr', '.r.']) if p.lips == 'normal' else None


def yakou(p, s, b):  # ぬし：夜を まとう 王
    p.poly([(0, 30), (2, 16 + b), (7, 8 + b), (25, 8 + b), (30, 16 + b), (33, 30), (28, 27.6), (24, 30), (20, 27.6), (15, 30), (10, 27.6), (5, 30)], DU)
    for x, y in ((6, 20), (12, 24), (24, 23)): p.oval(x, y + b, 1.8, 1.4, SL); p.rows(x - .5, y + b - 1, ['k', 'k'])
    p.blob([(4, 11 + b), (9, 3 + b), (22, 2 + b), (29, 9 + b), (27, 18 + b), (17, 21 + b), (6, 18 + b)], U); p.blob([(10, 9 + b), (18, 5 + b), (28, 8 + b), (26, 16 + b), (17, 18 + b), (10, 15 + b)], INK)
    p.poly([(9, 4 + b), (8, -3 + b), (13, 0 + b), (16, -4 + b), (19, 0 + b), (24, -3 + b), (23, 4 + b)], Y); p.oval(16, 1.6 + b, 1.2, 1.2, RED, line=False)
    p.led(13, 9 + b, 'angry', SL); p.led(21, 9 + b, 'angry', SL)
    p.oval(3, 17 + b - s, 3, 2.8, U); p.oval(31, 18 + b + s, 3, 2.8, U)


# 系統：（番号, 名前, 関数）を 6 つずつ。`python3 build.py` が Swift の 表と くらべる
PETS = {
    'forest': [('konomi', konomi), ('happara', happara), ('marutaguma', marutaguma), ('tourojishi', tourojishi), ('hinomijika', hinomijika), ('morinushi', morinushi)],
    'volcano': [('hinokoro', hinokoro), ('moguma', moguma), ('dokango', dokango), ('iwayoro', iwayoro), ('hinohitsuji', hinohitsuji), ('yougan', yougan)],
    'cat': [('kedama', kedama), ('suzuko', suzuko), ('tsumemaru', tsumemaru), ('kawaraneko', kawaraneko), ('yomineko', yomineko), ('yanegami', yanegami)],
    'machine': [('nejikko', nejikko), ('denkyu', denkyu), ('hanmaro', hanmaro), ('kinkoro', kinkoro), ('orugon', orugon), ('daikarakuri', daikarakuri)],
    'bird': [('maruhina', maruhina), ('chunta', chunta), ('hayataka', hayataka), ('fukuroo', fukuroo), ('onagahime', onagahime), ('soraootori', soraootori)],
    'water': [('awatama', awatama), ('fuguru', fuguru), ('hasamiza', hasamiza), ('makigai', makigai), ('tsukikurage', tsukikurage), ('toudaikujira', toudaikujira)],
    'monster': [('powan', powan), ('kasabon', kasabon), ('onigoro', onigoro), ('dorokabe', dorokabe), ('chouchinbi', chouchinbi), ('yakou', yakou)],
}
# 赤ちゃん・こどもは 小さい
SCALE = (0.76, 0.88, 1, 1, 1, 1)
