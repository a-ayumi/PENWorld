#!/usr/bin/env python3
"""本体の うしろの 実写（public/places/*.webp）を つくる。usage: python3 tools/art/places.py <元の 絵の フォルダ>
元の 絵は Poly Haven（CC0 = だれでも 自由に 使える）の 360° の 写真。無ければ ここで とってくる（ぜんぶで 約 300MB）。
カメラが 机を 見おろす 向きに あわせて 切りだし、本体より おくに ピントが 合って いない ぶん ぼかす（看板や ナンバーも 読めなく なる）"""
import os, sys, urllib.request
import numpy as np
from PIL import Image, ImageFilter
Image.MAX_IMAGE_PIXELS = None
src = sys.argv[1]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/places')
os.makedirs(out, exist_ok=True)
HOST = 'https://dl.polyhaven.org/file/ph-assets/'
# 名前: (Poly Haven の 番号, 見る 向き 0〜1)
SHOTS = {
    'desk_day': ('photo_studio_loft_hall', .42), 'desk_night': ('hotel_room', .49),
    'train_day': ('alte_veste_station', .40), 'train_night': ('dresden_station_night', .30),
    'street_day': ('urban_street_01', .83), 'street_evening': ('stuttgart_suburbs', .77), 'street_night': ('cobblestone_street_night', .41),
    'school_day': ('newman_cafeteria', .25),
    'burger_day': ('comfy_cafe', .59), 'burger_night': ('warm_restaurant_night', .60),
    'park_day': ('nagoya_wall_path', .58), 'park_evening': ('sunny_vondelpark', .57), 'park_night': ('preller_drive', .55),
}
WOODS = ['wood_table_001', 'wood_table_worn', 'weathered_brown_planks']
W, H, FOV, PITCH, BLUR = 1440, 960, 62, -13, 1.2

LOW, WOOD = (264, 176), 192  # プレステの ゲームの 1 まい絵くらいの 粗さ（たて長の スマホで 1 ドット = 5 ピクセルほど）
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - .47

def ps1(im, size):
    """プレステの 画質：小さく して、色を 1 色 32 段（15bit）に へらし、4×4 の 網点で つなぐ"""
    a = np.asarray(im.resize(size, Image.BOX), np.float32) / 255 * 31
    a = a + np.tile(BAYER, (size[1] // 4, size[0] // 4))[..., None]
    return Image.fromarray((a.round().clip(0, 31) / 31 * 255).round().astype(np.uint8))

def get(name, url):
    p = os.path.join(src, name + '.jpg')
    if not os.path.exists(p): urllib.request.urlretrieve(url, p)
    return Image.open(p).convert('RGB')

def shot(im, yaw):
    if im.width > 8192: im = im.resize((8192, 4096), Image.LANCZOS)
    a = np.asarray(im, np.float32)
    f = H / 2 / np.tan(np.radians(FOV / 2))
    x, y = np.meshgrid(np.arange(W) - W / 2 + .5, H / 2 - np.arange(H) - .5)
    t = np.radians(PITCH)
    z, y = f * np.cos(t) - y * np.sin(t), f * np.sin(t) + y * np.cos(t)
    u = ((np.arctan2(x, z) / (2 * np.pi) + yaw) % 1) * a.shape[1] - .5
    v = (.5 - np.arctan2(y, np.hypot(x, z)) / np.pi) * a.shape[0] - .5
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    p, q = (u - i)[..., None], (v - j)[..., None]
    g = lambda dj, di: a[np.clip(j + dj, 0, a.shape[0] - 1), (i + di) % a.shape[1]]
    r = (g(0, 0) * (1 - p) + g(0, 1) * p) * (1 - q) + (g(1, 0) * (1 - p) + g(1, 1) * p) * q
    return Image.fromarray(r.round().astype(np.uint8)).filter(ImageFilter.GaussianBlur(BLUR))

for name, (asset, yaw) in SHOTS.items():
    ps1(shot(get(asset, f'{HOST}HDRIs/extra/Tonemapped%20JPG/{asset}.jpg'), yaw), LOW).save(os.path.join(out, name + '.webp'), lossless=True, method=6)
for t in WOODS:
    ps1(get(t, f'{HOST}Textures/jpg/1k/{t}/{t}_diff_1k.jpg'), (WOOD, WOOD)).save(os.path.join(out, t + '.webp'), lossless=True, method=6)
