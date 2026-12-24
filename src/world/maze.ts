import * as THREE from 'three'
import { psx } from './psx'
import { rng } from './textures'
import { chestModel, type Obstacle } from './stages'

/**
 * いけがきの めいろ（まんなかの おか・2026-12-24）。
 *
 * N×N の 升目に 生けがきの かべ。まんなかに たからばこ、行き止まりに「ひかる たね」が 3 つ。
 * 形は 種（seed）で きまり、`shuffle()` で つくりなおす（同じ 種 = 同じ めいろ）。
 * 置く 所と 当たり（丸の 列）だけを もち、あそびの 決まりは parts/maze.ts。
 */
export const MAZE_N = 7
/** 通り道の まんなかから まんなかまで */
const PITCH = 2.4
const HEIGHT = 1.35
const THICK = 0.6
export const MAZE_SEEDS = 3
const D = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const

const LEAF = ['#1f4632', '#356a30', '#5f963c', '#a4b448'].map((c) => new THREE.Color(c))

export class HedgeMaze {
  readonly group = new THREE.Group()
  readonly half = (MAZE_N * PITCH) / 2
  seed = 0
  /** open[升目] の i ビット目 = D[i] の 方へ 通れる */
  private open: number[] = []
  /** 当たり（世界の 障害物の 列に 入っている 丸） */
  private walls: Obstacle[] = []
  /** ひかる たねの 場所と 形（取ったら null） */
  seeds: { x: number; z: number; mesh: THREE.Object3D | null }[] = []
  readonly goal: { x: number; z: number }
  /** 入口の 外（まえに もどる 所） */
  readonly gate: { x: number; z: number }
  readonly chest = chestModel()
  private readonly body = new THREE.Group()
  private readonly hedge = psx(new THREE.MeshLambertMaterial({ vertexColors: true }), { snow: true, leaf: 'fine' })
  private readonly seedMat = psx(new THREE.MeshBasicMaterial({ color: '#fff0a0' }))
  private readonly gateRow = MAZE_N - 2

  constructor(readonly cx: number, readonly cz: number, private readonly heightAt: (x: number, z: number) => number, private readonly obstacles: Obstacle[]) {
    this.group.name = 'maze'
    const c = (MAZE_N - 1) / 2
    this.goal = this.cell(c, c)
    this.gate = { x: cx - this.half - 1.6, z: this.cell(0, this.gateRow).z }
    this.group.add(this.floor(), this.body, this.entrance())
    // まんなか：石の 台と たからばこ
    const stone = psx(new THREE.MeshLambertMaterial({ color: '#a9a294' }))
    const y = heightAt(this.goal.x, this.goal.z)
    const step = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.74, 0.3, 8), stone)
    step.position.set(this.goal.x, y + 0.08, this.goal.z)
    this.chest.position.set(this.goal.x, y + 0.22, this.goal.z)
    this.group.add(step, this.chest)
  }

  private cell(i: number, j: number) {
    return { x: this.cx - this.half + (i + 0.5) * PITCH, z: this.cz - this.half + (j + 0.5) * PITCH }
  }
  /** めいろの 中か（m = ふちから 外へ ひろげる 幅） */
  inside(x: number, z: number, m = 0) {
    return Math.abs(x - this.cx) < this.half + m && Math.abs(z - this.cz) < this.half + m
  }

  /** 道を つくりなおす（got = もう 取った たねの 番号） */
  shuffle(seed: number, got: number[] = []) {
    this.seed = seed
    const r = rng(seed)
    const N = MAZE_N
    const at = (i: number, j: number) => j * N + i
    const goal = at((N - 1) / 2, (N - 1) / 2)
    const open = (this.open = new Array(N * N).fill(0))
    const link = (a: number, d: number) => {
      const b = a + D[d][0] + D[d][1] * N
      open[a] |= 1 << d
      open[b] |= 1 << ((d + 2) % 4)
      return b
    }
    const ways = (a: number, ok: (b: number) => boolean) =>
      [0, 1, 2, 3].filter((d) => {
        const i = (a % N) + D[d][0]
        const j = Math.floor(a / N) + D[d][1]
        return i >= 0 && j >= 0 && i < N && j < N && ok(at(i, j))
      })
    // 穴ほり法：入口から ほる。まんなかは 行き止まりの へや（1 つの 道からだけ 入れる）
    const start = at(0, this.gateRow)
    const seen = new Set([start])
    const stack = [start]
    while (stack.length) {
      const a = stack[stack.length - 1]
      const w = a === goal ? [] : ways(a, (b) => !seen.has(b))
      if (!w.length) {
        stack.pop()
        continue
      }
      const b = link(a, w[Math.floor(r() * w.length)])
      seen.add(b)
      stack.push(b)
    }
    // たね：入口から 遠い 行き止まりの 順に 3 つ（まんなかは のぞく）
    const dist = this.distances(start)
    const ends = open
      .map((o, k) => ({ k, n: [0, 1, 2, 3].filter((d) => o & (1 << d)).length }))
      .filter((e) => e.k !== goal && e.k !== start)
      .sort((a, b) => a.n - b.n || dist[b.k] - dist[a.k])
      .slice(0, MAZE_SEEDS)
    // ぬけ道を 2 つ（行き止まりばかりだと もどるのが 長い）。たねと まんなかの 升は あけない
    const keep = new Set([goal, ...ends.map((e) => e.k)])
    for (let n = 0, t = 0; n < 2 && t < 200; t++) {
      const a = Math.floor(r() * N * N)
      if (keep.has(a)) continue
      const w = ways(a, (b) => !keep.has(b)).filter((d) => !(open[a] & (1 << d)))
      if (!w.length) continue
      link(a, w[Math.floor(r() * w.length)])
      n++
    }
    this.build(r)
    this.seeds = ends.map((e, i) => {
      const p = this.cell(e.k % N, Math.floor(e.k / N))
      return { ...p, mesh: got.includes(i) ? null : this.seedMesh(p.x, p.z) }
    })
  }

  /** 入口から の 歩数 */
  private distances(from: number) {
    const d = new Array(MAZE_N * MAZE_N).fill(-1)
    d[from] = 0
    const q = [from]
    for (const a of q)
      for (let k = 0; k < 4; k++) {
        const b = a + D[k][0] + D[k][1] * MAZE_N
        if (!(this.open[a] & (1 << k)) || d[b] >= 0) continue
        d[b] = d[a] + 1
        q.push(b)
      }
    return d
  }

  private seedMesh(x: number, z: number) {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), this.seedMat)
    m.scale.y = 1.4
    m.position.set(x, this.heightAt(x, z) + 0.55, z)
    this.body.add(m)
    return m
  }
  take(i: number) {
    const s = this.seeds[i]
    if (!s?.mesh) return
    this.body.remove(s.mesh)
    s.mesh = null
  }

  private build(r: () => number) {
    this.body.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
    this.body.clear()
    for (const w of this.walls) {
      const i = this.obstacles.indexOf(w)
      if (i >= 0) this.obstacles.splice(i, 1)
    }
    this.walls = []
    const N = MAZE_N
    const pos: number[] = []
    const nor: number[] = []
    const col: number[] = []
    const x0 = this.cx - this.half
    const z0 = this.cz - this.half
    const wall = (ax: number, az: number, bx: number, bz: number) => {
      this.hedgeBox(ax, az, bx, bz, r, pos, nor, col)
      for (let s = 0; s <= 4; s++) {
        const x = ax + ((bx - ax) * s) / 4
        const z = az + ((bz - az) * s) / 4
        if (this.walls.some((w) => Math.hypot(w.x - x, w.z - z) < 0.05)) continue
        this.walls.push({ x, z, r: THICK / 2 + 0.05 })
      }
    }
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const o = this.open[j * N + i]
        const x = x0 + i * PITCH
        const z = z0 + j * PITCH
        if (!(o & 1)) wall(x + PITCH, z, x + PITCH, z + PITCH)
        if (!(o & 2)) wall(x, z + PITCH, x + PITCH, z + PITCH)
        if (i === 0 && j !== this.gateRow) wall(x, z, x, z + PITCH)
        if (j === 0) wall(x, z, x + PITCH, z)
      }
    this.obstacles.push(...this.walls)
    if (!this.walls.length) return
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    const m = new THREE.Mesh(g, this.hedge)
    m.name = 'hedge'
    this.body.add(m)
  }

  /** 生けがき 1 区切り：刈りこんだ 箱。かどを すこし 丸く・表面は 場所で きまる でこぼこ（となりと ずれない） */
  private hedgeBox(ax: number, az: number, bx: number, bz: number, r: () => number, pos: number[], nor: number[], col: number[]) {
    const len = Math.hypot(bx - ax, bz - az) + THICK * 0.9
    const box = new THREE.BoxGeometry(len, HEIGHT, THICK, 6, 3, 2)
    if (ax === bx) box.rotateY(Math.PI / 2)
    const geo = box.toNonIndexed()
    const p = geo.attributes.position
    const n = geo.attributes.normal
    const mx = (ax + bx) / 2
    const mz = (az + bz) / 2
    const y0 = Math.min(this.heightAt(ax, az), this.heightAt(bx, bz), this.heightAt(mx, mz)) - 0.12
    const v = new THREE.Vector3()
    const m = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      const t = v.y / HEIGHT + 0.5
      // なめらかな 陰：面の 向きに、上の ふちほど 上むきを まぜる
      m.fromBufferAttribute(n, i)
      m.y += t * t * 0.7
      m.normalize()
      const x = v.x + mx
      const z = v.z + mz
      const bump = Math.sin(x * 4.7 + v.y * 3.1) * Math.sin(z * 5.3 - v.y * 2.3) * 0.07
      const c = LEAF[t > 0.95 ? 3 : t > 0.6 ? 2 : t > 0.2 ? 1 : 0]
      pos.push(x + m.x * bump, y0 + t * HEIGHT + 0.12 * t + bump * 0.8, z + m.z * bump)
      nor.push(m.x, m.y, m.z)
      col.push(c.r, c.g, c.b)
    }
    box.dispose()
    geo.dispose()
    // ところどころに 白と 桃色の 花
    for (let k = 0; k < 3; k++) {
      if (r() > 0.55) continue
      const s = (r() - 0.5) * len * 0.8
      const side = r() < 0.5 ? -1 : 1
      const alongX = az === bz
      const f = new THREE.OctahedronGeometry(0.07, 0).toNonIndexed()
      const c = new THREE.Color(r() < 0.6 ? '#fff2f4' : '#f2a0b8')
      f.translate(mx + (alongX ? s : side * (THICK / 2 + 0.03)), y0 + HEIGHT * (0.45 + r() * 0.5), mz + (alongX ? side * (THICK / 2 + 0.03) : s))
      for (let i = 0; i < f.attributes.position.count; i++) {
        pos.push(f.attributes.position.getX(i), f.attributes.position.getY(i), f.attributes.position.getZ(i))
        nor.push(f.attributes.normal.getX(i), f.attributes.normal.getY(i), f.attributes.normal.getZ(i))
        col.push(c.r, c.g, c.b)
      }
      f.dispose()
    }
  }

  /** 通り道：明るい 砂の 地面（1 つの 面。地面に そわせる） */
  private floor() {
    const n = 48
    const size = this.half * 2
    const g = new THREE.PlaneGeometry(size, size, n, n).rotateX(-Math.PI / 2)
    const p = g.attributes.position
    const col: number[] = []
    const a = new THREE.Color('#d2bd8c')
    const b = new THREE.Color('#bfa877')
    const c = new THREE.Color()
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + this.cx
      const z = p.getZ(i) + this.cz
      p.setXYZ(i, x, this.heightAt(x, z) + 0.06, z)
      c.copy(a).lerp(b, Math.sin(x * 1.7) * Math.sin(z * 1.9 + x) * 0.5 + 0.5)
      col.push(c.r, c.g, c.b)
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.computeVertexNormals()
    const m = new THREE.Mesh(g, psx(new THREE.MeshLambertMaterial({ vertexColors: true }), { ground: true }))
    m.name = 'maze-floor'
    return m
  }

  /** 入口：石の 柱 2 本・上に わたした 木・あかり */
  private entrance() {
    const g = new THREE.Group()
    const stone = psx(new THREE.MeshLambertMaterial({ color: '#a9a294' }))
    const wood = psx(new THREE.MeshLambertMaterial({ color: '#7a4e2d' }))
    const lamp = psx(new THREE.MeshBasicMaterial({ color: '#ffd98a' }))
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
      b.position.set(x, y, z)
      g.add(b)
    }
    for (const s of [-1, 1]) {
      const z = (s * PITCH) / 2
      box(0.62, 1.9, 0.62, stone, 0, 0.85, z)
      box(0.76, 0.16, 0.76, stone, 0, 1.86, z)
      box(0.3, 0.34, 0.3, lamp, 0, 2.1, z)
      box(0.4, 0.1, 0.4, wood, 0, 2.32, z)
    }
    box(0.22, 0.2, PITCH + 0.5, wood, 0, 1.62, 0)
    // ふだ：葉っぱの しるし
    box(0.08, 0.5, 0.7, wood, -0.16, 1.4, 0)
    box(0.04, 0.24, 0.24, lamp, -0.21, 1.4, 0)
    const x = this.cx - this.half
    g.position.set(x, this.heightAt(x, this.gate.z), this.gate.z)
    return g
  }

  /** 毎フレーム：たねは うかんで まわる・はこの ふた */
  animate(t: number, dt: number, opened: boolean) {
    this.seeds.forEach((s, i) => {
      if (!s.mesh) return
      s.mesh.rotation.y = t * 1.8 + i
      s.mesh.position.y = this.heightAt(s.x, s.z) + 0.55 + Math.sin(t * 2.4 + i * 2) * 0.08
    })
    const lid = this.chest.getObjectByName('lid')
    const glow = this.chest.getObjectByName('glow')
    if (lid) lid.rotation.x += ((opened ? -1.9 : 0) - lid.rotation.x) * Math.min(1, dt * 4)
    if (glow) glow.visible = !opened
  }

  /** 入口から まんなかまでと、いちばん 遠い 所までの 歩数（確かめ用） */
  lengths() {
    const d = this.distances(this.gateRow * MAZE_N)
    const c = (MAZE_N - 1) / 2
    return { goal: d[c * MAZE_N + c], far: Math.max(...d), cells: d.filter((v) => v >= 0).length, ends: this.open.filter((o) => [1, 2, 4, 8].includes(o)).length }
  }
}
