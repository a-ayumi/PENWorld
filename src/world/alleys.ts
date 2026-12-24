import { rng } from './textures'
import { CLIFF } from './nav'

/**
 * 城壁の 内がわに 育つ 路地（2026-12-24）。
 *
 * 城壁の 輪に そって まがる しきり壁（弧）と、それを つなぐ 壁（まんなかから 外へ）の 候補を ならべ、
 * 「となりどうしが つながって いない 所だけ 壁を 1 つ どける」を くりかえす。だから どこへでも 行けるが、まっすぐには 行けない。
 * 建物・大通り・崖は その場の 形の まま 数えるので、町ごと・時期ごとに ちがう 道に なる。
 * 形は 町の 作りから 毎回 きまる（セーブしない）。
 */
export interface AlleyPiece {
  kind: 'wall' | 'house' | 'arch'
  x: number
  z: number
  /** 壁の 向き（長い 方の 角度） */
  a: number
  /** まんなかから 見て 外の 向き（家の 玄関は 内がわ） */
  out: number
  len: number
  /** 0〜1：古び・時代・色の ゆらぎ */
  h: number
}
export interface AlleyInput {
  cx: number
  cz: number
  /** 町の 中心の 建物の 半径 */
  keep: number
  /** 城壁の 輪（内 → 外） */
  rings: { r: number; seed: number }[]
  heightAt(x: number, z: number): number
  /** 壁を 建てられない 所か */
  taken(x: number, z: number): boolean
  /** 歩けない 所か（建物・木・城壁・水） */
  solid(x: number, z: number): boolean
}
/** 路地の まんなかから まんなかまで */
const LANE = 2.1
const WALL_R = 0.34
/** 道さがし（nav.ts）と 同じ 升目・同じ 当たりで 数える（ちがうと、通れる はずの 路地が ふさがる） */
const CELL = 0.5
const MARGIN = 0.2

/** 壁 1 つの 当たりの 丸（アーチは 通れる） */
export function pieceCircles(p: Pick<AlleyPiece, 'kind' | 'x' | 'z' | 'a' | 'len'>) {
  if (p.kind === 'arch') return []
  const n = Math.max(1, Math.ceil(p.len / 0.6))
  return Array.from({ length: n + 1 }, (_, k) => {
    const t = (k / n - 0.5) * p.len
    return { x: p.x + Math.cos(p.a) * t, z: p.z + Math.sin(p.a) * t, r: p.kind === 'house' ? 0.5 : WALL_R, water: false }
  })
}

export function planAlleys(inp: AlleyInput): AlleyPiece[] {
  const { cx, cz } = inp
  const R = inp.rings[inp.rings.length - 1].r
  const n = Math.ceil((R * 2 + 2) / CELL)
  // 世界の 0.5 マスの 升目に そろえる
  const ox = Math.floor((cx - (n * CELL) / 2) / CELL) * CELL
  const oz = Math.floor((cz - (n * CELL) / 2) / CELL) * CELL
  const idx = (x: number, z: number) => {
    const i = Math.floor((x - ox) / CELL)
    const j = Math.floor((z - oz) / CELL)
    return i < 0 || j < 0 || i >= n || j >= n ? -1 : j * n + i
  }
  // ---- 候補：弧と、弧を つなぐ 壁
  type Cand = AlleyPiece & { cells: number[]; key: number }
  const cands: Cand[] = []
  inp.rings.forEach((ring, ri) => {
    const r = rng(ring.seed * 131 + ri * 17 + 5)
    const inner = ri ? inp.rings[ri - 1].r : inp.keep + 0.9
    const rows = Math.floor((ring.r - 0.45 - inner) / LANE)
    const ph = Array.from({ length: rows + 1 }, () => [r() * 6.28, r() * 6.28])
    // きれいな 円に しない（城壁の きわだけ 輪に そわせる）
    const rad = (k: number, a: number) => ring.r - (k ? 0.45 : 0) - k * LANE + (k ? Math.sin(a * 2 + ph[k][0]) * 0.3 + Math.sin(a * 5 + ph[k][1]) * 0.2 : 0)
    const add = (x0: number, z0: number, x1: number, z1: number) => {
      const key = r()
      const h = r()
      // 建物や 道に かかる 所は けずって、のこった いちばん 長い 所だけ 建てる（建物の わきまで 壁が のびる）
      const N = 12
      let best = [0, 0]
      let from = -1
      for (let s = 0; s <= N + 1; s++) {
        const ok = s <= N && !inp.taken(x0 + ((x1 - x0) * s) / N, z0 + ((z1 - z0) * s) / N)
        if (ok && from < 0) from = s
        if (!ok && from >= 0) {
          if (s - 1 - from > best[1] - best[0]) best = [from, s - 1]
          from = -1
        }
      }
      const [dx0, dz0] = [x1 - x0, z1 - z0]
      ;[x1, z1] = [x0 + (dx0 * best[1]) / N, z0 + (dz0 * best[1]) / N]
      ;[x0, z0] = [x0 + (dx0 * best[0]) / N, z0 + (dz0 * best[0]) / N]
      const len = Math.hypot(x1 - x0, z1 - z0)
      if (len < 0.7) return
      const x = (x0 + x1) / 2
      const z = (z0 + z1) / 2
      if (Math.abs(inp.heightAt(x0, z0) - inp.heightAt(x1, z1)) > 0.55) return
      const cells = new Set<number>()
      const kind = h > 0.74 && len > 1.9 ? 'house' : 'wall'
      const a = Math.atan2(z1 - z0, x1 - x0)
      for (const c of pieceCircles({ kind, x, z, a, len })) {
        for (let dx = -1; dx <= 1; dx += CELL) for (let dz = -1; dz <= 1; dz += CELL) {
          const px = ox + (Math.floor((c.x + dx - ox) / CELL) + 0.5) * CELL
          const pz = oz + (Math.floor((c.z + dz - oz) / CELL) + 0.5) * CELL
          if (Math.hypot(px - c.x, pz - c.z) <= c.r + MARGIN) cells.add(idx(px, pz))
        }
      }
      cands.push({ kind, x, z, a, out: Math.atan2(z - cz, x - cx), len, h, key, cells: [...cells] })
    }
    for (let k = 1; k <= rows; k++) {
      const m = Math.max(6, Math.round((Math.PI * 2 * (ring.r - k * LANE)) / 2.7))
      const off = r() * 6.28
      const at = (i: number, kk = k) => {
        const a = off + (i / m) * Math.PI * 2
        const q = rad(kk, a)
        return [cx + Math.cos(a) * q, cz + Math.sin(a) * q] as const
      }
      for (let i = 0; i < m; i++) {
        add(...at(i), ...at(i + 1))
        // 外がわの 弧（か 城壁）まで
        add(...at(i), ...at(i, k - 1))
      }
    }
  })
  // ---- いまの 地面：壁を ぜんぶ 建てた 時に、どこと どこが つながって いるか
  const open = new Uint8Array(n * n)
  const hgt = new Float32Array(n * n)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = ox + (i + 0.5) * CELL
      const z = oz + (j + 0.5) * CELL
      const k = j * n + i
      hgt[k] = inp.heightAt(x, z)
      open[k] = Math.hypot(x - cx, z - cz) < R && !inp.solid(x, z) ? 1 : 0
    }
  const cover = new Uint8Array(n * n)
  for (const c of cands) for (const k of c.cells) if (k >= 0) cover[k]++
  const up = new Int32Array(n * n).map((_, i) => i)
  const find = (a: number): number => {
    while (up[a] !== a) a = up[a] = up[up[a]]
    return a
  }
  const free = (k: number) => open[k] === 1 && cover[k] === 0
  const joinAround = (k: number, on?: (a: number, b: number) => void) => {
    const i = k % n
    for (const d of [i > 0 ? -1 : 0, i < n - 1 ? 1 : 0, -n, n]) {
      const b = k + d
      if (!d || b < 0 || b >= n * n || !free(b) || Math.abs(hgt[b] - hgt[k]) > CLIFF) continue
      const p = find(k)
      const q = find(b)
      if (p === q) continue
      on?.(p, q)
      up[p] = q
    }
  }
  for (let k = 0; k < n * n; k++) if (free(k)) joinAround(k)
  // ---- 壁を くじの 順に 見て、どけると べつの 所と つながる 物だけ どける
  const kept: AlleyPiece[] = []
  cands.sort((a, b) => a.key - b.key)
  for (const c of cands) {
    const freed = c.cells.filter((k) => k >= 0 && open[k] && cover[k] === 1)
    // どけた 時に ふれる かたまりの 数
    const touch = new Set<number>()
    for (const k of freed) for (const d of [-1, 1, -n, n]) if (k + d >= 0 && k + d < n * n && free(k + d)) touch.add(find(k + d))
    // つながりに 関係ない 壁も 少しは くずれて いる（ぬけ道）
    const gap = touch.size > 1
    if (!gap && c.h > 0.06) {
      kept.push(c)
      continue
    }
    for (const k of c.cells) if (k >= 0) cover[k]--
    for (const k of freed) if (free(k)) joinAround(k)
    // あけた 所の 4 わりは アーチを のこす（下を くぐれる）
    if (c.h > 0.55 && c.len > 1.9) kept.push({ ...c, kind: 'arch' })
  }
  // 城に 近い 所から できて いく（少し ばらつく）
  return kept.map(({ kind, x, z, a, out, len, h }) => ({ kind, x, z, a, out, len, h })).sort((p, q) => Math.hypot(p.x - cx, p.z - cz) + p.h * 4 - Math.hypot(q.x - cx, q.z - cz) - q.h * 4)
}
