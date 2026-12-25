/**
 * ほかの 地方の 城（2026-12-25）：その 地方の 材料と 形で、4 だんかいに 育つ。正面は +z・大きさは 世界の マス。
 * すべて オリジナル。番号は 地方（`Stage.tiles`）。育ち方は parts/castles.ts
 */
import * as THREE from 'three'
import { Parts, glowMat } from './character'
import { mergeStatic } from './eras'

type Top = 'cone' | 'dome' | 'shell' | 'ice' | 'tech' | 'horn' | 'light'
interface CastleSpec { name: string; desc: string; gift: string; wall: string; trim: string; roof: string; roof2: string; glow: string; top: Top; square?: boolean }
export const CASTLES: Record<number, CastleSpec> = {
  0: { name: 'ゆきの しろ', desc: 'こおりの けっしょうが そびえる しろ', gift: 'ゆきどけ水', wall: '#d4e2ee', trim: '#8fb0cc', roof: '#7fc4e8', roof2: '#e8f8ff', glow: '#a8ecff', top: 'ice' },
  1: { name: 'かいろの しろ', desc: 'ひかる すじが はしる はがねの しろ', gift: 'はがねの ねじ', wall: '#56657a', trim: '#2f3a4a', roof: '#3a4a60', roof2: '#8fa4ba', glow: '#58f0e0', top: 'tech', square: true },
  3: { name: 'すなの しろ', desc: '金の まるやねが かがやく しろ', gift: 'あまい なつめ', wall: '#e4bd84', trim: '#b8844e', roof: '#e0a83a', roof2: '#3f9aa0', glow: '#ffd878', top: 'dome' },
  4: { name: 'かざぐるまの しろ', desc: 'おかの かぜを あつめる しろ', gift: 'ひきたての こな', wall: '#ece2cc', trim: '#9a7a54', roof: '#5a9ac8', roof2: '#f4efe2', glow: '#ffe08a', top: 'cone' },
  5: { name: 'ようがんの しろ', desc: 'ねつを とじこめた くろい しろ', gift: 'あたたかい 石', wall: '#5a505a', trim: '#38303a', roof: '#2e2830', roof2: '#c8502e', glow: '#ff8a3c', top: 'horn' },
  7: { name: 'さんごの しろ', desc: 'うずまき貝と しんじゅの しろ', gift: 'しおの かおりの さかな', wall: '#f4e4d4', trim: '#e0a89a', roof: '#ee8f8a', roof2: '#fff2e6', glow: '#d8fff4', top: 'shell' },
  8: { name: 'とうだいの しろ', desc: 'うみを てらす しまの しろ', gift: 'とおくの たより', wall: '#f2eee4', trim: '#8a9aa8', roof: '#d8584a', roof2: '#f2eee4', glow: '#fff0a0', top: 'light' },
}
/** 部屋の 数 → だんかい（0 = まだ 拠点の さく だけ） */
export const castleLv = (rooms: number) => (rooms >= 8 ? 4 : rooms >= 5 ? 3 : rooms >= 3 ? 2 : rooms >= 1 ? 1 : 0)
export const CASTLE_ROOMS = 8
/** あたりの 半径 */
export const castleR = (lv: number, sea = false) => [0, 1.5, 2.3, 2.75, 3.1][lv] * (sea ? 0.72 : 1)

class Build extends Parts {
  constructor(lam: (c: string) => THREE.Material, readonly s: CastleSpec) { super(lam) }
  /** とう：かべ・窓・地方ごとの てっぺん。返す 値 = かべの 上の 高さ */
  tower(x: number, z: number, r: number, h: number, seed = 0) {
    const s = this.s
    const n = s.square ? 4 : 8
    const w = this.cyl(r * 0.94, r * 1.08, h, s.wall, x, h / 2, z, n)
    this.cyl(r * 1.2, r * 1.28, 0.28, s.trim, x, 0.14, z, n).rotation.y = s.square ? Math.PI / 4 : 0
    if (s.square) w.rotation.y = Math.PI / 4
    this.cyl(r * 1.2, r * 0.98, 0.22, s.trim, x, h, z, n).rotation.y = s.square ? Math.PI / 4 : 0
    const face = s.square ? r * 0.74 : r * 0.98
    for (let y = 0.8, i = 0; y < h - 0.35; y += 0.75, i++) {
      this.box(r * 0.3, 0.32, 0.08, s.trim, x, y, z + face)
      this.box(r * 0.2, 0.22, 0.1, glowMat(s.glow), x, y, z + face + 0.02)
      if ((i + seed) % 2) for (const k of [-1, 1]) this.box(0.1, 0.22, r * 0.2, glowMat(s.glow), x + k * face, y + 0.2, z)
    }
    this.top(x, h + 0.1, z, r, seed)
    return h
  }
  top(x: number, y: number, z: number, r: number, seed: number) {
    const s = this.s
    const pole = (h: number) => {
      this.cyl(0.03, 0.04, 0.5, s.trim, x, h + 0.2, z, 5)
      this.ball(0.09, s.roof2, x, h + 0.48, z)
    }
    if (s.top === 'cone') {
      this.cyl(0.02, r * 1.35, r * 2.1, s.roof, x, y + r * 1.05, z, 8)
      this.cyl(r * 0.72, r * 0.95, r * 0.34, s.roof2, x, y + r * 0.98, z, 8)
      pole(y + r * 2.05)
    } else if (s.top === 'dome') {
      const d = this.put(new THREE.SphereGeometry(r * 1.12, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), seed % 2 ? s.roof2 : s.roof, x, y, z)
      d.scale.y = 1.15
      this.cyl(0.02, r * 0.3, r * 0.8, seed % 2 ? s.roof2 : s.roof, x, y + r * 1.55, z, 8)
      pole(y + r * 1.8)
    } else if (s.top === 'shell') {
      // うずまき貝：すこしずつ ずらして つむ
      let q = r * 1.25
      let h = y
      for (let i = 0; i < 6; i++) {
        this.cyl(q * 0.82, q, q * 0.52, i % 2 ? s.roof2 : s.roof, x + Math.cos(i * 1.3 + seed) * 0.05, h + q * 0.26, z + Math.sin(i * 1.3 + seed) * 0.05, 9)
        h += q * 0.47
        q *= 0.78
      }
      this.ball(r * 0.2, glowMat(s.glow), x, h + 0.08, z)
    } else if (s.top === 'ice') {
      const c = this.put(new THREE.OctahedronGeometry(r * 1.0, 0), s.roof, x, y + r * 1.1, z)
      c.scale.set(0.85, 2.0, 0.85)
      for (let i = 0; i < 4; i++) {
        const a = i * 1.57 + 0.5 + seed
        const k = this.put(new THREE.OctahedronGeometry(r * 0.42, 0), i % 2 ? s.roof2 : s.roof, x + Math.cos(a) * r * 0.75, y + r * 0.35, z + Math.sin(a) * r * 0.75)
        k.scale.y = 1.9
        k.rotation.z = -Math.cos(a) * 0.35
        k.rotation.x = Math.sin(a) * 0.35
      }
    } else if (s.top === 'tech') {
      this.box(r * 1.5, 0.12, r * 1.5, glowMat(s.glow), x, y + 0.12, z)
      this.box(r * 1.25, r * 0.7, r * 1.25, s.roof, x, y + 0.18 + r * 0.35, z)
      this.cyl(0.04, 0.07, r * 1.5, s.roof2, x, y + r * 1.5, z, 5)
      this.ball(0.1, glowMat(s.glow), x, y + r * 2.3, z)
      const d = this.cyl(r * 0.5, r * 0.16, r * 0.24, s.roof2, x + (seed % 2 ? -1 : 1) * r * 0.5, y + r * 1.1, z + r * 0.3, 8)
      d.rotation.set(0.9, 0, 0)
    } else if (s.top === 'horn') {
      this.cyl(r * 0.8, r * 0.8, 0.2, glowMat(s.glow), x, y + 0.08, z, 8)
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3
        const k = this.cyl(0.02, r * 0.34, r * 1.7, i % 2 ? s.roof : s.trim, x + Math.cos(a) * r * 0.92, y + r * 0.75, z + Math.sin(a) * r * 0.92, 5)
        k.rotation.z = Math.cos(a) * 0.28
        k.rotation.x = -Math.sin(a) * 0.28
      }
    } else {
      this.cyl(r * 1.1, r * 1.1, 0.1, s.trim, x, y + 0.05, z, 8)
      this.cyl(r * 0.6, r * 0.6, r * 0.9, glowMat(s.glow), x, y + r * 0.55, z, 8)
      this.cyl(0.02, r * 0.95, r * 0.9, s.roof, x, y + r * 1.4, z, 8)
      pole(y + r * 1.8)
    }
  }
  wall(x0: number, z0: number, x1: number, z1: number, h: number) {
    const l = Math.hypot(x1 - x0, z1 - z0)
    const rot = Math.atan2(-(z1 - z0), x1 - x0)
    const g = new THREE.Group()
    const keep = this.g
    this.g = g
    this.box(l, h, 0.34, this.s.wall, 0, h / 2, 0)
    this.box(l, 0.12, 0.46, this.s.trim, 0, h, 0)
    for (let i = 0; i < Math.floor(l / 0.42); i++) this.box(0.2, 0.2, 0.42, this.s.trim, -l / 2 + 0.24 + i * 0.42, h + 0.15, 0)
    this.g = keep
    g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2)
    g.rotation.y = rot
    this.g.add(g)
  }
}

/** 城 1 つ。flag = 持ち主の 旗の 色 */
export function buildRegionCastle(tile: number, lv: number, flag: string, lam: (c: string) => THREE.Material): THREE.Group {
  const s = CASTLES[tile] ?? CASTLES[4]
  const b = new Build(lam, s)
  const kh = [0, 1.7, 2.3, 3.0, 3.7][lv]
  const kr = [0, 0.78, 0.86, 0.96, 1.05][lv]
  const w = lv < 3 ? 1.35 : 1.75
  b.cyl(castleR(lv) * 1.02, castleR(lv) * 1.12, 0.16, s.trim, 0, 0.05, 0, 12)
  b.tower(0, -0.15, kr, kh)
  // 正面の とびら
  const dz = -0.15 + kr * (s.square ? 0.78 : 1.02)
  b.box(0.62, 0.86, 0.12, s.trim, 0, 0.5, dz + 0.02)
  b.box(0.42, 0.66, 0.14, glowMat(s.glow), 0, 0.42, dz + 0.04)
  if (lv >= 2) {
    for (const k of [-1, 1]) b.tower(k * w, w * 0.72, 0.42, 1.55, k + 2)
    // 門：とうと とうの あいだに かべ + あいた 所
    for (const k of [-1, 1]) b.wall(k * w, w * 0.72, k * 0.55, w * 0.72, 0.9)
    b.box(1.3, 0.24, 0.42, s.trim, 0, 1.3, w * 0.72)
    b.box(0.5, 0.42, 0.06, flag, 0, 1.1, w * 0.72 + 0.25)
  }
  if (lv >= 3) {
    for (const k of [-1, 1]) {
      b.tower(k * w, -w * 0.95, 0.5, 2.2, k + 5)
      b.wall(k * w, w * 0.72, k * w, -w * 0.95, 0.9)
    }
    b.wall(-w, -w * 0.95, w, -w * 0.95, 0.9)
  }
  // 地方の しるし
  const sig = lv >= 3
  if (tile === 4 && lv >= 2) {
    // かざぐるま：天守の 前に 4 まいの はね
    const y = kh * 0.86
    const z = kr + 0.12
    b.cyl(0.14, 0.14, 0.24, s.trim, 0, y, z, 8).rotation.x = Math.PI / 2
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2) + 0.5
      const L = 0.7 + lv * 0.18
      const m = b.box(L * 1.7, 0.4, 0.05, i % 2 ? s.roof : s.roof2, Math.cos(a) * L, y + Math.sin(a) * L, z + 0.1)
      m.rotation.z = a
      const q = b.box(L * 1.9, 0.07, 0.08, s.trim, Math.cos(a) * L, y + Math.sin(a) * L, z + 0.12)
      q.rotation.z = a
    }
  } else if (tile === 3 && sig) {
    for (const k of [-1, 1]) {
      b.cyl(0.14, 0.24, 2.3, s.wall, k * 0.9, 1.15, w * 0.72 + 0.95, 4)
      b.cyl(0.01, 0.17, 0.3, s.roof, k * 0.9, 2.45, w * 0.72 + 0.95, 4)
    }
  } else if (tile === 7 && lv >= 2) {
    // 門の わきの ひらいた 貝と しんじゅ
    for (const k of sig ? [-1, 1] : [1]) {
      const x = k * (w + 0.5)
      for (const [ry, c] of [[0.12, s.roof2], [0.62, s.roof]] as const) {
        const m = b.cyl(0.5, 0.42, 0.12, c, x, ry * 0.7 + 0.12, w * 0.72 + (ry > 0.5 ? 0.35 : 0.75), 9)
        m.rotation.x = ry > 0.5 ? -1.1 : 0.05
      }
      b.ball(0.18, glowMat(s.glow), x, 0.36, w * 0.72 + 0.75)
    }
  } else if (tile === 0 && lv >= 2) {
    for (let i = 0; i < lv * 2 + 1; i++) {
      const a = 2.2 + i * 0.62
      const r = castleR(lv) * 0.98
      const m = b.put(new THREE.OctahedronGeometry(0.3 + (i % 3) * 0.1, 0), i % 2 ? s.roof : s.roof2, Math.cos(a) * r, 0.5, Math.sin(a) * -r)
      m.scale.y = 2.4
      m.rotation.z = Math.cos(a) * -0.3
    }
  } else if (tile === 1 && lv >= 2) {
    for (let i = 0; i < (sig ? 2 : 1); i++) {
      const m = b.put(new THREE.TorusGeometry(kr * 1.45, 0.06, 5, 20), glowMat(s.glow), 0, kh * (0.62 + i * 0.26), -0.15)
      m.rotation.x = Math.PI / 2
    }
  } else if (tile === 5 && lv >= 2) {
    // われめから もれる 溶岩
    for (let i = 0; i < 4 + lv; i++) {
      const a = (i / (4 + lv)) * Math.PI * 2 + 0.4
      const r = castleR(lv) * 0.96
      const m = b.box(0.16, 0.08, 0.9, glowMat(i % 2 ? '#ff6a2c' : s.glow), Math.cos(a) * r, 0.14, Math.sin(a) * r)
      m.rotation.y = -a
    }
  }
  // 持ち主の 旗（天守の わき）
  const fx = kr * 0.7
  b.cyl(0.035, 0.045, 1.5, s.trim, fx, kh + 0.7, -0.15 + kr * 0.55, 5)
  b.box(0.7, 0.42, 0.04, flag, fx + 0.36, kh + 1.25, -0.15 + kr * 0.55)
  const g = mergeStatic(b.g)
  if (s.top === 'light') g.scale.setScalar(0.72)
  return g
}
