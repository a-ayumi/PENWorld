/**
 * 町の 大工事：進めかた（資材は ほかの 現場が 無い 時に 住民が 運ぶ）と、できあがった 名所の 動き。形は ../works.ts
 */
import type * as THREE from 'three'
import type { Creature, Struct, World } from '../World'
import { BUILD_SCALE } from '../eras'
import { HALF } from '../stages'
import { STRUCTS, STRUCT_H } from '../structures'
import { keepRadius } from './village'
import { WORKS, isWork } from '../works'

/** いま つくって いる 大工事（いちどに 1 つ） */
export function workSite(this: World): Struct | null {
  return this.structs.find((b) => b.stage === this.stageIndex && isWork(b.kind) && !this.structDone(b) && !!b.mesh) ?? null
}

/**
 * 大工事の 場所：いつもの 向き（みおろしの はじめの 向き）から 見て、城や 背の 高い 建物に かくれず、城も かくさない 平らな 所。
 * 町の まんなかから 近い 順に えらぶ
 */
export function workLot(this: World, foot: number): { x: number; z: number } | null {
  const c = this.townCenter()
  const here = this.stageIndex
  const h = this.stage.heightAt
  const D = Math.SQRT1_2 // カメラは 南東（+x, +z）から 見て いる
  const keepR = this.stage.start ? Math.max(keepRadius(this.townEra(), this.castleRooms()), keepRadius(9, 14)) : 0 // のちに 大きく なる 城の ぶんも あける
  const tall = [
    ...(keepR ? [{ x: c.x, z: c.z, r: keepR }] : []),
    ...this.structs.filter((b) => b.stage === here && b.kind !== 'wall' && b.kind !== 'bridge' && STRUCT_H[b.kind][0] > 2).map((b) => ({ x: b.x, z: b.z, r: STRUCTS[b.kind].foot ?? 1 })),
    ...this.houses.filter((q) => q.stage === here).map((q) => ({ x: q.x, z: q.z, r: 1.3 })),
  ]
  const rings = this.townWalls[here] ?? []
  // 路地は 建物に あわせて 毎回 ひきなおすので、ふさがって いない ことに する（へいは rings・城は keepR で 見る）
  const walls = new Set<unknown>(this.wallObs)
  const solid = this.obstacles().filter((o) => !walls.has(o))
  let best: { x: number; z: number } | null = null
  let bs = 1e9
  for (let dx = -26; dx <= 26; dx += 0.5) for (let dz = -26; dz <= 26; dz += 0.5) {
    const d = Math.hypot(dx, dz)
    if (d < keepR + foot + 0.8 || d > 26) continue
    const x = c.x + dx
    const z = c.z + dz
    if (Math.abs(x) > HALF - 3 || Math.abs(z) > HALF - 3) continue
    if ((this.stage.street?.sd(x, z) ?? 9) < foot + 0.4 || (this.stage.roads?.sd(x, z) ?? 9) < foot + 0.4) continue
    if (rings.some((g) => Math.abs(Math.hypot(x - g.cx, z - g.cz) - g.r) < foot + 0.8)) continue
    const y = h(x, z)
    let flat = true
    for (let i = 0; i < 8 && flat; i++) flat = Math.abs(h(x + Math.cos(i * 0.785) * foot, z + Math.sin(i * 0.785) * foot) - y) < 0.5
    if (!flat || solid.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + foot)) continue
    if (this.structs.some((b) => b.stage === here && Math.hypot(b.x - x, b.z - z) < foot + (STRUCTS[b.kind].foot ?? STRUCTS[b.kind].r) + 0.4)) continue
    let s = d + Math.max(0, d - 15) * 4 // 町から はなれすぎない
    // 手前の 山に かくれる 所は さける（みおろしの 13° で 見える 高さ）
    for (let t = 2; t < 26; t += 1.5) if (h(x + t * D, z + t * D) > y + 1.2 + t * 0.23) {
      s += 25
      break
    }
    for (const t of tall) {
      const tx = t.x - x
      const tz = t.z - z
      const along = (tx + tz) * D // ＋ = 手前（カメラの がわ）に ある
      const side = Math.abs(tx - tz) * D
      if (side < t.r + foot) s += along > 0 && along < 14 ? (t.r === keepR ? 30 : 7) : along < 0 && along > -9 && t.r === keepR ? 8 : 0
    }
    if (s < bs) {
      bs = s
      best = { x, z }
    }
  }
  return best
}

/** だんかいが 1 つ すすんだ：しらせて、おまかせカメラを よぶ */
export function workStep(this: World, b: Struct, by: Creature) {
  if (!isWork(b.kind)) return
  const w = WORKS[b.kind]
  const done = this.structDone(b)
  const n = done ? 4 : b.q
  const y = this.stage.heightAt(b.x, b.z)
  this.mark(b.x, b.z, 4)
  this.burst(b.x, y + 1.5, b.z, 'spark', 14, 3)
  this.ring(b.x, b.z, '#ffe27a', 3.4, 0.8)
  if (!done) {
    this.onSfx('built')
    this.say(`だいこうじ「${STRUCTS[b.kind].name}」${n}/4：${w.steps[n - 1]}`)
    return
  }
  b.hp = STRUCTS[b.kind].hp
  this.stat('structs')
  this.stat('works')
  this.onSfx('victory')
  this.say(`${this.nm(by)}たちが ながい だいこうじを おえた！ ${w.steps[3]}！`)
  this.say(w.done)
  this.notify('だいこうじ かんせい！', STRUCTS[b.kind].name, '#ffe27a')
  for (let i = 0; i < 4; i++) this.colorBurst(b.x + (i - 1.5) * 0.8, y + 5, b.z, ['#ffd23f', '#ff9ecb', '#7fd8ff', '#9be28a'][i], 8, 3.5)
  this.startFestival()
}

/** ききゅう：とまって いる 時間と、ひとまわりの 時間（箱庭の 秒） */
const REST = 80
const FLY = 46

/** 毎フレーム：うかぶ 島・はぐるまと はり・ききゅう。near = 見て いる 所に 近い */
export function tickWork(this: World, b: Struct, dt: number, part: (n: string) => THREE.Object3D[], near: boolean) {
  const u = b.mesh!.userData as { sp?: number; hour?: number }
  const y0 = this.stage.heightAt(b.x, b.z)
  const calm = this.reducedMotion ? 0.3 : 1
  for (const f of part('float')) {
    f.position.y = (f.userData.y as number) + Math.sin(this.time * 0.8) * 0.07 * calm
    f.rotation.y = Math.sin(this.time * 0.23) * 0.05 * calm
  }
  for (const g of part('gear')) g.rotation.x += dt * (g.userData.k as number) * 0.22
  if (!this.structDone(b)) return
  if (b.kind === 'skygarden') {
    u.sp = (u.sp ?? 0) - dt
    if (u.sp <= 0 && near) {
      u.sp = 0.16
      const c = Math.cos(b.rot)
      const s = Math.sin(b.rot)
      const lx = 0.35 * BUILD_SCALE
      const lz = 1.3 * BUILD_SCALE
      this.spray(b.x + lx * c + lz * s, y0 + 0.5, b.z + lz * c - lx * s, '#79c9e6', 0.6)
    }
    if (b.t > 60) {
      b.t = 0
      if (this.foods.length < 14) this.dropFood(b.x + (Math.random() - 0.5) * 2, b.z + 2.4, 4.5, Math.random() < 0.5 ? 'sweet' : 'nut')
    }
  } else if (b.kind === 'bigclock') {
    // ほんとうの 時刻
    const now = new Date()
    const m = now.getMinutes() + now.getSeconds() / 60
    const h = now.getHours()
    for (const o of part('hour')) o.rotation.z = (-(h % 12) - m / 60) * (Math.PI / 6)
    for (const o of part('minute')) o.rotation.z = -m * (Math.PI / 30)
    if (u.hour !== undefined && u.hour !== h) {
      this.onSfx('chime')
      this.murmur(`おおどけいが ${h}じを しらせた`)
      this.ring(b.x, b.z, '#ffe27a', 4, 1)
      for (const c of this.creatures) if (this.ally(c) && this.alive(c) && Math.hypot(c.x - b.x, c.z - b.z) < 9) this.burst(c.x, this.ground(c) + this.size(c) + 0.2, c.z, 'heart', 1, 0.8)
    }
    u.hour = h
  } else if (b.kind === 'balloon') {
    // 時間は 建物が もつ（時代が かわって 作りなおしても とちゅうで とぎれない）
    const k = Math.max(0, (b.t - REST) / FLY)
    // 港から 町の まんなかを まわる 輪。はじめと おわりは ゆっくり
    const e = k < 1 ? k * k * (3 - 2 * k) : 1
    const st = this.townCenter()
    const a0 = Math.atan2(b.z - st.z, b.x - st.x)
    const r = Math.min(13, Math.max(5, Math.hypot(b.x - st.x, b.z - st.z)))
    const a = a0 + e * Math.PI * 2
    const cx = b.x - Math.cos(a0) * r
    const cz = b.z - Math.sin(a0) * r
    const dx = cx + Math.cos(a) * r - b.x
    const dz = cz + Math.sin(a) * r - b.z
    // のりばの まわりでは まっすぐ 上がって まっすぐ おりる
    const up = Math.min(1, Math.min(k, 1 - Math.min(1, k)) * 7)
    const lift = up * up * (3 - 2 * up) * 5.2
    const c = Math.cos(-b.rot)
    const s = Math.sin(-b.rot)
    for (const o of part('balloon')) {
      o.position.set((dx * c + dz * s) / BUILD_SCALE, (o.userData.y as number) + (lift + (k > 0 && k < 1 ? 0.12 : 0.03) * Math.sin(this.time * 1.3) * calm) / BUILD_SCALE, (dz * c - dx * s) / BUILD_SCALE)
      o.rotation.z = Math.sin(this.time * 0.9) * 0.03 * calm
    }
    if (k >= 1) {
      b.t = 0
      this.balloonGift(b)
    } else if (k > 0 && b.t - dt <= REST) this.mark(b.x, b.z, 2)
  }
}

/** ひとまわりの おみやげ：食べ物か 資材、まれに とおくの 地方の たまご */
export function balloonGift(this: World, b: Struct) {
  const x = b.x + (Math.random() - 0.5) * 2
  const z = b.z + 3.4
  this.burst(x, this.stage.heightAt(x, z) + 1, z, 'spark', 8, 2)
  if (Math.random() < 0.08 && this.eggs.length < 3 && this.stage.tiles?.length) {
    const t = this.stage.tiles[Math.floor(Math.random() * this.stage.tiles.length)]
    this.layEgg(x, z, [], 50, this.stageEggKind(t.ox, t.oz), true)
    this.say('ききゅうが とおくの ちほうの たまごを はこんできた！')
  } else if (Math.random() < 0.5) {
    for (let i = 0; i < 2; i++) this.dropFood(x + i * 0.7, z, 2, i ? 'nut' : 'meat')
    this.murmur('ききゅうが おみやげの たべものを もって かえってきた')
  } else {
    for (let i = 0; i < 2; i++) this.spawnResource(x + i * 0.7, z, i ? 'stone' : 'wood', true)
    this.murmur('ききゅうが おみやげの しざいを もって かえってきた')
  }
}
