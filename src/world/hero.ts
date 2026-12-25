import * as THREE from 'three'
import type { Creature, Item, Struct, World } from './World'
import { STRUCT_DESC } from './World'
import { footY } from './parts/creatures'
import { keepRadius } from './parts/village'
import { LAMPS, type LifeOpen } from './parts/lights'
import { STRUCTS } from './structures'
import { CASTLES } from './regioncastle'
import { outpostR } from './parts/castles'
import { PACKS } from '../packs'
import { dressSheet, suitOf } from './wardrobe'
import { mazeDone } from './parts/mazes'

export type HeroPose = 'idle' | 'walk1' | 'walk2' | 'dash' | 'wave' | 'inspect'

const GREETINGS = [
  'やっほー！',
  'ランタン あったかいね！',
  'いっしょに あるこう！',
  'おしろ おおきくなったね！',
  'わーい！ なでてくれた！',
]

const AGAIN = ['えへへ', 'くすぐったい', 'もう いっぱい！', 'ふふっ']
const HELLO = ['おっ！', 'やあ！', 'おさんぽ？', 'こんにちは！', 'げんき？']
const HELLO_BABY = ['わぁ！', 'だあれ？', 'あそぼ！', 'きゃっ']
const HELLO_WILD = ['…？', 'じーっ', 'くんくん']
const HELLO_RAIN = ['ぬれちゃうよ', 'あめだね…', 'かぜ ひかないでね']
const HELLO_NIGHT = ['こんばんは', 'あかるいね', 'よふかし？']
/** 地方ごとの 土けむりの 色（森・砂丘・入り江・雪原・回路峰・かざん・いせき） */
const DUST = ['#d8c79a', '#f2d6a4', '#f4e2b8', '#ffffff', '#e4f0ff', '#8a7c78', '#c4c2ae']
/** 同じ 子を なでて きく 間・同じ 畑や 木から とれる 間・同じ 子が あいさつする 間（秒） */
export const PAT_GAP = 45
export const HARVEST_GAP = 60
const GREET_GAP = 40
const JUMP_V = 6.1
const FALL = 17
/** あいさつ しない 状態（たたかい・ねむり など） */
const BUSY = new Set(['fight', 'hunt', 'assist', 'sleep', 'faint', 'dead', 'raid', 'march', 'siege', 'campaign', 'dance'])
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)]

export type HeroTarget =
  | { kind: 'pat'; c: Creature; label: string }
  | { kind: 'harvest'; key: Item | Struct; x: number; z: number; name: string; label: string }
  | { kind: 'struct'; b: Struct; label: string }
  | { kind: 'keep'; x: number; label: string }
  | { kind: 'life'; open: LifeOpen; x: number; z: number; label: string }
  | { kind: 'castle'; tile: number; x: number; z: number; label: string }
  | { kind: 'call'; label: string }

/** 土けむりの 1 つぶ（使い回す） */
interface Puff { s: THREE.Sprite; t: number; max: number; a: number; size: number; vx: number; vz: number }
const puffTex = () => {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 6
  const g = cv.getContext('2d')!
  g.fillStyle = '#fff'
  g.fillRect(1, 0, 4, 6)
  g.fillRect(0, 1, 6, 4)
  const t = new THREE.CanvasTexture(cv)
  t.magFilter = t.minFilter = THREE.NearestFilter
  return t
}

/**
 * 自由行動するモンスターたちの街を自分で歩いて探検できる主人公（ローブ＋ランタンの小さな旅人）
 * 3x2 透明ドット絵アトラス（まえ向き ./hero_traveler.png・うしろ姿 ./hero_traveler_back.png）と暖色のランタン光源を持つ。
 */
export class TravelerHero {
  readonly group = new THREE.Group()
  readonly sprite: THREE.Sprite
  readonly shadow: THREE.Mesh
  readonly lanternLight: THREE.PointLight
  /** まえ向き / うしろ姿（同じ 6 ポーズ・同じ ならび）。いま 出している 方が tex */
  private front: THREE.Texture
  private backTex: THREE.Texture
  private readonly plain: THREE.Texture[]
  private tex: THREE.Texture
  /** 体の むき（世界の 向き）。カメラを 回しても 体は そのまま = 見える 絵が かわる */
  private hx = 0
  private hz = 0
  private back = false
  private stillT = 0

  x = 0
  z = 2.4
  facingRight = true
  inputX = 0
  inputZ = 0
  private walkPhase = 0
  private hopT = 0
  private treadT = 0
  /** かべに そって すべる 向き（1 / -1）。毎フレーム 左右に ふるえない ように おぼえておく */
  private slide = 1
  private actionPose: 'wave' | 'inspect' | null = null
  private actionT = 0
  private initialized = false
  userMoved = false
  /** 足の 高さ（段から おりる 時は 落ちる）と 落ちる 速さ・着地の つぶれ */
  private y = 0
  private vy = 0
  private squash = 0
  /** とんで いる（ボタン・段から おちた）と、さいごに しっかり 立って いた 所（水に おちたら もどる） */
  private air = false
  private safe = { x: 0, z: 0 }
  private worn = 'plain'
  /** この 時刻（World.time）から また なでて きく / とれる。セーブしない */
  private readonly readyAt = new WeakMap<object, number>()
  private readonly met = new WeakMap<Creature, number>()
  private greetT = 0
  private stepT = 0
  private dustI = 0
  private readonly dust: Puff[] = []

  constructor() {
    const loader = new THREE.TextureLoader()
    const load = (url: string) => {
      const t = loader.load(url)
      t.magFilter = t.minFilter = THREE.NearestFilter
      t.generateMipmaps = false
      t.colorSpace = THREE.SRGBColorSpace
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
      t.repeat.set(1 / 3, 1 / 2)
      t.offset.set(0, 0.5)
      return t
    }
    this.front = load('./hero_traveler.png')
    this.backTex = load('./hero_traveler_back.png')
    this.plain = [this.front, this.backTex]
    this.tex = this.front

    const mat = new THREE.SpriteMaterial({
      map: this.tex,
      transparent: true,
      alphaTest: 0.15,
      depthWrite: true,
    })
    this.sprite = new THREE.Sprite(mat)
    this.sprite.center.set(0.5, 0.04)
    this.sprite.scale.set(0.75, 0.75, 1)
    this.group.add(this.sprite)

    const shadowGeo = new THREE.CircleGeometry(0.24, 12)
    shadowGeo.rotateX(-Math.PI / 2)
    this.shadow = new THREE.Mesh(
      shadowGeo,
      new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.34, depthWrite: false }),
    )
    this.shadow.position.y = 0.03
    this.group.add(this.shadow)

    // ランタンの暖色ポイントライト（夕方・夜に街並みを優しく照らす）
    this.lanternLight = new THREE.PointLight('#ffbd66', 1.8, 9.5, 1.4)
    this.lanternLight.position.set(0.35, 0.9, 0.35)
    this.group.add(this.lanternLight)

    const map = puffTex()
    for (let i = 0; i < 16; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }))
      s.visible = false
      this.dust.push({ s, t: 0, max: 1, a: 1, size: 0.2, vx: 0, vz: 0 })
    }
  }

  placeNear(x: number, z: number, groundY: number) {
    this.x = x
    this.z = z
    this.y = groundY
    this.vy = 0
    this.air = false
    this.safe = { x, z }
    this.group.position.set(x, groundY, z)
    this.initialized = true
  }

  /** ジャンプ：高さ 1.1 マス・走りながらで 3 マスほど。ひくい 壁・小川・段を こえられる */
  jump(world: World) {
    if (this.air) return
    this.air = true
    this.vy = JUMP_V
    this.userMoved = true
    this.actionPose = null
    this.actionT = 0
    world.heroFollow = true
    world.follow = true
    this.puff(world, 4, 1.2)
    world.onSfx('jump')
  }

  /** ふくが かわって いたら 絵を つくりなおす（もとの 絵が 読めてから） */
  private dress(world: World) {
    const suit = suitOf((world.fit && PACKS.find((p) => p.id === world.fit!.id)?.suits?.[0]?.id) || world.suit, mazeDone(world), world.ownSuits, world.fit?.id)
    if (suit.id === this.worn || !this.plain.every((t) => (t.image as HTMLImageElement | undefined)?.naturalWidth)) return
    this.worn = suit.id
    for (const t of [this.front, this.backTex]) if (!this.plain.includes(t)) t.dispose()
    const make = (i: number) => {
      if (suit.id === 'plain') return this.plain[i]
      const t = new THREE.CanvasTexture(dressSheet(this.plain[i].image as HTMLImageElement, suit, i === 1))
      t.magFilter = t.minFilter = THREE.NearestFilter
      t.generateMipmaps = false
      t.colorSpace = THREE.SRGBColorSpace
      return t
    }
    this.front = make(0)
    this.backTex = make(1)
  }

  /** 体の むき（ラジアン。まだ 歩いて いなければ null） */
  heading() {
    return this.hx || this.hz ? Math.atan2(this.hx, this.hz) : null
  }

  setInput(ix: number, iz: number) {
    const mag = Math.hypot(ix, iz)
    if (mag > 1) {
      this.inputX = ix / mag
      this.inputZ = iz / mag
    } else {
      this.inputX = ix
      this.inputZ = iz
    }
  }

  /** 体の むき（世界）と いまの カメラから、まえ / うしろ・左 / 右の 絵を えらぶ。さかいめで ちらつかない ように 少し ねばる */
  private look(world: World) {
    const { r, f } = world.moveAxes()
    if (!this.hx && !this.hz) {
      this.hx = -f.x
      this.hz = -f.z
    }
    const side = this.hx * r.x + this.hz * r.z
    const deep = this.hx * f.x + this.hz * f.z // + = 画面の おくへ
    if (Math.abs(side) > 0.15) this.facingRight = side > 0
    this.back = deep > (this.back ? 0.2 : 0.38)
    // うしろ姿の 絵が まだ 読めて いない 間は まえ向きの まま
    this.tex = this.back && this.backTex.image ? this.backTex : this.front
    this.sprite.material.map = this.tex
    return r
  }

  private setFrame(col: number, row: number, flipLeft: boolean) {
    const uStep = 1 / 3
    const vStep = 1 / 2
    // row 0 = 上段 (offset.y = 0.5), row 1 = 下段 (offset.y = 0.0)
    const vOffset = row === 0 ? 0.5 : 0.0
    if (flipLeft) {
      this.tex.repeat.set(-uStep, vStep)
      this.tex.offset.set((col + 1) * uStep, vOffset)
    } else {
      this.tex.repeat.set(uStep, vStep)
      this.tex.offset.set(col * uStep, vOffset)
    }
  }

  update(dt: number, world: World) {
    if (!this.initialized) {
      const sx = world.pet.x + 1.8
      const sz = world.pet.z + 1.8
      this.placeNear(sx, sz, world.stage.heightAt(sx, sz))
    }

    this.dress(world)
    this.unstick(world)
    const mag = Math.hypot(this.inputX, this.inputZ)
    const moving = mag > 0.12
    const dashing = mag > 0.78

    if (moving) {
      this.userMoved = true
      this.actionPose = null
      this.actionT = 0
      world.heroFollow = true
      world.follow = true
      const axes = world.moveAxes()
      const dx = axes.r.x * this.inputX + axes.f.x * this.inputZ
      const dz = axes.r.z * this.inputX + axes.f.z * this.inputZ
      const len = Math.hypot(dx, dz) || 1
      const roadBoost = 1 + world.paths.level(this.x, this.z) * 0.1
      const speed = (dashing ? 3.7 : 2.3) * roadBoost
      if (this.walk(world, dx / len, dz / len, speed * Math.min(1, mag) * dt)) {
        this.treadT += dt
        this.greet(dt, world)
        // 足が つく たびに 土けむり
        if ((this.stepT -= dt) <= 0 && !this.air) {
          this.stepT = dashing ? 0.17 : 0.3
          this.puff(world, dashing ? 2 : 1, dashing ? 1.25 : 1)
        }
        if (this.treadT >= 0.35) {
          this.treadT = 0
          world.paths.tread(this.x, this.z, 2)
        }
      }

      this.hx = dx / len
      this.hz = dz / len
      this.stillT = 0
      this.walkPhase += dt * (dashing ? 9 : 6)
      this.hopT += dt * (dashing ? 10 : 7)
    } else {
      this.hopT = 0
      // しばらく 立ちどまって いると こちらを ふりむく
      if (this.actionT <= 0 && (this.stillT += dt) > 6 && this.back) this.hx = this.hz = 0
    }

    if (this.actionT > 0) {
      this.actionT = Math.max(0, this.actionT - dt)
      if (this.actionT === 0) this.actionPose = null
    }

    const right = this.look(world)
    // 6 ポーズアニメーション切替
    let pose: HeroPose = 'idle'
    if (this.actionPose === 'wave') {
      pose = 'wave'
    } else if (this.actionPose === 'inspect') {
      pose = 'inspect'
    } else if (this.air) {
      pose = 'dash'
    } else if (dashing) {
      pose = Math.floor(this.walkPhase) % 2 === 0 ? 'dash' : 'walk2'
    } else if (moving) {
      pose = Math.floor(this.walkPhase) % 2 === 0 ? 'walk1' : 'walk2'
    }

    switch (pose) {
      case 'idle': this.setFrame(0, 0, !this.facingRight); break
      case 'walk1': this.setFrame(1, 0, !this.facingRight); break
      case 'walk2': this.setFrame(2, 0, !this.facingRight); break
      case 'dash': this.setFrame(0, 1, !this.facingRight); break
      case 'wave': this.setFrame(1, 1, !this.facingRight); break
      case 'inspect': this.setFrame(2, 1, !this.facingRight); break
    }

    const nav = world.nav
    const cell = nav.cellOf(this.x, this.z).k
    const groundY = nav.low(cell) ? nav.floor(cell) : footY(world, this.x, this.z)
    const bobY = this.air ? 0 : moving ? Math.abs(Math.sin(this.hopT)) * (dashing ? 0.10 : 0.055) : Math.sin(world.time * 2.5) * 0.015
    // 段から とびおりた 時も 同じ：落ちて、着いたら 土けむりと つぶれ
    if (this.y > groundY + 0.22) this.air = true
    if (this.air) {
      this.vy -= FALL * dt
      this.y += this.vy * dt
      if (this.y <= groundY && this.vy <= 0) {
        this.y = groundY
        this.vy = 0
        this.air = false
        this.squash = 1
        this.puff(world, 5, 1.5)
        if (nav.wet(cell)) {
          world.burst(this.x, groundY + 0.3, this.z, 'spark', 8, 1.6)
          world.onSfx('splash')
          this.placeNear(this.safe.x, this.safe.z, footY(world, this.safe.x, this.safe.z))
        }
      }
    } else {
      this.y = Math.abs(groundY - this.y) > 1.2 ? groundY : this.y + (groundY - this.y) * Math.min(1, dt * 22)
      if (nav.standable(this.x, this.z, false)) this.safe = { x: this.x, z: this.z }
    }
    this.squash = Math.max(0, this.squash - dt * 5)
    const sq = this.squash * (world.reducedMotion ? 0.08 : 0.24)
    this.sprite.scale.set(0.75 * (1 + sq), 0.75 * (1 - sq), 1)
    this.tickDust(dt)
    this.group.position.set(this.x, this.y, this.z)
    this.sprite.position.y = Math.max(0, bobY)
    this.shadow.position.y = Math.min(0, groundY - this.y) + 0.03

    // ランタンの揺らぎ＆夜間の温かい照度アップ
    const flicker = 0.92 + Math.sin(world.time * 7.5) * 0.08
    this.lanternLight.intensity = (1.3 + world.night * 2.6 + (pose === 'inspect' ? 1.5 : 0)) * flicker
    const hand = this.facingRight ? 0.42 : -0.42
    this.lanternLight.position.x = right.x * hand + this.hx * 0.3
    this.lanternLight.position.z = right.z * hand + this.hz * 0.3
    this.lanternLight.position.y = pose === 'inspect' ? 1.45 : 0.85
  }

  /** 1 歩で すすむ：歩ける 升目（住民と 同じ `nav`）だけ。城・建物・木・水・崖に ななめに 当たったら、そって すべる */
  private walk(world: World, ux: number, uz: number, dist: number) {
    const nav = world.nav
    const limit = nav.half - 1.5
    const k0 = nav.cellOf(this.x, this.z).k
    // まっすぐ → 前に すべった 側へ すこしずつ 向きを かえて ためす（そるほど おそく）
    for (const deg of [0, 20, -20, 40, -40, 60, -60, 78, -78]) {
      const a = (deg * this.slide * Math.PI) / 180
      const c = Math.cos(a)
      const s = Math.sin(a)
      const step = dist * c
      const x = THREE.MathUtils.clamp(this.x + (ux * c - uz * s) * step, -limit, limit)
      const z = THREE.MathUtils.clamp(this.z + (ux * s + uz * c) * step, -limit, limit)
      if (Math.hypot(x - this.x, z - this.z) < dist * 0.1) continue
      if (!nav.heroCan(k0, nav.cellOf(x, z).k, this.y, this.air)) continue
      if (deg < 0) this.slide = -this.slide
      this.x = x
      this.z = z
      return true
    }
    return false
  }

  /** 立っている 所に 建物が できた・城が 大きくなった 時は、いちばん 近い 空いた 所へ 出す */
  private unstick(world: World) {
    world.obstacles() // 物の 置き方が かわっていれば 升目を 作りなおす
    if (this.air || world.nav.standable(this.x, this.z, false) || world.nav.low(world.nav.cellOf(this.x, this.z).k)) return
    const p = world.nav.nearestStand(this.x, this.z, false)
    if (!p) return
    this.x = p.x
    this.z = p.z
  }

  /** いま ボタンを 押したら だれに / 何に するか。いちばん 近い 物（生き物が 同じくらいなら 生き物）。敵は えらばない */
  target(world: World): HeroTarget {
    let best: HeroTarget = { kind: 'call', label: 'あいぼうを よぶ' }
    let score = 99
    const here = world.stageIndex
    for (const c of world.creatures) {
      if (!world.alive(c) || c.inside || c.evo || c.retired || c.army || c.squadFoe || c.sp.temper === 'wild' && !world.ally(c)) continue
      const d = Math.hypot(c.x - this.x, c.z - this.z)
      if (d < 2.6 && d - 0.4 < score) {
        score = d - 0.4
        best = { kind: 'pat', c, label: `なでる（${world.nm(c)}）` }
      }
    }
    for (const it of world.items) {
      if (it.stage !== here || it.kind !== 'sapling' || it.grow < 1) continue
      const d = Math.hypot(it.x - this.x, it.z - this.z) - 0.4
      if (d < 1.6 && d < score) {
        score = d
        best = { kind: 'harvest', key: it, x: it.x, z: it.z, name: 'かじゅ', label: this.ripe(world, it) ? 'しゅうかく（かじゅ）' : 'しらべる（かじゅ）' }
      }
    }
    for (const b of world.structs) {
      if (b.stage !== here || b.kind === 'wall' || b.kind === 'bridge') continue
      const d = Math.hypot(b.x - this.x, b.z - this.z) - Math.max(STRUCTS[b.kind].r, 0.9)
      if (d > 1.6 || d >= score) continue
      score = d
      const name = STRUCTS[b.kind].name
      best =
        b.kind === 'farm' && world.structDone(b)
          ? { kind: 'harvest', key: b, x: b.x, z: b.z, name, label: this.ripe(world, b) ? `しゅうかく（${name}）` : `しらべる（${name}）` }
          : { kind: 'struct', b, label: `しらべる（${name}）` }
    }
    const st = world.stage.start
    if (st && world.keepMesh) {
      const d = Math.hypot(st.x - this.x, st.z - this.z) - keepRadius(world.townEra(), world.castleRooms())
      if (d < 2.4 && d < score) best = { kind: 'keep', x: st.x, label: 'しらべる（おしろ）' }
    }
    for (const o of world.outposts) {
      if (!o.rooms || !CASTLES[o.tile]) continue
      const d = Math.hypot(o.x - this.x, o.z - this.z) - outpostR(o)
      if (d < 2.4 && d < score) best = { kind: 'castle', tile: o.tile, x: o.x, z: o.z, label: `しらべる（${world.castleSpec(o.tile).name}）` }
    }
    for (const f of world.freed) {
      const d = Math.hypot(f.x - this.x, f.z - this.z) - keepRadius(f.era as never, f.rooms)
      const tile = world.tileAt(f.x, f.z)
      if (d < 2.4 && d < score && world.linked(tile)) best = { kind: 'castle', tile, x: f.x, z: f.z, label: 'しらべる（もと てきの しろ）' }
    }
    // ひかりと だい：ひかりと、はこんで いる 時の だいは ほかの 物より 先
    const l = world.lifeNear(this.x, this.z)
    if (l?.kind === 'light') best = { kind: 'life', open: l, ...world.life.wait[l.i], label: `ひかりに ふれる（${world.life.wait[l.i].rec.name}）` }
    else if (l?.kind === 'lamp') {
      const p = world.life.lamps[l.i]
      if (world.life.carry || Math.hypot(p.x - this.x, p.z - this.z) - 0.9 < score) best = { kind: 'life', open: l, x: p.x, z: p.z, label: world.life.carry ? `ともす（${LAMPS[l.i].name}）` : `みる（${LAMPS[l.i].name}）` }
    }
    return best
  }

  private ripe(world: World, key: object) {
    return world.time >= (this.readyAt.get(key) ?? 0)
  }

  /** なでる・しゅうかく・建物を しらべる・あいぼうを よぶ（ボタン） */
  interact(world: World) {
    // 前の しぐさの とちゅうは うけつけない（連打）
    if (this.actionT > 0.35) return
    world.heroFollow = true
    const t = this.target(world)
    const pose = (p: 'wave' | 'inspect', sec: number) => {
      this.actionPose = p
      this.actionT = sec
    }
    if (t.kind === 'pat') {
      const c = t.c
      this.faceTo(c.x, c.z)
      pose('wave', 0.95)
      world.turnTo(c, this.x - c.x, this.z - c.z)
      this.met.set(c, world.time + GREET_GAP)
      if (!this.ripe(world, c)) {
        // さっき なでた ばかり：よろこぶ だけ（けいけんち・なかよしは ふえない）
        c.chat = { text: pick(AGAIN), start: world.time, until: world.time + 2, hero: true }
        world.onSfx('select')
        return
      }
      this.readyAt.set(c, world.time + PAT_GAP)
      c.vy = 2.6
      if (c.state === 'idle' || c.state === 'wander') world.setState(c, 'happy', 1.2)
      c.affinity = Math.min(100, c.affinity + 12)
      world.stats.mood = Math.min(100, world.stats.mood + 6)
      const line = pick(GREETINGS)
      c.chat = { text: line, start: world.time, until: world.time + 3.2, hero: true }
      world.burst(c.x, world.ground(c) + world.size(c) + 0.2, c.z, 'heart', 3, 1)
      world.say(`${world.nm(c)} を なでた！「${line}」`)
      world.onSfx('ok')
      world.gainXp(c, 6)
      world.lifeCount(c, 'pats')
      return
    }
    if (t.kind === 'harvest') {
      this.faceTo(t.x, t.z)
      pose('inspect', 0.85)
      const left = Math.ceil((this.readyAt.get(t.key) ?? 0) - world.time)
      if (left > 0) {
        world.say(`${t.name}：つぎの 実りまで あと ${left} びょう`)
        world.onSfx('select')
        return
      }
      this.readyAt.set(t.key, world.time + HARVEST_GAP)
      world.dropFood(t.x + (Math.random() - 0.5) * 0.8, t.z + 0.6, 1.5)
      world.burst(t.x, world.stage.heightAt(t.x, t.z) + 0.9, t.z, 'spark', 6, 1.4)
      world.say(`${t.name}の 実りを しゅうかくした！`)
      world.onSfx('ok')
      return
    }
    pose('inspect', 1.05)
    world.onSfx('select')
    if (t.kind === 'life') {
      this.faceTo(t.x, t.z)
      world.onLife?.(t.open)
      return
    }
    if (t.kind === 'castle') {
      this.faceTo(t.x, t.z)
      world.onLife?.({ kind: 'castle', tile: t.tile })
      return
    }
    if (t.kind === 'struct') {
      const b = t.b
      const spec = STRUCTS[b.kind]
      this.faceTo(b.x, b.z)
      if (!world.structDone(b)) world.say(`${spec.name}を たてている とちゅう（しざい ${Math.floor(b.mats)}/${spec.need}）`)
      else if (b.kind === 'diner') world.say(`ごはんや：たべものが ${b.stock ?? 0} こ ためてある`)
      else world.say(`${spec.name}：${STRUCT_DESC[b.kind]}`)
      return
    }
    if (t.kind === 'keep') {
      this.faceTo(t.x, world.stage.start!.z)
      world.say(`${world.villageName()} の 中心を見上げた！（★${Math.floor(world.vScore)}）`)
      if (world.stage.street) world.onLife?.({ kind: 'town' })
      return
    }
    // まわりに 何も なければ ランタンを かかげて 相棒を 呼ぶ
    const p = world.pet
    if (!world.alive(p) || p.state === 'fight' || p.state === 'sleep' || p.evo) {
      world.say(`${world.nm(p)}は いま 手が はなせない みたい`)
      return
    }
    p.tx = this.x + (this.facingRight ? 1.4 : -1.4)
    p.tz = this.z + 0.6
    p.state = 'come'
    p.t = 3.5
    world.say('ランタンをかかげて パートナーを よんだ！')
  }

  /** 相手の 方を むく */
  faceTo(x: number, z: number) {
    const d = Math.hypot(x - this.x, z - this.z)
    if (d < 0.05) return
    this.hx = (x - this.x) / d
    this.hz = (z - this.z) / d
    this.stillT = 0
  }

  /** すれちがい：歩いて いる 時、2.5 マス いないの 住民が こちらを むいて ひとこと。手が あいて いる 子だけ 立ちどまる（しごとは 止めない） */
  private greet(dt: number, world: World) {
    if ((this.greetT -= dt) > 0) return
    this.greetT = 0.2
    if (world.creatures.filter((c) => c.chat && c.chat.until > world.time).length >= 2) return
    let who = null as Creature | null
    let bd = 2.5
    for (const c of world.creatures) {
      if (!world.alive(c) || c.inside || c.evo || c.retired || c.army || c.squadFoe || BUSY.has(c.state) || (c.sp.temper === 'wild' && !world.ally(c))) continue
      if ((this.met.get(c) ?? 0) > world.time) continue
      const d = Math.hypot(c.x - this.x, c.z - this.z)
      if (d < bd) {
        bd = d
        who = c
      }
    }
    if (!who) return
    this.greetT = 2.4
    this.met.set(who, world.time + GREET_GAP)
    const lines = who.team === 'wild' ? HELLO_WILD : who.grow > 0 || who.sp.tier === 1 ? HELLO_BABY : world.weather === 'rain' ? HELLO_RAIN : world.night > 0.5 ? HELLO_NIGHT : HELLO
    who.chat = { text: pick(lines), start: world.time, until: world.time + 1.9, hero: true }
    if (who.state === 'idle' || who.state === 'wander') {
      world.setState(who, 'happy', 0.9)
      who.vy = 1.7
    }
    world.turnTo(who, this.x - who.x, this.z - who.z)
  }

  /** 足もとの 土けむり：地方の 地面の 色・ふみかためた 道の 上は うすく */
  private puff(world: World, n: number, big = 1) {
    const id = world.stage.region?.(this.x, this.z).id ?? world.stageIndex
    const road = world.paths.level(this.x, this.z) > 0
    for (let i = 0; i < n; i++) {
      const p = this.dust[this.dustI++ % this.dust.length]
      const m = p.s.material
      m.color.set(DUST[id] ?? DUST[0]).multiply(world.creatureTint)
      p.max = p.t = (0.42 + Math.random() * 0.2) * (world.reducedMotion ? 0.6 : 1)
      p.a = road ? 0.4 : 0.75
      p.size = (0.1 + Math.random() * 0.06) * big
      p.vx = (Math.random() - 0.5) * 0.7 * big
      p.vz = (Math.random() - 0.5) * 0.7 * big
      p.s.position.set(this.x + p.vx * 0.15, this.y + 0.05, this.z + p.vz * 0.15)
      if (p.s.parent !== world.scene) world.scene.add(p.s)
      p.s.visible = true
    }
  }

  private tickDust(dt: number) {
    for (const p of this.dust) {
      if (p.t <= 0) continue
      p.t -= dt
      if (p.t <= 0) {
        p.s.visible = false
        continue
      }
      const k = 1 - p.t / p.max
      p.s.position.x += p.vx * dt
      p.s.position.z += p.vz * dt
      p.s.position.y += dt * 0.35
      p.s.scale.setScalar(p.size * (0.7 + k * 1.1))
      p.s.material.opacity = p.a * (1 - k)
    }
  }
}
