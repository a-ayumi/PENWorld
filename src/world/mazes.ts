import * as THREE from 'three'
import { rng } from './textures'
import type { Obstacle } from './stages'

/**
 * まよいの みや（2026-12-25）：ほかの 地方に ある、歩いて まよう ための 石の 迷路。
 *
 * 場所 `MazeSite` は 大きな 世界を 作る 時に 決め（いつも 同じ）、地面を 平らに ならす（`levelMaze`）。中の 道は 日づけの 種で 毎日 かわる。
 * 道は 穴ほり法（行ける 所まで ほって、行きづまったら もどる）= 長く うねる 1 本道と 行き止まり。かならず まんなかへ 行ける。
 * 升目は 1.5 マス = 道さがし（nav.ts）の 升目 3 つ（壁 1・道 2）に そろえる（ずれると ふさがる）。
 * くずれた ひくい 壁 `low` は ジャンプで とびこえられる = 近道。
 */
export interface MazeSite {
  /** 地方の 番号（`Stage.tiles`） */
  tile: number
  x: number
  z: number
  r: number
  /** 地面の 高さ */
  y: number
  /** 入口の 向き（0〜3 = 東・南・西・北）。反対がわにも 1 つ */
  gate: number
}
export interface MazePiece {
  kind: 'wall' | 'low' | 'arch' | 'hut'
  x: number
  z: number
  /** 壁の 向き（0 = 東西・1 = 南北） */
  d: 0 | 1
  /** 0〜1：高さ・古び・あかりの くじ */
  h: number
}
export interface MazePlan {
  pieces: MazePiece[]
  circles: Obstacle[]
}
const PITCH = 1.5
/** 地方の 番号ごとの 名前と 色（石・てっぺん・あかり） */
export const MAZES: Record<number, { name: string; stone: string; cap: string; moss: string; lamp: string }> = {
  0: { name: 'ふぶきの まよいみや', stone: '#b4c4da', cap: '#f4f8ff', moss: '#dfeaf8', lamp: '#9fe0ff' },
  1: { name: 'こおりの まよいみや', stone: '#86a6cc', cap: '#d8ecff', moss: '#b8d8f4', lamp: '#8ff0ff' },
  2: { name: 'いにしえの まよいみや', stone: '#98a690', cap: '#b8c4a8', moss: '#6f9a58', lamp: '#b8ff9a' },
  3: { name: 'すなの まよいみや', stone: '#d2a074', cap: '#f0cfa0', moss: '#b88858', lamp: '#ffd27a' },
  4: { name: 'おかの まよいみや', stone: '#a49c8a', cap: '#c8c0a8', moss: '#7c9a54', lamp: '#ffd27a' },
  5: { name: 'ほのおの まよいみや', stone: '#6a5a66', cap: '#8a7680', moss: '#4e424e', lamp: '#ff9a5a' },
  7: { name: 'しおかぜの まよいみや', stone: '#d8c4a4', cap: '#f6ead0', moss: '#8ab49a', lamp: '#8fe8e0' },
}
const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const
export const inMaze = (m: { x: number; z: number; r: number }, x: number, z: number, pad = 0) => Math.hypot(x - m.x, z - m.z) < m.r + pad
/** 入口の まんなか（k = 0 / 1） */
export const mazeGate = (m: MazeSite, k = 0, out = 0) => {
  const [dx, dz] = DIR[(m.gate + k * 2) % 4]
  return { x: m.x + dx * (m.r + out), z: m.z + dz * (m.r + out), dx, dz }
}
/** 宮の まわりだけ 平らに ならした 高さ（外へ 4 マスで もとの 地面に つながる） */
export function levelMaze(sites: MazeSite[], x: number, z: number, h: number) {
  for (const m of sites) {
    const d = Math.hypot(x - m.x, z - m.z) - m.r - 0.9
    if (d >= 4) continue
    const t = Math.max(0, d) / 4
    return m.y + (h - m.y) * t * t * (3 - 2 * t)
  }
  return h
}

/** 水の 無い、道と 城に かからない 所を 地方ごとに 1 つ。せまい 地方には 小さい 物か、なし */
export function planMazes(
  tiles: { ox: number; oz: number }[], half: number, heightAt: (x: number, z: number) => number, obstacles: Obstacle[],
  /** 道や 城の ふちからの 距離 */
  room: (x: number, z: number) => number,
): MazeSite[] {
  const out: MazeSite[] = []
  const water = obstacles.filter((o) => o.water)
  tiles.forEach((t, tile) => {
    if (!MAZES[tile]) return
    let best = null as (MazeSite & { score: number }) | null
    for (const r of [14.25, 12.75, 11.25, 9.75, 8.25]) {
      for (let dx = -18; dx <= 18; dx += 2)
        for (let dz = -18; dz <= 18; dz += 2) {
          const x = t.ox + dx
          const z = t.oz + dz
          if (Math.max(Math.abs(x), Math.abs(z)) > half - r - 5 || room(x, z) < r + 1) continue
          if (out.some((m) => Math.hypot(m.x - x, m.z - z) < m.r + r + 9)) continue
          if (water.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r + 1.2)) continue
          // ならした 地面と まわりの 地面の 差：入口は ゆるく、ほかも がけに しない
          let sum = 0
          const rim: number[] = []
          for (let q = 0; q < 24; q++) {
            const a = (q / 24) * Math.PI * 2
            rim.push(heightAt(x + Math.cos(a) * (r + 4), z + Math.sin(a) * (r + 4)))
            sum += rim[q]
          }
          const y = sum / 24
          let g = 0
          let gate = -1
          let gd = 99
          for (let k = 0; k < 4; k++) {
            const d = Math.max(Math.abs(rim[k * 6] - y), Math.abs(rim[((k + 2) % 4) * 6] - y))
            if (d > 1.1) continue
            const near = room(x + DIR[k][0] * r, z + DIR[k][1] * r)
            if (near < gd) [gd, gate, g] = [near, k, d]
          }
          if (gate < 0) continue
          const rough = Math.max(...rim.map((v) => Math.abs(v - y))) + g
          if (rough > 5 || (best && rough >= best.score)) continue
          best = { tile, x, z, r, y, gate, score: rough }
        }
      if (best) break
    }
    if (best) out.push({ tile, x: best.x, z: best.z, r: best.r, y: best.y, gate: best.gate })
  })
  return out
}

/** 中の 道：`seed` が かわると 道も かわる */
export function planMaze(m: MazeSite, seed: number): MazePlan {
  const r = rng(seed * 7919 + m.tile * 101 + 3)
  for (let i = 0; i < 5; i++) r()
  const N = Math.round((m.r * 2) / PITCH)
  const mid = (N - 1) / 2
  const id = (i: number, j: number) => j * N + i
  const inside = (i: number, j: number) => i >= 0 && j >= 0 && i < N && j < N && Math.hypot(i - mid, j - mid) <= mid + 0.35
  const hall = (i: number, j: number) => Math.abs(i - mid) <= 1 && Math.abs(j - mid) <= 1
  // あいて いる となり（bit = DIR の 番号）
  const open = new Uint8Array(N * N)
  const dig = (i: number, j: number, k: number) => {
    open[id(i, j)] |= 1 << k
    const [a, b] = [i + DIR[k][0], j + DIR[k][1]]
    if (a >= 0 && b >= 0 && a < N && b < N) open[id(a, b)] |= 1 << ((k + 2) % 4)
  }
  // くずれた 小屋で ふさがった 升（となりどうしに しない・入口と まんなかの そばは さける = つながりは 切れない）
  const hut = new Set<number>()
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
    if (r() > 0.09 || !inside(i, j) || Math.max(Math.abs(i - mid), Math.abs(j - mid)) < 3) continue
    let ok = true
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (!inside(i + a, j + b) || hut.has(id(i + a, j + b))) ok = false
    if (ok) hut.add(id(i, j))
  }
  // まんなかの 広間（3×3）は はじめから ひとつながり
  for (let j = mid - 1; j <= mid + 1; j++) for (let i = mid - 1; i <= mid + 1; i++) {
    if (i < mid + 1) dig(i, j, 0)
    if (j < mid + 1) dig(i, j, 1)
  }
  // 入口から 穴ほり。広間には 1 か所だけ つなぐ（はじめに ふれた 所 = 入口から すぐ とは かぎらない ように 後で）
  const gi = mid + DIR[m.gate][0] * mid
  const gj = mid + DIR[m.gate][1] * mid
  const dist = new Int16Array(N * N).fill(-1)
  const stack = [[gi, gj]]
  dist[id(gi, gj)] = 0
  const free = (i: number, j: number) => inside(i, j) && !hall(i, j) && !hut.has(id(i, j)) && dist[id(i, j)] < 0
  while (stack.length) {
    const [i, j] = stack[stack.length - 1]
    const ways = [0, 1, 2, 3].filter((k) => free(i + DIR[k][0], j + DIR[k][1]))
    if (!ways.length) {
      stack.pop()
      continue
    }
    const k = ways[Math.floor(r() * ways.length)]
    dig(i, j, k)
    const [a, b] = [i + DIR[k][0], j + DIR[k][1]]
    dist[id(a, b)] = dist[id(i, j)] + 1
    stack.push([a, b])
  }
  // 広間の とびら：まわりで 入口から いちばん 遠い 所
  let door = { i: 0, j: 0, k: 0, d: -1 }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) {
    const [a, b] = [i + DIR[k][0], j + DIR[k][1]]
    if (hall(i, j) || !inside(a, b) || !hall(a, b) || dist[id(i, j)] <= door.d) continue
    door = { i, j, k, d: dist[id(i, j)] }
  }
  dig(door.i, door.j, door.k)
  // そとへの 入口 2 つ
  dig(gi, gj, m.gate)
  dig(mid - DIR[m.gate][0] * mid, mid - DIR[m.gate][1] * mid, (m.gate + 2) % 4)
  // ---- 壁に なおす
  const at = (i: number) => (i - mid) * PITCH
  const pieces: MazePiece[] = []
  const circles: Obstacle[] = []
  for (let j = -1; j < N; j++) for (let i = -1; i < N; i++)
    for (const k of [0, 1] as const) {
      const [a, b] = [i + DIR[k][0], j + DIR[k][1]]
      const p = inside(i, j)
      const q = inside(a, b)
      if (!p && !q) continue
      const x = m.x + at(i) + DIR[k][0] * PITCH * 0.5
      const z = m.z + at(j) + DIR[k][1] * PITCH * 0.5
      const h = r()
      const gap = p ? open[id(i, j)] & (1 << k) : open[id(a, b)] & (1 << (k + 2))
      const d = (k ? 0 : 1) as 0 | 1
      if (gap) {
        // 通れる 所の いくつかには アーチ
        if (p && q && !(hall(i, j) && hall(a, b)) && h < 0.1) pieces.push({ kind: 'arch', x, z, d, h })
        continue
      }
      const edge = !p || !q || hut.has(id(i, j)) || hut.has(id(a, b)) || hall(i, j) || hall(a, b)
      // つながりに 関係なく くずれた 壁も 少し（ぬけ道）
      if (!edge && h < 0.06 && Math.abs(dist[id(i, j)] - dist[id(a, b)]) < 14) continue
      const low = !edge && h < 0.15
      pieces.push({ kind: low ? 'low' : 'wall', x, z, d, h })
      for (const t of low ? [-0.5, 0, 0.5] : [-0.75, -0.25, 0.25, 0.75]) circles.push({ x: x + (d ? 0 : t), z: z + (d ? t : 0), r: 0.25, low })
    }
  for (const c of hut) {
    const x = m.x + at(c % N)
    const z = m.z + at(Math.floor(c / N))
    pieces.push({ kind: 'hut', x, z, d: 0, h: r() })
    circles.push({ x, z, r: 0.75 })
  }
  circles.push({ x: m.x, z: m.z, r: 0.6 })
  return { pieces, circles }
}

/** 形：でこぼこの 石づみの 壁・くずれた ひくい 壁・アーチ・屋根の ぬけた 小屋・入口の 門・まんなかの 高い とうろう */
export function buildMaze(m: MazeSite, plan: MazePlan, lam: (c: string) => THREE.Material, glow: (c: string) => THREE.Material) {
  const spec = MAZES[m.tile]
  const g = new THREE.Group()
  const r = rng(m.tile * 53 + 11)
  const shades = [0.9, 1, 1.08].map((k) => '#' + new THREE.Color(spec.stone).multiplyScalar(k).getHexString())
  const y0 = m.y - 0.12
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, rot = 0) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
    b.position.set(x, y0 + y + h / 2, z)
    b.rotation.y = -rot
    g.add(b)
  }
  const shade = () => lam(shades[Math.floor(r() * 3)])
  const jit = (k: number) => (r() - 0.5) * k
  for (const p of plan.pieces) {
    const rot = p.d ? Math.PI / 2 : 0
    const [ux, uz] = p.d ? [0, 1] : [1, 0]
    if (p.kind === 'hut') {
      box(1.42, 2.1 + p.h * 0.7, 1.42, shade(), p.x, 0, p.z)
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.22, 1.0 + p.h * 0.5, 4), lam(p.h > 0.5 ? spec.moss : spec.cap))
      roof.position.set(p.x, y0 + 2.6 + p.h * 0.95, p.z)
      roof.rotation.y = Math.PI / 4
      g.add(roof)
      for (const [a, b] of [[0.72, 0], [-0.72, 0], [0, 0.72], [0, -0.72]]) if (r() < 0.6) box(0.3, 0.42, 0.3, glow(spec.lamp), p.x + a * 0.82, 1.35, p.z + b * 0.82)
      continue
    }
    if (p.kind === 'arch') {
      for (const q of [-1, 1]) box(0.3, 1.95, 0.42, lam(shades[0]), p.x + ux * 0.75 * q, 0, p.z + uz * 0.75 * q, rot)
      box(1.9, 0.28, 0.46, lam(shades[1]), p.x, 1.9, p.z, rot)
      box(1.7, 0.1, 0.52, lam(spec.moss), p.x, 2.18, p.z, rot)
      continue
    }
    if (p.kind === 'low') {
      for (const t of [-0.5, 0, 0.5]) box(0.5, 0.5 + r() * 0.12, 0.44, shade(), p.x + ux * t, 0, p.z + uz * t, rot + jit(0.25))
      box(0.24, 0.16, 0.24, lam(spec.cap), p.x + jit(0.8), 0.54, p.z + jit(0.2), r() * 3)
      continue
    }
    // 2 つに わけて 高さと 向きを すこしずつ かえる（まっすぐな 板に 見せない）
    for (const t of [-0.375, 0.375]) {
      const h = 1.75 + jit(0.45) - (r() < 0.08 ? 0.5 : 0)
      const x = p.x + ux * t + uz * jit(0.1)
      const z = p.z + uz * t + ux * jit(0.1)
      box(0.84, h, 0.42 + r() * 0.1, shade(), x, 0, z, rot + jit(0.1))
      box(0.86, 0.12, 0.56, lam(r() < 0.35 ? spec.moss : spec.cap), x, h, z, rot + jit(0.1))
      if (r() < 0.22) box(0.3, 0.2, 0.36, lam(spec.cap), x, h + 0.12, z, rot)
    }
    if (p.h > 0.9) {
      // かべの あかり（両がわ）
      for (const q of [-0.32, 0.32]) {
        box(0.16, 0.06, 0.16, lam('#3a3028'), p.x + uz * q, 0.98, p.z + ux * q)
        box(0.12, 0.18, 0.12, glow(spec.lamp), p.x + uz * q, 1.04, p.z + ux * q)
      }
    } else if (p.h > 0.76) {
      // かどの 太い 柱
      box(0.62, 2.25, 0.62, shade(), p.x + ux * 0.75, 0, p.z + uz * 0.75, jit(0.3))
      box(0.74, 0.14, 0.74, lam(spec.cap), p.x + ux * 0.75, 2.25, p.z + uz * 0.75, jit(0.3))
    }
  }
  for (const k of [0, 1]) {
    const e = mazeGate(m, k)
    for (const q of [-0.95, 0.95]) {
      const [x, z] = [e.x + e.dz * q, e.z + e.dx * q]
      box(0.6, 2.9, 0.6, lam(shades[1]), x, 0, z)
      box(0.78, 0.18, 0.78, lam(spec.cap), x, 2.9, z)
      box(0.26, 0.3, 0.26, glow(spec.lamp), x, 3.08, z)
    }
    box(2.3, 0.36, 0.5, lam(shades[2]), e.x, 2.35, e.z, e.dx ? Math.PI / 2 : 0)
  }
  // まんなか：かべの 上から 見える とうろう（目じるし）
  box(1.5, 0.3, 1.5, lam(spec.cap), m.x, 0, m.z, 0.785)
  box(1.0, 0.3, 1.0, lam(shades[1]), m.x, 0.3, m.z, 0.785)
  box(0.5, 3.4, 0.5, lam(shades[0]), m.x, 0.5, m.z, 0.785)
  box(1.0, 0.16, 1.0, lam(spec.cap), m.x, 3.9, m.z, 0.785)
  box(0.66, 0.66, 0.66, glow(spec.lamp), m.x, 4.06, m.z, 0.785)
  box(1.0, 0.16, 1.0, lam(spec.moss), m.x, 4.72, m.z, 0.785)
  return g
}
