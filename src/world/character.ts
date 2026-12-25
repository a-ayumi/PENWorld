/**
 * 町の すがた（2026-12-25）：ともした あかりと 住民の しごとで、同じ 時代の 町が 5 つの すがたに 分かれていく。
 * 数え方は parts/lights.ts（`tickLook()`）。ここは 色・かざりの 形（すべて オリジナル）。番号は あかりの だい `LAMPS` と 同じ。
 */
import * as THREE from 'three'
import type { EraCtx } from './eras'
import { psx } from './psx'

export interface TownLook { k: number; lv: number }
export const LOOKS: { name: string; desc: string; effect: string; roof: string; flag: string }[] = [
  { name: 'つわもの', desc: 'あかい のぼりと かがり火の、たたかいに つよい まち', effect: 'なかまの こうげきが つよい', roof: '#a5382e', flag: '#f0503c' },
  { name: 'いしづみ', desc: 'あおい やねと たかい 石の はしらの、まもりの かたい まち', effect: 'へいが はやく つみあがる', roof: '#39648f', flag: '#6fc0ff' },
  { name: 'たくみ', desc: 'どうの やねと はぐるまの、ものづくりの まち', effect: 'しろの へやが はやく できる', roof: '#c46f28', flag: '#ffb03c' },
  { name: 'みのり', desc: 'むぎいろの やねと つると 花の、たべものの ゆたかな まち', effect: 'たべものが よく みのる', roof: '#dcb440', flag: '#8fe04a' },
  { name: 'だんらん', desc: 'ももいろの やねと つるした あかりの、にぎやかな まち', effect: 'みんなの おなかが へりにくい', roof: '#a8507c', flag: '#ff9ecb' },
]
/** だんかいの 点数（1・2・3 だんめ） */
export const LOOK_AT = [3, 8, 14]
export const lookKey = (l: TownLook) => (l.k < 0 ? 0 : (l.k + 1) * 10 + l.lv)

/** 屋根の 色を すがたの 色へ よせる 割合 */
export const roofMix = (lv: number) => [0, 0.5, 0.72, 0.9][lv] ?? 0

const glows = new Map<string, THREE.Material>()
/** 光る 色（使い回す） */
export function glowMat(c: string) {
  let m = glows.get(c)
  if (!m) {
    m = psx(new THREE.MeshBasicMaterial({ color: c }), { soft: true })
    m.userData.shared = true
    m.userData.base = new THREE.Color(c)
    glows.set(c, m)
  }
  return m
}
/** 夜（0〜1）ほど 光る 色を 明るく（仕上げで 暗く なる ぶんを もどす） */
export function lightGlows(night: number) {
  for (const m of glows.values()) (m as THREE.MeshBasicMaterial).color.copy(m.userData.base as THREE.Color).multiplyScalar(1 + night * 1.1)
}

/** 部品を ならべる 小さな 道具 */
export class Parts {
  g = new THREE.Group()
  constructor(readonly lam: (c: string) => THREE.Material) {}
  put(geo: THREE.BufferGeometry, m: string | THREE.Material, x: number, y: number, z: number) {
    const o = new THREE.Mesh(geo, typeof m === 'string' ? this.lam(m) : m)
    o.position.set(x, y, z)
    this.g.add(o)
    return o
  }
  box(w: number, h: number, d: number, m: string | THREE.Material, x: number, y: number, z: number) {
    return this.put(new THREE.BoxGeometry(w, h, d), m, x, y, z)
  }
  cyl(a: number, b: number, h: number, m: string | THREE.Material, x: number, y: number, z: number, n = 7) {
    return this.put(new THREE.CylinderGeometry(a, b, h, n), m, x, y, z)
  }
  ball(r: number, m: string | THREE.Material, x: number, y: number, z: number) {
    return this.put(new THREE.IcosahedronGeometry(r, 0), m, x, y, z)
  }
  /** たてた はぐるま */
  gear(r: number, c: string, x: number, y: number, z: number, n = 8) {
    this.cyl(r, r, 0.1, c, x, y, z, 12).rotation.x = Math.PI / 2
    this.cyl(r * 0.35, r * 0.35, 0.14, '#4a3a30', x, y, z, 8).rotation.x = Math.PI / 2
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      this.box(r * 0.3, r * 0.3, 0.1, c, x + Math.cos(a) * r * 1.08, y + Math.sin(a) * r * 1.08, z).rotation.z = a
    }
  }
  /** ひまわりの ような 大きな 花 */
  flower(h: number, r: number, c: string, x: number, z: number) {
    this.cyl(0.04, 0.06, h, '#4c7a36', x, h / 2, z, 5)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      this.box(r * 0.8, r * 0.42, 0.05, c, x + Math.cos(a) * r * 0.85, h + Math.sin(a) * r * 0.85, z + 0.05).rotation.z = a
    }
    this.cyl(r * 0.55, r * 0.55, 0.1, '#6a4424', x, h, z + 0.08, 8).rotation.x = Math.PI / 2
    this.box(0.3, 0.05, 0.14, '#5f9440', x + 0.14, h * 0.45, z).rotation.z = 0.5
  }
}
const LIGHTS = ['#ffd76a', '#ff9ecb', '#9be8ff', '#ffb070']

/** 路地や 大通りの 小物（v = 0〜2 の 種類） */
export function lookProp(k: number, v: number, lam: (c: string) => THREE.Material): THREE.Group {
  const s = new Parts(lam)
  const L = LOOKS[k]
  const key = k * 3 + (v % 3)
  switch (key) {
    case 0: // のぼり
      s.cyl(0.035, 0.05, 1.7, '#4a3a30', 0, 0.85, 0, 5)
      s.box(0.36, 0.04, 0.04, '#4a3a30', 0.14, 1.62, 0)
      s.box(0.32, 1.0, 0.03, glowMat(L.flag), 0.17, 1.1, 0)
      s.box(0.16, 0.16, 0.05, '#f4e8c8', 0.17, 1.25, 0).rotation.z = Math.PI / 4
      break
    case 1: // やりたて
      s.box(0.7, 0.08, 0.16, '#6a4a30', 0, 0.5, 0)
      for (const x of [-0.3, 0.3]) s.box(0.07, 0.55, 0.07, '#4a3a30', x, 0.27, 0)
      for (const x of [-0.18, 0, 0.18]) {
        s.cyl(0.02, 0.02, 1.15, '#8a6038', x, 0.6, 0.04, 4).rotation.x = -0.1
        s.cyl(0, 0.05, 0.2, '#d8e2ec', x, 1.25, -0.03, 4)
      }
      break
    case 2: // かがり火
      for (const a of [0, 2.1, 4.2]) s.cyl(0.025, 0.025, 0.85, '#3a4250', Math.cos(a) * 0.12, 0.4, Math.sin(a) * 0.12, 4).rotation.set(Math.sin(a) * -0.25, 0, Math.cos(a) * 0.25)
      s.cyl(0.2, 0.12, 0.18, '#3a4250', 0, 0.82, 0, 6)
      s.cyl(0, 0.16, 0.36, glowMat('#ff9640'), 0, 1.05, 0, 5)
      s.cyl(0, 0.08, 0.2, glowMat('#ffe08a'), 0, 1.0, 0.06, 5)
      break
    case 3: // 石の はしら
      s.box(0.36, 0.14, 0.36, '#8f98a6', 0, 0.07, 0)
      s.cyl(0.1, 0.16, 1.2, '#b4bcc8', 0, 0.74, 0, 4)
      s.cyl(0, 0.12, 0.18, '#d8dce6', 0, 1.42, 0, 4)
      s.box(0.2, 0.05, 0.2, glowMat(L.flag), 0, 1.0, 0)
      break
    case 4: // つんだ 石材
      for (const [x, y, z] of [[-0.2, 0.12, 0], [0.2, 0.12, 0.04], [0, 0.36, 0]]) s.box(0.36, 0.22, 0.3, y > 0.2 ? '#c4cad4' : '#a4aab2', x, y, z)
      break
    case 5: // つみ石の 塔（ちいさい ほど 上）
      ;[0.24, 0.19, 0.14, 0.09].reduce((y, r, i) => {
        s.cyl(r, r * 1.08, r * 0.8, i % 2 ? '#c4cad4' : '#98a2b0', 0, y + r * 0.4, 0, 6)
        return y + r * 0.8
      }, 0)
      break
    case 6: // さぎょう台
      s.box(0.8, 0.07, 0.36, '#a0703f', 0, 0.46, 0)
      for (const x of [-0.34, 0.34]) s.box(0.07, 0.44, 0.3, '#5c4128', x, 0.22, 0)
      s.box(0.2, 0.1, 0.12, '#6a7280', -0.2, 0.55, 0)
      s.box(0.3, 0.04, 0.05, '#c9a44a', 0.16, 0.52, 0.05).rotation.y = 0.5
      break
    case 7: // はぐるまの かざり
      s.box(0.5, 0.12, 0.26, '#5c4128', 0, 0.06, 0)
      s.gear(0.3, '#c9a44a', 0, 0.5, 0)
      break
    case 8: // 板と 丸太
      for (let i = 0; i < 3; i++) s.cyl(0.09, 0.09, 0.8, i % 2 ? '#8a6038' : '#a0703f', 0, i === 2 ? 0.25 : 0.09, i === 2 ? 0 : i * 0.2 - 0.1, 7).rotation.z = Math.PI / 2
      s.box(0.9, 0.05, 0.16, '#c89a60', 0.06, 0.38, 0.02).rotation.y = 0.15
      break
    case 9: // 大きな 花
      s.flower(1.05, 0.16, '#ffd23f', -0.12, 0)
      s.flower(0.78, 0.13, '#ffb03c', 0.18, 0.06)
      break
    case 10: // やさいの かご
      s.cyl(0.27, 0.2, 0.24, '#b98a4c', 0, 0.12, 0, 8)
      ;[['#e8643c', -0.1, 0.05], ['#f0c040', 0.1, 0.06], ['#7cb848', 0, -0.1], ['#c84a5a', 0.02, 0.12]].forEach(([c, x, z]) => s.ball(0.1, c as string, x as number, 0.28, z as number))
      break
    case 11: // ぶどうだな
      for (const x of [-0.4, 0.4]) s.box(0.06, 1.2, 0.06, '#6a4a30', x, 0.6, 0)
      s.box(1.0, 0.14, 0.4, '#5f9440', 0, 1.22, 0)
      for (const x of [-0.26, 0, 0.26]) s.cyl(0.09, 0.02, 0.26, '#8a5ab8', x, 1.02, 0.08, 6)
      break
    case 12: // つるした あかり
      s.cyl(0.035, 0.05, 1.3, '#5c4128', 0, 0.65, 0, 5)
      s.box(0.7, 0.05, 0.05, '#5c4128', 0, 1.28, 0)
      ;[-0.28, 0, 0.28].forEach((x, i) => {
        s.cyl(0.1, 0.1, 0.2, glowMat(LIGHTS[i]), x, 1.1, 0, 7)
        s.cyl(0.06, 0.06, 0.24, '#5c4128', x, 1.1, 0, 5)
      })
      break
    case 13: // まるい つくえと いす
      s.cyl(0.32, 0.32, 0.06, '#c89a60', 0, 0.4, 0, 9)
      s.cyl(0.06, 0.1, 0.38, '#5c4128', 0, 0.19, 0, 5)
      for (const a of [0.4, 2.5, 4.6]) s.cyl(0.11, 0.09, 0.22, '#a8507c', Math.cos(a) * 0.5, 0.11, Math.sin(a) * 0.5, 7)
      s.cyl(0.07, 0.06, 0.1, '#f4f0e8', 0.08, 0.48, 0.05, 6)
      break
    default: // なべ
      for (const x of [-0.3, 0.3]) s.box(0.05, 0.8, 0.05, '#4a3a30', x, 0.4, 0)
      s.box(0.7, 0.05, 0.05, '#4a3a30', 0, 0.8, 0)
      s.cyl(0.22, 0.16, 0.24, '#3a4250', 0, 0.42, 0, 8)
      s.cyl(0.19, 0.19, 0.03, '#e8a85a', 0, 0.55, 0, 8)
      s.cyl(0, 0.16, 0.22, glowMat('#ff9640'), 0, 0.14, 0, 5)
  }
  return s.g
}

/**
 * 城の まわりの 大きな しるし（原点 = 城の まんなか・+z = 正面。まだ BUILD_SCALE を 掛けない 大きさ）。
 * R = あたりの 半径。正面の 左右に 1 組・3 だんめは 横にも 1 組。だんかいが 上がるほど 高く なる
 */
export function keepDress(look: TownLook, R: number, ctx: EraCtx): THREE.Group {
  const s = new Parts(ctx.lam)
  if (look.k < 0 || look.lv < 1) return s.g
  const { k, lv } = look
  const L = LOOKS[k]
  const spots = lv >= 3 ? [0.62, -0.62, 1.12, -1.12] : [0.62, -0.62]
  const at = spots.map((a) => ({ x: Math.sin(a) * (R - 0.12), z: Math.cos(a) * (R - 0.12) }))
  const top = [0, 1.9, 2.7, 3.5][lv]
  for (const [i, p] of at.entries()) {
    const h = i > 1 ? top * 0.8 : top
    const { x, z } = p
    if (k === 0) {
      s.cyl(0.05, 0.07, h, '#4a3a30', x, h / 2, z, 6)
      s.box(0.62, 0.05, 0.05, '#c9a44a', x, h - 0.08, z)
      s.box(0.54, h * 0.55, 0.04, glowMat(L.flag), x, h - 0.12 - h * 0.275, z)
      s.box(0.24, 0.24, 0.06, '#f4e8c8', x, h * 0.68, z).rotation.z = Math.PI / 4
      s.cyl(0, 0.08, 0.26, '#d8e2ec', x, h + 0.1, z, 4)
    } else if (k === 1) {
      s.box(0.56, 0.2, 0.56, '#8f98a6', x, 0.1, z)
      s.cyl(0.16, 0.26, h - 0.4, '#b4bcc8', x, 0.2 + (h - 0.4) / 2, z, 4)
      s.cyl(0, 0.17, 0.3, '#e4e8f0', x, h - 0.05, z, 4)
      for (let q = 0; q < lv; q++) s.box(0.36 - q * 0.05, 0.06, 0.36 - q * 0.05, glowMat(L.flag), x, h * (0.35 + q * 0.2), z)
    } else if (k === 2) {
      // くみあげの 腕木 と はぐるま
      s.box(0.16, h, 0.16, '#8a6038', x, h / 2, z)
      const dir = x > 0 ? 1 : -1
      s.box(0.95, 0.1, 0.1, '#a0703f', x + dir * 0.32, h - 0.06, z)
      s.box(0.6, 0.07, 0.07, '#5c4128', x + dir * 0.24, h - 0.32, z).rotation.z = dir * 0.75
      s.cyl(0.015, 0.015, h * 0.4, '#d8c8a0', x + dir * 0.72, h - h * 0.2, z, 4)
      s.box(0.28, 0.24, 0.28, '#c4cad4', x + dir * 0.72, h * 0.55, z)
      s.gear(0.24 + lv * 0.05, '#d8a23c', x, h * 0.42, z + 0.16)
    } else if (k === 3) {
      s.box(0.7, 0.2, 0.5, '#7a5230', x, 0.1, z)
      s.flower(h * 0.92, 0.2 + lv * 0.07, '#ffd23f', x, z)
      s.flower(h * 0.58, 0.2, '#ff9a4a', x + 0.26, z + 0.1)
      s.ball(0.2, '#5f9440', x - 0.2, 0.28, z)
    } else {
      s.cyl(0.05, 0.07, h, '#5c4128', x, h / 2, z, 6)
      s.ball(0.13, glowMat(L.flag), x, h + 0.08, z)
    }
  }
  if (k === 4) {
    // 柱から 柱へ・天守へ つるした あかりの 列
    const line = (a: number[], b: number[], n: number) => {
      for (let i = 1; i < n; i++) {
        const t = i / n
        const y = a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 0.45
        const x = a[0] + (b[0] - a[0]) * t
        const z = a[2] + (b[2] - a[2]) * t
        s.cyl(0.075, 0.075, 0.15, glowMat(LIGHTS[i % 4]), x, y, z, 6)
        s.box(0.02, 0.1, 0.02, '#5c4128', x, y + 0.11, z)
      }
    }
    line([at[0].x, top - 0.1, at[0].z], [at[1].x, top - 0.1, at[1].z], 7 + lv)
    if (lv >= 2) for (const p of at) line([p.x, top - 0.1, p.z], [0, top + 1.6, 0], 7)
  }
  if (k === 3 && lv >= 2) for (let i = 0; i < 7; i++) {
    // かべを つたう つると 花
    const a = -1.0 + i * 0.33
    const h = 0.7 + (i % 3) * 0.35
    s.box(0.2, h, 0.08, '#4f8a3c', Math.sin(a) * (R - 0.7), h / 2, Math.cos(a) * (R - 0.7)).rotation.y = a
    s.ball(0.08, ['#ff9ecb', '#ffd23f', '#f4f0e8'][i % 3], Math.sin(a) * (R - 0.62), h * 0.8, Math.cos(a) * (R - 0.62))
  }
  return s.g
}
