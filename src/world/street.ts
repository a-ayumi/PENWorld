import * as THREE from 'three'
import { psx } from './psx'

/**
 * 町の 大通り（「道が 先・建物が 後」）。
 *
 * お城の 正面（+z）→ 広場 → 東西に のびる 石だたみ。形は はじめから 決まっていて（セーブしない）、
 * 建物は 道ぞいに 玄関を むけて ならぶ（village.ts の townLot / mountStruct）、城壁は 道と まじわる 所が 門に なる。
 * 場所を きく 時は `sd(x, z)` = 道の ふちからの 距離（道の 上は マイナス）だけを 使う。
 */
export interface Street {
  /** 道の ふちからの 距離（道の 上・広場の 上は マイナス） */
  sd(x: number, z: number): number
  /** いちばん 近い 道の まんなか */
  near(x: number, z: number): { x: number; z: number }
  /** 広場の まんなか（ふんすいの 場所）と 半径 */
  plaza: { x: number; z: number; r: number }
  /** 西の はし → 広場 → 東の 街道の はし。s = 広場からの 道のり（西は マイナス）、nx, nz = 南がわへ むく 向き */
  at(s: number): { x: number; z: number; nx: number; nz: number; half: number }
  /** 町の 中の 道の 長さ（西・東）と、街道の はしまで */
  west: number
  town: number
  east: number
  /** 川の 浅瀬：この 間（x）は 石だたみの かわりに とび石を 水の 上（y）に */
  ford: { x0: number; x1: number; y: number }
  /** 半径 r の 輪と 道が まじわる 角度（まんなかから）。東の 門が 先・無ければ 空 */
  gates(r: number): number[]
}

const HALF_W = 1.35

/** 森の 町（世界の `start`）の 大通り。点は 城の まんなかから：丘を さけて、川の 浅瀬を わたって 東へ ぬける */
export function townStreet(start: { x: number; z: number }): Street {
  const pts = [[-12.5, 7.6], [0, 8.2], [4.6, 6.2], [7, 5.1], [15, 4.9], [27, 4]].map(([x, z]) => ({ x: x + start.x, z: z + start.z }))
  const plaza = { x: pts[1].x, z: pts[1].z, r: 2.7 }
  const cum = [0]
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z))
  const zero = cum[1]
  const west = cum[1]
  const east = cum[cum.length - 1] - zero
  const town = 14
  /** 町を 出ると 細く なる */
  const halfAt = (s: number) => HALF_W - 0.5 * Math.min(1, Math.max(0, (s - town) / 5))
  const at = (s: number) => {
    const q = Math.min(cum[cum.length - 1], Math.max(0, s + zero))
    let i = 1
    while (i < cum.length - 1 && cum[i] < q) i++
    const a = pts[i - 1]
    const b = pts[i]
    const len = cum[i] - cum[i - 1]
    const t = (q - cum[i - 1]) / len
    const dx = (b.x - a.x) / len
    const dz = (b.z - a.z) / len
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, nx: -dz, nz: dx, half: halfAt(s) }
  }
  const foot = (x: number, z: number) => {
    let best = { x: pts[0].x, z: pts[0].z, d: 1e9, s: 0 }
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]
      const b = pts[i]
      const l2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2
      const t = Math.min(1, Math.max(0, ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / l2))
      const qx = a.x + (b.x - a.x) * t
      const qz = a.z + (b.z - a.z) * t
      const d = Math.hypot(x - qx, z - qz)
      if (d < best.d) best = { x: qx, z: qz, d, s: cum[i - 1] + (cum[i] - cum[i - 1]) * t - zero }
    }
    return best
  }
  return {
    ford: { x0: start.x + 10, x1: start.x + 15.6, y: 0.4 },
    plaza, at, west, east, town,
    near: foot,
    sd(x, z) {
      if (x < start.x - 18 || x > start.x + 32 || z < start.z - 2 || z > start.z + 18) return 99
      const f = foot(x, z)
      // お城の 正面から 広場まで（城が 大きく なると 下に かくれる）
      const stem = Math.max(Math.abs(x - start.x) - HALF_W, start.z + 1 - z, z - plaza.z)
      return Math.min(f.d - halfAt(f.s), Math.hypot(x - plaza.x, z - plaza.z) - plaza.r, stem)
    },
    gates(r) {
      const out: number[] = []
      for (const dir of [1, -1]) {
        const end = dir > 0 ? east : west
        for (let s = 0; s <= end; s += 0.1) {
          const p = at(s * dir)
          if (Math.hypot(p.x - start.x, p.z - start.z) < r) continue
          if (s > 0) out.push(Math.atan2(p.z - start.z, p.x - start.x))
          break
        }
      }
      return out
    },
  }
}

/** 時代ごとの 石の 色と、石の 多さ（はじめは 土の 道に 石が まばら） */
export const PAVE: { stone: string[]; bed: string; fill: number }[] = [
  { stone: ['#93825f', '#a08d68'], bed: '#806743', fill: 0.22 },
  { stone: ['#93825f', '#a08d68', '#867a5e'], bed: '#7a6444', fill: 0.62 },
  { stone: ['#928873', '#857c6a', '#9c917a'], bed: '#5f5548', fill: 0.97 },
  { stone: ['#8e8a80', '#807d75', '#99948a'], bed: '#56534c', fill: 1 },
  { stone: ['#979184', '#8a857a', '#a29b8d'], bed: '#5b574e', fill: 1 },
  { stone: ['#a8a294', '#9b9588', '#b2ab9b'], bed: '#686356', fill: 1 },
  { stone: ['#8a5c4a', '#7c5040', '#946552'], bed: '#4a382f', fill: 1 },
  { stone: ['#84827a', '#777a70', '#875a48'], bed: '#474940', fill: 1 },
  { stone: ['#6f7c89', '#63707e', '#7c8995'], bed: '#3a444e', fill: 1 },
]
const hash = (a: number, b: number) => {
  const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return h - Math.floor(h)
}
let mat: THREE.Material | null = null

/** 石だたみ（1 つの 形）。石は 世界の 升目に レンガの ように ならべ、ふちの 石は 明るく 大きく */
export function buildStreet(st: Street, era: number, heightAt: (x: number, z: number) => number, wet: (x: number, z: number) => boolean, tint?: { c: string; t: number }): THREE.Mesh {
  const p0 = PAVE[Math.min(9, Math.max(1, era)) - 1]
  // 町の すがた（character.ts）の 色を うすく うつす
  const dye = (c: string) => (tint ? '#' + new THREE.Color(c).lerp(new THREE.Color(tint.c), tint.t).getHexString() : c)
  const p = { ...p0, stone: p0.stone.map((c, i) => (i % 3 === 1 ? dye(c) : c)) }
  const pos: number[] = []
  const col: number[] = []
  const c = new THREE.Color()
  const quad = (x0: number, z0: number, x1: number, z1: number, up: number, flat?: number) => {
    const y = (x: number, z: number) => flat ?? heightAt(x, z) + up
    const a = [x0, y(x0, z0), z0]
    const b = [x0, y(x0, z1), z1]
    const d = [x1, y(x1, z1), z1]
    const e = [x1, y(x1, z0), z0]
    pos.push(...a, ...b, ...d, ...a, ...d, ...e)
    for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b)
  }
  const W = 0.44
  const D = 0.32
  const a = st.at(-st.west)
  const b = st.at(st.east)
  const z0 = Math.min(a.z, b.z) - 4
  const z1 = st.plaza.z + st.plaza.r + 1
  for (let iz = Math.floor(z0 / D); iz * D < z1; iz++) {
    for (let ix = Math.floor((a.x - 2) / W); ix * W < b.x + 2; ix++) {
      const cx = (ix + (iz & 1 ? 0.5 : 0)) * W
      const cz = (iz + 0.5) * D
      const d = st.sd(cx, cz)
      if (d > 0) continue
      const inFord = cx > st.ford.x0 && cx < st.ford.x1 && heightAt(cx, cz) < st.ford.y + 0.03
      if (inFord || wet(cx, cz)) {
        // とび石：1 つ とばしに ならべる
        if (inFord && d < -0.2 && (ix + (iz >> 1)) % 2 === 0 && iz % 2 === 0) {
          c.set(p.bed)
          quad(cx - W * 0.66, cz - D * 0.8, cx + W * 0.66, cz + D * 0.8, 0, st.ford.y + 0.04)
          c.set(p.stone[Math.floor(hash(ix, iz) * p.stone.length)]).offsetHSL(0, 0, 0.03)
          quad(cx - W * 0.6, cz - D * 0.72, cx + W * 0.6, cz + D * 0.66, 0, st.ford.y + 0.09)
        }
        continue
      }
      // 街道の 先は だんだん 草に まぎれる・西の はしも
      const far = Math.max(0, (cx - (b.x - 9)) / 9, (a.x + 1.5 - cx) / 3)
      const r = hash(ix, iz)
      if (r < far * 0.85) continue
      c.set(p.bed).offsetHSL(0, 0, (hash(iz, ix) - 0.5) * 0.03)
      quad(cx - W / 2, cz - D / 2, cx + W / 2, cz + D / 2, 0.03)
      if (hash(ix + 7, iz + 3) > p.fill * (1 - far * 0.5)) continue
      const edge = d > -0.3 && p.fill > 0.9
      c.set(p.stone[Math.floor(hash(ix + 3, iz + 11) * p.stone.length)]).offsetHSL(0, 0, (r - 0.5) * 0.045 + (edge ? 0.03 : 0))
      const g = edge ? 0.02 : 0.035
      quad(cx - W / 2 + g, cz - D / 2 + g, cx + W / 2 - g, cz + D / 2 - g, edge ? 0.09 : 0.055)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  mat ??= psx(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), { ground: true, snow: true })
  mat.userData.shared = true
  const m = new THREE.Mesh(g, mat)
  m.receiveShadow = true
  m.name = 'street'
  return m
}

/** 道ぞいの 物：街灯（両がわ 互いちがい）・花だん・ベンチ・道しるべ。kind は decor.ts の streetProp */
export function streetSpots(st: Street) {
  const out: { kind: 'lamp' | 'bed' | 'bench' | 'sign'; x: number; z: number; rot: number }[] = []
  const side = (s: number, k: number, kind: 'lamp' | 'bed' | 'bench') => {
    const p = st.at(s)
    const o = (p.half + 0.32) * k
    out.push({ kind, x: p.x + p.nx * o, z: p.z + p.nz * o, rot: Math.atan2(-p.nx * k, -p.nz * k) })
  }
  // 広場：四すみの 街灯・ベンチ 2 つ・道しるべ
  for (const deg of [38, 142, 218, 322]) {
    const a = (deg * Math.PI) / 180
    const r = st.plaza.r + 0.15
    out.push({ kind: 'lamp', x: st.plaza.x + Math.cos(a) * r, z: st.plaza.z + Math.sin(a) * r, rot: 0 })
  }
  for (const deg of [68, 112]) {
    const a = (deg * Math.PI) / 180
    const r = st.plaza.r - 0.1
    out.push({ kind: 'bench', x: st.plaza.x + Math.cos(a) * r, z: st.plaza.z + Math.sin(a) * r, rot: Math.atan2(-Math.cos(a), -Math.sin(a)) })
  }
  const g = st.at(-3.5)
  out.push({ kind: 'sign', x: g.x + g.nx * (g.half + 0.35), z: g.z + g.nz * (g.half + 0.35), rot: 0 })
  let i = 0
  for (let s = 6.4; s < st.town + 4; s += 2.3, i++) side(s, i % 4 < 2 ? 1 : -1, i % 2 ? 'bed' : 'lamp')
  i = 0
  for (let s = 5; s < st.west; s += 2.3, i++) side(-s, i % 4 < 2 ? 1 : -1, i % 2 ? (i % 4 === 3 ? 'bench' : 'bed') : 'lamp')
  return out
}
