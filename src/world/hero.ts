import * as THREE from 'three'
import type { World } from './World'
import { footY } from './parts/creatures'

export type HeroPose = 'idle' | 'walk1' | 'walk2' | 'dash' | 'wave' | 'inspect'

const GREETINGS = [
  'やっほー！',
  'ランタン あったかいね！',
  'いっしょに あるこう！',
  'おしろ おおきくなったね！',
  'わーい！ なでてくれた！',
]

/**
 * 自由行動するモンスターたちの街を自分で歩いて探検できる主人公（ローブ＋ランタンの小さな旅人）
 * 3x2 透明ドット絵アトラス（./hero_traveler.png）と暖色のランタン光源を持つ。
 */
export class TravelerHero {
  readonly group = new THREE.Group()
  readonly sprite: THREE.Sprite
  readonly shadow: THREE.Mesh
  readonly lanternLight: THREE.PointLight
  private readonly tex: THREE.Texture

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

  constructor() {
    const loader = new THREE.TextureLoader()
    this.tex = loader.load('./hero_traveler.png')
    this.tex.magFilter = THREE.NearestFilter
    this.tex.minFilter = THREE.NearestFilter
    this.tex.colorSpace = THREE.SRGBColorSpace
    this.tex.wrapS = THREE.ClampToEdgeWrapping
    this.tex.wrapT = THREE.ClampToEdgeWrapping
    this.tex.repeat.set(1 / 3, 1 / 2)
    this.tex.offset.set(0, 0.5)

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
  }

  placeNear(x: number, z: number, groundY: number) {
    this.x = x
    this.z = z
    this.group.position.set(x, groundY, z)
    this.initialized = true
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
      const axes = world.diorama.screenAxes()
      const dx = axes.r.x * this.inputX + axes.f.x * this.inputZ
      const dz = axes.r.z * this.inputX + axes.f.z * this.inputZ
      const len = Math.hypot(dx, dz) || 1
      const roadBoost = 1 + world.paths.level(this.x, this.z) * 0.1
      const speed = (dashing ? 2.75 : 1.75) * roadBoost
      if (this.walk(world, dx / len, dz / len, speed * Math.min(1, mag) * dt)) {
        this.treadT += dt
        if (this.treadT >= 0.35) {
          this.treadT = 0
          world.paths.tread(this.x, this.z, 2)
        }
      }

      if (Math.abs(this.inputX) > 0.15) {
        this.facingRight = this.inputX > 0
      }
      this.walkPhase += dt * (dashing ? 7.6 : 5.2)
      this.hopT += dt * (dashing ? 8.5 : 6.0)
    } else {
      this.hopT = 0
    }

    if (this.actionT > 0) {
      this.actionT = Math.max(0, this.actionT - dt)
      if (this.actionT === 0) this.actionPose = null
    }

    // 6 ポーズアニメーション切替
    let pose: HeroPose = 'idle'
    if (this.actionPose === 'wave') {
      pose = 'wave'
    } else if (this.actionPose === 'inspect') {
      pose = 'inspect'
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

    const groundY = footY(world, this.x, this.z)
    const bobY = moving ? Math.abs(Math.sin(this.hopT)) * (dashing ? 0.10 : 0.055) : Math.sin(world.time * 2.5) * 0.015
    this.group.position.set(this.x, groundY, this.z)
    this.sprite.position.y = Math.max(0, bobY)

    // ランタンの揺らぎ＆夜間の温かい照度アップ
    const flicker = 0.92 + Math.sin(world.time * 7.5) * 0.08
    this.lanternLight.intensity = (1.3 + world.night * 2.6 + (pose === 'inspect' ? 1.5 : 0)) * flicker
    this.lanternLight.position.x = this.facingRight ? 0.42 : -0.42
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
      if (!nav.standable(x, z, false) || !nav.step(k0, nav.cellOf(x, z).k)) continue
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
    if (world.nav.standable(this.x, this.z, false)) return
    const p = world.nav.nearestStand(this.x, this.z, false)
    if (!p) return
    this.x = p.x
    this.z = p.z
  }

  /** なでる・挨拶・建物を調べるインタラクション */
  interact(world: World) {
    world.heroFollow = true
    // 1. 近くのモンスターがいれば「なでる＆挨拶」
    let nearest = null as (typeof world.creatures)[number] | null
    let bestDist = 3.4
    for (const c of world.creatures) {
      if (!world.alive(c) || c.inside) continue
      const d = Math.hypot(c.x - this.x, c.z - this.z)
      if (d < bestDist) {
        bestDist = d
        nearest = c
      }
    }

    if (nearest) {
      this.facingRight = nearest.x >= this.x
      this.actionPose = 'wave'
      this.actionT = 0.95
      nearest.vy = 2.6
      nearest.affinity = Math.min(100, nearest.affinity + 12)
      world.stats.mood = Math.min(100, world.stats.mood + 6)
      world.gainXp(nearest, 6)
      const line = GREETINGS[Math.floor(Math.random() * GREETINGS.length)]
      nearest.chat = { text: line, start: world.time, until: world.time + 3.2 }
      world.say(`${nearest.nick ?? nearest.sp.name} を なでた！「${line}」`)
      world.onSfx('ok')
      return
    }

    // 2. 近くの果樹（成長した木）や畑を収穫する
    const tree = world.items.find(
      (it) => it.stage === world.stageIndex && it.kind === 'sapling' && it.grow >= 1 && Math.hypot(it.x - this.x, it.z - this.z) < 3.0,
    )
    const farm = world.structs.find(
      (b) => b.stage === world.stageIndex && b.kind === 'farm' && world.structDone(b) && Math.hypot(b.x - this.x, b.z - this.z) < 3.4,
    )
    if (tree || farm) {
      const tx = tree ? tree.x : farm!.x
      const tz = tree ? tree.z : farm!.z
      this.facingRight = tx >= this.x
      this.actionPose = 'inspect'
      this.actionT = 0.85
      world.dropFood(tx + (Math.random() - 0.5) * 0.8, tz + 0.6, 1.5)
      world.burst(tx, world.stage.heightAt(tx, tz) + 0.9, tz, 'spark', 6, 1.4)
      world.say(tree ? 'かじゅを ゆらして 実りを しゅうかくした！' : 'はたけの 実りを しゅうかくした！')
      world.onSfx('ok')
      return
    }

    // 3. 近くの建物・お城を調べる（ランタンを掲げるポーズ）
    this.actionPose = 'inspect'
    this.actionT = 1.05
    const center = world.townCenter()
    const distCastle = Math.hypot(center.x - this.x, center.z - this.z)
    if (distCastle < 6.0) {
      world.say(`${world.villageName()} の 中心を見上げた！（★${Math.floor(world.vScore)}）`)
      world.onSfx('select')
      return
    }

    // 3. まわりに誰もいなければランタンを掲げて相棒を呼ぶ
    world.pet.tx = this.x + (this.facingRight ? 1.4 : -1.4)
    world.pet.tz = this.z + 0.6
    world.pet.state = 'come'
    world.pet.t = 3.5
    world.say('ランタンをかかげて パートナーを よんだ！')
    world.onSfx('select')
  }
}
