/** World.ts から分けた「war」のメソッド。this は World（World.ts のクラスのつなぎの行から呼ばれる） */
/**
 * 中身：大きな世界の 戦争（2026-11-15・ぜんぶ 自動）。
 * - 味方の 森と 敵の いせきの ほかの 7 地方の まんなかに 拠点（`Outpost`）。はじめは だれの 物でもなく、その 地方の 敵が まもる
 * - 味方と 敵は ときどき 自分の 城から 部隊（`Creature.squad`）を 出して、自分の 陣地の となりの 拠点を 攻める
 * - 拠点の そばに 相手が いない まま 15 秒 いると とれる（旗の 色が かわる）。相手が 来れば とりかえされる
 * - 味方の 拠点：その 地方の 資材・食べ物が 町に とどき、その 系統の 子も ひっこしてくる / 敵の 拠点：敵の 城が はやく 育つ
 */
import { inMaze } from '../mazes'
import * as THREE from 'three'
import { armyBoss, armyMember, type EggKind, type SpeciesId } from '../monsters'
import type { World } from '../World'
import { Creature, type TownRing } from '../World'
import { keepRadius } from './village'
import { outpostR } from './castles'
import { mergeStatic } from '../eras'
import { buildRegionCastle, castleLv, CASTLE_ROOMS } from '../regioncastle'

export type Side = 'ally' | 'foe' | 'none'
/** rooms = その 地方の 城の 育ち（castles.ts・0 = さく だけ）、grow = つぎの 部屋までの 数え、rot = 正面の 向き */
export interface Outpost { tile: number; x: number; z: number; owner: Side; hold: number; mesh: THREE.Group | null; name: string; rooms: number; grow: number; rot: number }

/** 味方の 町に なった 昔の 敵の 町（城の 形と へい） */
export interface Freed { x: number; z: number; era: number; rooms: number; rings: TownRing[] }

const CAPTURE = 15
/** いせき（はじめの 敵の 城の 地方）には 拠点を 置かない */
const RUINS = 2
/** 部隊の 行き先の 番号：敵の 城を 攻める（味方）/ 城を 守る（敵） */
const SIEGE = 99
const DEFEND = 98
/** 勝った あとの 平和（秒）。その あと べつの 地方に 新しい 敵の 町が 生まれる */
const PEACE = 20 * 60
const near = (a: { x: number; z: number }, b: { x: number; z: number }, r: number) => Math.hypot(a.x - b.x, a.z - b.z) < r
const adj = (a: number, b: number) => Math.abs((a % 3) - (b % 3)) + Math.abs(Math.floor(a / 3) - Math.floor(b / 3)) === 1

/** 地方の 番号（0〜8） */
export function tileAt(this: World, x: number, z: number) {
  const t = this.stage.tiles
  if (!t) return -1
  let best = 0
  let bd = Infinity
  t.forEach((o, i) => {
    const d = Math.max(Math.abs(o.ox - x), Math.abs(o.oz - z))
    if (d < bd) {
      bd = d
      best = i
    }
  })
  return best
}

/** 大きな世界を 読んだ 時：拠点を 置く（持ち主は セーブから） */
export function setupWar(this: World, saved?: Record<string, Side>) {
  for (const o of this.outposts) if (o.mesh) this.scene.remove(o.mesh)
  this.outposts = []
  const t = this.stage.tiles
  if (!t || !this.stage.start) return
  const home = this.tileAt(this.stage.start.x, this.stage.start.z)
  const foe = this.stage.foeStart ? this.tileAt(this.stage.foeStart.x, this.stage.foeStart.z) : -1
  const freedTiles = this.freed.map((f) => this.tileAt(f.x, f.z))
  t.forEach((o, i) => {
    if (i === home) return
    // 城の 場所は 地形から 決まって いる（いつも 同じ）。平らな 所が 無い 地方だけ 近くの 空いた 所
    const site = this.stage.roads?.sites.find((q) => q.tile === i)
    const p = site ?? this.freePos(0, o.ox, o.oz, 7)
    // 敵の 城・落とした 城と 同じ 場所には 置かない（同じ 地方でも はなれて いれば のこる）
    if ((i === foe || freedTiles.includes(i)) && (i === RUINS || !site || [this.stage.foeStart, ...this.freed].some((f) => f && near(f, p, 13)))) return
    if (Math.hypot(p.x - o.ox, p.z - o.oz) > 12) return
    const s = saved?.[i]
    const op: Outpost = { tile: i, x: p.x, z: p.z, owner: s === 'ally' || s === 'foe' ? s : 'none', hold: 0, mesh: null, name: o.name, rooms: s === 'ally' || s === 'foe' ? Math.min(CASTLE_ROOMS, this.savedRooms[i] ?? 0) : 0, grow: 0, rot: site?.rot ?? 0 }
    this.outposts.push(op)
    this.mountOutpost(op)
  })
  this.mountRoads()
}

/** 拠点の 形：石の 台・くいの さく・旗（持ち主の 色） */
export function mountOutpost(this: World, op: Outpost) {
  if (op.mesh) {
    this.scene.remove(op.mesh)
    op.mesh.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
  }
  this.castleObs = this.outposts.filter((o) => o.rooms > 0).map((o) => ({ x: o.x, z: o.z, r: outpostR(o), water: false }))
  this.wallVer++
  if (op.rooms > 0) {
    const flag = op.owner === 'foe' ? '#c8404a' : '#4a8adf'
    const lam = (k: string) => this.sharedLam(k)
    const pack = this.castlePack(op.tile)
    const c = pack ? mergeStatic(pack.castle.build(castleLv(op.rooms), flag, lam)) : buildRegionCastle(op.tile, castleLv(op.rooms), flag, lam)
    if (pack && op.tile === 8) c.scale.setScalar(0.72)
    c.position.set(op.x, this.stage.heightAt(op.x, op.z) - 0.05, op.z)
    c.rotation.y = op.rot
    this.scene.add(c)
    op.mesh = c
    return
  }
  const g = new THREE.Group()
  const col = op.owner === 'ally' ? '#4a8adf' : op.owner === 'foe' ? '#c8404a' : '#b8b0a0'
  const stone = this.sharedLam('#9a958c')
  const wood = this.sharedLam('#7a5a3a')
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.3, 8), stone)
  base.position.y = 0.15
  g.add(base)
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2
    if (i === 2) continue // 入口
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.9 + (i % 2) * 0.2, 5), wood)
    st.position.set(Math.cos(a) * 1.9, 0.45, Math.sin(a) * 1.9)
    g.add(st)
  }
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 3.2, 6), wood)
  pole.position.y = 1.6
  g.add(pole)
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.04), this.lam(col))
  flag.position.set(0.48, 2.85, 0)
  flag.name = 'flag'
  g.add(flag)
  g.position.set(op.x, this.stage.heightAt(op.x, op.z) - 0.05, op.z)
  this.scene.add(g)
  op.mesh = g
}

/** 味方が もっている 拠点の 地方の 系統（ひっこしの 子が くる） */
export function ownedFamilies(this: World): EggKind[] {
  return this.outposts.filter((o) => o.owner === 'ally').map((o) => this.stage.region!(o.x, o.z).family)
}

/** その 陣地の となりで、まだ じぶんの でない 拠点（近い 順） */
function targets(w: World, side: 'ally' | 'foe') {
  const st = side === 'ally' ? w.stage.start! : w.stage.foeStart
  if (!st) return []
  const homeTile = w.tileAt(st.x, st.z)
  // 味方の 町に なった 昔の 敵の 町の 地方も 味方の 陣地
  const mine = [homeTile, ...(side === 'ally' ? w.freed.map((f) => w.tileAt(f.x, f.z)) : []), ...w.outposts.filter((o) => o.owner === side).map((o) => o.tile)]
  return w.outposts
    // 完成した 味方の 城は とられない（育てた 物が 放っておいて なくならない）
    .filter((o) => o.owner !== side && !(side === 'foe' && o.rooms >= CASTLE_ROOMS) && mine.some((m) => m === o.tile || adj(m, o.tile)))
    .sort((a, b) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(b.x - st.x, b.z - st.z))
}

/** 1 秒ごと：部隊を 出す・拠点を とる・とった 拠点の めぐみ */
export function updateWar(this: World, dt: number) {
  if (!this.outposts.length) return
  this.warT -= dt
  if (this.warT > 0) return
  this.warT = 1
  const allies = this.creatures.filter((c) => this.ally(c) && this.alive(c))
  updateFreed(this, allies)
  const fs0 = this.stage.foeStart
  // 平和：敵の 町が 無い 間。時間が たつと べつの 地方に 新しい 敵の 町
  if (!fs0) {
    if ((this.warPeace -= 1) <= 0) this.newFoe()
  } else updateSiege(this, allies, fs0)
  // 味方の 部隊：おとなが 3 匹 から。1 匹は 町に のこす
  if ((this.allySquadT -= 1) <= 0) {
    this.allySquadT = 100 + Math.random() * 60
    const tg = targets(this, 'ally')[0]
    // 2026-11-17：おなかと ねむけに 余裕の ある 子だけ（すぐ 帰って しまい、部隊が 10 秒で ばらけていた）
    const free = allies.filter((c) => c !== this.pet && c.grow === 0 && !c.trip && c.sp.tier >= 2 && c.hp > c.maxHp * 0.6 && c.hunger > 30 && c.energy > 30 && (c.squad ?? -1) < 0)
    // 城攻め：敵の 城の となりの 拠点を もっていて、敵の 城が 育っている 時。ほかに とる 拠点が あっても 6 わりは 城へ
    if (siegeReady(this) && free.length >= 3 && !this.army && (!tg || Math.random() < 0.6)) {
      const n = Math.min(6, free.length - 1)
      free.sort((a, b) => b.atk - a.atk)
      for (const c of free.slice(0, n)) {
        this.dropCarry(c, true)
        if (c.res) c.res.taken = null
        c.res = null
        c.site = null
        c.squad = SIEGE
        this.setState(c, 'idle', 0.2)
      }
      this.say(`てきの しろへ ${n}ひきで そうこうげき！`)
      this.mark(this.stage.start!.x, this.stage.start!.z, 3)
      this.onSfx('alarm')
    } else if (tg && free.length >= 3 && !this.army) {
      const n = Math.min(5, free.length - 1)
      free.sort((a, b) => b.atk - a.atk)
      for (const c of free.slice(0, n)) {
        this.dropCarry(c, true)
        if (c.res) c.res.taken = null
        c.res = null
        c.site = null
        c.squad = this.outposts.indexOf(tg)
        this.setState(c, 'idle', 0.2)
      }
      this.say(`${tg.name}の きょてんへ ${n}ひきの ぶたいが しゅつじん！`)
      this.mark(this.stage.start!.x, this.stage.start!.z, 3)
    }
  }
  // 敵の 部隊：敵の 城の 大きさで ふえる（生きている 部隊は 10 ぴきまで）
  if ((this.foeSquadT -= 1) <= 0) {
    this.foeSquadT = 150 + Math.random() * 70
    const tg = targets(this, 'foe')[0]
    const alive = this.creatures.filter((c) => c.squadFoe && this.alive(c)).length
    if (tg && this.stage.foeStart && alive < 10 && this.foeWorkers() > 0) {
      const fs = this.stage.foeStart!
      const n = Math.min(10 - alive, 2 + Math.floor((this.foeRooms[this.stageIndex] ?? 0) / 4))
      const ti = this.outposts.indexOf(tg)
      const a0 = Math.atan2(tg.z - fs.z, tg.x - fs.x)
      for (let i = 0; i < n; i++) {
        const p = this.freePos(0, fs.x + Math.cos(a0) * 8, fs.z + Math.sin(a0) * 8, 3)
        const c = this.spawn(armyMember(this.regionId(tg.x, tg.z), 1) as SpeciesId, 'wild', p.x, p.z)
        c.squad = ti
        c.squadFoe = true
      }
      if (tg.owner === 'ally' || near(tg, this.look, 30)) this.say(`てきの ぶたいが ${tg.name}の きょてんへ むかった…`)
    }
  }
  // 拠点の とりあい
  for (const op of this.outposts) {
    // 城が 大きい ほど まわりが 広く、とられにくい
    const R = Math.max(4, outpostR(op) + 2.6)
    const A = allies.filter((c) => near(c, op, R)).length
    const F = this.creatures.filter((c) => this.alive(c) && c.sp.temper === 'wild' && near(c, op, R)).length
    const FS = this.creatures.filter((c) => this.alive(c) && c.squadFoe && near(c, op, R)).length
    let to: Side | null = null
    if (A > 0 && F === 0 && op.owner !== 'ally') to = 'ally'
    else if (FS > 0 && A === 0 && op.owner !== 'foe' && op.rooms < CASTLE_ROOMS) to = 'foe'
    if (!to) {
      op.hold = Math.max(0, op.hold - 1 / CAPTURE)
      continue
    }
    op.hold += (to === 'ally' ? Math.min(3, A) : Math.min(3, FS)) / CAPTURE / (to === 'foe' ? 1 + op.rooms * 0.3 : 1)
    // 拠点争奪の視覚演出（3 秒ごとに制圧リング＋中央戦場では激突時にボス降臨チャンス）
    if (Math.floor(this.time) % 3 === 0) {
      this.ring(op.x, op.z, to === 'ally' ? '#4a8adf' : '#ff4d6d', 2.2 + op.hold * 2.0, 0.85)
    }
    if (op.tile === 4 && A > 0 && FS > 0 && !this.creatures.some((c) => c.sp.boss && this.alive(c)) && Math.random() < 0.04) {
      const bp = this.freePos(0, op.x, op.z, 5)
      const bossId = armyBoss(this.regionId(op.x, op.z), Math.max(3, Math.floor(this.time / 180)))
      const b = this.spawn(bossId, 'wild', bp.x, bp.z)
      b.squad = this.outposts.indexOf(op)
      b.squadFoe = true
      this.say(`まんなかの おかの せんじょうに ボス「${b.sp.name}」が あらわれた！`)
      this.mark(bp.x, bp.z, 4)
      this.onSfx('boss')
    }
    if (op.hold < 1) continue
    op.hold = 0
    const before = op.owner
    op.owner = to
    // とられると 城が すこし こわれる（とりかえせば また 育つ）
    if (before === 'ally' && op.rooms > 1) op.rooms--
    op.grow = 0
    this.mountOutpost(op)
    this.mark(op.x, op.z, 3)
    this.onSfx(to === 'ally' ? 'win' : 'alarm')
    if (to === 'ally') {
      this.say(`${op.name}の きょてんを とった！ ${this.stage.region!(op.x, op.z).family === 'bird' ? '' : ''}めぐみが まちに とどく`)
      this.stat('outposts')
      this.earn(20, op.x, op.z)
      // 部隊は 町へ かえる
      // 2026-11-17：とった 部隊は 1 分 ほど その 拠点に のこって まもる（すぐ 帰ると 敵に とりかえされて いた）
      for (const c of allies) if (c.squad === this.outposts.indexOf(op)) {
        c.garrison = this.time + 60
        this.lifeNote(c, `${op.name}の きょてんを とった`)
      }
    } else this.say(before === 'ally' ? `${op.name}の きょてんを てきに とられた…` : `てきが ${op.name}の きょてんを とった`)
  }
  this.updateCastles()
  // めぐみ：60 秒ごとに 味方の 拠点 1 つにつき 資材 1 つと 食べ物 1 つを 町の そばに。敵の 拠点は 敵の 城を 育てる
  if ((this.boonT -= 1) <= 0) {
    this.boonT = 60
    const t = this.townCenter()
    // 味方の 町に なった 昔の 敵の 町：部屋の 多さで 資材・食べ物・コイン（拠点 より 多い）
    for (const f of this.freed) {
      const n = 1 + Math.floor(f.rooms / 6)
      for (let k = 0; k < n; k++) {
        this.spawnResource(t.x + (Math.random() - 0.5) * 10, t.z + (Math.random() - 0.5) * 10, undefined, true)
        this.dropFood(t.x + (Math.random() - 0.5) * 8, t.z + (Math.random() - 0.5) * 8)
      }
      this.coins += 2 + n
    }
    for (const op of this.outposts) {
      // 街道で つながった 城からは 2 倍
      if (op.owner === 'ally') for (let k = this.linked(op.tile) ? 2 : 1; k > 0; k--) {
        this.spawnResource(t.x + (Math.random() - 0.5) * 10, t.z + (Math.random() - 0.5) * 10, undefined, true)
        this.dropFood(t.x + (Math.random() - 0.5) * 8, t.z + (Math.random() - 0.5) * 8)
      } else if (op.owner === 'foe' && Math.random() < 0.3) this.foeT = Math.min(this.foeT, 1)
    }
  }
}

/** 部隊の 子の 考え（think の 頭から）：とちゅうの 敵と たたかい、拠点まで 行って まもる。true = 行動を きめた */
export function squadThink(this: World, c: Creature): boolean {
  const i = c.squad ?? -1
  if (i < 0) return this.tripThink(c) || visitFreed(this, c)
  c.trip = null
  if (i === SIEGE || i === DEFEND) return siegeThink(this, c, i === DEFEND)
  const op = this.outposts[i]
  const mine: Side = c.squadFoe ? 'foe' : 'ally'
  // とれた（味方の 部隊は しばらく まもって から 町へ かえる）・拠点が ない
  if (!op || (mine === 'ally' && op.owner === 'ally' && (c.garrison ?? 0) <= this.time)) {
    c.squad = -1
    c.garrison = 0
    return false
  }
  if (mine === 'ally' && (c.hp < c.maxHp * 0.3 || c.hunger < 8 || c.energy < 6)) {
    c.squad = -1
    return false
  }
  const foe = this.nearest(c, (o) => (mine === 'ally' ? o.sp.temper === 'wild' && !o.inside : this.ally(o)), 7)
  if (foe) {
    c.foe = foe
    this.setState(c, 'hunt', 8)
    return true
  }
  // 城が あれば その まわり（来た 向き）に 立つ
  const cr = outpostR(op)
  if (!near(c, op, cr + 2.4)) {
    const a = Math.atan2(c.z - op.z, c.x - op.x) + (Math.random() - 0.5) * 0.8
    const r = cr ? cr + 1 + Math.random() * 0.6 : Math.random() * 1.6
    c.tx = op.x + Math.cos(a) * r
    c.tz = op.z + Math.sin(a) * r
    this.setState(c, 'campaign', 30)
    return true
  }
  // 敵の 部隊は とった あとも しばらく まもる
  this.setState(c, 'idle', 2 + Math.random() * 2)
  return true
}

/** 町の まんなかの 情報ウィンドウに 出す 戦況 */
export function warLine(this: World) {
  if (!this.outposts.length) return ''
  const a = this.outposts.filter((o) => o.owner === 'ally').length
  const f = this.outposts.filter((o) => o.owner === 'foe').length
  const sg = this.siegeHp !== null ? `・しろぜめ のこり ${Math.ceil((this.siegeHp / this.siegeMax) * 100)}%` : ''
  const pc = !this.stage.foeStart ? `・へいわ（あと ${Math.max(1, Math.ceil(this.warPeace / 60))}ふん）` : ''
  return `きょてん みかた ${a}・てき ${f}・のこり ${this.outposts.length - a - f}${sg}${pc}`
}

// ---------------------------------------------------------------------
// 戦争の 決着（2026-11-17）：敵の 城を 攻め落とす → 敵の 町は 味方の 2 つめの 町 → 平和 → べつの 地方に 新しい 敵。味方の 負けは 無い

/** 城攻めが できるか：敵の 城の となりの 拠点を 味方が もっていて、敵の 城に 部屋が 3 つ 以上 */
function siegeReady(w: World) {
  const fs = w.stage.foeStart
  if (!fs || (w.foeRooms[w.stageIndex] ?? 0) < 3) return false
  const ft = w.tileAt(fs.x, fs.z)
  const mine = [...w.freed.map((f) => w.tileAt(f.x, f.z)), ...w.outposts.filter((o) => o.owner === 'ally').map((o) => o.tile)]
  // となり（ななめも：まんなかの 丘は 敵の 城と かどで 接して いる）
  return mine.some((m) => adj(m, ft) || (Math.abs((m % 3) - (ft % 3)) === 1 && Math.abs(Math.floor(m / 3) - Math.floor(ft / 3)) === 1))
}

/** 敵の 城の あたりの 半径 */
const foeR = (w: World) => keepRadius(w.foeEra(), w.foeRooms[w.stageIndex] ?? 0)
/** 城攻めで たたく 所の 半径：城壁が あれば いちばん 外の 城壁（中へは 入れない）、無ければ 城の かべ */
const hitR = (w: World) => Math.max(foeR(w), ...(w.foeWalls[w.stageIndex] ?? []).filter((r) => r.built > 0).map((r) => r.r + 0.6))

/** 1 秒ごと：城を たたいている 味方の 分だけ 城の 体力を けずる・敵は 守りを 出す・0 で 勝ち */
function updateSiege(w: World, allies: Creature[], fs: { x: number; z: number }) {
  const squad = allies.filter((c) => c.squad === SIEGE)
  const hitters = squad.filter((c) => c.state === 'siege')
  if (!squad.length) {
    // だれも 攻めて いない 間は ゆっくり なおる
    // 2026-11-17：なおるのは ゆっくり（20 分ほどで もとどおり）。何回かの 攻撃で けずりきれる ように
    if (w.siegeHp !== null && (w.siegeHp += w.siegeMax * 0.0008) >= w.siegeMax) w.siegeHp = null
    return
  }
  if (w.siegeHp === null) {
    w.siegeMax = 260 + (w.foeRooms[w.stageIndex] ?? 0) * 70
    w.siegeHp = w.siegeMax
    w.siegeSay = 4
    w.defendT = 6
  }
  // 守り：攻められて いる 間、敵の 城から 守りを 出す
  const near7 = squad.some((c) => near(c, fs, hitR(w) + 9))
  if (near7 && (w.defendT -= 1) <= 0) {
    // 2026-11-17：20 秒ごとに 1 匹・4 匹まで（多いと 小さな 部隊が 守りと たたかう だけで 城に とどかなかった）
    w.defendT = 20
    const alive = w.creatures.filter((c) => c.squad === DEFEND && w.alive(c)).length
    for (let k = 0; k < 1 && alive + k < 4; k++) {
      const a = Math.random() * Math.PI * 2
      const p = w.freePos(0, fs.x + Math.cos(a) * (foeR(w) + 1.5), fs.z + Math.sin(a) * (foeR(w) + 1.5), 2)
      const c = w.spawn(armyMember(w.regionId(fs.x, fs.z), 1) as SpeciesId, 'wild', p.x, p.z)
      c.squad = DEFEND
      c.squadFoe = true
    }
  }
  if (!hitters.length) return
  w.siegeHp -= hitters.reduce((s, c) => s + c.atk * 0.45, 0)
  w.mark(fs.x, fs.z, 2)
  // 4 分の 3・半分・4 分の 1 で 知らせる
  const q = Math.ceil((w.siegeHp / w.siegeMax) * 4)
  if (q < w.siegeSay && q >= 1) {
    w.siegeSay = q
    w.say(['', 'てきの しろは あと すこし！', 'てきの しろの かべが はんぶん くずれた！', 'てきの しろの かべに ひびが 入った！'][q])
    w.onSfx('boom')
  }
  if (w.siegeHp <= 0) w.conquer()
}

/** 城攻めの 部隊（味方）と 城の 守り（敵）の 考え */
function siegeThink(w: World, c: Creature, defend: boolean): boolean {
  const fs = w.stage.foeStart
  if (!fs) {
    c.squad = -1
    return false
  }
  if (defend) {
    const foe = w.nearest(c, (o) => w.ally(o) && !o.inside, 10)
    if (foe) {
      c.foe = foe
      w.setState(c, 'hunt', 8)
      return true
    }
    if (!near(c, fs, foeR(w) + 4)) {
      c.tx = fs.x + (Math.random() - 0.5) * 3
      c.tz = fs.z + (Math.random() - 0.5) * 3
      w.setState(c, 'campaign', 20)
      return true
    }
    w.setState(c, 'idle', 1.5 + Math.random() * 2)
    return true
  }
  // 味方：弱ったら 帰る・城が 小さく なりすぎたら（部屋 3 未満）やめる
  if (c.hp < c.maxHp * 0.3 || c.hunger < 8 || c.energy < 6 || (w.foeRooms[w.stageIndex] ?? 0) < 1) {
    c.squad = -1
    return false
  }
  const foe = w.nearest(c, (o) => o.sp.temper === 'wild' && !o.inside, 6)
  if (foe) {
    c.foe = foe
    w.setState(c, 'hunt', 8)
    return true
  }
  // 城の かべの 手前（自分の いる 向き）まで 行って たたく
  const d = Math.hypot(c.x - fs.x, c.z - fs.z) || 1
  const r = hitR(w) + 1.1
  if (d > r + 1.4) {
    c.tx = fs.x + ((c.x - fs.x) / d) * r
    c.tz = fs.z + ((c.z - fs.z) / d) * r
    w.setState(c, 'campaign', 30)
    return true
  }
  w.setState(c, 'siege', 3 + Math.random() * 2)
  return true
}

/** 勝ち：敵の 町は 味方の 2 つめの 町に なり、敵の 部隊は いなくなる。拠点は ぜんぶ 味方。しばらく 平和 */
export function conquer(this: World) {
  const fs = this.stage.foeStart
  if (!fs) return
  const here = this.stageIndex
  this.freed.push({ x: fs.x, z: fs.z, era: this.foeEra(), rooms: this.foeRooms[here] ?? 0, rings: this.foeWalls[here] ?? [] })
  if (this.freed.length > 4) this.freed.shift()
  this.foeRooms[here] = 0
  this.foeWalls[here] = []
  delete this.foePath[here]
  this.siegeHp = null
  this.warPeace = PEACE
  this.foeGone = true
  this.foeBase = null
  this.stage.foeStart = undefined
  // 敵の 部隊と 城の まわりの 敵は にげて いなくなる
  for (const c of [...this.creatures]) {
    if (c.squadFoe || (c.team === 'wild' && c.sp.temper === 'wild' && near(c, fs, 14))) {
      this.burst(c.x, this.ground(c) + 0.4, c.z, 'spark', 5, 2)
      this.remove(c)
      this.creatures.splice(this.creatures.indexOf(c), 1)
    } else if (c.squad === SIEGE) {
      c.squad = -1
      this.lifeNote(c, 'てきの しろを おとした')
      this.setState(c, 'happy', 2.5)
    }
  }
  for (const op of this.outposts) {
    if (op.owner !== 'ally') {
      op.owner = 'ally'
      op.hold = 0
      this.mountOutpost(op)
    }
  }
  this.mountWalls()
  this.say('てきの しろを おとした！ せんそうに かった！ てきの まちは みかたの まちに なった')
  // 見せ場：落とした 城の 上に 花火と 輪・「しょうり！」、味方の 町は おまつり
  this.victoryT = 9
  this.ring(fs.x, fs.z, '#ffd23f', 6, 1.4)
  this.popups.push({ pos: new THREE.Vector3(fs.x, this.stage.heightAt(fs.x, fs.z) + 6.5, fs.z), text: 'しょうり！', color: '#ffd23f', t: 0, big: true })
  this.festivalCd = 0
  this.festival = null
  this.startFestival()
  this.mark(fs.x, fs.z, 5)
  this.onSfx('victory')
  this.earn(150, fs.x, fs.z)
  this.stat('conquests')
  this.wallVer++
}

/** 平和の おわり：味方の 町から いちばん 遠い 陸の 地方に 新しい 敵の 町（その 地方の 味方の 城は のこる） */
export function newFoe(this: World) {
  const st = this.stage.start
  if (!st || this.stage.foeStart) return
  const c = this.outposts
    .filter((o) => this.stage.region!(o.x, o.z).family !== 'water')
    .sort((a, b) => Math.hypot(b.x - st.x, b.z - st.z) - Math.hypot(a.x - st.x, a.z - st.z))
    .find((o) => this.foeSpot(o))
  if (!c) {
    this.warPeace = PEACE
    return
  }
  for (const k of this.creatures) if ((k.squad ?? -1) >= 0) k.squad = -1
  // 育てた 城は のこす：同じ 地方の、城と 街道から はなれた 平らな 所に きずく。場所が 無ければ 平和が つづく
  const spot = this.foeSpot(c)
  if (!spot) {
    this.warPeace = PEACE
    return
  }
  this.foeBase = spot
  this.foeGone = false
  this.stage.foeStart = this.foeBase
  this.foeRooms[this.stageIndex] = 1
  this.foeSquadT = 300
  this.allySquadT = Math.max(this.allySquadT, 200)
  this.mountWalls()
  this.say(`${c.name}に あたらしい てきが しろを きずきはじめた…`)
  this.mark(c.x, c.z, 4)
  this.onSfx('alarm')
}

/** 新しい 敵の 町を きずける 所（拠点の 城から 14 マス 以上・街道と ほかの 城から 7 マス 以上・平ら） */
export function foeSpot(this: World, op: Outpost): { x: number; z: number } | null {
  const h = this.stage.heightAt
  const o0 = this.stage.tiles![op.tile]
  let best: { x: number; z: number } | null = null
  let bd = 0
  for (let dx = -16; dx <= 16; dx += 2)
    for (let dz = -16; dz <= 16; dz += 2) {
      const x = o0.ox + dx
      const z = o0.oz + dz
      const d = Math.hypot(x - op.x, z - op.z)
      if (d < 14 || d <= bd || (this.stage.roads?.sd(x, z) ?? 9) < 7 || this.mazes.some((m) => inMaze(m, x, z, 9))) continue
      const y = h(x, z)
      let ok = !this.stage.obstacles.some((o) => (o.water || o.r > 0.9) && Math.hypot(o.x - x, o.z - z) < o.r + 4.5)
      for (let q = 0; ok && q < 16; q++) ok = Math.abs(h(x + Math.cos(q * 0.785) * (q < 8 ? 2.4 : 4.6), z + Math.sin(q * 0.785) * (q < 8 ? 2.4 : 4.6)) - y) < 0.6
      if (!ok || !this.nav.findPath(op.x, op.z + outpostR(op) + 1, x, z, false)) continue
      best = { x, z }
      bd = d
    }
  return best
}

/** loadStage：セーブの とおりに 敵の 城の 場所を 入れる（平和なら 敵の 町は 無い） */
export function applyWarSave(this: World) {
  if (!this.stage.tiles) return
  if (this.foeGone) this.stage.foeStart = undefined
  else if (this.foeBase) this.stage.foeStart = this.foeBase
}

/** 城攻めの ゲージ（0〜1。攻めて いなければ null）と 敵の 城の 場所 */
export function siegeBar(this: World) {
  const fs = this.stage.foeStart
  return this.siegeHp !== null && fs ? { k: Math.max(0, this.siegeHp / this.siegeMax), x: fs.x, z: fs.z, h: 5 } : null
}

/** 勝った あとの 花火（1 秒ごと）と、2 つめの 町が 育つ（2 分ごとに 1 部屋・味方の 町の 時代に 追いつく） */
function updateFreed(w: World, allies: Creature[]) {
  if (w.victoryT > 0) {
    w.victoryT -= 1
    const f = w.freed[w.freed.length - 1]
    if (f) {
      for (let k = 0; k < 4; k++) {
        // 城の 屋根より 上で 上げる（城の 中に うまって 見えなかった）
        const x = f.x + (Math.random() - 0.5) * 10
        const z = f.z + (Math.random() - 0.5) * 10
        const y = w.stage.heightAt(f.x, f.z) + 7 + Math.random() * 2.5
        w.burst(x, y, z, (['spark', 'heart', 'coin', 'spark'] as const)[k], 18, 4.2, 2.5)
      }
      if (Math.random() < 0.5) w.onSfx('coin')
    }
  }
  if (!w.freed.length || (w.freedT -= 1) > 0) return
  w.freedT = 120
  // 住む子が いる（見回りに 来ている）ほど 早く 育つ
  const era = w.townEra()
  let changed = false
  for (const f of w.freed) {
    const here = allies.filter((c) => near(c, f, 14)).length
    if (f.rooms < 16 && (here > 0 || Math.random() < 0.7)) {
      f.rooms++
      changed = true
    }
    if (f.era < era) {
      f.era = era
      for (const r of f.rings) r.era = Math.max(r.era, era)
      changed = true
      w.say('みかたに なった まちも あたらしい じだいに なった')
    }
  }
  if (changed) w.mountWalls()
}

/** ひまな おとなは ときどき 2 つめの 町へ 見回りに 行く（町に 人の けはいが 出る） */
function visitFreed(w: World, c: Creature): boolean {
  if (!w.freed.length || !w.ally(c) || c === w.pet || c.grow > 0 || c.hunger < 55 || c.energy < 50 || c.inside || Math.random() > 0.02) return false
  const f = w.freed[Math.floor(Math.random() * w.freed.length)]
  const a = Math.random() * Math.PI * 2
  const r = keepRadius(f.era, f.rooms) + 2 + Math.random() * 3
  const p = w.freePos(0, f.x + Math.cos(a) * r, f.z + Math.sin(a) * r, 2)
  c.tx = p.x
  c.tz = p.z
  w.setState(c, 'campaign', 60)
  return true
}
