/** World.ts から分けた「village」のメソッド。this は World（World.ts のクラスのつなぎの行から呼ばれる） */
/** 中身：町：家・建物・ちゅうもんの 列・町の 区画 townLot・時代 townEra・城壁 growRings・敵の 町 */
import { planAlleys, pieceCircles, type AlleyPiece } from '../alleys'
import * as THREE from 'three'
import { psx } from '../psx'
import { SpriteAnim } from '../sprites'
import { Tex } from '../textures'
import { HALF, LAND_SIZES, SIZE, setLandSize } from '../stages'
import { buildStreet } from '../street'
import { buildDecor, disposeDecor } from '../decor'
import { STRUCTS, STRUCT_SCALED, buildScaffold, buildStructModel, styleOf, type StructKind } from '../structures'
import { ITEM_INFO, ITEM_SPEC, buildItem, disposeItem, tickItem, type ItemKind } from '../items'
import type { World } from '../World'
import { SHOP, type ShopItem } from '../shop'
import { glowMat, keepDress } from '../character'
import { bakeColors, BUILD_SCALE, WALL_H, WINDOW_LIT, ERA_NAME, ERA_STYLE, eraGate, eraHouse, eraKeep, eraOf, eraStep, eraTower, eraWall, mergeByColor, mergeStatic, type Era, type EraCtx, type Wear } from '../eras'
import { familyOf } from '../monsters'
import { type TownRing, Creature, House, Struct, Festival, Peddler, FoodKind, Food, Item, STRUCT_DONE, FOODS, HOUSE_STEPS, MAX_STRUCTS, FORT_RANGE, MAX_HOUSES, MAX_RES, houseLevel, houseMaxHp, BOSSES } from '../World'

export function makeFoodMesh(this: World, kind: FoodKind) {
  const f = kind === 'stage' ? this.stage.food : FOODS[kind]
  const g = new THREE.Group()
  const geo =
    kind === 'meat'
      ? new THREE.CylinderGeometry(0.1, 0.16, 0.28, 6).rotateZ(Math.PI / 2)
      : kind === 'nut'
        ? new THREE.DodecahedronGeometry(0.15, 0)
        : new THREE.IcosahedronGeometry(0.16, 0)
  const body = new THREE.Mesh(geo, psx(new THREE.MeshLambertMaterial({ color: f.color, flatShading: true, emissive: f.color, emissiveIntensity: 0.15 })))
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.06), psx(new THREE.MeshLambertMaterial({ color: f.leaf })))
  leaf.position.set(kind === 'meat' ? 0.18 : 0.05, kind === 'meat' ? 0 : 0.16, 0)
  leaf.rotation.z = 0.5
  g.add(body, leaf)
  return g
}

export function dropFood(this: World, x?: number, z?: number, from = 2.5, kind: FoodKind = 'stage') {
  if (x === undefined || z === undefined) {
    const spots = [...this.stage.foodSpots, ...this.items.filter((it) => it.stage === this.stageIndex && ((it.kind === 'sapling' && it.grow >= 1) || it.kind === 'flowerbed'))]
    // 広い 箱庭では 町の 近く（16 マス いない）の 実の なる 所を 7 わり えらぶ
    const c = this.townCenter()
    const near = spots.filter((p) => Math.hypot(p.x - c.x, p.z - c.z) < 16)
    const pool = near.length && Math.random() < 0.85 ? near : spots
    const s = pool[Math.floor(Math.random() * pool.length)] ?? { x: 0, z: 0 }
    const a = Math.random() * Math.PI * 2
    x = s.x + Math.cos(a) * (0.7 + Math.random() * 0.6)
    z = s.z + Math.sin(a) * (0.7 + Math.random() * 0.6)
  }
  // 水の上に落ちたら岸へずらす
  for (const o of this.stage.obstacles) {
    if (!o.water) continue
    const d = Math.hypot(x - o.x, z - o.z)
    if (d < o.r + 0.4) {
      const k = (o.r + 0.5) / (d || 1)
      x = o.x + (x - o.x) * k
      z = o.z + (z - o.z) * k
    }
  }
  x = THREE.MathUtils.clamp(x, -HALF, HALF)
  z = THREE.MathUtils.clamp(z, -HALF, HALF)
  // 2026-11-17：城・へい・建物の 中や 歩いて 行けない 所に 落ちたら、近くの 空いた 所へ（城の かべぎわに 落ちて とれなかった）
  if (this.obstacles().some((o) => Math.hypot(o.x - x!, o.z - z!) < o.r + 0.3) || (this.nav && !this.nav.standable(x, z, false))) {
    const p = this.freePos(0, x, z, 4)
    x = p.x
    z = p.z
  }
  const mesh = this.makeFoodMesh(kind)
  const y = this.stage.heightAt(x, z) + from
  mesh.position.set(x, y, z)
  this.scene.add(mesh)
  const food: Food = { mesh, x, z, y, vy: 0, landed: false, taken: null, bite: 0, kind }
  this.foods.push(food)
  return food
}

export function removeFood(this: World, f: Food) {
  this.scene.remove(f.mesh)
  f.mesh.traverse((o) => {
    const m = o as THREE.Mesh
    m.geometry?.dispose()
    ;(m.material as THREE.Material | undefined)?.dispose()
  })
  const i = this.foods.indexOf(f)
  if (i >= 0) this.foods.splice(i, 1)
}

export function lam(this: World, color: string, extra: THREE.MeshLambertMaterialParameters = {}) {
  return psx(new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra }))
}

export function mountItem(this: World, it: Item) {
  const g = buildItem(it.kind, { low: this.lowQ, fruit: this.stage.food.color })
  g.position.set(it.x, this.stage.heightAt(it.x, it.z) + (it.fall ?? 0), it.z)
  g.rotation.y = it.rot
  this.scene.add(g)
  it.mesh = g
  it.st = undefined
}

export function unmountItem(this: World, it: Item) {
  if (it.fshadow) {
    this.scene.remove(it.fshadow)
    it.fshadow = undefined
  }
  if (!it.mesh) return
  this.scene.remove(it.mesh)
  disposeItem(it.mesh)
  it.mesh = null
}

/** 画質：「低」では置き物の光源（たき火・ランタン）を作らない。作り直すので今の箱庭だけ入れ替える */
export function setItemQuality(this: World, q: 'high' | 'low') {
  const low = q === 'low'
  if (low === this.lowQ) return
  this.lowQ = low
  for (const it of this.items)
    if (it.stage === this.stageIndex && it.mesh) {
      this.unmountItem(it)
      this.mountItem(it)
    }
}

/** 買った置き物を、見ている所のまわりに「上から落として」置く */
export function placeItem(this: World, kind: ItemKind, at?: { x: number; z: number }): Item {
  // at：だいくが 組み立てた場所（そこに ぽんと 出る）。無ければ 見ている所の まわりに 上から 落とす
  const p = at ?? this.freePos(1.2, this.look.x, this.look.z, 3)
  const it: Item = {
    kind, stage: this.stageIndex, x: p.x, z: p.z, grow: kind === 'sapling' ? 0 : 1, vx: 0, vz: 0, mesh: null,
    rot: ITEM_SPEC[kind].turn ? (Math.random() - 0.5) * 1.1 : 0, fall: at ? 0.7 : 4.4, fvy: 0, sq: 0, tick: 0,
  }
  this.items.push(it)
  this.mountItem(it)
  const sh = new THREE.Mesh(this.shadowGeo, this.shadowMat)
  sh.position.set(it.x, this.stage.heightAt(it.x, it.z) + 0.03, it.z)
  sh.scale.setScalar(0.3)
  this.scene.add(sh)
  it.fshadow = sh
  return it
}

/** 置き物の ローカル座標（右 lx・手前 lz）を、箱庭の座標に直す */
export function itemLocal(this: World, it: Item, lx: number, lz: number) {
  const c = Math.cos(it.rot)
  const s = Math.sin(it.rot)
  return { x: it.x + lx * c + lz * s, z: it.z - lx * s + lz * c }
}

/** その種類の置き物のうち、いちばん近い物（落ちてくる途中のものは数えない） */
export function nearestItem(this: World, kind: ItemKind, x: number, z: number, range = 99) {
  let best: Item | null = null
  let bd = range
  for (const it of this.items) {
    if (it.kind !== kind || it.stage !== this.stageIndex || !it.mesh || it.fall !== undefined) continue
    const d = Math.hypot(it.x - x, it.z - z)
    if (d < bd) {
      bd = d
      best = it
    }
  }
  return best
}

/** あそべる おもちゃ（ボール・すべりだい・ぬいぐるみ）のうち、近くて その子に合う物 */
export function playToy(this: World, c: Creature): { it: Item; p: number } | null {
  const kid = c.grow > 0
  let best: { it: Item; p: number } | null = null
  let bd = 99
  for (const it of this.items) {
    if (it.stage !== this.stageIndex || !it.mesh || it.fall !== undefined) continue
    let p = 0
    let range = 8
    if (it.kind === 'ball') p = 0.25
    else if (it.kind === 'slide') {
      p = kid ? 0.4 : 0.22
      range = 10
    } else if (it.kind === 'plush') {
      p = kid ? 0.55 : 0.06
      range = 10
    } else continue
    const d = Math.hypot(it.x - c.x, it.z - c.z)
    if (d < range && d < bd) {
      bd = d
      best = { it, p }
    }
  }
  return best
}

/** 戦っている なかまの こうげき補正：おうえんばたの近くなら 2 わり UP */
export function bannerBoost(this: World, c: Creature) {
  return this.ally(c) && this.nearItem('banner', c.x, c.z, 4.5) ? 1.2 : 1
}

/** 買った時の演出：コインが 吸いこまれていく */
export function buyFx(this: World, x: number, z: number, h = 0.5) {
  const to = new THREE.Vector3(x, this.stage.heightAt(x, z) + h, z)
  const n = this.lowQ ? 4 : 7
  for (let i = 0; i < n; i++) {
    const a = new SpriteAnim(this.fxSheets.coin, 0.3)
    a.sprite.center.set(0.5, 0.5)
    const ang = (i / n) * Math.PI * 2 + Math.random()
    const from = new THREE.Vector3(to.x + Math.cos(ang) * 2.2, to.y + 1.4 + Math.random() * 1.2, to.z + Math.sin(ang) * 2.2)
    a.sprite.position.copy(from)
    a.sprite.visible = false
    this.scene.add(a.sprite)
    this.sucks.push({ anim: a, from, to, t: -i * 0.05, dur: 0.55, bs: a.sprite.scale.x })
  }
}

export function updateSucks(this: World, dt: number) {
  for (const s of [...this.sucks]) {
    s.t += dt
    if (s.t < 0) continue
    const k = Math.min(1, s.t / s.dur)
    const e = k * k * (1.4 - 0.4 * k)
    const sp = s.anim.sprite
    sp.visible = true
    const rx = s.from.x - s.to.x
    const rz = s.from.z - s.to.z
    const ang = e * 2.4
    const f = 1 - e
    sp.position.set(
      s.to.x + (rx * Math.cos(ang) - rz * Math.sin(ang)) * f,
      s.from.y + (s.to.y - s.from.y) * e + Math.sin(e * Math.PI) * 0.35,
      s.to.z + (rx * Math.sin(ang) + rz * Math.cos(ang)) * f,
    )
    sp.scale.setScalar(s.bs * (1 - e * 0.55))
    if (k >= 1) {
      this.scene.remove(sp)
      s.anim.dispose()
      this.sucks.splice(this.sucks.indexOf(s), 1)
      if (Math.random() < 0.7) this.burst(s.to.x, s.to.y, s.to.z, 'spark', 1, 1)
    }
  }
}

/** 買った置き物が落ちてくる：はずんで、つぶれて、火花 */
export function dropStep(this: World, it: Item, dt: number, gy: number) {
  it.fvy = (it.fvy ?? 0) - 16 * dt
  it.fall = (it.fall ?? 0) + it.fvy * dt
  if (it.fall > 0) {
    if (it.fshadow) {
      it.fshadow.position.set(it.x, gy + 0.03, it.z)
      it.fshadow.scale.setScalar(Math.max(0.25, 0.9 - it.fall * 0.14))
    }
    return
  }
  it.fall = 0
  const v = -it.fvy
  it.sq = Math.min(1, v / 8)
  const big = v > 8
  this.burst(it.x, gy + 0.2, it.z, 'spark', big ? 8 : 3, big ? 2.4 : 1.4)
  if (big) {
    this.ring(it.x, it.z, '#fff6c8', 1.8, 0.5)
    this.onSfx('hit')
  }
  if (v > 2.4) it.fvy = v * 0.36
  else {
    it.fall = undefined
    it.fvy = 0
    if (it.fshadow) {
      this.scene.remove(it.fshadow)
      it.fshadow = undefined
    }
  }
}

export function updateItems(this: World, dt: number) {
  const wind = this.weather === 'rain' || this.weather === 'ember' ? 1.7 : this.weather === 'snow' ? 1.25 : 1
  for (const it of this.items) {
    if (it.stage !== this.stageIndex || !it.mesh) continue
    const gy = this.stage.heightAt(it.x, it.z)
    if (it.fall !== undefined) this.dropStep(it, dt, gy)
    let busy = false
    switch (it.kind) {
      case 'sapling': {
        if (it.grow < 1) it.grow = Math.min(1, it.grow + dt / 60)
        const st = it.grow < 0.34 ? 0 : it.grow < 1 ? 1 : 2
        if (it.st === undefined) it.st = st
        else if (st !== it.st) {
          it.st = st
          this.burst(it.x, gy + 0.9, it.z, 'spark', 5, 1.6)
          if (st === 1) this.say('なえが ぐんぐん のびて わかぎに なった')
          else {
            this.say('なえが そだって 木に なった！ みが なるよ')
            this.dropFood(it.x + 0.8, it.z)
          }
        }
        break
      }
      case 'ball': {
        it.x += it.vx * dt
        it.z += it.vz * dt
        const k = Math.exp(-dt * 1.6)
        it.vx *= k
        it.vz *= k
        for (const o of this.stage.obstacles) {
          const dx = it.x - o.x
          const dz = it.z - o.z
          const d = Math.hypot(dx, dz)
          if (d < o.r + 0.2 && d > 0) {
            it.x = o.x + (dx / d) * (o.r + 0.2)
            it.z = o.z + (dz / d) * (o.r + 0.2)
            const dot = (it.vx * dx + it.vz * dz) / d
            it.vx -= (2 * dot * dx) / d
            it.vz -= (2 * dot * dz) / d
          }
        }
        if (Math.abs(it.x) > HALF) it.vx *= -1
        if (Math.abs(it.z) > HALF) it.vz *= -1
        it.x = THREE.MathUtils.clamp(it.x, -HALF, HALF)
        it.z = THREE.MathUtils.clamp(it.z, -HALF, HALF)
        break
      }
      case 'lantern': {
        // よる、そばに集まった子の こころが育つ
        if (this.night > 0.4 && it.fall === undefined) {
          it.tick += dt
          if (it.tick > 3) {
            it.tick = 0
            for (const c of this.creatures) {
              if (!this.ally(c) || !this.alive(c) || c.state === 'fight' || c.inside || Math.hypot(c.x - it.x, c.z - it.z) > 2.6) continue
              this.addCare(c, 'spirit', 0.25)
              if (c === this.pet) this.stats.mood = Math.min(100, this.stats.mood + 0.8)
              if (Math.random() < 0.3) this.burst(c.x, this.ground(c) + this.size(c) + 0.2, c.z, 'heart', 1, 0.8)
            }
          }
        }
        break
      }
      case 'tools':
        busy = this.creatures.some((c) => c.state === 'work' && Math.hypot(c.x - it.x, c.z - it.z) < 3.4)
        break
      case 'plush':
        busy = this.creatures.some((c) => c.state === 'play' && this.playAt.get(c) === it)
        break
      default:
        break
    }
    it.mesh.position.set(it.x, gy + (it.fall ?? 0), it.z)
    if (it.sq > 0) {
      it.sq = Math.max(0, it.sq - dt * 3.2)
      it.mesh.scale.set(1 + it.sq * 0.22, 1 - it.sq * 0.3, 1 + it.sq * 0.22)
    }
    tickItem(it.kind, it.mesh, { t: this.time, dt, night: this.night, wind, grow: it.grow, vx: it.vx, vz: it.vz, busy, day: this.night < 0.4 })
  }
}

export function homeOf(this: World, c: Creature) {
  // 町の まんなかが ある 箱庭では、なかまは みんな 城の 部屋に すむ（小さな 家は 作らない）
  if (this.stage.start) return this.ally(c) ? this.castleHome() : null
  return this.houses.find((h) => h.owner === c && h.stage === this.stageIndex) ?? null
}

export function nearestHouse(this: World, c: Creature, pred: (h: House) => boolean, range: number) {
  let best: House | null = null
  let bd = range
  for (const h of this.houses) {
    if (h.stage !== this.stageIndex || !pred(h)) continue
    const d = Math.hypot(h.x - c.x, h.z - c.z)
    if (d < bd) {
      bd = d
      best = h
    }
  }
  return best
}

/** 家を持っていない子：空き家に住みつくか、新しく建てはじめる */
export function claimHouse(this: World, c: Creature): House | null {
  if (this.stage.start) return this.ally(c) ? this.castleHome() : null
  const empty = this.nearestHouse(c, (h) => !h.owner, 12)
  if (empty) {
    empty.owner = c
    empty.ownerSp = c.sp.id
    this.refreshHouse(empty, true)
    return empty
  }
  const here = this.houses.filter((h) => h.stage === this.stageIndex)
  // なかまは 建てかけの 家が 2 けん 以上 ある うちは 新しく 始めない（手つだいに 回る）
  if (this.ally(c) && here.filter((h) => h.level < 3 && (!h.owner || this.ally(h.owner))).length >= 2) return null
  if (here.filter((h) => !h.owner || this.ally(h.owner) === this.ally(c)).length >= MAX_HOUSES) return null
  // なかまの家は 町の 区画に（まんなかから 外へ 順に）。野生の子は 今までどおり 自分の そばに
  const lot = this.ally(c) ? this.townLot(2.8 * BUILD_SCALE) : null
  for (let i = 0; i < 40; i++) {
    const q = lot ?? this.freePos(0, c.x, c.z, 6)
    if (!lot && Math.hypot(q.x, q.z) < 2) continue
    if (Math.abs(q.x) > HALF - 1.2 || Math.abs(q.z) > HALF - 1.2) continue
    if (here.some((h) => Math.hypot(h.x - q.x, h.z - q.z) < 3 * BUILD_SCALE)) continue
    if (this.stage.obstacles.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < o.r + 1.3)) continue
    const h: House = { stage: this.stageIndex, x: q.x, z: q.z, owner: c, ownerSp: c.sp.id, mats: 0, hp: 0, mesh: null, shake: 0, level: 0, alerted: 0, era: this.townEra(), age: 0 }
    this.houses.push(h)
    this.mountHouse(h)
    if (this.ally(c)) this.say(`${this.nm(c)}が いえを たてはじめた`)
    return h
  }
  return null
}

/** 家のちかくに だいくどうぐ / まもりのさく があるか */
export function nearItem(this: World, kind: ItemKind, x: number, z: number, r: number) {
  return this.items.some((it) => it.kind === kind && it.stage === this.stageIndex && it.mesh && Math.hypot(it.x - x, it.z - z) < r)
}

export function addMaterial(this: World, h: House, by: Creature) {
  const before = h.level
  // だいくどうぐ の近くなら 1 回で 2 個分
  const bonus = this.nearItem('tools', h.x, h.z, 6) ? 2 : 1
  if (h.castle) return this.castleAdd(by, bonus)
  if (this.ally(by)) this.stat('mats', bonus)
  h.mats = Math.min(HOUSE_STEPS[4], h.mats + bonus)
  h.level = houseLevel(h.mats)
  h.hp = Math.min(houseMaxHp(h.level), h.hp + 9)
  this.burst(h.x, this.stage.heightAt(h.x, h.z) + 0.8, h.z, 'spark', 4, 1.5)
  if (h.level !== before) {
    this.refreshHouse(h)
    const who = by.sp.name
    if (this.ally(by)) {
      this.say(h.level === 4 ? `${who}の いえが ぞうちくされた！` : h.level === 3 ? `${who}の いえが かんせい！` : h.level === 2 ? `${who}の いえに かべが できた` : `${who}の いえの どだいが できた`)
      if (h.level === 3) this.stat('houseDone')
      if (h.level === 4) this.stat('houseExp')
      if (h.level >= 3) {
        this.earn(h.level === 4 ? 15 : 10, h.x, h.z)
        this.mark(h.x, h.z, 2)
        this.onSfx('built')
      }
    } else if (h.level >= 3 && Math.hypot(h.x - this.look.x, h.z - this.look.z) < 9) this.say(`やせいの ${who}が いえを たてた`)
  }
}

/** 家がこわされる。hp が 0 になると 1 段階くずれ、資材がちらばる */
export function damageHouse(this: World, h: House, dmg: number, by: Creature | null) {
  // まもりのさく の近くは ダメージ半分
  if (this.nearItem('fence', h.x, h.z, 3.2)) dmg *= 0.5
  h.hp -= dmg
  h.shake = 0.3
  const y = this.stage.heightAt(h.x, h.z) + 0.6
  this.burst(h.x, y, h.z, 'hit', 2, 2)
  const owner = h.owner
  if (by && owner && this.alive(owner) && owner.state !== 'fight' && by.sp.temper !== owner.sp.temper) {
    // 持ち主がかけつけて追いはらう
    if (Math.hypot(owner.x - h.x, owner.z - h.z) < 9 && owner.grow === 0) {
      if (owner.inside) {
        owner.inside = false
        owner.anim.sprite.visible = true
        owner.shadow.visible = true
      }
      owner.foe = by
      this.setState(owner, 'hunt', 8)
    }
  }
  if (by && owner && this.ally(owner) && this.time - h.alerted > 12) {
    h.alerted = this.time
    this.say(`${this.nm(owner)}の いえが ${this.nm(by)}に おそわれている！`)
  }
  if (h.hp > 0) return
  const lv = h.level
  h.mats = HOUSE_STEPS[Math.max(0, lv - 1)]
  h.level = houseLevel(h.mats)
  h.hp = houseMaxHp(h.level) * 0.5
  for (let i = 0; i < 2; i++) this.spawnResource(h.x + (Math.random() - 0.5) * 2, h.z + 1 + Math.random())
  this.burst(h.x, y, h.z, 'cube', 10, 3)
  if (owner && this.ally(owner)) this.say(h.level === 0 ? `${this.nm(owner)}の いえが こわされた…` : `${this.nm(owner)}の いえが こわれかけている`)
  if (h.level === 0) {
    this.unmountHouse(h)
    this.houses.splice(this.houses.indexOf(h), 1)
    for (const c of this.creatures) if (c.raid === h) c.raid = null
  } else this.refreshHouse(h)
}

export function refreshHouse(this: World, h: House, force = false) {
  if (!force && h.mesh && h.mesh.userData.level === h.level) return
  this.unmountHouse(h)
  if (h.stage === this.stageIndex) this.mountHouse(h)
}

/** 材質を すてる（使い回しの 材質 `userData.shared` は すてない） */
function disposeMat(m: THREE.Material | THREE.Material[] | undefined) {
  for (const x of Array.isArray(m) ? m : m ? [m] : []) if (!x.userData.shared) x.dispose()
}

/** 時代の 形（eras.ts）に わたす 材質：ランバートは 色ごとに 使い回す・光る 物は その つど */
export function eraCtx(this: World, foe = false): EraCtx {
  // 味方の 町だけ：町の すがた（character.ts）か せかいパックの 屋根と 旗の 色
  const paint = foe ? undefined : this.townPaint()
  const tint = paint?.lv ? paint : undefined
  const dye = foe ? (c: string) => c : this.wallDye()
  return { lam: (c: string) => this.sharedLam(dye(c)), basic: (c: string) => psx(new THREE.MeshBasicMaterial({ color: c }), { soft: true }), tint }
}

/** 家の見た目：くい → 土台 → 足場と かべ → 時代の 形（`eras.ts`）。古び（`houseWear`）で 形が かわる。大きさは BUILD_SCALE */
let glowT: THREE.Texture | null = null
/** まるく ぼけた あかり（家の前の 地面・共有） */
function glowTex() {
  if (glowT) return glowT
  const c = document.createElement('canvas')
  c.width = c.height = 32
  const x = c.getContext('2d')!
  const gr = x.createRadialGradient(16, 16, 1, 16, 16, 16)
  gr.addColorStop(0, '#fff')
  gr.addColorStop(0.5, '#777')
  gr.addColorStop(1, '#000')
  x.fillStyle = gr
  x.fillRect(0, 0, 32, 32)
  glowT = new THREE.CanvasTexture(c)
  return glowT
}

export function mountHouse(this: World, h: House) {
  h.level = houseLevel(h.mats)
  const g = new THREE.Group()
  const inner = new THREE.Group()
  inner.scale.setScalar(BUILD_SCALE)
  g.add(inner)
  const wear = this.houseWear(h)
  g.userData.level = h.level
  g.userData.wear = wear
  g.userData.era = h.era
  const st = styleOf(h.stage)
  const stone = this.lam(st.stone, { map: this.rock() })
  const wood = this.lam(st.wall, { map: this.bark() })
  if (h.level === 0) {
    // Stage 0（地ならし）：整地パッド・杭となわ・運びこまれた資材の山
    const pad = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.05, 1.35), this.lam('#8c7450'))
    pad.position.y = 0.025
    inner.add(pad)
    for (const [x, z] of [[-0.7, -0.6], [0.7, -0.6], [-0.7, 0.6], [0.7, 0.6]]) {
      const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.4, 5), wood)
      stake.position.set(x, 0.2, z)
      inner.add(stake)
    }
    for (const [w, d, x, z] of [[1.4, 0.02, 0, -0.6], [1.4, 0.02, 0, 0.6], [0.02, 1.2, -0.7, 0], [0.02, 1.2, 0.7, 0]]) {
      const rope = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), this.lam('#d8c49a'))
      rope.position.set(x, 0.32, z)
      inner.add(rope)
    }
    for (let i = 0; i < h.mats; i++) {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12, 0), stone)
      m.position.set(-0.2 + i * 0.25, 0.1, 0)
      inner.add(m)
    }
  }
  if (h.level === 1) {
    // Stage 1（足場）：石の土台＋四隅の木組み足場＋横木
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 1.3), stone)
    base.position.y = 0.11
    inner.add(base)
    for (const [x, z] of [[-0.82, -0.72], [0.82, -0.72], [-0.82, 0.72], [0.82, 0.72]]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.05, 0.05), wood)
      post.position.set(x, 0.52, z)
      inner.add(post)
    }
    for (const z of [-0.72, 0.72]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.04, 0.04), wood)
      rail.position.set(0, 0.78, z)
      inner.add(rail)
    }
  }
  const wins: THREE.Mesh[] = []
  if (h.level >= 2) {
    const ctx = this.eraCtx(h.foe)
    const seed = Math.round(Math.abs(h.x * 13.7 + h.z * 7.3)) + h.era
    // 窓の あかりと 雪の 屋根は まとめて 1 つに（描く 回数を へらす）
    const model = mergeStatic(eraHouse(Math.min(9, Math.max(1, h.era)) as Era, ctx, wear, seed))
    // 家の 正面は 町の まんなかへ むける
    const c = h.foe && this.stage.foeStart ? this.stage.foeStart : this.townCenter()
    model.rotation.y = Math.round(Math.atan2(c.x - h.x, c.z - h.z) / (Math.PI / 2)) * (Math.PI / 2)
    if (h.level === 2) {
      // かべまで：低く + 足場
      model.scale.y = 0.55
      for (const [x, z] of [[-0.85, -0.75], [0.85, -0.75], [-0.85, 0.75], [0.85, 0.75]]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.3, 0.05), wood)
        p.position.set(x, 0.65, z)
        inner.add(p)
      }
      for (const y of [0.5, 1.0]) {
        const r = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.04, 0.05), wood)
        r.position.set(0, y, 0.75)
        inner.add(r)
      }
    }
    inner.add(model)
    model.traverse((o) => {
      const m = o as THREE.Mesh
      if (o.name !== 'lit' || !m.isMesh) return
      const col = (m.material as THREE.MeshBasicMaterial).color
      if (!WINDOW_LIT.has(col.getHexString())) return
      m.userData.on = '#' + col.getHexString()
      wins.push(m)
    })
    if (h.level >= 4 && wear < 2) {
      for (const [x, z, col] of [[-0.8, 0.85, '#ff8fb1'], [0.8, 0.9, '#ffd23f'], [-0.55, 1.0, '#ffffff'], [0.45, 1.02, '#ff8fb1'], [0.95, 0.55, '#9fd8ff']] as const) {
        const f = new THREE.Mesh(new THREE.SphereGeometry(0.07, 5, 4), new THREE.MeshBasicMaterial({ color: col }))
        f.position.set(x, 0.1, z)
        model.add(f)
      }
    }
    if (wear < 2) {
      // 夜、とびらの前の 地面に もれる あかり
      const spill = new THREE.Mesh(
        new THREE.PlaneGeometry(1.3, 0.9),
        new THREE.MeshBasicMaterial({ color: '#ffb866', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, map: glowTex() }),
      )
      spill.rotation.x = -Math.PI / 2
      spill.position.set(0, 0.06, 1.0)
      spill.visible = false
      model.add(spill)
      g.userData.spill = spill
    }
  }
  g.userData.wins = wins
  g.position.set(h.x, this.stage.heightAt(h.x, h.z) - 0.02, h.z)
  g.userData.pop = this.time > 2 ? 0.55 : 0
  this.scene.add(g)
  h.mesh = g
  if (!h.hp) h.hp = houseMaxHp(h.level)
}

export function unmountHouse(this: World, h: House) {
  if (!h.mesh) return
  this.scene.remove(h.mesh)
  h.mesh.traverse((o) => {
    const m = o as THREE.Mesh
    m.geometry?.dispose()
    disposeMat(m.material)
  })
  h.mesh = null
}

export function updateHouses(this: World, dt: number) {
  for (const h of [...this.houses, ...this.foeHouses]) {
    if (h.stage !== this.stageIndex || !h.mesh) continue
    h.shake = Math.max(0, h.shake - dt)
    this.popAnim(h.mesh, dt)
    // 年をとる（できあがった家だけ）。古びの 段が かわったら 形を つくりなおす
    if (h.level >= 2) h.age += dt
    if (h.mesh.userData.wear !== this.houseWear(h)) {
      this.refreshHouse(h, true)
      continue
    }
    // えんとつのけむり：夜・雨・雪、または中にだれかいる時
    if (h.level >= 3) {
      const t = ((h.mesh.userData.smoke as number | undefined) ?? 0) - dt
      if (t <= 0) {
        h.mesh.userData.smoke = 0.7 + Math.random() * 0.6
        if (this.night > 0.5 || this.weather === 'rain' || this.weather === 'snow' || this.creatures.some((c) => c.inside && h.owner === c))
          if (h.mesh.userData.wear < 2) this.smoke(h.x - 0.4 * BUILD_SCALE, this.stage.heightAt(h.x, h.z) + 2.3 * BUILD_SCALE, h.z - 0.3 * BUILD_SCALE)
      } else h.mesh.userData.smoke = t
    }
    // だいくどうぐ の近くの家は少しずつ直る
    if (h.level >= 1 && h.hp < houseMaxHp(h.level) && this.nearItem('tools', h.x, h.z, 6)) {
      h.hp = Math.min(houseMaxHp(h.level), h.hp + dt * 0.8)
      if (Math.random() < dt * 0.4) this.burst(h.x, this.stage.heightAt(h.x, h.z) + 0.9, h.z, 'spark', 1, 0.6)
    }
    h.mesh.position.x = h.x + (h.shake > 0 ? Math.sin(this.time * 60) * 0.05 : 0)
    const wins = h.mesh.userData.wins as THREE.Mesh[] | undefined
    if (wins?.length) {
      // 夜・雨・雪、または 中にだれかいると 窓とランプが ともる
      const lit = this.night > 0.35 || this.weather === 'rain' || this.weather === 'snow' || this.creatures.some((c) => c.inside && h.owner === c)
      if (h.mesh.userData.lit !== lit) {
        h.mesh.userData.lit = lit
        for (const w of wins) (w.material as THREE.MeshBasicMaterial).color.set(lit ? (w.userData.on as string) : '#56606a')
      }
      const spill = h.mesh.userData.spill as THREE.Mesh | undefined
      if (spill) {
        const m = spill.material as THREE.MeshBasicMaterial
        const want = lit ? 0.2 + this.night * 0.35 : 0
        m.opacity += (want - m.opacity) * Math.min(1, dt * 3)
        spill.visible = m.opacity > 0.01
      }
    }
    // ひのこの日は木の家が少しずつ焦げる
    if (this.weather === 'ember' && h.level >= 2 && !h.foe) {
      h.hp -= dt * 0.12
      if (Math.random() < dt * 0.6) this.burst(h.x, this.stage.heightAt(h.x, h.z) + 1.2, h.z, 'hit', 1, 0.5, -1)
      if (h.hp <= 0) this.damageHouse(h, 0.01, null)
    }
  }
}

export function rock(this: World) {
  return (this.rockTex ??= Tex.rock())
}

export function bark(this: World) {
  return (this.barkTex ??= Tex.bark())
}

export function structDone(this: World, b: Struct) {
  return b.mats >= STRUCTS[b.kind].need
}

export function structMaxHp(this: World, b: Struct) {
  const spec = STRUCTS[b.kind]
  return this.structDone(b) ? spec.hp : spec.hp * (0.3 + 0.7 * (b.mats / spec.need))
}

/** 建てかけの建物のうち、いちばん近いもの */
export function openSite(this: World, c: Creature | null): Struct | null {
  let best: Struct | null = null
  let bd = 99
  for (const b of this.structs) {
    if (b.stage !== this.stageIndex || this.structDone(b) || !b.mesh) continue
    const d = c ? Math.hypot(b.x - c.x, b.z - c.z) : 0
    if (d < bd) {
      bd = d
      best = b
    }
  }
  return best
}

/** 道へ むけない 建物（まるい・道や かべに そう 物） */
const NO_FACE = new Set<StructKind>(['wall', 'bridge', 'crate', 'fountain', 'farm', 'lighthouse'])

/** 建てる場所を決めて、建設現場（資材 0）を置く。人がせっけいずを買った時は「見ている所」のまわり */
export function planStruct(this: World, kind: StructKind, nx = this.look.x, nz = this.look.z, quiet = false): Struct | null {
  const spec = STRUCTS[kind]
  const here = this.structs.filter((b) => b.stage === this.stageIndex)
  const fail = (t: string) => {
    if (!quiet) this.say(t)
    return null
  }
  if (kind !== 'crate' && here.filter((b) => b.kind !== 'crate').length >= MAX_STRUCTS) return fail('もう たてる ばしょが ない…')
  if (kind === 'castle' && here.some((b) => b.kind === 'castle')) return fail('おしろは ひとつだけ')
  if (kind === 'market' && this.vLv < 1) return fail('いちばは むらが うまれてから ひらける')
  if (kind !== 'wall' && kind !== 'castle' && here.filter((b) => b.kind === kind).length >= (spec.max ?? 3)) return fail(`${spec.name}は これいじょう いらない`)
  let x = 0
  let z = 0
  let len = 0
  let spread = kind === 'crate' ? 4.5 : 3
  const street = this.stage.street
  if (kind === 'fountain' && quiet && street) {
    // 大通りの 広場の まんなか
    nx = street.plaza.x
    nz = street.plaza.z
    spread = 0.05
  } else if (kind === 'fountain' && quiet) {
    // 自分たちで建てる時は 町の まんなか から 門への 大通りの 広場に
    const c = this.townCenter()
    const ga = Math.atan2(-c.z, -c.x)
    const d = this.stage.start ? 4.6 * BUILD_SCALE : 0
    nx = c.x + Math.cos(ga) * d
    nz = c.z + Math.sin(ga) * d
    spread = 1.2
  }
  if (kind === 'lighthouse') {
    // 水べがあれば、その岸に建てる（光が水面にうつって効果アップ）
    let pool: { x: number; z: number; r: number } | null = null
    let pd = 14
    for (const o of this.stage.obstacles) {
      if (!o.water) continue
      const d = Math.hypot(o.x - nx, o.z - nz)
      if (d < pd) {
        pd = d
        pool = o
      }
    }
    if (pool) {
      const a = Math.atan2(nz - pool.z, nx - pool.x)
      nx = pool.x + Math.cos(a) * (pool.r + 2.3)
      nz = pool.z + Math.sin(a) * (pool.r + 2.3)
      spread = 0.9
    }
  }
  if (kind === 'bridge') {
    const pools = this.stage.obstacles.filter((o) => o.water && !here.some((b) => b.kind === 'bridge' && Math.hypot(b.x - o.x, b.z - o.z) < 0.6))
    pools.sort((a, b) => Math.hypot(a.x - nx, a.z - nz) - Math.hypot(b.x - nx, b.z - nz))
    if (!pools[0]) return fail('ここには わたる みずうみが ない')
    x = pools[0].x
    z = pools[0].z
    len = pools[0].r * 2 + 1.6
  } else {
    const big = kind === 'castle'
    const foot = spec.foot ?? 1
    const edge = HALF - (big ? 3.8 : Math.max(1.4, foot + 0.9))
    let ok = false
    // 住民が 決める時（発注・自分たちの 計画）は 町の 区画に。畑・風車・組み立て場は 外がわ
    if (quiet && kind !== 'lighthouse' && kind !== 'fountain') {
      const lot = this.townLot(big ? 3.4 : Math.max(2.2, foot + 1.2), kind === 'farm' || kind === 'windmill', kind === 'crate')
      if (lot && Math.abs(lot.x) < edge && Math.abs(lot.z) < edge) {
        x = lot.x
        z = lot.z
        ok = true
      }
    }
    for (let i = 0; i < 90 && !ok; i++) {
      x = THREE.MathUtils.clamp(nx + (Math.random() * 2 - 1) * (spread + i * 0.06), -edge, edge)
      z = THREE.MathUtils.clamp(nz + (Math.random() * 2 - 1) * (spread + i * 0.06), -edge, edge)
      const clear = big ? 3.1 : Math.max(2, foot + 1)
      ok =
        (!street || kind === 'fountain' || street.sd(x, z) > foot + 0.2) &&
        !this.houses.some((h) => h.stage === this.stageIndex && Math.hypot(h.x - x, h.z - z) < clear + 0.8 * BUILD_SCALE) &&
        !here.some((b) => Math.hypot(b.x - x, b.z - z) < (big || b.kind === 'castle' ? 3.2 : Math.max(2, foot + (STRUCTS[b.kind].foot ?? 1)))) &&
        !this.stage.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + (big ? 2.0 : Math.max(1.3, foot + 0.4)))
    }
    if (!ok) return fail('ここには たてられない（ひろい所へ）')
  }
  const b: Struct = { kind, stage: this.stageIndex, x, z, rot: 0, len, mats: 0, hp: spec.hp * 0.3, mesh: null, shake: 0, q: -1, t: 0, alerted: 0 }
  this.structs.push(b)
  this.mountStruct(b)
  this.burst(x, this.stage.heightAt(x, z) + 0.5, z, 'spark', 8, 2)
  return b
}

export function mountStruct(this: World, b: Struct) {
  const spec = STRUCTS[b.kind]
  const p = Math.min(1, b.mats / spec.need)
  const dye = this.wallDye()
  const ctx = {
    lam: (c: string, m?: THREE.Texture) => (m ? this.lam(c, { map: m }) : this.sharedLam(dye(c))),
    basic: (c: string) => psx(new THREE.MeshBasicMaterial({ color: c }), { soft: true }),
    rock: this.rock(),
    bark: this.bark(),
    // 町の 時代の 色（ステージの 水の 色は のこす）
    style: STRUCT_SCALED(b.kind) && b.kind !== 'crate' ? { ...styleOf(b.stage), ...ERA_STYLE[this.townEra()], ...lookStyle(this) } : styleOf(b.stage),
  }
  // みはりとうは 町の 時代の 塔（`eraTower`・1.5 倍・こわれると 古びる）
  let model: THREE.Group
  if (b.kind === 'tower') {
    const hp = b.hp / Math.max(1, this.structMaxHp(b))
    const wear: Wear = p >= 1 && hp < 0.25 ? 2 : p >= 1 && hp < 0.55 ? 1 : 0
    model = eraTower(this.townEra(), this.eraCtx(), wear, Math.round(Math.abs(b.x * 11 + b.z * 5)))
    model.scale.setScalar(0.85)
    model.userData.look = this.lookId() * 1000 + this.townEra() * 10 + wear
  } else if (b.kind === 'castle' || b.kind === 'fort') {
    // おしろ = 町の 時代の 城（中心の 建物と 同じ 組み方）/ とりで = 太い 時代の 塔
    const hp = b.hp / Math.max(1, this.structMaxHp(b))
    const wear: Wear = p >= 1 && hp < 0.25 ? 2 : p >= 1 && hp < 0.55 ? 1 : 0
    const ectx = this.eraCtx()
    model = b.kind === 'castle' ? eraKeep(Math.max(3, this.townEra()) as Era, ectx, wear) : eraTower(Math.max(4, this.townEra()) as Era, ectx, wear, Math.round(Math.abs(b.x * 7 + b.z * 3)))
    model.scale.setScalar(b.kind === 'castle' ? 0.75 : 1.15)
    model.userData.look = this.lookId() * 1000 + this.townEra() * 10 + wear
  } else {
    const era = this.townEra()
    model = buildStructModel(b.kind, ctx, b.len || 3, era)
    model.userData.look = this.lookId() * 1000 + era * 10
  }
  b.q = p >= 1 ? 4 : Math.floor(p * 4)
  // できあがった 建物は 材質ごとに まとめて 描く 回数を へらす（動く 部品は のこす）
  if (p >= 1) model = mergeStatic(model)
  // 大通りに 近い 建物は 道へ 玄関を むける（向きは いつも 道から 決まる）
  const road = this.stage.street
  if (road && !NO_FACE.has(b.kind)) {
    const q = road.near(b.x, b.z)
    b.rot = road.sd(b.x, b.z) < 5.5 ? Math.round(Math.atan2(q.x - b.x, q.z - b.z) / (Math.PI / 2)) * (Math.PI / 2) : 0
  }
  const g = new THREE.Group()
  // 家と 同じ 大きさに（へい・はしは そのまま）。ぽよんは 外の g に かかるので 中の 箱で 大きくする
  const inner = new THREE.Group()
  if (STRUCT_SCALED(b.kind)) inner.scale.setScalar(BUILD_SCALE)
  g.add(inner)
  inner.add(model)
  if (p < 1) {
    // 建築 4 段階：地ならし(p<0.25) → 足場(p<0.55) → 骨組み(p<1) → 完成
    if (p < 0.55) {
      model.visible = false
    } else {
      model.scale.y = 0.52 + 0.48 * ((p - 0.55) / 0.45)
    }
    inner.add(buildScaffold(b.kind, ctx, p, b.len || 3))
  } else if (b.remodel && b.remodel > 0) {
    // 時代アップの 建てかえ中：まわりに 足場を 立てて 改装の 経過を 見せる
    model.scale.y = 0.78
    inner.add(buildScaffold(b.kind, ctx, 0.75, b.len || 3))
  }
  // 名前つきの部品（旗・窓・雪の屋根・えんとつ・羽根など）を集めておく：毎フレーム探さない
  const parts = new Map<string, THREE.Object3D[]>()
  g.traverse((o) => {
    if (!o.name) return
    const a = parts.get(o.name)
    if (a) a.push(o)
    else parts.set(o.name, [o])
    if (o.name === 'lit') {
      const col = ((o as THREE.Mesh).material as THREE.MeshBasicMaterial).color
      o.userData.on = '#' + col.getHexString()
      o.userData.off = '#' + col.clone().lerp(new THREE.Color('#4a3c30'), 0.78).getHexString()
    }
  })
  g.userData.parts = parts
  g.rotation.y = b.rot
  g.userData.pop = this.time > 2 ? 0.55 : 0
  g.position.set(b.x, b.kind === 'bridge' ? 0.27 : this.stage.heightAt(b.x, b.z) - 0.02, b.z)
  this.scene.add(g)
  b.mesh = g
}

export function unmountStruct(this: World, b: Struct) {
  if (!b.mesh) return
  this.scene.remove(b.mesh)
  b.mesh.traverse((o) => {
    const m = o as THREE.Mesh
    m.geometry?.dispose()
    disposeMat(m.material)
  })
  b.mesh = null
}

export function refreshStruct(this: World, b: Struct) {
  this.unmountStruct(b)
  if (b.stage === this.stageIndex) this.mountStruct(b)
}

export function addStructMaterial(this: World, b: Struct, by: Creature) {
  const spec = STRUCTS[b.kind]
  const bonus = this.nearItem('tools', b.x, b.z, 6) ? 2 : 1
  if (this.ally(by)) this.stat('mats', bonus)
  this.lifeCount(by, 'mats', bonus)
  const was = this.structDone(b)
  const m0 = b.mats
  b.mats = Math.min(spec.need, b.mats + bonus)
  b.hp = Math.min(this.structMaxHp(b), b.hp + spec.hp * 0.25)
  this.burst(b.x, this.stage.heightAt(b.x, b.z) + 0.8, b.z, 'spark', 4, 1.5)
  if (by === this.pet && !this.structDone(b))
    this.say(`${this.nm(by)}は しざいを はこんだ（${spec.name} ${b.mats}/${spec.need}${b.mats - m0 > 1 ? ' どうぐで 2ばい' : ''}） まもり+1`)
  const q = this.structDone(b) ? 4 : Math.floor((b.mats / spec.need) * 4)
  if (q !== b.q) this.refreshStruct(b)
  if (this.structDone(b) && !was) {
    this.onStructDone(b, by)
    if (b.kind !== 'crate') this.lifeNote(by, `${spec.name}を しあげた`)
  }
}

export function onStructDone(this: World, b: Struct, by: Creature) {
  const spec = STRUCTS[b.kind]
  if (b.kind === 'crate') {
    // 組み立て場 → 置き物に かわる
    this.unmountStruct(b)
    const i = this.structs.indexOf(b)
    if (i >= 0) this.structs.splice(i, 1)
    for (const c of this.creatures) if (c.site === b) c.site = null
    if (b.item) {
      const it = this.placeItem(b.item, { x: b.x, z: b.z })
      this.ring(it.x, it.z, '#ffe27a', 1.6, 0.6)
      this.mark(it.x, it.z, 2)
      this.onSfx('built')
      this.say(`${this.nm(by)}たちが ${ITEM_INFO[b.item].name}を くみたてた！`)
    }
    return
  }
  b.hp = spec.hp
  this.burst(b.x, this.stage.heightAt(b.x, b.z) + 1, b.z, 'spark', 12, 2.5)
  if (b.kind === 'wall') return void this.earn(1, b.x, b.z)
  this.stat('structs')
  if (b.kind === 'castle') this.stat('castle')
  this.mark(b.x, b.z, 3)
  this.onSfx('built')
  this.earn(b.kind === 'castle' ? 40 : 10, b.x, b.z)
  if (b.kind === 'castle') {
    this.say('おしろが かんせい！')
    this.shake = Math.max(this.shake, 0.4)
  } else {
    this.say(`${this.nm(by)}たちが ${spec.name}を かんせいさせた！`)
    const more = STRUCT_DONE[b.kind]
    if (more) this.say(more)
    const col = { fountain: '#9fe3ff', windmill: '#fff2c0', lighthouse: '#ffe27a', market: '#ffd23f', playground: '#ff9ecb', fort: '#ff9f43' }[b.kind as string] ?? '#ffe27a'
    this.ring(b.x, b.z, col, 2.6, 0.7)
    if (b.kind === 'fountain') this.colorBurst(b.x, this.stage.heightAt(b.x, b.z) + 1.4, b.z, col, 14, 3)
    if (b.kind === 'fort') this.shake = Math.max(this.shake, 0.25)
  }
}


/** 建物がこわされる。完成していた物も、こわれたらがれきの資材になる */
export function damageStruct(this: World, b: Struct, dmg: number, by: Creature | null) {
  if (this.nearItem('fence', b.x, b.z, 3.2)) dmg *= 0.5
  b.hp -= dmg
  b.shake = 0.3
  this.burst(b.x, this.stage.heightAt(b.x, b.z) + 0.7, b.z, 'hit', 2, 2)
  if (b.kind === 'castle' || b.kind === 'fort') this.shake = Math.max(this.shake, 0.12)
  if (by && b.kind !== 'wall' && this.time - b.alerted > 12) {
    b.alerted = this.time
    this.say(`${STRUCTS[b.kind].name}が ${this.nm(by)}に おそわれている！`)
  }
  if (b.hp > 0) return
  this.unmountStruct(b)
  this.structs.splice(this.structs.indexOf(b), 1)
  for (let i = 0; i < Math.min(4, Math.ceil(b.mats / 3)); i++) this.spawnResource(b.x + (Math.random() - 0.5) * 2, b.z + 1 + Math.random(), undefined, true)
  this.burst(b.x, this.stage.heightAt(b.x, b.z) + 0.8, b.z, 'cube', 12, 3.5)
  this.shake = Math.max(this.shake, b.kind === 'castle' ? 0.7 : 0.25)
  this.ring(b.x, b.z, '#cfc7b8', b.kind === 'castle' ? 3.2 : 2, 0.6)
  if (b.kind === 'castle' || b.kind === 'tower' || b.kind === 'fort' || b.kind === 'lighthouse') this.hitStop = 0.15
  if (b.kind !== 'wall') this.say(b.kind === 'castle' ? 'おしろが おちてしまった…！' : `${STRUCTS[b.kind].name}が こわされた…`)
}

/** 敵軍が目指す建物（いちばん近い、こわせる物） */
export function marchTarget(this: World, c: Creature): { x: number; z: number; r: number; s?: Struct; h?: House } | null {
  let best: { x: number; z: number; r: number; s?: Struct; h?: House } | null = null
  let bd = 99
  for (const b of this.structs) {
    if (b.stage !== this.stageIndex || !b.mesh || (b.mats === 0 && b.kind !== 'wall')) continue
    const d = Math.hypot(b.x - c.x, b.z - c.z)
    if (d < bd) {
      bd = d
      best = { x: b.x, z: b.z, r: STRUCTS[b.kind].r || 0.7, s: b }
    }
  }
  for (const h of this.houses) {
    if (h.stage !== this.stageIndex || h.level < 1) continue
    const d = Math.hypot(h.x - c.x, h.z - c.z)
    if (d < bd) {
      bd = d
      best = { x: h.x, z: h.z, r: 0.85, h }
    }
  }
  return best
}

export function updateStructs(this: World, dt: number) {
  const lit = this.night > 0.35 || this.weather === 'rain' || this.weather === 'snow'
  const snowy = this.weather === 'snow'
  const smoky = this.night > 0.5 || this.weather === 'rain' || snowy
  const none: THREE.Object3D[] = []
  for (const b of [...this.structs]) {
    if (b.stage !== this.stageIndex || !b.mesh) continue
    b.shake = Math.max(0, b.shake - dt)
    this.popAnim(b.mesh, dt)
    // 建てかえ中（足場が 立っている）：火花を 出しつつ 4.5 秒で 新しい 時代の 姿に 完成
    if (b.remodel && b.remodel > 0) {
      b.remodel -= dt
      if (Math.random() < dt * 2.5) this.burst(b.x + (Math.random() - 0.5) * 1.2, this.stage.heightAt(b.x, b.z) + 1.2, b.z + (Math.random() - 0.5) * 1.2, 'spark', 2, 1.4)
      if (b.remodel <= 0) {
        b.remodel = 0
        this.refreshStruct(b)
        this.burst(b.x, this.stage.heightAt(b.x, b.z) + 1.5, b.z, 'spark', 10, 2.2)
      }
      continue
    }
    // 時代の 形の 建物：町の 時代が すすむ・こわれると 足場つきの 建てかえを 始める（ときどき 見る）
    if (STRUCT_SCALED(b.kind) && b.kind !== 'crate' && this.structDone(b) && Math.random() < dt * 0.2) {
      const hp = b.hp / Math.max(1, this.structMaxHp(b))
      const eraModel = b.kind === 'tower' || b.kind === 'castle' || b.kind === 'fort'
      const look = this.lookId() * 1000 + this.townEra() * 10 + (eraModel ? (hp < 0.25 ? 2 : hp < 0.55 ? 1 : 0) : 0)
      const prev = b.mesh.children[0]?.children[0]?.userData.look as number | undefined
      if (prev !== look) {
        // 時代が 上がった 時は 足場つきで 4.5 秒 建てかえ（古びだけの 変化は すぐ 反映）
        if (prev !== undefined && Math.floor(prev / 10) !== Math.floor(look / 10)) b.remodel = 4.5
        this.refreshStruct(b)
        continue
      }
    }
    const u = b.mesh.userData
    const parts = u.parts as Map<string, THREE.Object3D[]> | undefined
    const part = (n: string) => parts?.get(n) ?? none
    for (const f of part('flag')) f.rotation.y = Math.sin(this.time * 5 + f.position.x * 3 + b.x) * 0.55
    // 夜・雨・雪で窓とランプが光る / 雪の間だけ屋根に雪
    if (u.litOn !== lit) {
      u.litOn = lit
      for (const m of part('lit')) ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set((lit ? m.userData.on : m.userData.off) as string)
    }
    if (u.snowOn !== snowy) {
      u.snowOn = snowy
      for (const m of part('snow')) m.visible = snowy
    }
    b.mesh.position.x = b.x + (b.shake > 0 ? Math.sin(this.time * 60) * 0.05 : 0)
    const done = this.structDone(b)
    if (done && b.hp < STRUCTS[b.kind].hp && this.nearItem('tools', b.x, b.z, 6)) b.hp = Math.min(STRUCTS[b.kind].hp, b.hp + dt * 1.5)
    if (!done) continue
    const gy = this.stage.heightAt(b.x, b.z)
    // えんとつのけむり（夜・雨・雪）
    const chims = part('chimney')
    if (smoky && chims.length) {
      u.sm = ((u.sm as number | undefined) ?? 0) - dt
      if (u.sm <= 0) {
        u.sm = 0.8 + Math.random() * 0.6
        const cs = Math.cos(b.rot)
        const sn = Math.sin(b.rot)
        for (const c of chims) this.smoke(b.x + c.position.x * cs + c.position.z * sn, gy + c.position.y + 0.35, b.z + c.position.z * cs - c.position.x * sn)
      }
    }
    // 毎フレームの動き
    const near = Math.hypot(b.x - this.look.x, b.z - this.look.z) < 16
    switch (b.kind) {
      case 'fountain': {
        const k = this.festival ? 1.7 : 1
        for (const j of part('jet')) {
          const s = (1 + Math.sin(this.time * 7 + j.position.x * 9 + j.position.z * 5) * 0.2) * k
          j.scale.y = s
          j.position.y = 1.28 + ((j.userData.h as number) * s) / 2
        }
        for (const c of part('curtain')) ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.42 + Math.sin(this.time * 9) * 0.08
        for (const w of part('water')) w.scale.setScalar(1 + Math.sin(this.time * 3 + w.position.y * 7) * 0.012)
        u.sp = ((u.sp as number | undefined) ?? 0) - dt
        if (u.sp <= 0 && near) {
          u.sp = this.festival ? 0.045 : 0.1
          this.spray(b.x, gy + 1.55 + 0.2 * k, b.z, styleOf(b.stage).water, k)
        }
        break
      }
      case 'windmill': {
        // 風のつよい日（雨・雪）は はやく回る
        const wind = 0.8 + (this.weather === 'rain' ? 1.4 : this.weather === 'snow' ? 0.8 : this.weather === 'cloud' ? 0.3 : 0)
        for (const bl of part('blades')) bl.rotation.z -= dt * wind
        break
      }
      case 'lighthouse': {
        const on = this.night > 0.3 || this.weather === 'rain' || this.weather === 'cloud'
        for (const bm of part('beam')) {
          bm.visible = on
          bm.rotation.y += dt * 1.5
        }
        break
      }
      case 'playground': {
        const busy = this.creatures.filter((c) => c.state === 'frolic' && c.spot === b).length
        for (const sw of part('swing')) sw.rotation.x = Math.sin(this.time * 1.8 + (sw.userData.ph as number)) * (0.18 + Math.min(1, busy / 2) * 0.45)
        break
      }
    }
    b.t += dt
    switch (b.kind) {
      case 'farm':
        if (b.t > 22 / (this.season === 'autumn' ? 1.5 : 1)) {
          b.t = 0
          if (this.foods.length < (this.season === 'autumn' ? 13 : 9) + this.creatures.filter((c) => this.ally(c)).length / 2) {
            this.dropFood(b.x + (Math.random() - 0.5) * 1.2, b.z + 0.9, 1.4)
            this.burst(b.x, this.stage.heightAt(b.x, b.z) + 0.5, b.z, 'spark', 4, 1.2)
          }
          // 収穫した実りを一番近い「ごはんや倉庫」へ自動備蓄（食料自給ループ）
          const dn = this.structs
            .filter((s) => s.stage === this.stageIndex && s.kind === 'diner' && this.structDone(s) && (s.stock ?? 0) < DINER_MAX)
            .sort((a, c) => Math.hypot(a.x - b.x, a.z - b.z) - Math.hypot(c.x - b.x, c.z - b.z))[0]
          if (dn) {
            dn.stock = Math.min(DINER_MAX, (dn.stock ?? 0) + 1)
            this.burst(dn.x, this.stage.heightAt(dn.x, dn.z) + 0.9, dn.z, 'spark', 3, 1.0)
          }
        }
        break
      case 'well':
      case 'castle':
      case 'fountain':
        if (b.t > 1) {
          b.t = 0
          const range = b.kind === 'well' ? 3 : b.kind === 'fountain' ? 3.6 : 5
          let cheered = false
          for (const c of this.creatures) {
            if (c.army || c.sp.temper === 'wild' || !this.alive(c) || Math.hypot(c.x - b.x, c.z - b.z) > range) continue
            if (this.ally(c) && !c.inside) cheered = true
            if (c.hp < c.maxHp - 0.5 || c.energy < 99) {
              c.hp = Math.min(c.maxHp, c.hp + (b.kind === 'castle' ? 2 : 3))
              if (b.kind === 'well') c.energy = Math.min(100, c.energy + 3)
              if (b.kind === 'fountain') c.energy = Math.min(100, c.energy + 2)
              if (Math.random() < 0.3) this.burst(c.x, this.ground(c) + this.size(c), c.z, 'heart', 1, 0.8)
            } else if (b.kind === 'fountain' && this.ally(c) && Math.random() < 0.1) this.burst(c.x, this.ground(c) + this.size(c), c.z, 'heart', 1, 0.8)
          }
          // ふんすいのそばは きもちいい：きげんがじわじわ上がる
          if (b.kind === 'fountain' && cheered) this.stats.mood = Math.min(100, this.stats.mood + 0.7)
        }
        break
      case 'tower':
        if (b.t > 1.8) {
          const foe = this.nearest({ x: b.x, z: b.z } as Creature, (o) => o.sp.temper === 'wild' && !o.inside, 7.5)
          if (foe) {
            b.t = 0
            this.towerShot(b, foe)
          } else b.t = 1.5
        }
        break
      case 'windmill':
        // 風車のめぐみ：しばらくごとに 木か石が 1 つ うまれる
        if (b.t > 38) {
          b.t = 0
          if (this.resources.length < MAX_RES) {
            u.n = ((u.n as number | undefined) ?? 0) + 1
            const rx = b.x + (Math.random() - 0.5) * 1.8
            const rz = b.z + 1.3 + Math.random() * 0.5
            this.spawnResource(rx, rz, u.n % 2 ? 'wood' : 'stone', true)
            this.burst(rx, this.stage.heightAt(rx, rz) + 0.4, rz, 'spark', 4, 1.4)
            this.popups.push({ pos: new THREE.Vector3(rx, this.stage.heightAt(rx, rz) + 0.7, rz), text: 'しざい！', color: '#ffe9a8', t: 0 })
          }
        }
        break
      case 'playground':
        if (b.t > 1) {
          b.t = 0
          this.playgroundTick(b)
        }
        break
      case 'fort':
        if (b.t > 1) {
          b.t = 0
          // とりでの力：戦っている味方に ちいさな光
          for (const c of this.creatures) {
            if (!this.ally(c) || !this.alive(c) || Math.hypot(c.x - b.x, c.z - b.z) > FORT_RANGE) continue
            if ((c.state === 'hunt' || c.state === 'fight' || c.state === 'assist') && Math.random() < 0.35) this.colorBurst(c.x, this.ground(c) + this.size(c) + 0.15, c.z, '#ff9f43', 2, 1)
          }
        }
        break
    }
  }
}

/** あそびばの 1 秒ごと：こどもが近くにいると育ちが早まる（遊んでいる・おせわがかりがいるとさらに早い） */
export function playgroundTick(this: World, b: Struct) {
  for (const c of this.creatures) {
    if (c.grow <= 0 || c.grow >= 1 || !this.alive(c) || c.team === 'wild') continue
    const d = Math.hypot(c.x - b.x, c.z - b.z)
    if (d > 3.4) continue
    let k = 0.5
    if (c.state === 'frolic') k += 1.5
    if (this.creatures.some((o) => o.role === 'carer' && o.grow === 0 && this.alive(o) && Math.hypot(o.x - c.x, o.z - c.z) < 3.6)) k += 1
    c.grow = Math.min(1, c.grow + k / 150)
    if (Math.random() < 0.25) this.burst(c.x, this.ground(c) + this.size(c) + 0.1, c.z, 'spark', 1, 0.8)
  }
}

/** ふんすいの水しぶき */
export function spray(this: World, x: number, y: number, z: number, water: string, k = 1) {
  if (this.fx.length > 150) return
  const a = new SpriteAnim(this.orb(new THREE.Color(water).lerp(new THREE.Color('#ffffff'), 0.5).getStyle()), 0.11)
  a.sprite.center.set(0.5, 0.5)
  a.sprite.position.set(x, y, z)
  this.scene.add(a.sprite)
  const ang = Math.random() * Math.PI * 2
  const sp = 0.3 + Math.random() * 0.6
  this.fx.push({ sprite: a.sprite, vx: Math.cos(ang) * sp, vz: Math.sin(ang) * sp, vy: (1.6 + Math.random() * 1.2) * (0.8 + 0.3 * k), life: 0.9, max: 0.9, grav: 7 })
}

/** むらの まん中（家のあつまり） */
export function villageCenter(this: World) {
  const hs = this.houses.filter((h) => h.stage === this.stageIndex && h.level >= 1)
  if (!hs.length) return { x: this.pet.x, z: this.pet.z }
  return { x: hs.reduce((s, h) => s + h.x, 0) / hs.length, z: hs.reduce((s, h) => s + h.z, 0) / hs.length }
}

/** できあがった建物のうち、いちばん近い物（stage は今の箱庭） */
export function doneStruct(this: World, kind: StructKind, x = 0, z = 0): Struct | null {
  let best: Struct | null = null
  let bd = 999
  for (const b of this.structs) {
    if (b.kind !== kind || b.stage !== this.stageIndex || !this.structDone(b)) continue
    const d = Math.hypot(b.x - x, b.z - z)
    if (d < bd) {
      bd = d
      best = b
    }
  }
  return best
}

/** とうだい（水べなら効果アップ） */
export function lighthouse(this: World): { b: Struct; water: boolean } | null {
  const b = this.doneStruct('lighthouse')
  if (!b) return null
  return { b, water: this.stage.obstacles.some((o) => o.water && Math.hypot(o.x - b.x, o.z - b.z) - o.r < 4.2) }
}

/** みはりが 敵を見つける距離（とうだいの近くでは広がる） */
export function guardRange(this: World, c: Creature) {
  const lh = this.lighthouse()
  if (!lh || Math.hypot(lh.b.x - c.x, lh.b.z - c.z) > 11) return 7
  return 7 + (lh.water ? 4 : 2.5)
}

/** いしのとりでの近くの味方は こうげき UP */
export function fortBoost(this: World, c: Creature) {
  if (!this.ally(c)) return 1
  for (const b of this.structs) if (b.kind === 'fort' && b.stage === this.stageIndex && this.structDone(b) && Math.hypot(b.x - c.x, b.z - c.z) < FORT_RANGE) return 1.3
  return 1
}

/** 町の すがたの 色（畑・いど など 共通の 形の 建物） */
function lookStyle(w: World) {
  const t = w.eraCtx().tint
  return t ? { roof: '#' + new THREE.Color(ERA_STYLE[w.townEra()].roof).lerp(new THREE.Color(t.roof), t.t).getHexString(), accent: t.flag } : {}
}

export function power(this: World, c: Creature) {
  return c.atk * this.fortBoost(c) * (this.ally(c) ? 1 + this.lookBonus(0) * 0.06 : 1)
}

/** いちばの収入（20 秒ごと）。うりこが店に立っていると増える */
export function marketIncome(this: World) {
  const mk = this.doneStruct('market')
  if (!mk || this.vLv < 1) return 0
  const sellers = this.creatures.filter((c) => c.role === 'seller' && this.alive(c) && Math.hypot(c.x - mk.x, c.z - mk.z) < 4.5).length
  this.burst(mk.x, this.stage.heightAt(mk.x, mk.z) + 1.3, mk.z, 'coin', 2, 1.6)
  return 2 + this.vLv + Math.min(2, sellers) * 2
}

/** 建った瞬間の ぽよん */
export function popAnim(this: World, m: THREE.Group, dt: number) {
  const pk = (m.userData.pop as number | undefined) ?? 0
  if (pk <= 0) return
  m.userData.pop = pk - dt
  const k = Math.max(0, pk) / 0.55
  m.scale.y = pk - dt <= 0 ? 1 : 1 + Math.sin((1 - k) * Math.PI * 2) * 0.16 * k
}

export function smoke(this: World, x: number, y: number, z: number) {
  if (this.fx.length > 120) return
  const a = new SpriteAnim(this.orb('#e6e6e6'), 0.16)
  a.sprite.center.set(0.5, 0.5)
  a.sprite.position.set(x, y, z)
  this.scene.add(a.sprite)
  this.fx.push({ sprite: a.sprite, vx: 0.12 + Math.random() * 0.1, vy: 0.45, vz: 0, life: 1.6, max: 1.6, grav: 0 })
}

export function towerShot(this: World, b: { x: number; z: number }, foe: Creature, power = 0) {
  const top = this.stage.heightAt(b.x, b.z) + 2.3 * BUILD_SCALE
  const ty = this.ground(foe) + this.size(foe) * 0.6
  const a = new SpriteAnim(this.orb('#ffe27a'), 0.22)
  a.sprite.center.set(0.5, 0.5)
  a.sprite.position.set(b.x, top, b.z)
  this.scene.add(a.sprite)
  const T = 0.22
  if (Math.hypot(b.x - this.look.x, b.z - this.look.z) < 12) this.onSfx('tower')
  this.fx.push({ sprite: a.sprite, vx: (foe.x - b.x) / T, vy: (ty - top) / T + 0.5 * 9 * T, vz: (foe.z - b.z) / T, life: T, max: T, grav: 9 })
  const dmg = power || 4 + this.structs.filter((o) => o.kind === 'castle' && o.stage === this.stageIndex && this.structDone(o)).length * 2
  this.after(T, () => {
    if (!this.alive(foe)) return
    foe.hp -= dmg
    foe.hurt = 0.28
    this.popups.push({ pos: new THREE.Vector3(foe.x, ty + 0.3, foe.z), text: `${dmg}`, color: '#ffe27a', t: 0 })
    this.burst(foe.x, ty, foe.z, 'hit', 3, 2.5)
    if (foe.hp > 0) return
    for (const o of this.creatures) if (o.foe === foe) {
      o.foe = null
      if (o.state === 'fight') this.setState(o, 'idle', 0.4)
    }
    foe.foe = null
    this.setState(foe, 'dead', 1)
    if (foe.sp.habit !== 'night' && !foe.army) this.respawn.push({ id: foe.sp.id, t: (foe.sp.habit === 'raid' ? 40 : 14) + Math.random() * 10 })
    if (BOSSES.has(foe)) this.stat('bosses')
    this.earn(6, foe.x, foe.z)
  })
}

/** いまの 箱庭の 町の 時代（村の 点数で 上がる。6 段めで 白い城 / じょうき の 枝に わかれる） */
export function townEra(this: World): Era {
  return eraOf(eraStep(this.vScore), this.eraPath[this.stageIndex])
}

/**
 * 家の 古び：年齢 × まんなかからの 遠さ（外れほど 早く 古びる）+ こわれ具合。
 * 0 = 新しい / 1 = 古びた（15 分ほど）/ 2 = くずれた（40 分ほど）
 */
export function houseWear(this: World, h: House): Wear {
  const c = h.foe && this.stage.foeStart ? this.stage.foeStart : this.townCenter()
  const d = Math.hypot(h.x - c.x, h.z - c.z)
  const t = h.age * (0.6 + d / (8 * BUILD_SCALE))
  const max = houseMaxHp(h.level)
  let w: Wear = t > 2400 ? 2 : t > 900 ? 1 : 0
  if (h.level >= 2 && h.hp < max * 0.2) w = 2
  else if (h.level >= 2 && h.hp < max * 0.45 && w < 1) w = 1
  return w
}

/**
 * 町の 時代を すすめる（20 秒ごと）：
 * - 6 段めに はじめて 上がったら、住民の 系統で 枝を 決める（きかい・モンスターが 多い → じょうき / ほか → 白い城）
 * - まんなかに 近い家から 1 けんずつ、いまの 時代の 形に 建てかえる（古い家も 新しく なる）。外れの家は のこって 古びていく
 */
export function updateTownEra(this: World, dt: number) {
  this.eraT -= dt
  if (this.eraT > 0) return
  this.eraT = 20
  const here = this.stageIndex
  const era = this.townEra()
  const lk = this.lookId()
  if (this.stage.start && this.keepMesh && this.keepMesh.userData.era === era && this.keepMesh.userData.look !== lk) {
    // すがたが かわった：城と 路地を 作りなおす（ほかの 建物は updateStructs が 1 つずつ 建てかえる）
    this.mountWalls()
    const st = this.stage.start
    this.burst(st.x, this.stage.heightAt(st.x, st.z) + 3, st.z, 'spark', 16, 3.5)
    this.mark(st.x, st.z, 3)
  }
  if (this.stage.start && this.keepMesh?.userData.era !== era) {
    this.mountWalls()
    const st = this.stage.start
    this.burst(st.x, this.stage.heightAt(st.x, st.z) + 3, st.z, 'spark', 16, 3.5)
    this.mark(st.x, st.z, 3)
    const note = era === 6 ? ' まちが しろく かがやきはじめた！' : era === 7 ? ' じょうきの きかいが うまれた！' : era === 8 ? ' しぜんと きかいが まざりはじめた…' : era === 9 ? ' きかいの ちからが まちを つつむ！' : ''
    if (era > 1) this.say(`まちの まんなかが「${ERA_NAME[era]}」の すがたに なった！${note}`)
  }
  const c = this.townCenter()
  // 建てかえは まんなかの 輪の 中だけ（時代が すすむほど 広く）
  const core = (2 + era * 0.6) * 3.0 * BUILD_SCALE
  const hs = this.houses
    .filter((h) => h.stage === here && h.level >= 3 && Math.hypot(h.x - c.x, h.z - c.z) < core && (h.era !== era || this.houseWear(h) >= 1))
    .sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))
  const h = hs[0]
  if (!h) return
  const was = h.era
  h.era = era
  h.age = 0
  h.hp = houseMaxHp(h.level)
  this.refreshHouse(h, true)
  this.burst(h.x, this.stage.heightAt(h.x, h.z) + 1.2, h.z, 'spark', 10, 2.4)
  this.mark(h.x, h.z, 2)
  if (was !== era) this.say(`${h.owner?.sp.name ?? 'あきや'}の いえが あたらしく たてかわった`)
}

/** 城壁の 区切り 1 つの 長さ（ワールド） */
const SEG = 1.6
/** 門の はば（ワールド） */
const GATE_W = 2.4 * BUILD_SCALE

/** 大通りの ある 町の いちばん 小さい 輪（広場を 横ぎらない） */
const PLAZA_RING = 14

/** 輪の 門の 向き：はじめの 1 つ（`ring.gate`）+ 大通りが 反対がわへ ぬける 所 */
export function ringGates(this: World, ring: TownRing): number[] {
  const st = this.stage.street
  const c = this.stage.start
  if (!st || !c || Math.hypot(ring.cx - c.x, ring.cz - c.z) > 0.5) return [ring.gate]
  // 広場より 小さい 昔の 輪は 東の 門だけ（広場の 所は wallSegs が あける）
  return ring.r < PLAZA_RING ? [ring.gate] : [ring.gate, ...st.gates(ring.r).slice(1)]
}

/**
 * 城壁の 輪の 区切り：角度の 順に、門・急な坂・水・建物と かさなる所を のぞく。
 * order = 門の わきから 外へ 建てていく 順
 */
export function wallSegs(this: World, ring: TownRing, inner: boolean) {
  const n = Math.max(8, Math.round((Math.PI * 2 * ring.r) / SEG))
  const h = this.stage.heightAt
  const here = this.stageIndex
  const out: { i: number; a: number; x: number; z: number; len: number; order: number }[] = []
  const gateHalf = (GATE_W / 2 + 0.6) / ring.r
  // 大通りが ぬける もう 1 つの 門（西）
  const more = this.ringGates(ring).slice(1)
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    let da = Math.abs(a - ring.gate) % (Math.PI * 2)
    if (da > Math.PI) da = Math.PI * 2 - da
    if (da < gateHalf || more.some((g) => Math.abs(((a - g + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < gateHalf)) continue
    // 内がわの 古い輪は 4 か所 くずして 通れる
    if (inner && [0.5, 2.07, 3.64, 5.21].some((q) => Math.abs(((a - ring.gate - q) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI) < 0.9 / ring.r)) continue
    const x = ring.cx + Math.cos(a) * ring.r
    const z = ring.cz + Math.sin(a) * ring.r
    if (Math.abs(x) > HALF - 0.6 || Math.abs(z) > HALF - 0.6) continue
    if (this.stage.street && this.stage.street.sd(x, z) < 0.5) continue
    if ((this.stage.roads?.sd(x, z) ?? 9) < 0.8) continue
    if (Math.max(Math.abs(h(x + 0.5, z) - h(x - 0.5, z)), Math.abs(h(x, z + 0.5) - h(x, z - 0.5))) > 0.5) continue
    if (this.stage.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.5)) continue
    if ([...this.houses, ...this.foeHouses].some((o) => o.stage === here && Math.hypot(o.x - x, o.z - z) < 1.3 * BUILD_SCALE)) continue
    if (this.structs.some((o) => o.stage === here && o.kind !== 'wall' && Math.hypot(o.x - x, o.z - z) < STRUCTS[o.kind].r + 1.0)) continue
    out.push({ i, a, x, z, len: (Math.PI * 2 * ring.r) / n + 0.05, order: da })
  }
  out.sort((p, q) => p.order - q.order)
  return out
}

/** 町の 中心の 建物（森など `Stage.start` の ある ステージ）。時代が かわった時・ステージに 入った時に 作りなおす */
export function mountKeep(this: World) {
  for (const m of [this.keepMesh, this.foeKeepMesh]) {
    if (!m) continue
    this.scene.remove(m)
    m.traverse((o) => {
      ;(o as THREE.Mesh).geometry?.dispose()
      disposeMat((o as THREE.Mesh).material)
    })
  }
  this.keepMesh = this.foeKeepMesh = null
  // 味方の 町に なった 昔の 敵の 城（戦争の 決着）
  for (const m of this.freedMeshes) {
    this.scene.remove(m)
    m.traverse((o) => {
      ;(o as THREE.Mesh).geometry?.dispose()
      disposeMat((o as THREE.Mesh).material)
    })
  }
  this.freedMeshes = this.stage.tiles ? this.freed.map((f) => this.mountKeepAt(f, f.era as Era, f.rooms)) : []
  const fs = this.stage.foeStart
  if (fs && (this.foeRooms[this.stageIndex] ?? 0) > 0) this.foeKeepMesh = this.mountKeepAt(fs, this.foeEra(), this.foeRooms[this.stageIndex] ?? 0, true)
  const st = this.stage.start
  if (!st) return
  this.keepMesh = this.mountKeepAt(st, this.townEra(), this.castleRooms())
}

/** 中心の 建物を 1 つ 置く（味方・敵 共通） */
export function mountKeepAt(this: World, st: { x: number; z: number }, era: Era, rooms = 0, foe = false) {
  const ctx = this.eraCtx(foe)
  // 部屋が ふえると 城が 大きく なる：天守拡張 + まわりの はなれの 棟 + すみの 塔 + 正面見張り台＆門番
  const raw = new THREE.Group()
  const keepScale = 1 + Math.min(rooms, 20) * 0.022
  const keep = eraKeep(era, ctx, 0)
  keep.scale.setScalar(keepScale)
  raw.add(keep)
  const core = keepRadius(era, 0) / BUILD_SCALE

  // 部屋 6 以上：天守の上に「展望天守尖塔＋黄金の旗」を増築して成長を実感させる
  if (rooms >= 6) {
    const upperY = 2.65 * keepScale
    const spireMat = ctx.lam('#5f6c7b')
    const goldMat = ctx.lam('#d9b148')
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.82, 0.92), spireMat)
    upper.position.set(0, upperY + 0.41, 0)
    raw.add(upper)
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.84, 0.78, 4), ctx.lam(ctx.tint?.roof ?? '#8e3d32'))
    roof.rotation.y = Math.PI / 4
    roof.position.set(0, upperY + 1.18, 0)
    raw.add(roof)
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.65, 5), goldMat)
    pole.position.set(0, upperY + 1.75, 0)
    raw.add(pole)
    const banner = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.03), ctx.basic(ctx.tint?.flag ?? '#ffd24d'))
    banner.position.set(0.22, upperY + 1.94, 0)
    raw.add(banner)
  }

  const wings = Math.min(8, Math.floor(rooms / 2))
  // 正面（門の 向き = +z の 前）は あけて、うしろと 横に ならべる
  const slots = [Math.PI, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 0.5, Math.PI * 1.5, Math.PI * 0.3, Math.PI * 1.7, Math.PI * 0.12]
  for (let i = 0; i < wings; i++) {
    const a = slots[i]
    const w = eraHouse(era, ctx, 0, 31 + i * 7)
    w.scale.setScalar(0.92)
    w.position.set(Math.sin(a) * (core + 0.85), 0, Math.cos(a) * (core + 0.85))
    w.rotation.y = a + Math.PI
    raw.add(w)
  }
  const towers = Math.min(4, Math.floor(rooms / 5))
  for (let i = 0; i < towers; i++) {
    const a = Math.PI * 0.25 + i * Math.PI * 0.5
    const t = eraTower(era, ctx, 0, 53 + i)
    t.scale.setScalar(0.8)
    t.position.set(Math.sin(a) * (core + 1.7), 0, Math.cos(a) * (core + 1.7))
    raw.add(t)
  }

  // 正面見張り台（部屋 10 以上で城門両脇に双子の見張り台＋かがり火）
  if (rooms >= 10) {
    const gateZ = core + 1.45
    for (const sx of [-1.25, 1.25]) {
      const wt = eraTower(era, ctx, 0, sx < 0 ? 71 : 73)
      wt.scale.setScalar(0.68)
      wt.position.set(sx, 0, gateZ)
      raw.add(wt)
      const fire = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), ctx.basic('#ffb84d'))
      fire.position.set(sx, 2.05, gateZ + 0.25)
      raw.add(fire)
    }
  }

  // 門番（部屋 2 以上で正面入口の両脇に鎧の門番＋槍・盾、部屋 4 以上で門アーチ追加）
  if (rooms >= 2) {
    const gateZ = core + 0.92
    const armorMat = ctx.lam('#506173')
    const helmMat = ctx.lam('#c9a23f')
    const spearMat = ctx.lam('#5c4128')
    const bladeMat = ctx.lam('#d8e2ec')
    for (const sx of [-0.68, 0.68]) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.18), armorMat)
      body.position.set(sx, 0.24, gateZ)
      raw.add(body)
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), helmMat)
      head.position.set(sx, 0.5, gateZ)
      raw.add(head)
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.03), ctx.basic('#7ef5ff'))
      visor.position.set(sx, 0.51, gateZ + 0.1)
      raw.add(visor)
      const shield = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.05), ctx.lam('#8e3d32'))
      shield.position.set(sx * 0.82, 0.26, gateZ + 0.12)
      raw.add(shield)
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.92, 5), spearMat)
      shaft.position.set(sx * 1.18, 0.46, gateZ + 0.04)
      raw.add(shaft)
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 4), bladeMat)
      tip.position.set(sx * 1.18, 0.98, gateZ + 0.04)
      raw.add(tip)
    }
    if (rooms >= 4) {
      const arch = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.18, 0.24), ctx.lam('#68737f'))
      arch.position.set(0, 1.08, gateZ - 0.1)
      raw.add(arch)
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.06), ctx.basic('#ffd24d'))
      crest.position.set(0, 1.08, gateZ + 0.04)
      raw.add(crest)
    }
  }
  // 町の すがたの 大きな しるし（味方の 町の まんなかだけ）
  const own = st === this.stage.start && rooms > 0
  const pack = this.townPack()
  const dressR = keepRadius(era, rooms) / BUILD_SCALE
  if (own) raw.add(pack ? pack.town.dress(dressR, ctx.lam) : keepDress(this.life.look, dressR, ctx))
  raw.scale.setScalar(BUILD_SCALE)
  const g = mergeStatic(raw)
  // 正面は 大通りの 広場（+z）・道の 無い 町は 門（マップの まんなか）へ むける：まとめた後に まわす
  const wrap = new THREE.Group()
  wrap.add(g)
  wrap.position.set(st.x, this.stage.heightAt(st.x, st.z) - 0.05, st.z)
  wrap.rotation.y = this.stage.street && st === this.stage.start ? 0 : Math.atan2(-st.x, -st.z)
  wrap.userData.era = era
  wrap.userData.look = own || !rooms ? this.lookId() : 0
  this.scene.add(wrap)
  this.wallObs.push({ x: st.x, z: st.z, r: keepRadius(era, rooms), water: false })
  this.wallVer++
  return wrap
}

/** 路地が できて いる 割合：いちばん 外の 輪の できぐあい × 町の 時代 */
function alleyGrowth(w: World) {
  const rings = w.townWalls[w.stageIndex] ?? []
  const last = rings[rings.length - 1]
  if (!last || !w.stage.start || !w.stage.street) return 0
  const built = rings.length > 1 ? 1 : last.built / Math.max(1, w.wallSegs(last, false).length)
  return Math.min(1, built * 1.1) * THREE.MathUtils.clamp((w.townEra() - 1) / 5, 0, 1)
}

/** 路地を 作りなおす 目じるし：育ちぐあい・建物の ならび・時代 */
export function alleySig(this: World) {
  const g = alleyGrowth(this)
  if (!g) return ''
  return `#${this.lookId()}:${Math.floor(g * 12)}:${this.townEra()}:${this.castleRooms()}:` + this.structs.filter((b) => b.stage === this.stageIndex && b.kind !== 'wall').map((b) => `${b.x.toFixed(1)},${b.z.toFixed(1)}`).join(';')
}

/** 城壁の 内がわの 路地（alleys.ts）を 建てる：しきり壁・ながや・アーチ。当たりは wallObs に 足す */
export function mountAlleys(this: World, ctx: ReturnType<World['eraCtx']>) {
  // 城壁は 1 区切りごとに 描きなおすが、路地は 形が かわる 時だけ（重いので）
  const sig = this.alleySig()
  if (sig === this.alleyKey) {
    this.wallObs.push(...this.alleyObs)
    return
  }
  this.alleyKey = sig
  this.alleys = []
  this.alleyObs = []
  if (this.alleyMesh) {
    this.scene.remove(this.alleyMesh)
    this.alleyMesh.traverse((o) => {
      ;(o as THREE.Mesh).geometry?.dispose()
      disposeMat((o as THREE.Mesh).material)
    })
    this.alleyMesh = null
  }
  const grow = alleyGrowth(this)
  if (grow <= 0) return
  const here = this.stageIndex
  const st = this.stage.start!
  const street = this.stage.street!
  const h = this.stage.heightAt
  const rings = this.townWalls[here] ?? []
  const keep = keepRadius(this.townEra(), this.castleRooms())
  const bs = this.structs.filter((b) => b.stage === here && b.kind !== 'wall' && b.kind !== 'bridge')
  const hs = [...this.houses].filter((o) => o.stage === here)
  const land = this.stage.obstacles.filter((o) => Math.hypot(o.x - st.x, o.z - st.z) < rings[rings.length - 1].r + 3)
  const gates = rings.flatMap((rg) => this.ringGates(rg).map((a) => ({ x: rg.cx + Math.cos(a) * rg.r, z: rg.cz + Math.sin(a) * rg.r })))
  // くずれた 所・まだ 無い 所も 壁が ある つもりで 数える（あとで なおると とじこめる）
  const walls = [
    ...this.wallObs.filter((o) => Math.hypot(o.x - st.x, o.z - st.z) < rings[rings.length - 1].r + 2),
    ...rings.flatMap((rg, i) => this.wallSegs(rg, i < rings.length - 1).map((sg) => ({ x: sg.x, z: sg.z, r: 0.55 * BUILD_SCALE }))),
  ]
  const all = planAlleys({
    cx: st.x, cz: st.z, keep, heightAt: h,
    rings: rings.map((rg, i) => ({ r: rg.r, seed: i + 1 + Math.round(rg.r) })),
    // 城と 建物の まわり・大通り・門の 前は あけておく
    taken: (x, z) =>
      Math.hypot(x - st.x, z - st.z) < keep + 1.15 || street.sd(x, z) < 0.55 ||
      gates.some((g) => Math.hypot(g.x - x, g.z - z) < 2.6) ||
      bs.some((b) => Math.hypot(b.x - x, b.z - z) < Math.max(STRUCTS[b.kind].foot ?? 0, STRUCTS[b.kind].r) + 0.55) ||
      hs.some((b) => Math.hypot(b.x - x, b.z - z) < 0.85 * BUILD_SCALE + 0.7) ||
      land.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.15),
    solid: (x, z) =>
      Math.hypot(x - st.x, z - st.z) < keep + 0.2 || walls.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.2) ||
      bs.some((b) => STRUCTS[b.kind].r > 0 && Math.hypot(b.x - x, b.z - z) < STRUCTS[b.kind].r + 0.2) || land.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.2),
  })
  this.alleys = all.slice(0, Math.ceil(all.length * grow))
  const top = this.townEra()
  const raw = new THREE.Group()
  this.alleys.forEach((p, i) => {
    // 城に 近いほど 古い 時代の 石が のこる
    const era = Math.max(3, top - Math.floor(p.h * 40) % 3) as Era
    const y = Math.min(h(p.x, p.z), h(p.x + Math.cos(p.a), p.z + Math.sin(p.a)), h(p.x - Math.cos(p.a), p.z - Math.sin(p.a))) - 0.06
    if (p.kind === 'arch') raw.add(alleyArch(this, era, p, y))
    else if (p.kind === 'house') {
      const m = eraHouse(era, ctx, (p.h > 0.9 ? 1 : 0) as Wear, i * 13 + 7)
      m.scale.setScalar(0.92)
      m.position.set(p.x, y, p.z)
      // 玄関は 内がわの 路地へ
      m.rotation.y = Math.abs(Math.cos(p.a - p.out)) > 0.7 ? -p.a : Math.atan2(-Math.cos(p.out), -Math.sin(p.out))
      raw.add(m)
    } else {
      const m = eraWall(era, ctx, (p.h > 0.45 ? 0 : 1) as Wear, p.len + 0.3, i * 7 + 3)
      m.scale.set(1, 0.82, 0.9)
      m.position.set(p.x, y, p.z)
      m.rotation.y = -p.a
      raw.add(m)
    }
    this.alleyObs.push(...pieceCircles(p))
  })
  const merged = bakeColors(mergeByColor(raw), this.paintLam())
  raw.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
  this.scene.add(merged)
  this.alleyMesh = merged
  this.wallObs.push(...this.alleyObs)
}

/** 路地の アーチ：両わきの 柱と わたした 石・つりさげた あかり（下を くぐれる） */
function alleyArch(w: World, era: Era, p: AlleyPiece, y: number) {
  const g = new THREE.Group()
  const c = w.eraCtx().lam(era === 6 ? '#f2f0e8' : era === 7 ? '#a05a44' : era === 9 ? '#4a6078' : era <= 3 ? '#7a5230' : '#9aa0aa')
  const box = (bw: number, bh: number, bd: number, m: THREE.Material, x: number, by: number) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m)
    b.position.set(x, by, 0)
    g.add(b)
  }
  const s = p.len / 2
  for (const k of [-1, 1]) box(0.28, 1.5, 0.4, c, k * s, 0.75)
  box(p.len + 0.4, 0.26, 0.44, c, 0, 1.6)
  const look = w.townPaint()
  box(p.len * 0.7, 0.12, 0.34, w.sharedLam(look?.roof ?? '#8a4a3a'), 0, 1.79)
  // すがたの 色の 小旗を つりさげる
  if (look) for (let i = 0; i < 5; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 3), w.sharedLam(i % 2 ? '#f4e8c8' : look.flag))
    f.rotation.x = Math.PI
    f.position.set((i / 4 - 0.5) * p.len * 0.7, 1.36, 0.24)
    g.add(f)
  }
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.16), w.lam('#ffd98a', { emissive: '#ffb84a', emissiveIntensity: 0.7 }))
  lamp.name = 'lit'
  lamp.position.set(0, 1.36, 0)
  g.add(lamp)
  g.position.set(p.x, y, p.z)
  g.rotation.y = -p.a
  return g
}

/** 城壁を 描きなおす（輪ごとに まとめて 1 つに）。あたり判定 `wallObs` も 作りなおす */
export function mountWalls(this: World) {
  if (this.wallMesh) {
    this.scene.remove(this.wallMesh)
    this.wallMesh.traverse((o) => {
      ;(o as THREE.Mesh).geometry?.dispose()
      disposeMat((o as THREE.Mesh).material)
    })
    this.wallMesh = null
  }
  this.wallObs = []
  this.wallVer++
  const ctxOwn = this.eraCtx()
  const ctxFoe = this.eraCtx(true)
  const all = new THREE.Group()
  const h = this.stage.heightAt
  for (const [gi, rings] of [this.townWalls[this.stageIndex] ?? [], this.foeWalls[this.stageIndex] ?? [], ...(this.stage.tiles ? this.freed.map((f) => f.rings) : [])].entries()) rings.forEach((ring, ri) => {
    const ctx = gi === 1 ? ctxFoe : ctxOwn
    const inner = ri < rings.length - 1
    const baseWear: Wear = inner ? (ring.age > 2400 ? 2 : ring.age > 600 ? 1 : 0) : 0
    const baseEra = Math.min(9, Math.max(2, ring.era)) as Era
    const segs = this.wallSegs(ring, inner).slice(0, ring.built)
    const raw = new THREE.Group()
    let eraSum = 0
    segs.forEach((sg, k) => {
      const se = Math.min(9, Math.max(2, ring.segEra?.[k] ?? baseEra)) as Era
      eraSum += se
      const sd = Math.min(2, Math.max(0, ring.segDmg?.[k] ?? 0)) as Wear
      const wBase: Wear = baseWear === 2 && k % 3 ? 1 : baseWear
      const wSeg = Math.max(wBase, sd) as Wear
      const seg = eraWall(se, ctx, wSeg, sg.len / BUILD_SCALE, sg.i * 7 + ri)
      seg.scale.setScalar(BUILD_SCALE)
      seg.position.set(sg.x, h(sg.x, sg.z) - 0.05, sg.z)
      // 外がわ（-z）を 外へ むける
      seg.rotation.y = -sg.a - Math.PI / 2
      raw.add(seg)
      // 町の すがたの 小さな のぼり（自分の 町の 外の 輪だけ）
      if (gi === 0 && ctx.tint && wSeg === 0 && sg.i % 3 === 1) {
        const y = h(sg.x, sg.z) + WALL_H[se] * BUILD_SCALE
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.2, 5), this.sharedLam('#4a3a30'))
        pole.position.set(sg.x, y + 0.5, sg.z)
        const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.62, 0.04), glowMat(ctx.tint.flag))
        cloth.position.set(sg.x + 0.22, y + 0.75, sg.z)
        raw.add(pole, cloth)
      }
      // くずれた 所は 通れる
      if (wSeg < 2) this.wallObs.push({ x: sg.x, z: sg.z, r: 0.55 * BUILD_SCALE * (se >= 4 ? 1 : 0.8), water: false })
      // 区切り 6 つごとに 小さな 塔
      if (sg.i % 6 === 0 && se >= 4) {
        const t = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, WALL_H[se] + 0.6, 10), ctx.lam(se === 6 ? '#f2f0e8' : se === 7 ? '#a05a44' : se === 9 ? '#4a6078' : '#9aa0aa'))
        t.scale.setScalar(BUILD_SCALE)
        t.position.set(sg.x, h(sg.x, sg.z) + ((WALL_H[se] + 0.6) / 2) * BUILD_SCALE * (wSeg === 2 ? 0.5 : 1) - 0.05, sg.z)
        if (wSeg === 2) t.scale.y *= 0.5
        raw.add(t)
      }
    })
    // 門（両わきが 建ったら。時代は できている 区切りの 平均に 合わせる）
    if (ring.built >= 2) {
      const gateEra = Math.min(9, Math.max(2, Math.round(eraSum / Math.max(1, segs.length)))) as Era
      for (const ga of this.ringGates(ring)) {
        const gx = ring.cx + Math.cos(ga) * ring.r
        const gz = ring.cz + Math.sin(ga) * ring.r
        const gate = eraGate(gateEra, ctx, baseWear, GATE_W / BUILD_SCALE, ri + 3)
        gate.scale.setScalar(BUILD_SCALE)
        gate.position.set(gx, h(gx, gz) - 0.05, gz)
        gate.rotation.y = -ga - Math.PI / 2
        raw.add(gate)
        for (const sx of [-1, 1]) {
          const px = gx + Math.cos(ga + Math.PI / 2) * sx * (GATE_W / 2 + 0.35 * BUILD_SCALE)
          const pz = gz + Math.sin(ga + Math.PI / 2) * sx * (GATE_W / 2 + 0.35 * BUILD_SCALE)
          this.wallObs.push({ x: px, z: pz, r: 0.5 * BUILD_SCALE, water: false })
        }
      }
    }
    const merged = bakeColors(mergeByColor(raw), this.paintLam())
    raw.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
    all.add(merged)
  })
  this.scene.add(all)
  this.wallMesh = all
  this.mountAlleys(ctxOwn)
  this.mountKeep()
}

/** 城壁の 輪の 区切りごとの 時代・傷みの 配列を 用意する */
function ensureWallMeta(ring: TownRing, n: number) {
  if (!ring.segEra) ring.segEra = Array.from({ length: n }, () => ring.era)
  while (ring.segEra.length < n) ring.segEra.push(ring.era)
  if (!ring.segDmg) ring.segDmg = Array.from({ length: n }, () => 0)
  while (ring.segDmg.length < n) ring.segDmg.push(0)
}

/**
 * 城壁の 輪を そだてる（味方・敵 共通）。ds = まんなかからの 建物の 遠さ / start = 中心の 建物の 半径 / workers = 働く 数。
 * 新しい 輪を 引く・区切りを のばす・敵は 1〜2 区切りずつ 新時代へ 建てかえ（味方は いしくが layWall で 順次 修理＆建てかえ）。
 */
function growRings(w: World, rings: TownRing[], c: { x: number; z: number }, era: number, ds: number[], start: number, workers: number, say: boolean, auto = true) {
  ds.sort((a, b) => a - b)
  let far = start
  for (const d of ds) if (d <= far + 4.4 * BUILD_SCALE) far = Math.max(far, d)
  const last = rings[rings.length - 1]
  let changed = false
  const gate = Math.atan2(-c.z, -c.x)
  if (!last || far > last.r - 1.2 * BUILD_SCALE) {
    // 前の 輪が 6 わり できていない うちは 新しく 引かない
    if (!last || last.built >= w.wallSegs(last, false).length * 0.6) {
      rings.push({ r: Math.max(far + 1.6 * BUILD_SCALE, !auto && w.stage.street ? PLAZA_RING : 5 * BUILD_SCALE, last ? last.r + 3.5 * BUILD_SCALE : 0), era, built: 0, age: 0, cx: c.x, cz: c.z, gate })
      changed = true
      if (say) w.say(last ? 'まちが ひろがって、そとに あたらしい へいを きずきはじめた' : 'まちの まわりに へいを きずきはじめた')
    }
  }
  const ring = rings[rings.length - 1]
  const segs = w.wallSegs(ring, false)
  ensureWallMeta(ring, segs.length)
  // 敵の 町は 勝手に のび、完成後は 1〜2 区切りずつ 修理・新時代へ 建てかえる（一気に 取り替えない）
  if (auto && workers > 0) {
    if (ring.built < segs.length) {
      const add = workers >= 4 ? 2 : 1
      for (let i = 0; i < add && ring.built < segs.length; i++) {
        ring.segEra![ring.built] = era
        ring.segDmg![ring.built] = 0
        ring.built++
      }
      const sg = segs[ring.built - 1]
      if (sg) {
        w.burst(sg.x, w.stage.heightAt(sg.x, sg.z) + 1, sg.z, 'spark', 5, 1.6)
        if (say && ring.built % 6 === 1) w.mark(sg.x, sg.z, 1)
      }
      if (say && ring.built === segs.length) w.say('へいが ぐるりと かこんだ！')
      changed = true
    } else {
      let step = workers >= 4 ? 2 : 1
      for (let k = 0; k < segs.length && step > 0; k++) {
        if (ring.segDmg![k] > 0) {
          ring.segDmg![k] = 0
          changed = true
          step--
        } else if (ring.segEra![k] < era) {
          ring.segEra![k] = era
          changed = true
          step--
        }
      }
      if (ring.segEra!.every((e) => e >= era)) ring.era = era
    }
  }
  return changed
}

/** 輪の 見た目が変わったかの 目印（古び・区切りごとの 時代と 傷みの 合計） */
const ringSig = (r: TownRing) => `${r.age > 2400 ? 2 : r.age > 600 ? 1 : 0}:${r.built}:${r.era}:${r.segEra?.reduce((a, b) => a + b, 0) ?? 0}:${r.segDmg?.reduce((a, b) => a + b, 0) ?? 0}`

/**
 * 城壁（計画 B4）：6 秒ごと。
 * - 時代 2 から、家が 3 けん 以上の 町を 住民が 囲む（門は マップの まんなかの 向き = 大通り）
 * - 外がわの 輪の 外に 建物が 出ると、もっと 外に 新しい 輪。内がわの 古い輪は 古い時代のまま のこって 少しずつ 崩れる（年輪）
 * - 外がわの 輪も 経年や 敵襲で ところどころ 傷み・崩れ、いしくが 資材を 運んで 修理や 新時代への 順次建てかえを する
 */
export function updateTownWall(this: World, dt: number) {
  const here = this.stageIndex
  const rings = (this.townWalls[here] ??= [])
  const foeRings = (this.foeWalls[here] ??= [])
  for (const rs of [rings, foeRings]) for (let i = 0; i < rs.length; i++) rs[i].age += dt
  this.wallT -= dt
  if (this.wallT > 0 && !this.wallDirty) return
  if (this.wallT <= 0) this.wallT = 6
  let changed = this.wallDirty
  this.wallDirty = false
  const era = this.townEra()
  const c = this.townCenter()
  // 門は 大通りが ぬける 所に（昔の セーブの 輪も ここで 向きを かえる）
  if (this.stage.street) for (const r of rings) {
    const g = this.stage.street.gates(r.r)[0]
    if (g !== undefined && Math.abs(g - r.gate) > 0.01) {
      r.gate = g
      changed = true
    }
  }
  const town = this.houses.filter((h) => h.stage === here && h.level >= 2 && Math.hypot(h.x - c.x, h.z - c.z) < 30 * BUILD_SCALE)
  const rooms = this.stage.start ? this.castleRooms() : 0
  if (era >= 2 && (town.length >= 3 || rooms >= 3)) {
    // まんなかから つながっている 物だけ 数える（はなれた 野生の子の 家は 入れない）
    const ds = [
      ...town.map((h) => Math.hypot(h.x - c.x, h.z - c.z) + 0.9 * BUILD_SCALE),
      ...(rooms ? [keepRadius(era, rooms) + 0.6 * BUILD_SCALE] : []),
      ...this.structs.filter((b) => b.stage === here && b.kind !== 'wall' && b.kind !== 'crate' && b.kind !== 'bridge').map((b) => Math.hypot(b.x - c.x, b.z - c.z) + STRUCTS[b.kind].r),
    ]
    const workers = this.creatures.filter((k) => this.ally(k) && k.state !== 'dead' && k.state !== 'faint' && k.grow === 0).length
    changed = growRings(this, rings, c, era, ds, this.stage.start ? 3.4 * BUILD_SCALE : 0, workers, true, false) || changed
  }
  // 経年と 敵襲による 城壁の 傷み・崩れ（区切りごとに 少しずつ。内側の 古い輪は 早く 傷み、外側の 輪も 敵襲や 経年で 傷む）
  for (const [isAlly, rs] of [[true, rings], [false, foeRings]] as const) {
    rs.forEach((ring, ri) => {
      if (ring.built < 4) return
      const inner = ri < rs.length - 1
      const segs = this.wallSegs(ring, inner)
      ensureWallMeta(ring, segs.length)
      const raidHit = isAlly && this.army?.phase === 'on' && !inner && Math.random() < 0.25
      const wearHit = inner ? ring.age > 360 && Math.random() < 0.08 : ring.age > 900 && Math.random() < 0.035
      if (raidHit || wearHit) {
        const k = Math.floor(Math.random() * Math.min(ring.built, segs.length))
        const cur = ring.segDmg![k] ?? 0
        if (cur < 2) {
          ring.segDmg![k] = cur + 1
          changed = true
          if (raidHit && cur + 1 === 2) {
            const sg = segs[k]
            if (sg) this.burst(sg.x, this.stage.heightAt(sg.x, sg.z) + 1, sg.z, 'cube', 8, 2.5)
            this.say('てきぐんに へいの いちぶが こわされた！')
          }
        }
      }
    })
  }
  // 敵の 町の へい
  const fs = this.stage.foeStart
  if (fs) {
    const fera = this.foeEra()
    const fr = this.foeRooms[here] ?? 0
    if (fera >= 2 && fr >= 3) changed = growRings(this, foeRings, fs, fera, [keepRadius(fera, fr) + 0.6 * BUILD_SCALE], 3.4 * BUILD_SCALE, this.foeWorkers(), false) || changed
  }
  const sig = [...rings, ...foeRings].map(ringSig).join('|') + this.alleySig()
  if (changed || !this.wallMesh || this.wallMesh.userData.sig !== sig) {
    this.mountWalls()
    if (this.wallMesh) this.wallMesh.userData.sig = sig
  }
}

/** 敵の 町の 時代（敵の 家の 数で 上がる。枝は 味方と 反対） */
export function foeEra(this: World): Era {
  const here = this.stageIndex
  const n = this.foeRooms[here] ?? 0
  const rb = (this.foeWalls[here] ?? []).reduce((s, r) => s + r.built, 0)
  return eraOf(eraStep(n * 1.2 + rb * 0.06), this.foePath[here])
}

/** 敵の 町で 働く 数（この 箱庭に いる 敵） */
export function foeWorkers(this: World) {
  return this.creatures.filter((c) => c.team === 'wild' && c.sp.temper === 'wild' && c.state !== 'dead' && c.state !== 'faint').length
}

/** 敵の 町の 区画：中心から 外へ 輪を ひろげて 空いた 平らな 所（味方の 町からは はなれる） */
export function foeLot(this: World): { x: number; z: number } | null {
  const fs = this.stage.foeStart
  if (!fs) return null
  const here = this.stageIndex
  const h = this.stage.heightAt
  const GAP = 3.0 * BUILD_SCALE
  const all = [...this.houses, ...this.foeHouses].filter((o) => o.stage === here)
  const bs = this.structs.filter((b) => b.stage === here && b.kind !== 'wall' && b.kind !== 'bridge')
  const ac = this.townCenter()
  const allyR = ((this.townWalls[here] ?? []).slice(-1)[0]?.r ?? 8 * BUILD_SCALE) + 2 * BUILD_SCALE
  const rings = this.foeWalls[here] ?? []
  for (let n = 2; n < 10; n++) {
    const r = n * GAP * 0.9
    const cnt = Math.max(5, Math.round((Math.PI * 2 * r) / 3.1))
    for (let i = 0; i < cnt; i++) {
      const a = n * 1.7 + ((i * 2) % cnt) * ((Math.PI * 2) / cnt)
      const x = fs.x + Math.cos(a) * r
      const z = fs.z + Math.sin(a) * r
      if (Math.abs(x) > HALF - 1.4 || Math.abs(z) > HALF - 1.4) continue
      if (Math.max(Math.abs(h(x + 0.6, z) - h(x - 0.6, z)), Math.abs(h(x, z + 0.6) - h(x, z - 0.6))) > 0.45) continue
      if (Math.hypot(x - ac.x, z - ac.z) < allyR) continue
      if (all.some((o) => Math.hypot(o.x - x, o.z - z) < 2.6 * BUILD_SCALE)) continue
      if (bs.some((o) => Math.hypot(o.x - x, o.z - z) < STRUCTS[o.kind].r + 1.6 * BUILD_SCALE)) continue
      if (this.stage.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 1.3)) continue
      const d0 = Math.hypot(x - fs.x, z - fs.z)
      if (rings.some((rg) => Math.abs(d0 - rg.r) < 1.9 * BUILD_SCALE)) continue
      return { x, z }
    }
  }
  return null
}

/**
 * 敵の 町（計画 B6）：`Stage.foeStart`（森は 北東の 高台）で、敵が 勝手に 家を 建てて 町と 城を そだてる。12 秒ごと。
 * 形は 味方と 同じ（`eraHouse` / `eraKeep` / `eraWall`）、枝は 味方と 反対。のんびりでも 建てるだけは する
 */
export function updateFoeTown(this: World, dt: number) {
  // 敵の 町も 城：28 秒ごとに 敵が いれば 部屋が ふえて 城が 大きく なる（小さな 家は 作らない）
  const fs = this.stage.foeStart
  if (!fs) return
  this.foeT -= dt
  if (this.foeT > 0) return
  this.foeT = 28
  const here = this.stageIndex
  const workers = this.foeWorkers()
  if (!workers) return
  const rooms = this.foeRooms[here] ?? 0
  const step = eraStep(rooms * 1.2)
  if (step >= 6 && !this.foePath[here]) this.foePath[here] = this.eraPath[here] === 'white' ? 'steam' : this.eraPath[here] === 'steam' ? 'white' : 'steam'
  const before = this.foeEra()
  // 味方と おなじくらいの 速さ（28 秒に 1/4 の 見こみ = 2 分に 1 部屋 ほど。敵が 多いと すこし 速い）
  if (Math.random() < 0.22 && rooms < Math.min(MAX_ROOMS, 4 + before * 2, this.castleRooms() + 4)) {
    this.foeRooms[here] = rooms + 1
    if (rooms === 0) {
      this.say('きたの たかだいに てきが しろを きずきはじめた…')
      this.mark(fs.x, fs.z, 3)
    }
    const era = this.foeEra()
    this.mountWalls()
    if (era !== before && era > 1) this.say(`てきの しろが「${ERA_NAME[era]}」に なった`)
  }
}

export function calcVillage(this: World) {
  // 城の 部屋 1 つ = 家 1 けんと 同じ 1 点
  let score = this.houses.filter((h) => h.stage === this.stageIndex && h.level >= 3).length + (this.stage.start ? this.castleRooms() : 0)
  let castle = !!this.stage.start && this.castleRooms() >= 8
  for (const b of this.structs) {
    if (b.stage !== this.stageIndex || !this.structDone(b)) continue
    score += STRUCTS[b.kind].score
    if (b.kind === 'castle') castle = true
  }
  this.vScore = score
  this.vLv = castle && score >= 9 ? 3 : score >= 9 ? 2 : score >= 4 ? 1 : 0
}

export function villageLevel(this: World) {
  return this.vLv
}

export function villageName(this: World) {
  const look = this.vLv > 0 && this.townPaint() ? `${this.townPaint()!.name}の ` : ''
  const base = look + (['ミドリ', 'スナハマ', 'サンゴ', 'ワタユキ', 'コオリ', 'ホムラ', 'イシブミ'][this.stageIndex] ?? 'ホシ')
  return base + ['', 'むら', 'まち', 'じょうかまち'][this.vLv]
}

/** 箱庭をひろげる（ステージを作り直す。家・建物・置き物・たまごはそのまま残る） */
/** 町の まんなか（計画 B3）：ステージの はじまりの場所 → いちばん 古い家 → ペットの いる所 */
export function townCenter(this: World) {
  if (this.stage.start) return this.stage.start
  const h = this.houses.find((h) => h.stage === this.stageIndex)
  return h ? { x: h.x, z: h.z } : { x: this.pet.x, z: this.pet.z }
}

/**
 * 町の 区画（計画 B3）：まんなかから 外へ、輪を 1 つずつ ひろげながら 空いている 場所を さがす（アリの巣のように 外へ 育つ）。
 * clear = ほかの 家・建物と あける 間。outer = 畑や 風車など 町の 外がわに 置く物（いま 建っている いちばん 外の輪から さがす）
 */
export function townLot(this: World, clear: number, outer = false, tight = false): { x: number; z: number } | null {
  const c = this.townCenter()
  const here = this.stageIndex
  const hs = this.houses.filter((h) => h.stage === here)
  const bs = this.structs.filter((b) => b.stage === here && b.kind !== 'wall' && b.kind !== 'bridge')
  const h = this.stage.heightAt
  const GAP = 4.2 * BUILD_SCALE
  const street = this.stage.street
  // 道ぞい：広場に 近い 所から、両がわに 玄関を むけて ならべる（畑・風車・置き物は べつ）
  const foot = Math.max(0.8, clear - 1.2)
  const free = (x: number, z: number) => {
    if (Math.abs(x) > HALF - 1.4 || Math.abs(z) > HALF - 1.4) return false
    if (Math.max(Math.abs(h(x + 0.6, z) - h(x - 0.6, z)), Math.abs(h(x, z + 0.6) - h(x, z - 0.6))) > 0.45) return false
    if (hs.some((o) => Math.hypot(o.x - x, o.z - z) < 2.6 * BUILD_SCALE)) return false
    if (bs.some((o) => Math.hypot(o.x - x, o.z - z) < foot + (STRUCTS[o.kind].foot ?? STRUCTS[o.kind].r) + 0.7)) return false
    if (this.items.some((o) => o.stage === here && Math.hypot(o.x - x, o.z - z) < foot + 0.3)) return false
    if (this.stage.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + foot)) return false
    const d0 = Math.hypot(x - c.x, z - c.z)
    if (d0 < 3.7 * BUILD_SCALE + foot + 0.4) return false
    return !(this.townWalls[here] ?? []).some((rg) => Math.abs(d0 - rg.r) < foot + 1.1)
  }
  // はじめの 城壁の 内がわに 入る 所を 先に うめる（すぐに 2 つめの 輪を ひかない ように）
  if (street && !outer && !tight) for (const lim of [PLAZA_RING - 1.4 * BUILD_SCALE, 99]) {
    for (let s = 0; s < Math.max(street.town, street.west); s += 0.8) {
      for (const [dir, side] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
        if (s > (dir > 0 ? street.town : street.west)) continue
        const p = street.at(s * dir)
        // 道と 広場の ふちから 外へ 出た 所
        for (let o = p.half; o < 8; o += 0.2) {
          const x = p.x + p.nx * o * side
          const z = p.z + p.nz * o * side
          if (street.sd(x, z) < foot + 0.45) continue
          if (Math.hypot(x - c.x, z - c.z) + foot <= lim && free(x, z)) return { x, z }
          break
        }
      }
    }
  }
  let n0 = 1
  if (outer) {
    let far = 0
    // はなれた所の 家（野生の子の 家など）は 数えない：町から 1 輪より 遠くへ とばない
    const ds = [...hs, ...bs].map((o) => Math.hypot(o.x - c.x, o.z - c.z)).sort((a, b) => a - b)
    for (const d of ds) if (d <= far + GAP * 1.6) far = d
    n0 = Math.max(1, Math.round(far / GAP))
  }
  for (let n = n0; n < 16; n++) {
    // tight（置き物）：輪と輪の あいだ（家の すきま）に 置く
    const r = (n + (tight ? 0.5 : 0)) * GAP
    const cnt = Math.max(5, Math.round((Math.PI * 2 * r) / 4.4))
    // 輪ごとに 角度を ずらす（放射の 道が まっすぐ そろいすぎないように）
    const off = n * 2.399963
    for (let i = 0; i < cnt; i++) {
      // 輪の中は まんなかに 近い 順ではなく、ひとつ とばしで うめる（すきまが 広い路地に なる）
      const k = (i * 2) % cnt + (i * 2 >= cnt && cnt % 2 === 0 ? 1 : 0)
      const a = off + (k / cnt) * Math.PI * 2
      const x = c.x + Math.cos(a) * r
      const z = c.z + Math.sin(a) * r
      // お城から東西へ抜ける広い大通り（幅 4.0 マス）を確保して冒険感を出す
      if (street ? street.sd(x, z) < (tight ? 0.7 : foot + 0.4) : !tight && Math.abs(z - c.z) < 2.0 && Math.abs(x - c.x) > 2.5) continue
      if (Math.abs(x) > HALF - 1.4 || Math.abs(z) > HALF - 1.4) continue
      if (Math.max(Math.abs(h(x + 0.6, z) - h(x - 0.6, z)), Math.abs(h(x, z + 0.6) - h(x, z - 0.6))) > 0.45) continue
      if (hs.some((o) => Math.hypot(o.x - x, o.z - z) < (tight ? 1.7 * BUILD_SCALE : Math.max(2.6 * BUILD_SCALE, clear)))) continue
      if (bs.some((o) => Math.hypot(o.x - x, o.z - z) < (tight ? Math.max(1.5, (STRUCTS[o.kind].foot ?? 1) + 0.5) : Math.max(2.2, clear, (STRUCTS[o.kind].foot ?? 1) + 1.2)))) continue
      if (tight && this.items.some((o) => o.stage === here && Math.hypot(o.x - x, o.z - z) < 1.3)) continue
      if (this.stage.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 1.3)) continue
      // 城壁の 上と、門から まんなかへの 大通りには 建てない
      const d0 = Math.hypot(x - c.x, z - c.z)
      const fs0 = this.stage.foeStart
      if (fs0 && Math.hypot(x - fs0.x, z - fs0.z) < ((this.foeWalls[here] ?? []).slice(-1)[0]?.r ?? 7 * BUILD_SCALE) + 2.5 * BUILD_SCALE) continue
      if (this.stage.start && d0 < 3.4 * BUILD_SCALE) continue
      if ((this.townWalls[here] ?? []).some((rg) => Math.abs(d0 - rg.r) < 1.9 * BUILD_SCALE)) continue
      const ga = Math.atan2(-c.z, -c.x)
      const along = (x - c.x) * Math.cos(ga) + (z - c.z) * Math.sin(ga)
      const side = Math.abs(-(x - c.x) * Math.sin(ga) + (z - c.z) * Math.cos(ga))
      if (!street && along > 1.5 * BUILD_SCALE && side < 1.7 * BUILD_SCALE) continue
      return { x, z }
    }
  }
  return null
}

/** 見本（計画 B の 見た目）：7 つの時代の 家と塔を、新しい / 古びた で ならべる。確認用（`world.showEras()`） */
export function showEras(this: World, wear: Wear = 0, from = 1, to = 9, scale = 1) {
  const ctx = { lam: (c: string) => this.lam(c), basic: (c: string) => psx(new THREE.MeshBasicMaterial({ color: c }), { soft: true }) }
  const g = new THREE.Group()
  // みおろしの画面で 左 → 右に ならぶように、ななめ（x+ / z-）に 置く
  const pad = new THREE.Mesh(new THREE.BoxGeometry(60, 0.3, 6), this.lam(['#7f9a5c', '#748a56', '#66784e'][wear]))
  pad.position.y = -0.15
  pad.rotation.y = Math.PI / 4
  g.add(pad)
  const mid = (from + to) / 2
  for (let e = from; e <= to; e++) {
    const d = (e - mid) * 3.9 * scale
    const turn = Math.PI / 4 + 0.55
    const h = eraHouse(e as Era, ctx, wear, e * 3 + wear)
    h.position.set(d + 0.95 * scale, 0, -d - 0.95 * scale)
    h.rotation.y = turn
    h.scale.setScalar(scale)
    const t = eraTower(e as Era, ctx, wear, e * 5 + wear)
    t.position.set(d - 0.95 * scale, 0, -d + 0.95 * scale)
    t.rotation.y = turn
    t.scale.setScalar(scale)
    g.add(h, t)
  }
  this.scene.add(g)
  return g
}

/** ちゅうもん（計画 B1）：買った物は 列に ならぶ。だいくたちが 順番に 取りかかる */
export function addOrder(this: World, s: ShopItem) {
  this.orders.push({ id: s.id, stage: this.stageIndex })
  this.grantWish(s)
  this.orderT = Math.min(this.orderT, 0.6)
}

/** この箱庭の ちゅうもんの 名前（列の順） */
export function orderNames(this: World) {
  return this.orders.filter((o) => o.stage === this.stageIndex).map((o) => SHOP.find((s) => s.id === o.id)?.name ?? '？')
}

/** 予約キューの並べ替え：指定番目の注文を最優先（先頭）へ移動する */
export function promoteOrder(this: World, idxInStage: number) {
  const indices: number[] = []
  this.orders.forEach((o, i) => {
    if (o.stage === this.stageIndex) indices.push(i)
  })
  if (idxInStage <= 0 || idxInStage >= indices.length) return false
  const from = indices[idxInStage]
  const to = indices[0]
  const [picked] = this.orders.splice(from, 1)
  this.orders.splice(to, 0, picked)
  const name = SHOP.find((s) => s.id === picked.id)?.name ?? 'ちゅうもん'
  this.say(`「${name}」を さいゆうせん（先頭）に した！`)
  this.onSfx('select')
  return true
}

/** 予約キューのキャンセル：注文を取り消してコインを全額返金する */
export function cancelOrder(this: World, idxInStage: number) {
  const indices: number[] = []
  this.orders.forEach((o, i) => {
    if (o.stage === this.stageIndex) indices.push(i)
  })
  if (idxInStage < 0 || idxInStage >= indices.length) return false
  const [removed] = this.orders.splice(indices[idxInStage], 1)
  const item = SHOP.find((s) => s.id === removed.id)
  const refund = item?.price ?? 0
  if (refund > 0) this.coins += refund
  this.say(`「${item?.name ?? 'ちゅうもん'}」を とりけした${refund > 0 ? `（+${refund}コイン へんきん）` : ''}`)
  this.onSfx('select')
  return true
}

/**
 * ちゅうもんの列を すすめる。いちどに 進める 現場は「1 + 村のレベル」まで。
 * 場所は 人ではなく 住民が 決める（村の まんなかの まわり）。置き物は 組み立て場（crate）を へて できあがる
 */
export function updateOrders(this: World, dt: number) {
  this.orderT -= dt
  if (this.orderT > 0) return
  this.orderT = 1.5
  const here = this.stageIndex
  const i = this.orders.findIndex((o) => o.stage === here)
  if (i < 0) return
  if (this.structs.filter((b) => b.stage === here && b.ordered && !this.structDone(b)).length >= 1 + this.vLv) return
  if (!this.creatures.some((c) => this.ally(c) && c.state !== 'dead' && c.state !== 'faint')) return
  const o = this.orders[i]
  const s = SHOP.find((x) => x.id === o.id)
  if (!s || (!s.plan && !s.item)) return void this.orders.splice(i, 1)
  const c = this.villageCenter()
  const site = this.planStruct(s.plan ?? 'crate', c.x, c.z, true)
  // 場所が 見つからない時は 列の うしろへ まわす
  if (!site) return void this.orders.push(this.orders.splice(i, 1)[0])
  site.ordered = true
  if (s.item) site.item = s.item
  this.orders.splice(i, 1)
  this.mark(site.x, site.z, 2)
  this.say(`${s.name}に とりかかった！`)
}

/**
 * 地形が 変わった後（地形の作りなおし・かいたく）に、水・溶岩・急な坂・島の外に かさなった 家・建物・置き物を
 * いちばん近い 平らな所へ うつす。ステージを読みこむ時、モデルを 置く前に 呼ぶ。はしは 水の上に無ければ 取りのぞく
 */
export function settle(this: World) {
  const here = this.stageIndex
  const h = this.stage.heightAt
  const fixed = this.stage.obstacles
  const lim = HALF - 0.5
  const bad = (x: number, z: number, r: number) => {
    if (Math.abs(x) > lim || Math.abs(z) > lim) return true
    if (Math.max(Math.abs(h(x + 0.6, z) - h(x - 0.6, z)), Math.abs(h(x, z + 0.6) - h(x, z - 0.6))) > 0.45) return true
    return fixed.some((o) => (o.water || o.r > 0.8) && Math.hypot(o.x - x, o.z - z) < o.r + r)
  }
  const taken: { x: number; z: number; r: number }[] = []
  // 大通りが できる 前の セーブ：道の 上の 物は となりへ、ふんすいは 広場へ
  const street = this.stage.street
  const st = this.stage.start
  const onRoad = (x: number, z: number, r: number) => (!!street && street.sd(x, z) < r + 0.1) || (this.stage.roads?.sd(x, z) ?? 9) < r + 0.1
  const nearTown = (x: number, z: number, r: number) => {
    if (!street || !st) return false
    const d = Math.hypot(x - st.x, z - st.z)
    return d < 3.7 * BUILD_SCALE + r || (this.townWalls[here] ?? []).some((g) => Math.abs(d - g.r) < r + 1)
  }
  const place = (o: { x: number; z: number }, r: number) => {
    if (bad(o.x, o.z, r) || onRoad(o.x, o.z, r)) {
      search: for (let d = 1; d < HALF * 2; d += 1) {
        for (let a = 0; a < 16; a++) {
          const x = o.x + Math.cos((a / 16) * Math.PI * 2) * d
          const z = o.z + Math.sin((a / 16) * Math.PI * 2) * d
          if (bad(x, z, r) || onRoad(x, z, r) || nearTown(x, z, r) || taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + r + 0.4)) continue
          o.x = x
          o.z = z
          break search
        }
      }
    }
    taken.push({ x: o.x, z: o.z, r })
  }
  for (const hs of this.houses) if (hs.stage === here) place(hs, 1.1)
  this.structs = this.structs.filter((b) => b.stage !== here || b.kind !== 'bridge' || fixed.some((o) => o.water && Math.hypot(o.x - b.x, o.z - b.z) < o.r + 0.8))
  const bs = this.structs.filter((b) => b.stage === here && b.kind !== 'bridge' && b.kind !== 'wall')
  const size = (b: Struct) => Math.max(0.6, STRUCTS[b.kind].r, street ? (STRUCTS[b.kind].foot ?? 0) * 0.8 : 0)
  const fo = street ? bs.find((b) => b.kind === 'fountain') : undefined
  if (fo && street) {
    fo.x = street.plaza.x
    fo.z = street.plaza.z
  }
  // 動かさない 物を 先に 数えて、動かす 物が その 上に こないように
  const moves = bs.filter((b) => b !== fo && (bad(b.x, b.z, size(b)) || onRoad(b.x, b.z, size(b))))
  for (const b of bs) if (!moves.includes(b)) taken.push({ x: b.x, z: b.z, r: size(b) })
  for (const b of moves) place(b, size(b))
  for (const it of this.items) if (it.stage === here) place(it, 0.4)
}

export function expandLand(this: World, level: number) {
  if (this.worldMode) return
  const eggs = this.eggs.map((e) => ({ x: e.x, z: e.z, t: e.t, parents: e.parents, kind: e.kind, wild: e.wild, lucky: e.lucky, deco: e.deco }))
  this.land = level
  this.stat('lands')
  setLandSize(LAND_SIZES[level])
  this.flash = 1
  this.loadStage(this.stageIndex)
  for (const e of eggs) this.layEgg(e.x, e.z, e.parents, e.t, e.kind, e.wild, e.lucky, e.deco)
  this.say(`はこにわが ${LAND_SIZES[level]} に ひろがった！`)
  this.onSfx('expand')
  this.save()
}

/** おまつりを はじめる（村レベル2〜で 5〜8 分おきに自動。テストからも呼べる） */
export function startFestival(this: World) {
  if (this.festival) return
  const fo = this.doneStruct('fountain', this.pet.x, this.pet.z)
  const c0 = fo ?? this.villageCenter()
  const x = THREE.MathUtils.clamp(c0.x, -HALF + 2.5, HALF - 2.5)
  const z = THREE.MathUtils.clamp(c0.z, -HALF + 2.5, HALF - 2.5)
  const dur = 26
  this.festival = { x, z, t: dur, dur, n: 0, tick: 0, fx: 0, ring: 0, rad: fo ? 2.1 : 1.5 }
  this.mark(x, z, 4)
  this.festivalCd = 300 + Math.random() * 180
  this.say(`${this.villageName()}の おまつりが はじまった！`)
  this.say('みんなが ひろばに あつまる')
  this.onSfx('win')
  this.ring(x, z, '#ff9ecb', 4.2, 0.9)
  this.popups.push({ pos: new THREE.Vector3(x, this.stage.heightAt(x, z) + 2.3, z), text: 'おまつり！', color: '#ffd23f', t: 0, big: true })
  this.recruitDancers(this.festival)
}

/** あいている子を輪に入れる（さいしょの 14 秒は、手が空いた子もあとから参加） */
export function recruitDancers(this: World, f: Festival) {
  for (const c of this.creatures) {
    if (!this.ally(c) || !this.alive(c) || c.inside || c.army) continue
    if (c.state !== 'idle' && c.state !== 'wander' && c.state !== 'happy' && c.state !== 'play' && c.state !== 'rest' && c.state !== 'frolic') continue
    c.dAng = f.n * 2.4
    c.dR = f.rad + (f.n % 3) * 0.6
    c.cd = Math.random() * 0.3
    c.spot = null
    f.n++
    this.setState(c, 'dance', f.t + 3) // おまつりの終わりは endFestival が決める
  }
}

export function endFestival(this: World, aborted = false) {
  const f = this.festival
  if (!f) return
  this.festival = null
  const dancers = this.creatures.filter((c) => c.state === 'dance')
  for (const c of dancers) {
    if (!aborted) {
      this.addCare(c, 'spirit', 1)
      this.gainXp(c, 3)
      this.burst(c.x, this.ground(c) + this.size(c) + 0.2, c.z, 'heart', 2, 1.2)
    }
    this.setState(c, 'happy', 1.4)
  }
  if (aborted) return void this.say('おまつりは ちゅうだん…')
  const n = dancers.length
  if (!n) return void this.say('おまつりは おわった')
  const reward = 20 + n * 6
  this.earn(reward, f.x, f.z)
  this.ring(f.x, f.z, '#ffd23f', 4.5, 0.9)
  this.colorBurst(f.x, this.stage.heightAt(f.x, f.z) + 2, f.z, '#ff7eb6', 16, 4)
  this.say(`おまつりが おわった！ コイン+${reward}`)
}

export function updateFestival(this: World, dt: number) {
  const f = this.festival
  if (!f) {
    this.festivalCd -= dt
    if (this.festivalCd > 0) return
    // 村レベル2以上・敵軍がいない・ペットが元気・荒れた天気や真夜中でない時だけ
    if (this.vLv < 2 || this.army || !this.alive(this.pet) || this.pet.state === 'fight' || this.retiring || this.warp > 0 || this.weather === 'rain' || this.weather === 'ember' || this.night > 0.6) {
      this.festivalCd = 20
      return
    }
    this.startFestival()
    return
  }
  f.t -= dt
  const gy = this.stage.heightAt(f.x, f.z)
  f.fx -= dt
  if (f.fx <= 0) {
    f.fx = 0.12
    this.confetti(f.x, f.z, gy)
  }
  // 火の粉（ふんすいのまわりから ぱちぱち）
  f.ring -= dt
  if (f.ring <= 0) {
    f.ring = 2.6
    this.ring(f.x, f.z, '#ff9ecb', 3.4, 0.8)
  }
  f.tick -= dt
  if (f.tick <= 0) {
    f.tick = 1
    if (f.t > f.dur - 14) this.recruitDancers(f)
    this.stats.mood = Math.min(100, this.stats.mood + 1.2)
    const a = Math.random() * Math.PI * 2
    this.colorBurst(f.x + Math.cos(a) * f.rad, gy + 0.3, f.z + Math.sin(a) * f.rad, '#ff9f43', 3, 2.6)
  }
  if (f.t <= 0) this.endFestival()
}

/** 紙ふぶき */
export function confetti(this: World, cx: number, cz: number, gy: number) {
  const cols = ['#ff7eb6', '#ffd23f', '#7cf29b', '#6fd6ff', '#c9a8ff']
  for (let i = 0; i < 2; i++) {
    if (this.fx.length > 160) return
    const a = new SpriteAnim(this.orb(cols[Math.floor(Math.random() * cols.length)]), 0.1 + Math.random() * 0.05)
    a.sprite.center.set(0.5, 0.5)
    a.sprite.position.set(cx + (Math.random() - 0.5) * 5.5, gy + 3.4 + Math.random() * 0.8, cz + (Math.random() - 0.5) * 5.5)
    this.scene.add(a.sprite)
    this.fx.push({ sprite: a.sprite, vx: (Math.random() - 0.5) * 0.6, vy: -(0.5 + Math.random() * 0.5), vz: (Math.random() - 0.5) * 0.6, life: 3.6, max: 3.6, grav: 0 })
  }
}

export function updateMarket(this: World, dt: number) {
  const mk = this.doneStruct('market')
  const p = this.peddler
  if (!p) {
    if (!mk || !mk.mesh || this.vLv < 1 || this.army) return
    this.peddlerCd -= dt
    if (this.peddlerCd > 0) return
    this.peddlerCd = 150 + Math.random() * 90
    const side = mk.x > 0 ? -1 : 1
    const sx = side * (HALF - 0.6)
    const sz = THREE.MathUtils.clamp(mk.z + 1.9, -HALF + 0.6, HALF - 0.6)
    const g = this.makeCrab()
    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat)
    shadow.scale.setScalar(0.5)
    this.scene.add(g, shadow)
    this.peddler = { g, shadow, x: sx, z: sz, ex: sx, phase: 'in', t: 0, mk, given: false }
    this.say('やどかりの ぎょうしょうにんが きた！')
    return
  }
  // 店がなくなったら帰る
  if (!this.structs.includes(p.mk) || !this.structDone(p.mk) || p.mk.stage !== this.stageIndex || this.army) p.phase = 'out'
  p.t += dt
  const tx = p.phase === 'out' ? p.ex : p.mk.x
  const tz = p.phase === 'out' ? p.z : p.mk.z + 1.9
  let moving = false
  if (p.phase === 'sell') {
    if (!p.given && p.t > 2.2) {
      p.given = true
      this.peddlerGift(p)
    }
    if (p.t > 13) {
      p.phase = 'out'
      p.t = 0
    }
  } else {
    const dx = tx - p.x
    const dz = tz - p.z
    const d = Math.hypot(dx, dz)
    if (d < 0.15) {
      if (p.phase === 'in') {
        p.phase = 'sell'
        p.t = 0
        this.popups.push({ pos: new THREE.Vector3(p.x, this.stage.heightAt(p.x, p.z) + 0.9, p.z), text: 'いらっしゃい！', color: '#ffe9a8', t: 0 })
      } else {
        this.clearPeddler()
        return
      }
    } else {
      const sp = 1.5 * dt
      p.x += (dx / d) * Math.min(d, sp)
      p.z += (dz / d) * Math.min(d, sp)
      p.g.rotation.y = Math.atan2(-dz, dx)
      moving = true
    }
  }
  if (p.phase === 'sell') p.g.rotation.y = Math.atan2(1, 0) // 店のほう（北）をむく
  const gy = this.stage.heightAt(p.x, p.z)
  const hop = moving ? Math.abs(Math.sin(this.time * 11)) * 0.05 : p.phase === 'sell' ? Math.max(0, Math.sin(this.time * 6)) * 0.04 : 0
  p.g.position.set(p.x, gy + hop, p.z)
  p.g.rotation.z = moving ? Math.sin(this.time * 11) * 0.08 : 0
  p.shadow.position.set(p.x, gy + 0.03, p.z)
}

export function peddlerGift(this: World, p: Peddler) {
  const x = p.mk.x
  const z = p.mk.z + 2.5
  this.onSfx('egg')
  this.burst(p.x, this.stage.heightAt(p.x, p.z) + 0.5, p.z, 'spark', 8, 2)
  if (this.eggs.length < 3 && Math.random() < 0.4) {
    this.layEgg(x + 0.5, z, [], 50, this.stageEggKind(x, z))
    this.say('やどかりが めずらしい たまごを おいていった！')
  } else {
    const foods: Exclude<FoodKind, 'stage'>[] = ['meat', 'sweet', 'nut']
    const a = foods.splice(Math.floor(Math.random() * foods.length), 1)[0]
    const b = foods[Math.floor(Math.random() * foods.length)]
    this.dropFood(x - 0.6, z, 2.2, a)
    this.dropFood(x + 0.7, z, 2.2, b)
    this.say('やどかりが とくべつな ごはんを おいていった')
  }
}

/** やどかり（小さな行商）。貝がらを背おった かに */
export function makeCrab(this: World) {
  const st = styleOf(this.stageIndex)
  const g = new THREE.Group()
  const body = this.lam('#e8794a')
  const dark = this.lam('#3d2a1e')
  const add = (m: THREE.Mesh, x: number, y: number, z: number) => {
    m.position.set(x, y, z)
    g.add(m)
    return m
  }
  add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.24), body), 0, 0.14, 0)
  const shell = add(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.4, 6), this.lam(st.roof)), -0.05, 0.4, 0)
  shell.rotation.z = 0.2
  add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 5, 4), this.lam('#e8d9a8')), -0.06, 0.66, 0)
  for (const z of [-0.07, 0.07]) {
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 4), dark), 0.17, 0.27, z)
    add(new THREE.Mesh(new THREE.SphereGeometry(0.03, 5, 4), new THREE.MeshBasicMaterial({ color: '#ffffff' })), 0.17, 0.35, z)
  }
  for (const z of [-0.17, 0.17]) {
    add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.07), body), 0.22, 0.17, z)
    for (const x of [-0.1, 0.02, 0.12]) add(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.03), dark), x, 0.05, z * 0.8)
  }
  g.scale.setScalar(1.25)
  return g
}

export function clearPeddler(this: World) {
  const p = this.peddler
  if (!p) return
  this.scene.remove(p.g, p.shadow)
  p.g.traverse((o) => {
    const m = o as THREE.Mesh
    m.geometry?.dispose()
    ;(m.material as THREE.Material | undefined)?.dispose?.()
  })
  this.peddler = null
}

export function playgroundFor(this: World, c: Creature): Struct | null {
  const b = this.doneStruct('playground', c.x, c.z)
  return b && Math.hypot(b.x - c.x, b.z - c.z) < 14 ? b : null
}

/** あそびばの上の「あそぶ場所」（ブランコの前・すべりだいの下・砂場） */
export function frolicSlot(this: World, b: Struct) {
  const slots = [[-0.5, 0.75], [0.7, 1.15], [0.05, 0.95], [-1.0, 0.2], [1.15, 0.1], [-0.25, 1.2]]
  const s = slots[Math.floor(Math.random() * slots.length)]
  const cs = Math.cos(b.rot)
  const sn = Math.sin(b.rot)
  return { x: b.x + s[0] * cs + s[1] * sn + (Math.random() - 0.5) * 0.2, z: b.z + s[1] * cs - s[0] * sn + (Math.random() - 0.5) * 0.2 }
}

/**
 * たからばこ（ステージの treasures）：なかまが そばに来たら あく（コイン・ときどき たまご）。
 * 8 分たつと 中身がもどって ふたが しまる。ふたは 毎フレーム ゆっくり動かす
 */
export function updateTreasures(this: World, dt: number) {
  const list = this.stage.treasures
  if (!list) return
  list.forEach((t, i) => {
    const lid = t.mesh.getObjectByName('lid')
    const glow = t.mesh.getObjectByName('glow')
    const at = this.chestOpen.get(i)
    const open = at !== undefined && this.time - at < 480
    if (at !== undefined && !open) this.chestOpen.delete(i)
    if (lid) lid.rotation.x += ((open ? -1.9 : 0) - lid.rotation.x) * Math.min(1, dt * 4)
    if (glow) glow.visible = !open
    if (open) return
    const finder = this.creatures.find((c) => this.ally(c) && c.state !== 'dead' && Math.hypot(c.x - t.x, c.z - t.z) < 1.35)
    const byHero = !finder && this.hero.userMoved && Math.hypot(this.hero.x - t.x, this.hero.z - t.z) < 1.35
    if (!finder && !byHero) return
    this.chestOpen.set(i, this.time)
    const coins = 30 + Math.floor(Math.random() * 30)
    this.earn(coins, t.x, t.z)
    this.burst(t.x, this.stage.heightAt(t.x, t.z) + 0.6, t.z, 'spark', 16, 2.5)
    this.mark(t.x, t.z, 3)
    this.onSfx('win')
    this.say(`${finder ? this.nm(finder) : 'たびびと'}が たからばこを みつけた！ コイン+${coins}`)
    if (this.eggs.length < 5 && Math.random() < 0.35) {
      this.layEgg(t.x + 0.7, t.z + 0.4, [], 45, this.stageEggKind(t.x, t.z), true)
      this.say('たからばこの なかに めずらしい たまごが はいっていた')
    }
  })
}

/** ひまな子は ときどき、まだ あいていない たからばこを 見に行く（行き止まりまで 道さがしで歩く） */
export function wantTreasure(this: World, c: Creature) {
  const list = this.stage.treasures
  if (!list || Math.random() > 0.12) return false
  const shut = list.map((t, i) => ({ t, i })).filter((e) => !this.chestOpen.has(e.i) && Math.hypot(e.t.x - c.x, e.t.z - c.z) < 45) // 遠すぎると 道が 見つからず 何度も さがして 重い
  if (!shut.length) return false
  // 近い はこほど えらばれやすい
  shut.sort((a, b) => Math.hypot(a.t.x - c.x, a.t.z - c.z) - Math.hypot(b.t.x - c.x, b.t.z - c.z))
  const e = shut[Math.random() < 0.6 ? 0 : Math.floor(Math.random() * shut.length)]
  this.goToChest(c, e.t)
  return true
}

/** たからばこへ むかわせる（道のりが長くても とちゅうで あきらめないよう、時間は きょりから） */
export function goToChest(this: World, c: Creature, t: { x: number; z: number }) {
  c.tx = t.x + 0.3
  c.tz = t.z + 0.3
  this.setState(c, 'wander', 8 + (Math.hypot(t.x - c.x, t.z - c.z) / Math.max(0.6, c.sp.speed)) * 2.2)
}

/** たからばこを タップした：いちばん近くの ひまな なかま（いなければ ペット）が あけに行く */
export function sendToChest(this: World, t: { x: number; z: number }) {
  const i = this.stage.treasures?.indexOf(t as any) ?? -1
  if (i < 0 || this.chestOpen.has(i)) return
  const busy = new Set(['fight', 'dead', 'sleep', 'eat', 'work', 'carry', 'evolve'])
  let best: Creature | null = null
  let bd = Infinity
  for (const c of this.creatures) {
    if (!this.ally(c) || busy.has(c.state) || c.grow > 0) continue
    const d = Math.hypot(c.x - t.x, c.z - t.z)
    if (d < bd) {
      bd = d
      best = c
    }
  }
  if (!best) return
  this.goToChest(best, t)
  this.say(`${this.nm(best)}が たからばこを あけに いった`)
}

/** 村の かざり（飛び石の道・石段・小物）：家と建物の ならびが かわったら 作りなおす（1.5 秒ごとに見る） */
export function updateDecor(this: World, dt: number) {
  if ((this.decorT -= dt) > 0) return
  this.decorT = 1.5
  // 大通りの 石だたみ：町の 時代が かわると しきなおす
  const road = this.stage.street
  this.paths.street = road
  this.paths.road = (x, z) => this.onRoad(x, z)
  const rk = road ? this.stageIndex + '|' + this.townEra() + '|' + this.lookId() : ''
  if (rk !== this.streetKey) {
    this.streetKey = rk
    if (this.streetMesh) {
      this.scene.remove(this.streetMesh)
      this.streetMesh.geometry.dispose()
      this.streetMesh = null
    }
    if (road) {
      const water = this.stage.obstacles.filter((o) => o.water)
      const paint = this.townPaint()
      this.streetMesh = buildStreet(road, this.townEra(), this.stage.heightAt, (x, z) => water.some((o) => Math.hypot(o.x - x, o.z - z) < o.r), paint && { c: paint.roof, t: 0.18 + paint.lv * 0.12 })
      this.scene.add(this.streetMesh)
    }
  }
  const here = this.stageIndex
  const nodes = [
    ...this.houses.filter((h) => h.stage === here && h.level >= 1).map((h) => ({ x: h.x, z: h.z, r: 0.85 * BUILD_SCALE, house: true })),
    ...this.structs.filter((b) => b.stage === here && b.mats >= STRUCTS[b.kind].need && b.kind !== 'wall' && b.kind !== 'bridge').map((b) => ({ x: b.x, z: b.z, r: Math.max(0.5, STRUCTS[b.kind].r), house: false })),
    // みんなの 城（町の まんなか）：まわりに 小物・街灯・花
    ...(this.stage.start && this.keepMesh ? [{ x: this.stage.start.x, z: this.stage.start.z, r: keepRadius(this.townEra(), this.castleRooms()), house: true }] : []),
  ]
  const families = [...new Set(this.creatures.filter((c) => this.ally(c) && c.state !== 'dead').map((c) => familyOf(c.sp.id)))].sort()
  const key = here + '|' + (this.high ? 1 : 0) + '|' + SIZE + '|' + families.join(',') + '|' + nodes.map((n) => n.x.toFixed(1) + ',' + n.z.toFixed(1) + ',' + n.r.toFixed(1)).join(';') + '|' + this.alleys.length + '|' + this.lookId()
  if (key === this.decorKey) return
  this.decorKey = key
  if (this.decor) {
    this.scene.remove(this.decor)
    disposeDecor(this.decor)
    this.decor = null
  }
  if (!nodes.length && !this.stage.street) return
  this.obstacles()
  this.decor = buildDecor({ heightAt: this.stage.heightAt, nav: this.nav, nodes, high: this.high, families, street: this.stage.street, look: this.townPack() ? { k: 0, lv: 3 } : this.life.look, prop: this.townPack()?.town.prop, lam: (c) => this.sharedLam(c), center: this.stage.start })
  this.scene.add(this.decor)
}

/** 城壁の つぎに 手を入れる 区切り番号（未完成 → 破損修理 → 旧時代の 順次建てかえ） */
function nextWallSeg(w: World, ring: TownRing, era: number): number {
  const segs = w.wallSegs(ring, false)
  if (ring.built < segs.length) return ring.built
  ensureWallMeta(ring, segs.length)
  for (let k = 0; k < segs.length; k++) if ((ring.segDmg![k] ?? 0) > 0) return k
  for (let k = 0; k < segs.length; k++) if ((ring.segEra![k] ?? ring.era) < era) return k
  return -1
}

/** いしくの しごと：いちばん 外の へいの 輪に 未完成・破損・旧時代の 区切りが あれば それ（無ければ null） */
export function wallJob(this: World): TownRing | null {
  const rings = this.townWalls[this.stageIndex] ?? []
  const r = rings[rings.length - 1]
  if (!r) return null
  return nextWallSeg(this, r, this.townEra()) >= 0 ? r : null
}

/** つぎに つむ・なおす・建てかえる 区切りの 内がわの 立ち位置 */
export function wallSpot(this: World, ring: TownRing): { x: number; z: number } | null {
  const idx = nextWallSeg(this, ring, this.townEra())
  if (idx < 0) return null
  const sg = this.wallSegs(ring, false)[idx]
  if (!sg) return null
  const a = Math.atan2(sg.z - ring.cz, sg.x - ring.cx)
  return { x: sg.x - Math.cos(a) * 0.9, z: sg.z - Math.sin(a) * 0.9 }
}

/** いしくが はこんだ しざいで へいを n 区切り つむ / なおす / 新時代へ 建てかえる */
export function layWall(this: World, ring: TownRing, n: number) {
  // いしづみの まち：1 だんごとに 25% で もう 1 区切り
  if (Math.random() < this.lookBonus(1) * 0.25) n++
  const segs = this.wallSegs(ring, false)
  const era = this.townEra()
  ensureWallMeta(ring, segs.length)
  let lastSg: (typeof segs)[number] | null = null
  let didRepair = false
  let didUpgrade = false
  for (let i = 0; i < n; i++) {
    const idx = nextWallSeg(this, ring, era)
    if (idx < 0) break
    if (idx === ring.built && ring.built < segs.length) {
      ring.segEra![idx] = era
      ring.segDmg![idx] = 0
      ring.built++
      lastSg = segs[idx]
      if (ring.built === segs.length) this.say('へいが ぐるりと かこんだ！')
    } else if ((ring.segDmg![idx] ?? 0) > 0) {
      ring.segDmg![idx] = 0
      ring.segEra![idx] = Math.max(ring.segEra![idx] ?? ring.era, era)
      lastSg = segs[idx]
      didRepair = true
    } else {
      ring.segEra![idx] = era
      lastSg = segs[idx]
      didUpgrade = true
    }
  }
  if (!lastSg) return
  if (ring.built >= segs.length && ring.segEra!.every((e) => e >= era)) {
    if (ring.era < era) this.say('へいが ぐるりと あたらしい じだいに かわった！')
    ring.era = era
  } else if (didRepair && Math.random() < 0.35) this.say('いしくが へいを なおした')
  else if (didUpgrade && Math.random() < 0.25) this.say('へいを すこしずつ あたらしい じだいに つみなおしている')
  this.burst(lastSg.x, this.stage.heightAt(lastSg.x, lastSg.z) + 1, lastSg.z, 'spark', 5, 1.6)
  if (ring.built % 6 === 1) this.mark(lastSg.x, lastSg.z, 1)
  this.wallDirty = true
}

/** ごはんやに ためられる たべものの 数 */
export const DINER_MAX = 16

/** ごはんやの 店先に たべものを 1 つ 出す（ためてある分から） */
export function dinerServe(this: World, dn: Struct): Food | null {
  if ((dn.stock ?? 0) <= 0) return null
  dn.stock = (dn.stock ?? 0) - 1
  const f = this.dropFood(dn.x + (Math.random() - 0.5) * 0.6, dn.z + STRUCTS.diner.r + 0.45, 0.4)
  f.landed = true
  f.y = this.stage.heightAt(f.x, f.z) + 0.16
  return f
}

/** はこんでいる 子が いなくなった たべものを 地面に もどす（1 秒ごと） */
export function releaseFoods(this: World) {
  for (const f of [...this.foods]) {
    const c = f.taken
    if (!c) continue
    const ok = this.alive(c) && ((c.food === f && (c.state === 'seek' || c.state === 'eat')) || (c.meal === f && c.state === 'deliver'))
    if (ok) continue
    // 2026-11-17：とりに 行って たどりつけなかった（崖の 上・川の むこう など）。2 回 だめなら かたづける
    // （腹ぺこの 子が 同じ 行けない 食べ物を めざしつづけて 倒れていた）
    if (this.alive(c) && c.food === f && Math.hypot(c.x - f.x, c.z - f.z) > 0.8 && (f.fail = (f.fail ?? 0) + 1) >= 2) {
      c.food = null
      this.removeFood(f)
      continue
    }
    f.taken = null
    if (c.meal === f) c.meal = null
    f.landed = false
    f.vy = 0
  }
}

/**
 * 住民の おねがい：4〜7 分に 1 回、なかまの 1 匹が 町に ほしい 物を つぶやく（夜なら ランタン、
 * こどもが いれば ぬいぐるみ、おなかが すいていれば はたけ や ごはんや …）。人が 8 分の あいだに
 * ショップで たのむと、その子は 大よろこびして 値段の 3 わりの コインが もどる（`addOrder()` で かなえる）
 */
export function updateWish(this: World, dt: number) {
  const w = this.wish
  if (w) {
    w.t -= dt
    w.say -= dt
    if (w.t <= 0 || !this.alive(w.who)) {
      if (this.alive(w.who) && w.t <= 0) this.say(`${this.nm(w.who)}は ${SHOP.find((s) => s.id === w.id)?.name ?? ''}を あきらめた…`)
      this.wish = null
      this.wishT = 240 + Math.random() * 180
      return
    }
    // ときどき 頭の 上で つぶやく
    if (w.say <= 0) {
      w.say = 18
      const name = SHOP.find((s) => s.id === w.id)?.name ?? ''
      this.popups.push({ pos: new THREE.Vector3(w.who.x, this.ground(w.who) + this.size(w.who) + 0.35, w.who.z), text: `${name}…ほしいな`, color: '#ffd0e6', t: 0 })
    }
    return
  }
  if ((this.wishT -= dt) > 0) return
  this.wishT = 240 + Math.random() * 180
  const folks = this.creatures.filter((c) => c.team === 'friend' && c.grow === 0 && this.alive(c))
  if (!folks.length) return
  const who = folks[Math.floor(Math.random() * folks.length)]
  // ほしがる 物：いまの 町の ようすに あう 物を 重みつきで
  const want: [string, number][] = [
    ['lantern', this.night > 0.4 ? 4 : 1], ['bench', who.energy < 50 ? 3 : 1], ['ball', 1.5], ['flowerbed', 1.5], ['sapling', 1.5],
    ['plush', this.creatures.some((c) => c.grow > 0 && this.ally(c)) ? 3 : 0.5], ['fire', this.weather === 'snow' ? 4 : 1], ['slide', 1],
    ['bp-farm', who.hunger < 50 ? 3 : 0.5], ['bp-diner', who.hunger < 50 ? 3 : 0.5], ['bp-well', 1], ['bp-fountain', this.vLv >= 1 ? 1.5 : 0], ['bp-playground', 1], ['bp-market', this.vLv >= 1 ? 1 : 0],
  ]
  const ok = want.filter(([id]) => {
    const s = SHOP.find((x) => x.id === id)
    if (!s) return false
    const ck = this.shopCheck(s)
    return ck.ok || ck.tone === 'coin'
  })
  const total = ok.reduce((a, [, k]) => a + k, 0)
  if (!total) return
  let r = Math.random() * total
  const pick = ok.find(([, k]) => (r -= k) <= 0) ?? ok[0]
  const name = SHOP.find((x) => x.id === pick[0])!.name.replace('せっけいず：', '')
  this.wish = { id: pick[0], who, t: 480, say: 0 }
  this.say(`${this.nm(who)}「${name}が あったら いいなあ」`)
  this.mark(who.x, who.z, 1)
}

/** ちゅうもんが おねがいの 品なら かなえる */
export function grantWish(this: World, s: ShopItem) {
  const w = this.wish
  if (!w || w.id !== s.id) return
  this.wish = null
  this.wishT = 240 + Math.random() * 180
  if (!this.alive(w.who)) return
  const back = Math.round(s.price * 0.3)
  this.earn(back, w.who.x, w.who.z)
  w.who.hunger = Math.min(100, w.who.hunger + 10)
  this.addCare(w.who, 'spirit', 2)
  this.stats.mood = Math.min(100, this.stats.mood + 8)
  this.burst(w.who.x, this.ground(w.who) + this.size(w.who), w.who.z, 'heart', 8, 1.6)
  this.setState(w.who, 'happy', 2.2)
  this.popups.push({ pos: new THREE.Vector3(w.who.x, this.ground(w.who) + this.size(w.who) + 0.35, w.who.z), text: 'ありがとう！', color: '#ffd0e6', t: 0 })
  this.after(0.6, () => this.say(`${this.nm(w.who)}は おおよろこび！ おれいに ${back}コイン`))
  this.stat('wishes')
}

// ======================= みんなの 城（2026-11-15：小さな 家を やめて 城に 部屋を ふやす） =======================
/** 城の つぎの 部屋（k ばんめ）に いる 資材 */
export const roomNeed = (k: number) => 3 + Math.min(k, 12)
export const MAX_ROOMS = 24

/** いまの 箱庭の 城の 部屋の 数 */
export function castleRooms(this: World) {
  return this.castleData[this.stageIndex]?.rooms ?? 0
}

/** 城の 大きさ（あたりの 半径）：時代の 天守 + 部屋が 4 つから まわりに はなれの 棟 */
export function keepRadius(era: number, rooms: number) {
  return ((era <= 1 ? 0.8 : era >= 5 ? 2.2 : 1.7) + (rooms >= 4 ? 1.5 : rooms >= 2 ? 0.6 : 0)) * BUILD_SCALE
}

/**
 * なかまの「家」= 城。資材を 運ぶ 先・雨や 夜に 入って 休む 所。
 * x, z は 入口の 前（家と 同じく z + 1.25×S が 入口に なる ように ずらす）
 */
export function castleHome(this: World): House | null {
  const st = this.stage.start
  if (!st) return null
  const d = (this.castleData[this.stageIndex] ??= { mats: 0, rooms: 0 })
  const r = keepRadius(this.townEra(), d.rooms)
  const len = Math.hypot(st.x, st.z) || 1
  const road = !!this.stage.street
  const dx = road ? 0 : -st.x / len
  const dz = road ? 1 : -st.z / len
  const door = { x: st.x + dx * (r + 0.9), z: st.z + dz * (r + 0.9) }
  let h = this.castleH
  if (!h || h.stage !== this.stageIndex) {
    h = { stage: this.stageIndex, x: 0, z: 0, owner: null, ownerSp: this.pet.sp.id, mats: 0, hp: houseMaxHp(4), mesh: null, shake: 0, level: 4, alerted: 0, era: this.townEra(), age: 0, castle: true }
    this.castleH = h
  }
  h.x = door.x
  h.z = door.z - 1.25 * BUILD_SCALE
  h.mats = d.mats
  return h
}

/** 城を 大きく したいか（すむ 子の 数 + 2 部屋まで。こわれていれば なおす） */
export function castleWants(this: World) {
  const d = this.castleData[this.stageIndex]
  if (!d) return true
  const folks = this.creatures.filter((c) => this.ally(c) && c.state !== 'dead').length
  return d.rooms < Math.min(MAX_ROOMS, folks + 2)
}

/** 城に 資材を つむ：たまると 部屋が 1 つ ふえ、城が 大きく なる */
export function castleAdd(this: World, by: Creature, n: number) {
  const d = (this.castleData[this.stageIndex] ??= { mats: 0, rooms: 0 })
  if (this.ally(by)) this.stat('mats', n)
  this.lifeCount(by, 'mats', n)
  // たくみの まち：1 だんごとに 15% で 1 つ おまけ
  if (Math.random() < this.lookBonus(2) * 0.15) n++
  d.mats += n
  const h = this.castleHome()
  if (h) this.burst(h.x, this.stage.heightAt(h.x, h.z) + 1, h.z + 1.25 * BUILD_SCALE, 'spark', 4, 1.5)
  const need = roomNeed(d.rooms + 1)
  if (d.mats < need || d.rooms >= MAX_ROOMS) return
  d.mats -= need
  d.rooms++
  this.say(d.rooms === 1 ? 'みんなの しろに はじめての へやが できた！' : `しろに へやが ふえた！（${d.rooms}へや）`)
  this.stat('houseDone')
  this.lifeNote(by, `しろの ${d.rooms}ばんめの へやを しあげた`)
  const st = this.stage.start!
  this.earn(10, st.x, st.z)
  this.mark(st.x, st.z, 2)
  this.onSfx('built')
  this.calcVillage()
  this.mountWalls()
  this.castleHome()
}

/** 城の まわりで、c の いる 向きに いちばん 近い 空いた 所（資材を つむ・中へ 入る 所）。ふんすいの 広場や 置き物を さける */
export function castleSpot(this: World, c: { x: number; z: number }): { x: number; z: number } | null {
  const st = this.stage.start
  if (!st) return null
  const r = keepRadius(this.townEra(), this.castleRooms()) + 0.75
  const a0 = Math.atan2(c.z - st.z, c.x - st.x)
  const obs = this.obstacles()
  for (let k = 0; k < 24; k++) {
    const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 12)
    const x = st.x + Math.cos(a) * r
    const z = st.z + Math.sin(a) * r
    if (obs.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.35)) continue
    if (Math.abs(this.stage.heightAt(x, z) - this.stage.heightAt(st.x, st.z)) > 1.2) continue
    return { x, z }
  }
  return null
}
