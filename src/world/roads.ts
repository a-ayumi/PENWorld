import * as THREE from 'three'
import { psx } from './psx'
import type { Obstacle } from './stages'

/**
 * 町と ほかの 地方の 城を つなぐ 街道（2026-12-25）。
 *
 * 城の 場所 `Site` と 道すじ `Road` は 大きな 世界を 作る 時に 1 回だけ 決める（地形だけから = いつも 同じ・セーブしない）。
 * 道は 木の 枝の 形：近い 地方から 順に、いま ある 道の いちばん 安い 所から 枝わかれする。
 * どこまで できたかは `parts/castles.ts`。
 */
export interface Site {
  /** 地方の 番号（`Stage.tiles`） */
  tile: number
  x: number
  z: number
  /** 城の 正面（道の くる 向き） */
  rot: number
  /** 町からの 道（海の 島など 歩いて 行けない 所は null） */
  road: Road | null
  /** 城の まわりを あける 半径 */
  r: number
}
export interface Road {
  /** 枝わかれの もと（null = 町の 大通りの はし）と、もとの 道の どこから か */
  parent: Road | null
  at: number
  /** 点の 列と、はじめからの 道のり */
  pts: { x: number; z: number }[]
  cum: number[]
  len: number
}
export interface RoadPlan {
  sites: Site[]
  /** 道の ふちからの 距離（まだ できて いない 道も。城の まわりも ふくむ）。物を 置かない 所を きめる 時に 使う */
  sd(x: number, z: number): number
}

export const ROAD_HALF = 0.72
export const SITE_R = 4.4

/** 道のり s の 場所と 向き */
export function roadAt(r: Road, s: number) {
  const q = Math.max(0, Math.min(r.len, s))
  let i = 1
  while (i < r.pts.length - 1 && r.cum[i] < q) i++
  const a = r.pts[i - 1]
  const b = r.pts[i]
  const l = r.cum[i] - r.cum[i - 1] || 1
  const t = (q - r.cum[i - 1]) / l
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, nx: -(b.z - a.z) / l, nz: (b.x - a.x) / l }
}

/** 町から その 城までの ぜんぶの 道のり（もとの 道 → 枝） */
export function routeTo(road: Road): { x: number; z: number }[] {
  const up: { x: number; z: number }[] = []
  if (road.parent) {
    const full = routeTo(road.parent)
    // もとの 道の 点は at まで
    const skip = full.length - road.parent.pts.length
    up.push(...full.slice(0, skip), ...road.parent.pts.filter((_, i) => road.parent!.cum[i] < road.at))
  }
  return [...up, ...road.pts]
}

/** 平らな 所を まんなかから さがす（半径 r の 中の 高さの 差・水） */
function flatSpot(cx: number, cz: number, r: number, reach: number, h: (x: number, z: number) => number, obs: Obstacle[]) {
  for (let d = 0; d <= reach; d += 1)
    for (let k = 0; k < (d ? 16 : 1); k++) {
      const x = cx + Math.cos((k / 16) * Math.PI * 2) * d
      const z = cz + Math.sin((k / 16) * Math.PI * 2) * d
      const y = h(x, z)
      let ok = y < 6
      for (let q = 0; ok && q < 24; q++) {
        const R = q < 8 ? r * 0.5 : r
        ok = Math.abs(h(x + Math.cos((q % 16) * 0.3927) * R, z + Math.sin((q % 16) * 0.3927) * R) - y) < 0.5
      }
      if (ok && !obs.some((o) => (o.water || o.r > 1.3) && Math.hypot(o.x - x, o.z - z) < o.r + r)) return { x, z }
    }
  return null
}

export function planRoads(
  from: { x: number; z: number }, town: { x: number; z: number; r: number }, size: number,
  spots: { tile: number; x: number; z: number; fixed?: boolean; sea?: boolean }[],
  heightAt: (x: number, z: number) => number, obstacles: Obstacle[],
): RoadPlan {
  const n = size
  const half = size / 2
  // 高さは 0.5 マスの 升目で 1 回だけ 聞く
  const memo = new Map<number, number>()
  const H = (x: number, z: number) => {
    const k = Math.round((x + half) * 2) * 1000 + Math.round((z + half) * 2)
    let v = memo.get(k)
    if (v === undefined) memo.set(k, (v = heightAt(x, z)))
    return v
  }
  const sites: Site[] = []
  for (const s of spots) {
    const p = s.fixed ? { x: s.x, z: s.z } : flatSpot(s.x, s.z, s.sea ? 2.4 : SITE_R, 13, H, obstacles)
    if (p) sites.push({ tile: s.tile, x: p.x, z: p.z, rot: 0, road: null, r: s.sea ? 2.6 : SITE_R })
  }
  // 通れない 升目と、木の そば（どければ 通れるが すこし 高い）
  const cost = new Float32Array(n * n)
  const at = (i: number, j: number) => j * n + i
  const cx = (i: number) => i - half + 0.5
  for (const o of obstacles) {
    const big = o.water || o.r > 0.9
    const r = o.r + (o.water ? 0.75 : big ? 1.0 : 0.6)
    for (let j = Math.max(0, Math.floor(o.z - r + half)); j <= Math.min(n - 1, o.z + r + half); j++)
      for (let i = Math.max(0, Math.floor(o.x - r + half)); i <= Math.min(n - 1, o.x + r + half); i++)
        if (Math.hypot(cx(i) - o.x, cx(j) - o.z) < r) cost[at(i, j)] = big ? 1e6 : Math.max(cost[at(i, j)], 0.7)
  }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      if (Math.min(i, j, n - 1 - i, n - 1 - j) < 4) cost[at(i, j)] = 1e6
      // 町の 中（城壁が ひろがる 所）は 大通りだけ・ほかの 城の 中は 通らない
      if (Math.hypot(cx(i) - town.x, cx(j) - town.z) < town.r) cost[at(i, j)] = 1e6
      for (const s of sites) if (Math.hypot(cx(i) - s.x, cx(j) - s.z) < s.r) cost[at(i, j)] += 30
    }
  const roads: Road[] = []
  const g = new Float64Array(n * n)
  const prev = new Int32Array(n * n)
  const DIR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]]
  const depth = (r: Road | null, s: number): number => (r ? depth(r.parent, r.at) + s : 0)
  sites.sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z))
  for (const s of sites) {
    g.fill(Infinity)
    const src = new Map<number, { road: Road | null; s: number; x: number; z: number }>()
    // 点数ごとの 箱で 待ち行列（0.25 きざみ）
    const bucket: number[][] = []
    const push = (k: number, v: number) => (bucket[Math.floor(v * 4)] ??= []).push(k)
    const seed = (x: number, z: number, road: Road | null, q: number) => {
      const k = at(Math.floor(x + half), Math.floor(z + half))
      const v = depth(road, q) * 0.45
      if (v >= g[k]) return
      g[k] = v
      prev[k] = -1
      src.set(k, { road, s: q, x, z })
      push(k, v)
    }
    seed(from.x, from.z, null, 0)
    for (const r of roads) for (let q = 2; q < r.len - 5; q += 1) {
      const p = roadAt(r, q)
      seed(p.x, p.z, r, q)
    }
    const goal = at(Math.floor(s.x + half), Math.floor(s.z + half))
    for (let b = 0; b < bucket.length && g[goal] === Infinity; b++) {
      const row = bucket[b]
      for (let q = 0; row && q < row.length; q++) {
        const k = row[q]
        if (Math.floor(g[k] * 4) !== b) continue
        const i = k % n
        const j = (k - i) / n
        for (const [di, dj] of DIR) {
          const a = i + di
          const c = j + dj
          if (a < 0 || c < 0 || a >= n || c >= n) continue
          const m = at(a, c)
          const l = Math.hypot(di, dj)
          if (cost[m] >= 1e6 || (l > 2 && cost[at(i + Math.trunc(di / 2), j + Math.trunc(dj / 2))] >= 1e6)) continue
          // 坂：0.5 マスごとに 見て、のぼれない 段差は 通らない・急な 坂は さける
          const steps = Math.ceil(l * 2)
          let y = H(cx(i), cx(j))
          let climb = 0
          let ok = true
          for (let t = 1; ok && t <= steps; t++) {
            const y2 = H(cx(i) + (di * t) / steps, cx(j) + (dj * t) / steps)
            ok = Math.abs(y2 - y) < 0.6
            climb += Math.abs(y2 - y)
            y = y2
          }
          if (!ok) continue
          const v = g[k] + l * (1 + cost[m]) + climb * 3.5
          if (v >= g[m]) continue
          g[m] = v
          prev[m] = k
          push(m, v)
        }
      }
    }
    if (g[goal] === Infinity) continue
    const cells: number[] = []
    for (let k = goal; k >= 0; k = prev[k]) cells.push(k)
    cells.reverse()
    const o = src.get(cells[0])!
    let pts = cells.map((k) => ({ x: cx(k % n), z: cx(Math.floor(k / n)) }))
    pts[0] = { x: o.x, z: o.z }
    // かどを まるく（通れない 升目に 入る 点は そのまま）
    for (let t = 0; t < 4; t++)
      pts = pts.map((p, i) => {
        if (!i || i === pts.length - 1) return p
        const q = { x: (pts[i - 1].x + p.x * 2 + pts[i + 1].x) / 4, z: (pts[i - 1].z + p.z * 2 + pts[i + 1].z) / 4 }
        return cost[at(Math.floor(q.x + half), Math.floor(q.z + half))] >= 1e6 ? p : q
      })
    // 城の 手前で とめる
    while (pts.length > 2 && Math.hypot(pts[pts.length - 1].x - s.x, pts[pts.length - 1].z - s.z) < 3.6) pts.pop()
    const cum = [0]
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z))
    s.road = { parent: o.road, at: o.s, pts, cum, len: cum[cum.length - 1] }
    roads.push(s.road)
    const e = pts[Math.max(0, pts.length - 3)]
    s.rot = Math.atan2(e.x - s.x, e.z - s.z)
  }
  // 道の 近さは 1 マスの 升目に 入れて おく（毎フレーム 聞いても 軽い）
  const near = new Map<number, { x: number; z: number }[]>()
  for (const r of roads) for (let q = 0; q <= r.len; q += 0.5) {
    const p = roadAt(r, q)
    const k = Math.floor((p.x + half) / 4) * 1000 + Math.floor((p.z + half) / 4)
    if (!near.has(k)) near.set(k, [])
    near.get(k)!.push(p)
  }
  return {
    sites,
    sd(x, z) {
      let d = 9
      const i = Math.floor((x + half) / 4)
      const j = Math.floor((z + half) / 4)
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const p of near.get((i + a) * 1000 + j + b) ?? []) d = Math.min(d, Math.hypot(p.x - x, p.z - z) - ROAD_HALF)
      for (const s of sites) d = Math.min(d, Math.hypot(s.x - x, s.z - z) - s.r)
      return d
    },
  }
}

const hash = (a: number, b: number) => {
  const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return h - Math.floor(h)
}
let mat: THREE.Material | null = null

/** 道の q0〜q1 の 石だたみ（1 つの 形）。升目は 大通り（street.ts）と 同じ。色は 時代の 石。ふちは 草に まぎれる */
export function buildRoad(road: Road, q0: number, q1: number, pave: { stone: string[]; bed: string; fill: number }, heightAt: (x: number, z: number) => number): THREE.Mesh | null {
  const W = 0.44
  const D = 0.32
  const cells = new Map<string, number>()
  for (let q = q0; q < q1; q += 0.2) {
    const p = roadAt(road, q)
    for (let iz = Math.floor((p.z - ROAD_HALF) / D); iz * D < p.z + ROAD_HALF; iz++)
      for (let ix = Math.floor((p.x - ROAD_HALF) / W) - 1; ix * W < p.x + ROAD_HALF; ix++) {
        const d = Math.hypot((ix + (iz & 1 ? 0.5 : 0)) * W - p.x, (iz + 0.5) * D - p.z)
        const k = ix + ',' + iz
        if (d < ROAD_HALF && d < (cells.get(k) ?? 9)) cells.set(k, d)
      }
  }
  const pos: number[] = []
  const col: number[] = []
  const c = new THREE.Color()
  const quad = (cx: number, cz: number, w: number, d: number, up: number) => {
    const v = [[-w, -d], [-w, d], [w, d], [-w, -d], [w, d], [w, -d]]
    for (const [a, b] of v) {
      pos.push(cx + a, heightAt(cx + a, cz + b) + up, cz + b)
      col.push(c.r, c.g, c.b)
    }
  }
  for (const [k, d] of cells) {
    const [ix, iz] = k.split(',').map(Number)
    const r = hash(ix, iz)
    if (d > ROAD_HALF * 0.72 && r < 0.42) continue
    const cx = (ix + (iz & 1 ? 0.5 : 0)) * W
    const cz = (iz + 0.5) * D
    c.set(pave.bed).offsetHSL(0, 0, (hash(iz, ix) - 0.5) * 0.03)
    quad(cx, cz, W / 2, D / 2, 0.035)
    if (hash(ix + 7, iz + 3) > pave.fill * 0.9) continue
    c.set(pave.stone[Math.floor(hash(ix + 3, iz + 11) * pave.stone.length)]).offsetHSL(0, 0, (r - 0.5) * 0.05)
    quad(cx, cz, W / 2 - 0.035, D / 2 - 0.035, 0.065)
  }
  if (!pos.length) return null
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  mat ??= psx(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), { ground: true, snow: true })
  mat.userData.shared = true
  const m = new THREE.Mesh(g, mat)
  m.receiveShadow = true
  m.name = 'road'
  return m
}
