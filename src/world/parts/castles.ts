/** World.ts から分けた「castles」のメソッド。this は World（World.ts のクラスのつなぎの行から呼ばれる） */
/**
 * 中身：ほかの 地方の 城と 街道（2026-12-25・ぜんぶ 自動）。
 * - 味方の 拠点は 少しずつ その 地方の 城に 育つ（`Outpost.rooms`、形は regioncastle.ts）
 * - 城が 建つと、町から 石だたみの 街道が のびて いく（道すじは roads.ts。町に 近い 城から 1 本ずつ）
 * - つながると めぐみが 2 倍・住民が 道を あるいて 行き来する（`Creature.trip`）・旅人は 城へ ひとっとび
 */
import * as THREE from 'three'
import type { Creature, World } from '../World'
import { roadProps } from '../decor'
import { CASTLES, CASTLE_ROOMS, castleLv, castleR } from '../regioncastle'
import { ROAD_HALF, buildRoad, roadAt, routeTo, type Road, type Site } from '../roads'
import { PAVE } from '../street'
import type { Outpost } from './war'

/** 住民の 旅：道の 点の 列を たどる。seen = さいごに 前へ すすんだ 時刻（30 秒 すすめなければ あきらめる） */
export interface Trip { tile: number; pts: { x: number; z: number }[]; i: number; back: boolean; stay: number; seen: number }

/** 城の 部屋が 1 つ ふえる 秒・道が のびる 速さ（マス / 秒） */
const GROW = 80
const PAVE_SPEED = 0.25
const CHUNK = 6
/** 街灯の 間 */
const LAMP = 7
const near = (a: { x: number; z: number }, b: { x: number; z: number }, r: number) => Math.hypot(a.x - b.x, a.z - b.z) < r

export const outpostR = (op: Outpost) => castleR(castleLv(op.rooms), op.tile === 8)
/** その 地方の 味方の 城（拠点の 城か、落とした 敵の 城） */
const mine = (w: World, s: Site) => w.outposts.some((o) => o.tile === s.tile && o.owner === 'ally' && o.rooms > 0) || w.freed.some((f) => near(f, s, 6))
/** 町から その 道の はしまでの ひとつながり：道と、どこまで いるか */
function chain(r: Road, upto = r.len): { r: Road; upto: number }[] {
  return [...(r.parent ? chain(r.parent, r.at) : []), { r, upto }]
}
const roadKey = (w: World, r: Road) => w.stage.roads!.sites.find((s) => s.road === r)!.tile
const built = (w: World, r: Road) => w.roadLen[roadKey(w, r)] ?? 0

/** 町から その 地方の 城まで 街道が つながって いるか */
export function linked(this: World, tile: number): boolean {
  const s = this.stage.roads?.sites.find((o) => o.tile === tile)
  return !!s?.road && mine(this, s) && chain(s.road).every((c) => built(this, c.r) >= c.upto - 0.1)
}
/** つながって いる 城の 地方 */
export function links(this: World): number[] {
  return (this.stage.roads?.sites ?? []).filter((s) => this.linked(s.tile)).map((s) => s.tile)
}

/** 城の ようす（画面の ならび・おすと 行ける 所）。町の 地方と、だれの 城も 無い 所も ふくむ */
export function castleList(this: World) {
  return (this.stage.roads?.sites ?? []).map((s) => {
    const op = this.outposts.find((o) => o.tile === s.tile)
    const free = this.freed.some((f) => near(f, s, 6))
    const lv = free ? 4 : op?.owner === 'ally' ? castleLv(op.rooms) : 0
    const c = s.road ? chain(s.road) : []
    const total = c.reduce((n, o) => n + o.upto, 0)
    const done = c.reduce((n, o) => n + Math.min(o.upto, built(this, o.r)), 0)
    const foe = this.stage.foeStart && this.tileAt(this.stage.foeStart.x, this.stage.foeStart.z) === s.tile
    return { tile: s.tile, place: this.stage.tiles![s.tile].name, name: free ? 'もと てきの しろ' : this.castleSpec(s.tile)?.name ?? 'しろ', lv, linked: this.linked(s.tile), road: total ? done / total : 0, left: Math.ceil(total - done), owner: free ? 'ally' : (op?.owner ?? (foe ? 'foe' : 'none')) }
  })
}

/** 3×3 の 9 地方マップ情報（ファストトラベル UI 用） */
export function regionMap(this: World) {
  const tiles = this.stage.tiles
  if (!tiles?.length) return []
  const home = this.stage.start ? this.tileAt(this.stage.start.x, this.stage.start.z) : 6
  const foeTile = this.stage.foeStart ? this.tileAt(this.stage.foeStart.x, this.stage.foeStart.z) : -1
  const cur = this.tileAt(this.look.x, this.look.z)
  return tiles.map((t, i) => {
    const s = this.stage.roads?.sites.find((o) => o.tile === i)
    const op = this.outposts.find((o) => o.tile === i)
    const free = s ? this.freed.some((f) => near(f, s, 6)) : false
    const owner: 'home' | 'ally' | 'foe' | 'none' =
      i === home ? 'home' : free ? 'ally' : op ? op.owner : i === foeTile ? 'foe' : 'none'
    const lv = i === home ? this.vLv : free ? 4 : op?.owner === 'ally' ? castleLv(op.rooms) : 0
    return { tile: i, name: t.name, owner, linked: i === home || this.linked(i), lv, here: i === cur }
  })
}

/** 9 地方の どこへでも ファストトラベル（グリッチ演出＋効果音＋主人公・カメラ移動＋地方天気連動） */
export function fastTravel(this: World, tile: number) {
  const tiles = this.stage.tiles
  if (!tiles?.[tile]) return
  const st = this.stage.start
  const home = st ? this.tileAt(st.x, st.z) : -1
  let to: { x: number; z: number }
  if (tile === home && st) {
    const plaza = this.stage.street?.plaza ?? { x: st.x, z: st.z + 9 }
    to = { x: plaza.x, z: plaza.z + 1.9 }
  } else {
    const s = this.stage.roads?.sites.find((o) => o.tile === tile)
    if (s) {
      const f = this.freed.find((o) => near(o, s, 6))
      const d = f ? 9 : castleR(4) + 1.6
      to = { x: s.x + Math.sin(s.rot) * d, z: s.z + Math.cos(s.rot) * d }
    } else {
      to = { x: tiles[tile].ox, z: tiles[tile].oz }
    }
  }
  const p = this.nav.nearestStand(to.x, to.z, false) ?? to
  const y = this.stage.heightAt(p.x, p.z)
  this.hero.placeNear(p.x, p.z, y)
  this.hero.userMoved = true
  this.heroFollow = true
  this.follow = true
  this.look.set(p.x, y, p.z)
  this.warp = 0.65
  this.warpSwitched = true
  this.burst(p.x, y + 0.6, p.z, 'spark', 16, 2.6)
  this.onSfx('warp')
  if (this.stage.region) {
    const rg = this.stage.region(p.x, p.z)
    this.regionName = rg.name
    this.bannerText = { name: rg.name, sub: rg.sub }
    this.banner = 3.5
    this.regionStayT = 0
    this.setWeather(this.pickWeather(), true)
  }
}

/** 旅人を その 場所の そばへ（カメラも） */
export function heroTo(this: World, x: number, z: number) {
  const p = this.nav.nearestStand(x, z, false) ?? { x, z }
  const y = this.stage.heightAt(p.x, p.z)
  this.hero.placeNear(p.x, p.z, y)
  this.hero.userMoved = this.heroFollow = this.follow = true
  this.look.set(p.x, y, p.z)
  this.walk.snap = true
  this.burst(p.x, y + 0.6, p.z, 'spark', 14, 2.4)
}

/** 旅人を 城の 前へ（つながって いる 城だけ。tile = -1 は 町へ もどる） */
export function goCastle(this: World, tile: number) {
  const st = this.stage.start
  if (!st || (tile >= 0 && !this.linked(tile))) return
  const s = this.stage.roads?.sites.find((o) => o.tile === tile)
  const f = s && this.freed.find((o) => near(o, s, 6))
  const d = f ? 9 : castleR(4) + 1.6
  const plaza = this.stage.street?.plaza ?? { x: st.x, z: st.z + 9 }
  const to = s ? { x: s.x + Math.sin(s.rot) * d, z: s.z + Math.cos(s.rot) * d } : { x: plaza.x, z: plaza.z + 1.9 }
  const p = this.nav.nearestStand(to.x, to.z, false) ?? to
  this.hero.placeNear(p.x, p.z, this.stage.heightAt(p.x, p.z))
  this.hero.userMoved = true
  this.heroFollow = true
  this.follow = true
  this.look.set(p.x, this.stage.heightAt(p.x, p.z), p.z)
  this.burst(p.x, this.stage.heightAt(p.x, p.z) + 0.6, p.z, 'spark', 14, 2.4)
  this.onSfx('ok')
}

/** 1 秒ごと（updateWar から）：城が 育つ・道が のびる・旅に 出る */
export function updateCastles(this: World) {
  const plan = this.stage.roads
  if (!plan) return
  for (const op of this.outposts) {
    if (op.owner !== 'ally' || op.rooms >= CASTLE_ROOMS || !CASTLES[op.tile]) continue
    if ((op.grow += 1) < GROW) continue
    op.grow = 0
    const lv = castleLv(op.rooms)
    op.rooms++
    if (castleLv(op.rooms) === lv) continue
    this.mountOutpost(op)
    this.burst(op.x, this.stage.heightAt(op.x, op.z) + 2, op.z, 'spark', 14, 3)
    this.mark(op.x, op.z, 3)
    const c = this.castleSpec(op.tile)
    this.say(lv === 0 ? `${op.name}に「${c.name}」が たちはじめた！` : op.rooms >= CASTLE_ROOMS ? `「${c.name}」が かんせいした！` : `「${c.name}」が おおきく なった！`)
    this.onSfx('built')
  }
  // 育った 城（2 だんめ から）は 自分で 弓を うって まもる：2 秒ごとに いちばん 近い 敵へ
  for (const op of this.outposts) {
    if (op.owner !== 'ally' || castleLv(op.rooms) < 2 || (Math.floor(this.time) + op.tile) % 2) continue
    const foe = this.nearest({ x: op.x, z: op.z } as Creature, (c) => c.sp.temper === 'wild' && !this.ally(c) && !c.inside, outpostR(op) + 6)
    if (foe) this.towerShot(op, foe, 3 + op.rooms)
  }
  // 道：町に 近い 城から、いちばん 手前の できていない 所を のばす
  const next = plan.sites.filter((s) => s.road && mine(this, s) && !this.linked(s.tile))[0]
  if (next) {
    const c = chain(next.road!).find((o) => built(this, o.r) < o.upto - 0.1)!
    const k = roadKey(this, c.r)
    const from = built(this, c.r)
    if (!from && c.r === next.road) this.say(`${this.stage.tiles![next.tile].name}へ かいどうを のばしはじめた！`)
    const to = Math.min(c.upto, from + PAVE_SPEED)
    this.roadLen[k] = to
    // 先頭：石を しく 音と 土けむり（近くを 見て いる 時）
    const p = roadAt(c.r, to)
    if (Math.hypot(p.x - this.look.x, p.z - this.look.z) < 18) this.burst(p.x, this.stage.heightAt(p.x, p.z) + 0.15, p.z, 'cube', 2, 1.2)
    if (this.linked(next.tile)) {
      const s = next
      this.say(`${this.stage.tiles![s.tile].name}の「${this.castleList().find((o) => o.tile === s.tile)!.name}」と みちが つながった！`)
      this.mark(s.x, s.z, 5)
      this.ring(s.x + Math.sin(s.rot) * 4, s.z + Math.cos(s.rot) * 4, '#ffd23f', 3, 1.2)
      this.earn(30, s.x, s.z)
      this.onSfx('ok')
      this.stat('roads')
      this.tripT = 3
    }
  }
  this.mountRoads()
  this.tripT -= 1
}

/** できた ぶんの 石だたみと 街灯を 描く（かわった 所だけ 作りなおす） */
export function mountRoads(this: World) {
  const plan = this.stage.roads
  const era = this.townEra()
  const reset = this.roadEra !== era || this.roadPlan !== plan
  if (reset) {
    for (const m of this.roadMeshes.values()) {
      this.scene.remove(m)
      m.geometry.dispose()
    }
    this.roadMeshes.clear()
    this.roadCells.clear()
    this.roadEra = era
    this.roadPlan = plan ?? null
    this.roadLampN = -1
  }
  const lamps: { x: number; z: number; rot: number; sign?: boolean }[] = []
  for (const s of plan?.sites ?? []) {
    if (!s.road) continue
    const len = this.roadLen[s.tile] ?? 0
    for (let k = 0; k * CHUNK < len; k++) {
      const end = Math.min(len, (k + 1) * CHUNK)
      const id = `${s.tile}:${k}`
      const old = this.roadMeshes.get(id)
      const full = end >= Math.min(s.road.len, (k + 1) * CHUNK) - 0.01
      if (old && (old.userData.end >= end || (!full && end - old.userData.end < 1))) continue
      if (old) {
        this.scene.remove(old)
        old.geometry.dispose()
        this.roadMeshes.delete(id)
      }
      const m = buildRoad(s.road, k * CHUNK, end, PAVE[Math.min(9, Math.max(3, era)) - 1], this.stage.heightAt)
      if (!m) continue
      m.userData.end = end
      this.roadMeshes.set(id, m)
      this.scene.add(m)
      for (let q = k * CHUNK; q <= end; q += 0.4) {
        const p = roadAt(s.road, q)
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) this.roadCells.add(Math.floor(p.x + a * ROAD_HALF * 0.7) * 1000 + Math.floor(p.z + b * ROAD_HALF * 0.7))
      }
    }
    const put = (q: number, side: number, sign = false) => {
      const p = roadAt(s.road!, q)
      const o = (ROAD_HALF + 0.35) * side
      lamps.push({ x: p.x + p.nx * o, z: p.z + p.nz * o, rot: Math.atan2(-p.nx * side, -p.nz * side), sign })
    }
    // 分かれ道に 道しるべ・あとは 街灯を 互いちがいに
    if (len > 2.5) put(2.2, 1, true)
    for (let q = 5, i = 0; q < Math.min(len, s.road.len - 1); q += LAMP, i++) put(q, i % 2 ? 1 : -1)
  }
  const n = lamps.length * 2 + (this.high ? 1 : 0)
  if (n === this.roadLampN) return
  this.roadLampN = n
  if (this.roadProps) {
    this.scene.remove(this.roadProps)
    this.roadProps.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
    this.roadProps = null
  }
  if (!lamps.length) return
  this.roadProps = roadProps(lamps, this.stage.heightAt)
  this.scene.add(this.roadProps)
}

/** 道の 石だたみの 上か（住民と 旅人が 速く 歩ける・けものみちを 描かない） */
export function onRoad(this: World, x: number, z: number) {
  return this.roadCells.has(Math.floor(x) * 1000 + Math.floor(z))
}

/** 旅の 考え（squadThink の 頭から）。true = 行動を きめた */
export function tripThink(this: World, c: Creature): boolean {
  const t = c.trip
  if (!t) return startTrip(this, c)
  if (c.hunger < 12 || c.energy < 8 || c.hp < c.maxHp * 0.35 || !this.linked(t.tile) || (t.seen > 0 && this.time - t.seen > 30)) {
    c.trip = null
    return false
  }
  // たどりついた：すこし 休んで ごちそうに なり、おみやげを もって 帰る
  if (t.i >= t.pts.length) {
    if (t.back) {
      const s = CASTLES[t.tile]
      this.say(`${this.nm(c)}が たびから かえった。おみやげは「${s?.gift ?? 'てきの たから'}」`)
      this.earn(4, c.x, c.z)
      this.spawnResource(c.x, c.z, undefined, true)
      this.dropFood(c.x + 0.6, c.z)
      c.trip = null
      this.setState(c, 'happy', 1.6)
      return true
    }
    if (!t.stay) {
      c.hunger = Math.min(100, c.hunger + 55)
      c.energy = Math.min(100, c.energy + 35)
      c.hp = c.maxHp
      this.lifeNote(c, `${this.stage.tiles![t.tile].name}の しろまで たびを した`)
      this.setState(c, 'happy', 2)
      t.stay = 1
      return true
    }
    if (t.stay++ < 4) {
      this.setState(c, 'idle', 2.5)
      return true
    }
    t.back = true
    t.i = 0
    t.seen = 0
    t.pts = [...t.pts].reverse()
  }
  // いちばん 近い 点まで すすんだ ことに して、その 5 マス ほど 先へ
  let i = t.i
  let bd = 4
  for (let k = t.i; k < Math.min(t.pts.length, t.i + 16); k++) {
    const d = Math.hypot(t.pts[k].x - c.x, t.pts[k].z - c.z)
    if (d < bd) {
      bd = d
      i = k
    }
  }
  if (i > t.i || !t.seen) t.seen = this.time
  t.i = i
  const end = t.pts[t.pts.length - 1]
  if (Math.hypot(end.x - c.x, end.z - c.z) < 1.8) {
    t.i = t.pts.length
    t.seen = 0
    return this.tripThink(c)
  }
  const q = Math.min(t.pts.length - 1, i + 5)
  c.tx = t.pts[q].x + (Math.random() - 0.5) * 0.6
  c.tz = t.pts[q].z + (Math.random() - 0.5) * 0.6
  this.setState(c, 'campaign', 7)
  return true
}

/** ひまな おとなが ときどき 旅に 出る（いちどに 2 匹まで・とどく だけの おなかが ある 時） */
function startTrip(w: World, c: Creature): boolean {
  if (w.tripT > 0 || !w.ally(c) || c === w.pet || c.grow > 0 || c.sp.tier < 2 || c.inside || c.hunger < 45 || c.energy < 45 || c.carry || w.army) return false
  if (w.creatures.filter((o) => o.trip).length >= 2) return false
  const st = w.stage.start!
  if (!near(c, st, 24)) return false
  const go = w.links().filter((k) => {
    const s = w.stage.roads!.sites.find((o) => o.tile === k)!
    const len = 26 + chain(s.road!).reduce((n, o) => n + o.upto, 0)
    return c.hunger > 14 + (len / Math.max(0.6, c.sp.speed * 1.3)) * 0.5
  })
  if (!go.length) return false
  const tile = go[Math.floor(Math.random() * go.length)]
  const s = w.stage.roads!.sites.find((o) => o.tile === tile)!
  const road = w.stage.street!
  const pts: { x: number; z: number }[] = []
  for (let q = 0; q < road.east; q += 1) pts.push(road.at(q))
  c.trip = { tile, pts: [...pts, ...routeTo(s.road!)].map((p) => ({ x: p.x, z: p.z })), i: 0, back: false, stay: 0, seen: 0 }
  // 城壁の 中の まよい道から でも 近い 点から はじめる
  let bd = 1e9
  c.trip.pts.slice(0, 20).forEach((p, i) => {
    const d = Math.hypot(p.x - c.x, p.z - c.z)
    if (d < bd) {
      bd = d
      c.trip!.i = i
    }
  })
  w.tripT = 40
  w.murmur(`${w.nm(c)}が ${w.stage.tiles![tile].name}へ たびに でた`)
  return w.tripThink(c)
}
