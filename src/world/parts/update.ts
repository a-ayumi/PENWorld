/** World.ts から分けた「update」のメソッド。this は World（World.ts のクラスのつなぎの行から呼ばれる） */
/** 中身：毎コマの 更新：update() → 生き物ごとの updateCreature()（moveTo で 歩く・食べる・建てる）・エフェクト */
import { inMaze } from '../mazes'
import { lightGlows } from '../character'
import * as THREE from 'three'
import { BUILD_SCALE } from '../eras'
import { RES } from '../psx'
import { SpriteAnim } from '../sprites'
import { SPECIES, enemyFor, type Face } from '../monsters'
import { HALF, SIZE, STAGES } from '../stages'
import { STRUCTS } from '../structures'
import { ITEM_SPEC, slidePath } from '../items'
import { DINER_MAX, keepRadius, roomNeed } from './village'
import { SHOP, catIndexes, catOf, shopTap } from '../shop'
import { pickChatPair } from '../chat'
import type { World } from '../World'
import { Creature, FOODS, CARE_NAME, FX_SHEETS, CAM_OFF, HOUSE_STEPS, MAX_FRIENDS, newLife } from '../World'

/** `real` = ほんとうの 秒（箱庭は ゆっくり すすむが、旅人と 旅人の カメラは ふつうの 速さ） */
export function update(this: World, dt: number, real = dt) {
  this.realDt = real
  this.obsFrame++
  this.pathBudget = 4
  this.faceR = this.moveAxes().r
  const rawDt = dt
  if (this.hitStop > 0) {
    this.hitStop -= dt
    dt *= this.reducedMotion ? 1 : 0.2
  }
  this.time += dt
  this.night += (this.nightTarget - this.night) * Math.min(1, dt * 2)
  this.updateWeather(dt)
  this.applyLight(dt)
  // くもり・雨の空の暗さ・灰色は fxU（uGrey）で空のシェーダーに入る
  this.stage.update(this.time, this.night)
  // 読みこみ範囲：引いて 見ている ほど 広く
  this.stage.cull?.(this.look.x, this.look.z, 18 + 16 * Math.max(1, this.camZoom))
  this.cullSmall(dt)
  this.updateLightPools(dt)
  this.hero.update(real, this)
  for (const c of this.creatures) {
    if (c.anim.sprite.visible) (c.anim as { material?: THREE.SpriteMaterial }).material?.color.copy(this.creatureTint)
  }
  for (const e of this.eggs) (e.anim as { material?: THREE.SpriteMaterial }).material?.color.copy(this.creatureTint)

  if (this.warp > 0) {
    this.warp = Math.max(0, this.warp - dt)
    if (!this.warpSwitched && this.warp < 0.8) {
      this.warpSwitched = true
      if (!this.worldMode) this.loadStage((this.stageIndex + 1) % STAGES.length)
    }
  }
  this.post.uniforms.glitch.value = this.warp > 0 ? Math.sin((1 - this.warp / 1.6) * Math.PI) * (this.reducedMotion ? 0.35 : 1) : 0
  this.flash = Math.max(0, this.flash - dt * 1.2)
  this.post.uniforms.flash.value = this.flash * (this.reducedMotion ? 0.3 : 1)
  this.post.uniforms.time.value = this.time

  // たべものが落ちる / 実る（植えた木が多いほどよく落ちる）
  const harvest = this.season === 'autumn' ? 1.5 : 1 // しゅうかくまつり：実りが 1.5 倍
  this.foodT += dt * (this.weather === 'rain' ? 1.8 : 1) * harvest
  let trees = 0
  let beds = 0
  for (let i = 0; i < this.items.length; i++) {
    const it = this.items[i]
    if (it.stage !== this.stageIndex) continue
    if (it.kind === 'sapling' && it.grow >= 1) trees++
    else if (it.kind === 'flowerbed') beds++
  }
  // なかまが ふえると 実りも ふえる（1 匹 1 分に 1 こ ほど 食べる）
  let mouths = 0
  let shadowCount = 0
  for (let i = 0; i < this.creatures.length; i++) {
    const c = this.creatures[i]
    if (this.ally(c)) mouths++
    if (c.sp.habit === 'night' && c.state !== 'dead') shadowCount++
  }
  const foodCap = Math.floor((5 + trees + beds + mouths / 2) * harvest)
  const foodEvery = 7 / (1 + trees * 0.3 + beds * 0.2 + Math.max(0, mouths - 3) * 0.08) / (1 + this.lookBonus(3) * 0.1)
  if (this.foodT > foodEvery && this.foods.length >= foodCap) {
    // いっぱいの 時は、町から とおくて だれも 食べに いかない 物を 1 つ かたづける
    const t = this.townCenter()
    let far: (typeof this.foods)[number] | null = null
    let farD = 22
    for (let i = 0; i < this.foods.length; i++) {
      const f = this.foods[i]
      if (!f.landed || f.taken) continue
      const d = Math.hypot(f.x - t.x, f.z - t.z)
      if (d > farD) {
        farD = d
        far = f
      }
    }
    if (far) this.removeFood(far)
  }
  if (this.foodT > foodEvery && this.foods.length < foodCap) {
    this.foodT = 0
    this.dropFood()
  }
  for (const f of this.foods) {
    if (!f.landed) {
      f.vy -= 14 * dt
      f.y += f.vy * dt
      const gy = this.stage.heightAt(f.x, f.z) + 0.16
      if (f.y <= gy) {
        f.y = gy
        // はねる しきい値は 1 歩ぶんの 重力を 足す（留守の 早送り = 1 歩 0.5 秒 では いつまでも はねて 着地 しなかった）
        if (Math.abs(f.vy) > 2 + 14 * dt * 1.2) f.vy = -f.vy * 0.35
        else {
          f.vy = 0
          f.landed = true
        }
      }
    }
    f.mesh.position.set(f.x, f.y, f.z)
    f.mesh.rotation.y += dt * 1.5
  }

  for (let i = this.respawn.length - 1; i >= 0; i--) {
    const r = this.respawn[i]
    r.t -= dt
    if (r.t <= 0) {
      this.respawn.splice(i, 1)
      const p = this.farPos(7)
      this.spawn(r.id, 'wild', p.x, p.z)
    }
  }

  // 夜だけ出てくる敵
  this.nightSpawnT -= dt
  if (this.night > 0.6 && this.nightSpawnT <= 0 && shadowCount < (this.stage.shadows ?? 2)) {
    this.nightSpawnT = this.stage.shadows ? 14 : 25
    const q = this.freePos(6)
    const dark = enemyFor('yamikage', this.stageIndex)
    this.spawn(dark, 'wild', q.x, q.z)
    if (shadowCount === 0) this.say(`くらやみから ${SPECIES[dark].name}が あらわれた…`)
  }
  if (this.night < 0.3 && shadowCount > 0) {
    for (let i = 0; i < this.creatures.length; i++) {
      const c = this.creatures[i]
      if (c.sp.habit === 'night' && c.state !== 'dead') this.setState(c, 'dead', 0.8)
    }
  }

  // 遠方 AI 間引き（24m 以上は 4Hz / 48m 以上は ~1.6Hz に落とし、さらに画面外遠くのスプライトは非表示）
  const lx = this.look.x
  const lz = this.look.z
  const visR = 26 + 18 * Math.max(1, this.camZoom)
  for (const c of [...this.creatures]) {
    const dist = Math.hypot(c.x - lx, c.z - lz)
    if (c === this.pet || dist <= 24) {
      c.aiAcc = 0
      this.updateCreature(c, dt)
    } else {
      const step = dist <= 48 ? 0.25 : 0.6
      c.aiAcc = (c.aiAcc ?? 0) + dt
      if (c.aiAcc >= step) {
        const acc = Math.min(c.aiAcc, 0.8)
        c.aiAcc = 0
        this.updateCreature(c, acc)
      }
      if (dist > visR && c.anim.sprite.visible) {
        c.anim.sprite.visible = false
        c.shadow.visible = false
      }
    }
  }
  this.updateSkills(dt)
  this.updateResources(dt)
  this.updateHouses(dt)
  this.updateStructs(dt)
  this.updateOrders(dt)
  this.updateTownEra(dt)
  this.updateTownWall(dt)
  this.updateFoeTown(dt)
  this.updateVillage(dt)
  this.updateFestival(dt)
  this.updateMarket(dt)
  this.updateAge(dt)
  this.updateLife(dt)
  this.updateTreasures(dt)
  this.updateMazes(real)
  this.updateDecor(dt)
  this.updateArmy(dt)
  this.updateItems(dt)
  this.updateSucks(dt)
  this.updateAmbient(dt)
  this.updateSeasonDeco()
  this.coinPop.t = Math.max(0, this.coinPop.t - dt)
  this.updateEggs(dt)
  this.updateSettlers(dt)
  this.updateWar(dt)
  // ふみかためた 道：8 秒ごとに 形を 見なおし、30 秒ごとに 歩かない 所が 草に もどる
  this.pathT -= dt
  if (this.pathT <= 0) {
    this.pathT = 8
    // べつの 箱庭へ ワープしたら 道は はじめから（1 まいずつの ステージの 時）
    if (this.pathsStage !== this.stageIndex) {
      if (this.pathsStage >= 0) this.paths.clear(this.scene)
      this.pathsStage = this.stageIndex
    }
    if ((this.pathDecay -= 8) <= 0) {
      this.pathDecay = 30
      this.paths.decay()
    }
    const obs = this.obstacles()
    this.paths.rebuild(this.scene, this.stage.heightAt, (x, z) => (!!this.stage.street && this.stage.street.sd(x, z) < 0.2) || this.onRoad(x, z) || obs.some((o) => Math.hypot(o.x - x, o.z - z) < o.r * 0.9))
  }
  this.tryBreed(dt)
  this.updateChats(dt)
  this.updateFx(dt)
  this.updateCamera(dt)

  // 見守っているだけでも少しずつコインがたまる（仲間が多いほど多い）
  this.incomeT += dt
  if (this.incomeT > 20) {
    this.incomeT = 0
    this.coins += 1 + Math.floor(this.creatures.filter((c) => c.team === 'friend').length / 2) + this.villageLevel() + this.marketIncome()
    // 野生と仲間は、暮らしているだけでも少しずつ育つ（それぞれ自分の性格の方向に）
    for (const c of this.creatures)
      if (c !== this.pet && c.sp.tier > 0 && c.grow === 0 && this.alive(c)) {
        this.addCare(c, c.bias, 0.5)
        this.gainXp(c, 2)
      }
  }
  this.saveT += dt
  if (this.saveT > 10) {
    this.saveT = 0
    this.save()
  }

  if (this.msgT > 0) {
    this.msgT -= dt
    if (this.msgT <= 0) {
      this.messages.shift()
      if (this.messages.length) this.msgT = 2.4
    }
  }
  this.banner = Math.max(0, this.banner - dt)
  this.updateBadges(dt)
  this.stats.mood = Math.max(0, Math.min(100, this.stats.mood - dt * 0.15 + (this.weather === 'sun' ? dt * 0.08 : 0)))
  // 液晶の絵（HUD）は 30 回/秒まで。60Hz の端末では 1 フレームおきに描けば十分（ボタン・タップの直後はすぐ描く）
  this.hudT += rawDt
  if (this.hudT >= 1 / 30 - 0.002 || this.hudNow) {
    this.hudT = 0
    this.hudNow = false
    this.drawHud()
  }
}

export function updateCreature(this: World, c: Creature, dt: number) {
  const sp = c.sp
  if (c.evo) {
    // 進化の演出中は動かない（倒れたら演出を打ち切る）
    if (c.state === 'dead' || c.state === 'faint') {
      c.anim.setSpecies(c.sp.id, this.size(c), this.variant(c))
      if (!c.evo.said) this.evolved(c, SPECIES[c.evo.from].name)
      c.evo = null
    } else {
      this.updateEvo(c, dt)
      return
    }
  }
  c.t -= dt
  c.cd -= dt
  c.lunge = Math.max(0, c.lunge - dt)
  c.hurt = Math.max(0, c.hurt - dt)
  c.skillCd -= dt
  if (c.healCd) c.healCd -= dt
  if (c.state !== 'sleep') c.energy = Math.max(0, c.energy - dt * 0.5)
  // 雪の日は雪の種族が元気、それ以外は少し疲れやすい
  if (this.weather === 'snow') {
    if (sp.id === 'mofuru' || sp.id === 'fuwari' || sp.id === 'hoshikujira') c.energy = Math.min(100, c.energy + dt * 0.8)
    else c.energy = Math.max(0, c.energy - dt * 0.2)
  }
  c.hunger = Math.max(0, c.hunger - dt * 0.9 * (this.ally(c) ? 1 - this.lookBonus(4) * 0.07 : 1) * (c.trip ? 0.5 : 1))
  if (c.state !== 'fight' && c.state !== 'dead') c.hp = Math.min(c.maxHp, c.hp + dt * 0.6)

  // こどもの成長
  if (c.grow > 0) {
    c.grow = Math.min(1, c.grow + (dt / 150) * (this.nearItem('plush', c.x, c.z, 2.4) ? 1.8 : 1))
    c.anim.setHeight(this.size(c))
    if (c.grow >= 1) {
      c.grow = 0
      c.maxHp = sp.hp
      this.say(`${this.nm(c)}の こどもが おとなに なった！`)
      this.burst(c.x, this.ground(c) + 0.6, c.z, 'spark', 10, 2)
    }
  }

  // 仲良し度：ペットのそばで穏やかに過ごすと上がる
  const p = this.pet
  if (c.team === 'wild' && sp.temper === 'calm' && this.alive(c) && this.alive(p) && p.state !== 'fight') {
    if (Math.hypot(c.x - p.x, c.z - p.z) < 2.6) c.affinity += dt * 1.6 * (this.stats.mood > 50 ? 1.3 : 1) * (1 + 0.2 * this.villageLevel())
    const friends = this.creatures.filter((o) => o.team === 'friend').length
    if (c.affinity >= 100 && friends < MAX_FRIENDS) {
      c.team = 'friend'
      // なかまに なった 時から 数えなおす（野生で としを とった 子が、なかまに なった 1 秒後に 天に のぼって いた）
      c.age = 0
      c.life = newLife()
      this.giveNick(c)
      this.burst(c.x, this.ground(c) + this.size(c), c.z, 'heart', 6, 1.5)
      this.lifeStart(c, 'のはらで であって なかまに なった')
      this.say(`${this.nm(c)}が なかまに なった！`)
      this.stat('friends')
      this.onSfx('friend')
      this.earn(15)
    }
  }

  let anim = 'idle'
  let hMul = 1
  switch (c.state) {
    case 'idle':
      if (c.t <= 0) this.think(c)
      break
    case 'wander':
      anim = 'walk'
      if (this.moveTo(c, c.tx, c.tz, sp.speed * 0.7, dt) < 0.1 || c.t <= 0) this.setState(c, 'idle', 0.5 + Math.random())
      break
    case 'hunt': {
      anim = 'walk'
      const f = c.foe
      if (!this.alive(f) || c.t <= 0 || (c.spar && f.state === 'fight')) {
        c.foe = null
        c.spar = false
        this.setState(c, 'idle', 1)
        break
      }
      const dist = this.moveTo(c, f.x, f.z, sp.speed * 1.25, dt)
      if (f.state === 'fight' && f.foe !== c) {
        // 相手が取り込み中：ペットは割り込む、ほかは待つ
        if (c.team !== 'pet') {
          anim = 'idle'
          break
        }
        if (dist < 1.0) {
          const old = f.foe
          if (old && old.foe === f) {
            old.foe = null
            this.setState(old, 'idle', 1)
          }
          this.startFight(c, f)
        }
        break
      }
      if (dist < 1.0) this.startFight(c, f)
      break
    }
    case 'fight': {
      const f = c.foe
      if (!this.alive(f) || f.foe !== c) {
        c.foe = null
        c.spar = false
        this.setState(c, 'idle', 0.6)
        break
      }
      this.turnTo(c, f.x - c.x, f.z - c.z)
      const d = Math.hypot(f.x - c.x, f.z - c.z)
      if (d > 1.1) {
        this.moveTo(c, f.x, f.z, sp.speed, dt)
        anim = 'walk'
      } else anim = c.lunge > 0 ? 'attack' : 'idle'
      if (c.cd <= 0 && d < 1.3 && c.hurt <= 0) {
        // 弱った 味方が ちかくに いれば、こうげきより 先に いやし技
        if (this.canHeal(c) && this.creatures.some((o) => this.alive(o) && this.ally(o) && o.hp < o.maxHp * 0.4 && Math.hypot(o.x - c.x, o.z - c.z) < 3.5)) this.castHeal(c)
        else if (this.canSkill(c)) this.useSkill(c, f)
        else this.attack(c, f)
        c.cd = (1.5 / sp.speed) * (0.8 + Math.random() * 0.5)
      }
      break
    }
    case 'assist': {
      // 仲間の加勢：相手を取らずに横から攻撃する
      const f = c.foe
      if (!this.alive(f) || c.t <= 0 || !this.alive(p) || p.state !== 'fight') {
        c.foe = null
        this.setState(c, 'idle', 0.6)
        break
      }
      const d = this.moveTo(c, f.x + (c.x < f.x ? -0.9 : 0.9), f.z + 0.3, sp.speed * 1.2, dt)
      anim = d > 0.3 ? 'walk' : c.lunge > 0 ? 'attack' : 'idle'
      if (d < 0.5) this.turnTo(c, f.x - c.x, f.z - c.z)
      if (c.cd <= 0 && Math.hypot(f.x - c.x, f.z - c.z) < 1.4) {
        if (this.canHeal(c) && this.creatures.some((o) => this.alive(o) && this.ally(o) && o.hp < o.maxHp * 0.4 && Math.hypot(o.x - c.x, o.z - c.z) < 3.5)) this.castHeal(c)
        else if (this.canSkill(c)) this.useSkill(c, f)
        else this.attack(c, f)
        c.cd = (1.8 / sp.speed) * (0.8 + Math.random() * 0.5)
      }
      break
    }
    case 'seek': {
      anim = 'walk'
      const f = c.food
      if (!f || !this.foods.includes(f) || c.t <= 0) {
        if (f) f.taken = null
        c.food = null
        // 時間ぎれ = たどりつけなかった。2 回 だめなら かたづける（同じ 食べ物を めざしつづけて 倒れていた）
        if (f && this.foods.includes(f) && c.t <= 0 && (f.fail = (f.fail ?? 0) + 1) >= 2) this.removeFood(f)
        this.setState(c, 'idle', 0.5)
        break
      }
      if (!f.landed) {
        anim = 'idle'
        break
      }
      if (this.moveTo(c, f.x, f.z, sp.speed, dt) < 0.45) this.setState(c, 'eat', 2.2)
      break
    }
    case 'eat': {
      anim = 'eat'
      const f = c.food
      if (f && this.foods.includes(f)) {
        f.bite += dt
        f.mesh.scale.setScalar(Math.max(0.2, 1 - f.bite / 2.4))
        this.turnTo(c, f.x - c.x, f.z - c.z)
      }
      if (c.t <= 0) {
        const kind = f?.kind ?? 'stage'
        if (f && this.foods.includes(f)) this.removeFood(f)
        c.food = null
        const info = kind === 'stage' ? null : FOODS[kind]
        const before = { hunger: c.hunger, hp: c.hp, mood: this.stats.mood }
        c.hunger = Math.min(100, c.hunger + (info?.hunger ?? 50))
        c.hp = Math.min(c.maxHp, c.hp + 8)
        this.burst(c.x, this.ground(c) + this.size(c), c.z, 'heart', 3, 1.2)
        // 食べた物で傾向が育つ（野生・仲間は自分の好みも少し入る）
        if (info) this.addCare(c, info.care, 2)
        else if (c !== this.pet) this.addCare(c, c.bias, 0.5)
        this.gainXp(c, info ? 2 : 1)
        if (c.team === 'pet') {
          this.stats.mood = Math.min(100, this.stats.mood + (info?.mood ?? 10))
          // 何がどれだけ増えたかも出す
          const up = [
            this.delta('おなか', c.hunger - before.hunger),
            this.delta('きげん', this.stats.mood - before.mood),
            this.delta('たいりょく', c.hp - before.hp),
            info ? `${CARE_NAME[info.care]}+2` : '',
          ].filter(Boolean).join(' ')
          this.murmur(`${this.nm(c)}は ${info ? info.name : this.stage.food.name}を たべた！ ${up}`)
          this.onSfx('eat')
          this.stat('meals')
          this.earn(1)
        } else if (c.team === 'wild') c.affinity += 4
        this.setState(c, 'happy', 1.2)
      }
      break
    }
    case 'rest': {
      anim = 'walk'
      const arrived = this.moveTo(c, c.tx, c.tz, sp.speed * 0.8, dt) < 0.25
      if (arrived || c.t <= 0) {
        // 家に着いたら中に入って眠る（たき火のそばなら こころ が育つ）
        if (c.inside && arrived) {
          c.anim.sprite.visible = false
          c.shadow.visible = false
        } else c.inside = false
        if (this.item('fire')) this.addCare(c, 'spirit', 0.5)
        this.setState(c, 'sleep', 8 + Math.random() * 6)
      }
      break
    }
    case 'sleep':
      anim = 'sleep'
      // ベンチのそばなら げんきが 2 ばい はやく もどる（ペットは きげんも UP）
      const onBench = !c.inside && this.nearItem('bench', c.x, c.z, 1.5)
      c.energy = Math.min(100, c.energy + dt * (onBench ? 20 : 9))
      c.hp = Math.min(c.maxHp, c.hp + dt * (onBench ? 3.5 : 2))
      if (onBench && c === this.pet) this.stats.mood = Math.min(100, this.stats.mood + dt * 0.5)
      c.fx -= dt
      if (c.fx <= 0) {
        c.fx = 1.3
        this.burst(c.x + 0.2, this.ground(c) + this.size(c), c.z, 'zzz', 1, 0.4, -0.2)
      }
      const stormy = c.inside && (this.weather === 'rain' || this.weather === 'ember')
      if (((c.t <= 0 && this.night < 0.5) || c.energy >= 100) && !stormy) {
        if (c === this.pet && c.sleepFrom) {
          const up = [this.delta('げんき', c.energy - c.sleepFrom.e), this.delta('たいりょく', c.hp - c.sleepFrom.h)].filter(Boolean).join(' ')
          this.murmur(`${this.nm(c)}が めをさました！ ${up || 'すっきり'}`)
          this.stat('sleeps')
        }
        c.sleepFrom = null
        if (c.inside) {
          c.inside = false
          c.anim.sprite.visible = true
          c.shadow.visible = true
        }
        this.setState(c, 'idle', 0.5)
      }
      break
    case 'play': {
      const toy = this.playAt.get(c)
      if (!toy || !this.items.includes(toy) || !toy.mesh || (c.t <= 0 && this.rideT.get(c) === undefined)) {
        this.playAt.delete(c)
        this.rideT.delete(c)
        this.setState(c, 'happy', 1)
        this.addCare(c, 'spirit', 1)
        this.gainXp(c, 1)
        if (c.team === 'pet') {
          const m0 = this.stats.mood
          this.stats.mood = Math.min(100, this.stats.mood + 6)
          this.murmur(`${this.nm(c)}は たくさん あそんだ！ ${this.delta('きげん', this.stats.mood - m0)} こころ+1`)
          this.stat('plays')
        }
        break
      }
      anim = 'walk'
      if (toy.kind === 'ball') {
        if (this.moveTo(c, toy.x, toy.z, sp.speed * 1.3, dt) < 0.55 && c.cd <= 0) {
          // ボールをける
          const dx = toy.x - c.x
          const dz = toy.z - c.z
          const d = Math.hypot(dx, dz) || 1
          const power = 3 + Math.random() * 2.5
          toy.vx = (dx / d) * power + (Math.random() - 0.5) * 1.5
          toy.vz = (dz / d) * power + (Math.random() - 0.5) * 1.5
          c.cd = 0.8
          c.vy = 2.5
          c.energy = Math.max(0, c.energy - 2)
          if (Math.random() < 0.3) this.burst(toy.x, this.stage.heightAt(toy.x, toy.z) + 0.3, toy.z, 'spark', 2, 1)
        }
      } else if (toy.kind === 'slide') {
        // はしごの下へ行く → のぼる → 台の上から すべりおりる
        const u0 = this.rideT.get(c)
        if (u0 === undefined) {
          const foot = this.itemLocal(toy, 0, -1.1)
          if (this.moveTo(c, foot.x, foot.z, sp.speed * 1.2, dt) < 0.3) this.rideT.set(c, 0)
        } else {
          const u = u0 + dt / 1.6
          if (u >= 1) {
            this.rideT.delete(c)
            c.vy = 2.6
            c.cd = 0.3
            this.addCare(c, 'spirit', 0.4)
            this.burst(c.x, this.ground(c) + 0.5, c.z, Math.random() < 0.5 ? 'heart' : 'spark', 3, 1.5)
            this.setState(c, 'play', Math.max(c.t, 0.5))
          } else {
            this.rideT.set(c, u)
            const pt = slidePath(u)
            const w = this.itemLocal(toy, pt.lx, pt.lz)
            c.x = w.x
            c.z = w.z
            c.jy = pt.h
            c.vy = 0
            c.anim.facing = u < 0.42 ? 1 : c.anim.facing
            anim = u < 0.42 ? 'walk' : 'happy'
          }
        }
      } else {
        // ぬいぐるみ：まわりで ぴょんぴょん はねて だっこ
        const around = this.itemLocal(toy, Math.sin(c.phase * 3) * 0.55, 0.7)
        if (this.moveTo(c, around.x, around.z, sp.speed, dt, true) < 0.35) {
          anim = c.jy > 0 ? 'happy' : 'idle'
          this.turnTo(c, toy.x - c.x, toy.z - c.z)
          if (c.cd <= 0) {
            c.vy = 2.3
            c.cd = 1.1
            if (Math.random() < 0.5) this.burst(c.x, this.ground(c) + this.size(c) + 0.2, c.z, 'heart', 1, 1)
            if (c.grow > 0) this.addCare(c, 'spirit', 0.2)
          }
        }
      }
      break
    }
    case 'gather': {
      // 落ちている木や石をひろいに行く
      anim = 'walk'
      const r = c.res
      if (!r || !this.resources.includes(r) || c.t <= 0) {
        if (r) {
          r.taken = null
          if (c.t <= 0) r.fail = (r.fail ?? 0) + 1
        }
        c.res = null
        this.setState(c, 'idle', 0.5)
        break
      }
      if (this.moveTo(c, r.x, r.z, sp.speed, dt) < 0.45) {
        this.scene.remove(r.mesh)
        this.resources.splice(this.resources.indexOf(r), 1)
        c.res = null
        c.carry = r.kind
        c.carryMesh = r.mesh
        c.carryMesh.scale.setScalar(0.8)
        this.scene.add(c.carryMesh)
        this.setState(c, 'build', 16)
      }
      break
    }
    case 'build': {
      // 建設現場か自分の家まで運んで、組み立てる
      anim = 'walk'
      // いしく：へいの 区切りの 内がわまで 運んで つむ
      const ring = c.wallRing
      if (ring) {
        const spot = c.t > 0 && (this.townWalls[this.stageIndex] ?? []).includes(ring) ? this.wallSpot(ring) : null
        if (!spot) {
          c.wallRing = null
          this.dropCarry(c, true)
          this.setState(c, 'idle', 0.5)
          break
        }
        if (this.moveTo(c, spot.x, spot.z, sp.speed * 0.9, dt) < 0.6) {
          c.finish = () => {
            this.dropCarry(c, false)
            c.wallRing = null
            this.layWall(ring, 2)
            this.addCare(c, 'guard', 1)
            this.gainXp(c, 2)
            if (c === this.pet) this.murmur(`${this.nm(c)}は へいを つんだ まもり+1`)
            this.setState(c, 'happy', 0.8)
          }
          this.setState(c, 'work', 1.3)
        }
        break
      }
      const site = c.site && this.structs.includes(c.site) && c.site.mats < STRUCTS[c.site.kind].need ? c.site : null
      const help = c.helpHouse && this.houses.includes(c.helpHouse) && c.helpHouse.level < 4 ? c.helpHouse : null
      const h = site ? null : help ?? this.homeOf(c)
      if ((!site && !h) || c.t <= 0) {
        this.dropCarry(c, true)
        this.setState(c, 'idle', 0.5)
        break
      }
      if (site) {
        const line = site.kind === 'bridge' || site.kind === 'wall'
        const spot = line ? { x: site.x + (c.x < site.x ? -1 : 1) * 0.6, z: site.z + STRUCTS[site.kind].r + 0.75 } : (c.siteAt ??= this.siteSpot(site, c))
        if (!spot) {
          this.siteStuck(site)
          this.dropCarry(c, true)
          this.setState(c, 'idle', 0.5)
          break
        }
        if (this.moveTo(c, spot.x, spot.z, sp.speed * 0.9, dt) < 0.5) {
          c.siteAt = null
          site.fail = 0
          this.turnTo(c, site.x - c.x, site.z - c.z)
          c.finish = () => {
            this.dropCarry(c, false)
            if (this.structs.includes(site)) {
              this.addStructMaterial(site, c)
              this.addCare(c, 'guard', 1)
              this.gainXp(c, 2)
            }
            this.setState(c, 'happy', 0.8)
          }
          this.setState(c, 'work', 1.1)
        }
        break
      }
      if (!h) break
      // 城は まわりの 空いた 所（運んできた 向き）で つむ
      const spot = h.castle ? (c.castleAt ??= this.castleSpot(c)) : { x: h.x + (c.x < h.x ? -1 : 1) * 0.6, z: h.z + 0.85 * BUILD_SCALE + 0.5 }
      if (!spot) {
        this.dropCarry(c, true)
        this.setState(c, 'idle', 0.5)
        break
      }
      if (this.moveTo(c, spot.x, spot.z, sp.speed * 0.9, dt) < 0.5) {
        c.castleAt = null
        const st = this.stage.start
        c.anim.facing = (h.castle && st ? st.x : h.x) > c.x ? 1 : -1
        c.finish = () => {
          this.dropCarry(c, false)
          if (h.castle || this.houses.includes(h)) {
            const m0 = h.mats
            this.addMaterial(h, c)
            this.addCare(c, 'guard', 1)
            this.gainXp(c, 2)
            if (c === this.pet && h.castle) {
              const d = this.castleData[this.stageIndex]
              if (d) this.murmur(`${this.nm(c)}は しろに しざいを はこんだ（つぎの へや ${d.mats}/${roomNeed(d.rooms + 1)}） まもり+1`)
            } else if (c === this.pet && h.level < 4)
              this.murmur(`${this.nm(c)}は しざいを はこんだ（いえ ${h.mats}/${HOUSE_STEPS[Math.min(4, h.level + 1)]}${h.mats - m0 > 1 ? ' どうぐで 2ばい' : ''}） まもり+1`)
          }
          this.setState(c, 'happy', 0.8)
        }
        this.setState(c, 'work', 1.1)
      }
      break
    }
    case 'heal': {
      // いやし：けがを した なかまの そばへ 行って いやし技
      anim = 'walk'
      const to = c.healTo
      if (!to || !this.alive(to) || c.t <= 0 || to.hp >= to.maxHp * 0.95) {
        c.healTo = null
        this.setState(c, 'idle', 0.4)
        break
      }
      if (this.moveTo(c, to.x, to.z, sp.speed * 1.1, dt, true) < 1.6) {
        this.turnTo(c, to.x - c.x, to.z - c.z)
        c.healTo = null
        this.castHeal(c)
        this.setState(c, 'happy', 0.9)
      }
      break
    }
    case 'siege': {
      // 城攻め：敵の 城の かべを たたく（けずる 量は updateWar が 1 秒ごとに 数える）
      const fs = this.stage.foeStart
      anim = c.jy > 0 ? 'attack' : 'idle'
      if (fs) this.turnTo(c, fs.x - c.x, fs.z - c.z)
      if (c.cd <= 0) {
        c.cd = 0.55 + Math.random() * 0.3
        c.vy = 2.2
        if (fs) this.burst(c.x + (fs.x - c.x) * 0.35, this.ground(c) + 0.6, c.z + (fs.z - c.z) * 0.35, Math.random() < 0.6 ? 'spark' : 'cube', 3, 1.8)
        if (Math.hypot(c.x - this.look.x, c.z - this.look.z) < 12) this.onSfx('hit')
      }
      if (c.t <= 0 || !fs) this.setState(c, 'idle', 0.2)
      break
    }
    case 'campaign': {
      // 戦争の 部隊：拠点へ いそぐ（とちゅうの 敵は think が 見つける）
      anim = 'walk'
      if (this.moveTo(c, c.tx, c.tz, sp.speed * 1.05, dt) < 0.6 || c.t <= 0) this.setState(c, 'idle', 0.3)
      else if (Math.random() < dt * 0.5) this.think(c)
      break
    }
    case 'deliver': {
      // ごはんがかり：たべものを ひろって 頭に のせ、あいてに とどける（あいてが いなければ ごはんやへ）
      anim = 'walk'
      const f = c.meal
      const dn = this.doneStruct('diner', c.x, c.z)
      if (!f || !this.foods.includes(f) || c.t <= 0) {
        if (f && this.foods.includes(f)) {
          f.taken = null
          f.landed = false
        }
        c.meal = null
        c.mealTo = null
        this.setState(c, 'idle', 0.5)
        break
      }
      if (!c.mealHeld) {
        if (this.moveTo(c, f.x, f.z, sp.speed, dt) < 0.5) c.mealHeld = true
        break
      }
      f.x = c.x
      f.z = c.z
      f.y = this.ground(c) + this.size(c) + 0.25
      const busy = (o: Creature) => o.state === 'eat' || o.state === 'fight' || o.state === 'hunt' || o.state === 'assist' || o.state === 'sleep' || o.state === 'dead' || o.state === 'faint'
      const to = c.mealTo && this.alive(c.mealTo) && c.mealTo.hunger < 75 && !busy(c.mealTo) ? c.mealTo : null
      if (to) {
        if (this.moveTo(c, to.x, to.z, sp.speed * 1.1, dt, true) < 0.9) {
          // てわたし：あいての 前に おいて、すぐ 食べはじめる
          f.x = (c.x + to.x) / 2
          f.z = (c.z + to.z) / 2
          f.y = this.stage.heightAt(f.x, f.z) + 0.16
          if (to.food && to.food !== f && this.foods.includes(to.food)) to.food.taken = null
          f.taken = to
          to.food = f
          this.lifeCount(c, 'meals')
          this.setState(to, 'eat', 2.2)
          this.popups.push({ pos: new THREE.Vector3(c.x, this.ground(c) + this.size(c) + 0.3, c.z), text: 'どうぞ！', color: '#ffd0a0', t: 0 })
          this.gainXp(c, 1)
          this.addCare(c, 'spirit', 1)
          c.meal = null
          c.mealTo = null
          this.setState(c, 'happy', 0.8)
        }
        break
      }
      if (!dn) {
        f.taken = null
        f.landed = false
        c.meal = null
        this.setState(c, 'idle', 0.5)
        break
      }
      if (this.moveTo(c, dn.x, dn.z + STRUCTS.diner.r + 0.5, sp.speed, dt) < 0.6) {
        if ((dn.stock ?? 0) < DINER_MAX) {
          // りょうりして 2 にんぶんに する
          dn.stock = Math.min(DINER_MAX, (dn.stock ?? 0) + 2)
          this.removeFood(f)
          this.popups.push({ pos: new THREE.Vector3(dn.x, this.ground(c) + 1.6, dn.z), text: 'りょうり +2', color: '#ffd0a0', t: 0 })
          this.burst(dn.x, this.ground(c) + 1, dn.z, 'spark', 3, 1.2)
        } else {
          f.taken = null
          f.landed = false
        }
        c.meal = null
        c.mealTo = null
        this.setState(c, 'happy', 0.6)
      }
      break
    }
    case 'plant': {
      // なえ・はなだんを うえる / なえに 水を やる
      anim = 'walk'
      const at = c.plantAt
      if (!at || c.t <= 0 || (at.water && !this.items.includes(at.water))) {
        c.plantAt = null
        this.setState(c, 'idle', 0.5)
        break
      }
      if (this.moveTo(c, at.x, at.z, sp.speed, dt, true) < 0.6) {
        c.finish = () => {
          c.plantAt = null
          if (at.water) {
            at.water.grow = Math.min(1, at.water.grow + 0.25)
            this.burst(at.water.x, this.ground(c) + 0.6, at.water.z, 'heart', 2, 1)
            this.murmur(`${this.nm(c)}は なえに みずを やった`)
          } else if (this.items.filter((it) => it.stage === this.stageIndex && it.kind === at.kind).length < ITEM_SPEC[at.kind].max) {
            this.placeItem(at.kind, { x: at.x, z: at.z })
            this.murmur(`${this.nm(c)}は ${at.kind === 'sapling' ? 'なえを うえた' : 'はなだんを つくった'}`)
          }
          this.addCare(c, 'spirit', 1)
          this.gainXp(c, 2)
          this.setState(c, 'happy', 0.8)
        }
        this.setState(c, 'work', 1.4)
      }
      break
    }
    case 'work': {
      // かなづちで トントン：はねて、かけらが とぶ
      anim = c.jy > 0 ? 'happy' : 'idle'
      if (c.cd <= 0) {
        c.cd = 0.28
        c.vy = 2.4
        this.burst(c.x + c.anim.facing * 0.35, this.ground(c) + 0.3, c.z, Math.random() < 0.5 ? 'spark' : 'cube', 2, 1.4)
        if (c === this.pet || Math.hypot(c.x - this.look.x, c.z - this.look.z) < 9) this.onSfx('build')
      }
      if (c.t <= 0) {
        const f = c.finish
        c.finish = null
        if (f) f()
        else this.setState(c, 'idle', 0.3)
      }
      break
    }
    case 'tend': {
      // はたけの世話：行って しゃがんで、みのりを早める
      anim = 'walk'
      const b = c.tendTo
      if (!b || !this.structs.includes(b) || c.t <= 0) {
        c.tendTo = null
        this.setState(c, 'idle', 0.5)
        break
      }
      if (this.moveTo(c, b.x + 0.2, b.z + 1.1, sp.speed * 0.9, dt) < 0.5) {
        this.turnTo(c, b.x - c.x, b.z - c.z)
        c.tendTo = null
        c.finish = () => {
          if (this.structs.includes(b)) {
            b.t += 9
            this.burst(b.x, this.stage.heightAt(b.x, b.z) + 0.5, b.z, 'heart', 2, 1)
          }
          this.addCare(c, 'spirit', 0.5)
          this.gainXp(c, 1)
          this.setState(c, 'happy', 0.6)
        }
        this.setState(c, 'work', 1.4)
      }
      break
    }
    case 'march': {
      // 敵軍：いちばん近い建物をこわしに進む
      anim = 'walk'
      const tg = this.marchTarget(c)
      if (!tg) {
        this.moveTo(c, this.pet.x, this.pet.z, sp.speed, dt)
        if (c.t <= 0) this.setState(c, 'idle', 0.2)
        break
      }
      const near = Math.hypot(tg.x - c.x, tg.z - c.z) < tg.r + 1.2
      this.moveTo(c, tg.x, tg.z + 0.2, sp.speed * 1.05, dt, near)
      if (Math.hypot(tg.x - c.x, tg.z - c.z) < tg.r + 0.95) {
        this.turnTo(c, tg.x - c.x, tg.z - c.z)
        anim = c.lunge > 0 ? 'attack' : 'idle'
        if (c.cd <= 0) {
          c.lunge = 0.22
          c.cd = 1.4 / sp.speed
          const dmg = c.atk * (0.6 + Math.random() * 0.5) * (sp.id === 'gougan' ? 1.6 : 1)
          if (tg.s) this.damageStruct(tg.s, dmg, c)
          else if (tg.h) this.damageHouse(tg.h, dmg, c)
        }
      }
      if (c.t <= 0) this.setState(c, 'idle', 0.2)
      break
    }
    case 'raid': {
      // 家をこわす
      const h = c.raid
      if (!h || !this.houses.includes(h) || h.level < 1 || c.t <= 0) {
        c.raid = null
        this.setState(c, 'idle', 0.6)
        break
      }
      const side = c.x < h.x ? -1 : 1
      const d = this.moveTo(c, h.x + side * 1.15, h.z + 0.2, sp.speed * 1.1, dt, Math.hypot(h.x - c.x, h.z - c.z) < 1.6)
      anim = d > 0.3 ? 'walk' : c.lunge > 0 ? 'attack' : 'idle'
      if (d < 0.5) {
        this.turnTo(c, h.x - c.x, h.z - c.z)
        if (c.cd <= 0) {
          c.lunge = 0.22
          c.cd = 1.4 / sp.speed
          this.damageHouse(h, c.atk * (0.6 + Math.random() * 0.5), c)
        }
      }
      break
    }
    case 'dance': {
      // おまつり：ふんすい（広場）のまわりを まわりながら、拍子にあわせて はねる
      const f = this.festival
      if (!f || c.t <= 0) {
        this.setState(c, 'happy', 1)
        break
      }
      c.dAng += dt * 0.5
      const d = this.moveTo(c, f.x + Math.cos(c.dAng) * c.dR, f.z + Math.sin(c.dAng) * c.dR, sp.speed * 1.2, dt, true)
      if (d > 0.6) anim = 'walk'
      else {
        anim = c.jy > 0 ? 'happy' : 'idle'
        if (c.cd <= 0 && c.jy <= 0) {
          c.cd = 0.42
          c.vy = 3.3
          if (Math.random() < 0.12) this.burst(c.x, this.ground(c) + this.size(c) + 0.2, c.z, 'heart', 1, 1)
        }
      }
      this.turnTo(c, f.x - c.x, f.z - c.z)
      break
    }
    case 'frolic': {
      // あそびば：ブランコやすべりだいの前で はねて遊ぶ
      const pg = c.spot
      if (!pg || !this.structs.includes(pg) || !this.structDone(pg)) {
        c.spot = null
        this.setState(c, 'idle', 0.5)
        break
      }
      if (c.t <= 0) {
        c.spot = null
        this.addCare(c, 'spirit', c.grow > 0 ? 0.4 : 1)
        this.gainXp(c, 1)
        if (c === this.pet) {
          const m0 = this.stats.mood
          this.stats.mood = Math.min(100, this.stats.mood + 4)
          this.murmur(`${this.nm(c)}は あそびばで あそんだ！ ${this.delta('きげん', this.stats.mood - m0)} こころ+1`)
        }
        this.setState(c, 'happy', 0.8)
        break
      }
      const d = this.moveTo(c, c.tx, c.tz, sp.speed * 0.9, dt, true)
      if (d > 0.35) anim = 'walk'
      else {
        anim = c.jy > 0 ? 'happy' : 'idle'
        if (c.cd <= 0 && c.jy <= 0) {
          c.cd = 0.7 + Math.random() * 0.5
          c.vy = 3
          if (Math.random() < 0.3) this.burst(c.x, this.ground(c) + this.size(c) + 0.2, c.z, 'spark', 1, 1)
          if (Math.random() < 0.35) {
            const q = this.frolicSlot(pg)
            c.tx = q.x
            c.tz = q.z
          }
        }
      }
      break
    }
    case 'happy':
      anim = 'happy'
      if (c.jy <= 0 && c.vy <= 0 && Math.floor(c.t * 3) % 2 === 0) c.vy = 3
      if (c.t <= 0) this.setState(c, 'idle', 0.5)
      break
    case 'train':
      anim = c.jy > 0 ? 'happy' : 'idle'
      if (c.jy <= 0 && c.vy <= 0) {
        c.vy = 4.5
        this.burst(c.x, this.ground(c) + 0.1, c.z, 'spark', 3, 1.5)
        this.onSfx('train')
      }
      if (c.t <= 0) {
        const a0 = Math.round(c.atk)
        const e0 = c.energy
        c.atk += 1
        c.energy = Math.max(0, c.energy - 15)
        this.stats.trains++
        this.stat('trains')
        this.addCare(c, 'power', 1)
        this.say(`トレーニング おわり！ こうげき ${a0}→${Math.round(c.atk)} ちから+1 ${this.delta('げんき', c.energy - e0)}`)
        this.setState(c, 'idle', 0.4)
        this.gainXp(c, 3)
      }
      break
    case 'come': {
      anim = 'walk'
      const tx = THREE.MathUtils.clamp(this.look.x, -HALF, HALF)
      const tz = THREE.MathUtils.clamp(this.look.z + 2.2, -HALF, HALF)
      if (this.moveTo(c, tx, tz, sp.speed * 1.4, dt) < 0.2 || c.t <= 0) {
        c.anim.facing = 1
        this.setState(c, 'happy', 1.5)
      }
      break
    }
    case 'faint':
      anim = 'hurt'
      c.anim.sprite.visible = Math.floor(c.t * 4) % 2 === 0 || c.t > 4
      if (c.t <= 0) {
        c.anim.sprite.visible = true
        c.hp = Math.ceil(c.maxHp * 0.5)
        this.setState(c, 'idle', 0.5)
      }
      break
    case 'dead':
      if (c.retired) {
        // じゅみょう：ねむったまま ゆっくり ちいさくなって、光の粒になる
        // じゅみょう：光の柱の中を ねむったまま ゆっくり うかび、白く かがやいて 光の粒になる（天に のぼる）
        anim = 'sleep'
        const u = 1 - Math.max(0, c.t) / 4.6
        const rise = Math.max(0, u - 0.18) / 0.82
        c.vy = 0
        c.jy = rise * rise * 5.2
        hMul = (1 - rise * 0.55) * (u > 0.92 ? Math.max(0.05, (1 - u) / 0.08) : 1)
        const sm = (c.anim as { material?: THREE.SpriteMaterial }).material
        if (sm) {
          sm.color.setScalar(1 + rise * 1.6)
          sm.rotation = Math.sin(this.time * 2.2) * 0.12 * rise
        }
        c.shadow.visible = rise < 0.3
        if (Math.random() < 0.35) this.burst(c.x + (Math.random() - 0.5) * 0.7, this.ground(c) + c.jy + Math.random() * this.size(c), c.z, 'spark', 1, 0.7, -1.6)
        if (c.t <= 0) this.burst(c.x, this.ground(c) + c.jy + 0.3, c.z, 'spark', 14, 2.2, -0.5)
      } else {
        anim = 'hurt'
        c.anim.sprite.visible = Math.floor(c.t * 16) % 2 === 0
        if (Math.random() < 0.5) this.burst(c.x, this.ground(c) + Math.random() * this.size(c), c.z, 'cube', 1, 1.5, 1)
      }
      if (c.t <= 0) {
        this.remove(c)
        this.creatures.splice(this.creatures.indexOf(c), 1)
        return
      }
      break
  }
  if (c.hurt > 0) anim = 'hurt'
  else if (anim === 'idle') anim = this.faceOf(c)

  // 色ちがいは ときどきキラッと光る
  if (c.rare && c.anim.sprite.visible && (c.glint -= dt) <= 0) {
    c.glint = 1.2 + Math.random() * 1.6
    if (Math.hypot(c.x - this.look.x, c.z - this.look.z) < 12)
      this.burst(c.x + (Math.random() - 0.5) * this.size(c) * 0.9, this.ground(c) + c.jy + Math.random() * this.size(c), c.z, 'spark', 1, 0.6, -0.8)
  }

  c.vy -= 16 * dt
  c.jy = Math.max(0, c.jy + c.vy * dt)
  if (c.jy === 0 && c.vy < 0) c.vy = 0
  c.x += c.kx * dt
  c.z += c.kz * dt
  const k = Math.exp(-dt * 8)
  c.kx *= k
  c.kz *= k
  this.collide(c)

  const lungeOff = c.lunge > 0 ? c.anim.facing * Math.sin((c.lunge / 0.22) * Math.PI) * 0.35 : 0
  const gy = this.ground(c)
  c.anim.play(anim)
  c.anim.update(dt)
  // ぷにぷに：歩くと弾み、息をして、ジャンプで伸び、着地でつぶれる
  if (c.pj > 0 && c.jy === 0) c.squash = 0.2
  c.pj = c.jy
  c.squash = Math.max(0, c.squash - dt * 1.6)
  const walking = c.state === 'campaign' || c.state === 'heal' || c.state === 'deliver' || c.state === 'plant' || c.state === 'wander' || c.state === 'hunt' || c.state === 'seek' || c.state === 'gather' || c.state === 'build' || c.state === 'raid' || c.state === 'march' || c.state === 'come' || c.state === 'assist' || c.state === 'rest'
  const wp = this.time * (7 + sp.speed * 2.2) + c.phase
  let sx = 1
  let sy = 1
  let bob = 0
  if (c.jy > 0.01) {
    const up = c.vy > 0 ? 1 : 0.4
    sy = 1 + 0.12 * up
    sx = 1 - 0.08 * up
  } else if (walking) {
    bob = Math.abs(Math.sin(wp)) * 0.05 * this.size(c)
    sy = 1 + Math.cos(wp * 2) * 0.04
    sx = 1 - Math.cos(wp * 2) * 0.03
  } else {
    const br = Math.sin(this.time * (c.state === 'sleep' ? 1.1 : 2.2) + c.phase)
    sy = 1 + br * (c.state === 'sleep' ? 0.035 : 0.02)
    sx = 1 - br * 0.015
  }
  if (c.squash > 0) {
    sy *= 1 - c.squash * 0.9
    sx *= 1 + c.squash * 0.7
  }
  if (c.lunge > 0) {
    const l = Math.sin((c.lunge / 0.22) * Math.PI)
    sx *= 1 + 0.18 * l
    sy *= 1 - 0.08 * l
  }
  if (this.reducedMotion) {
    sx = 1 + (sx - 1) * 0.3
    sy = 1 + (sy - 1) * 0.3
  }
  if (c.retired) {
    sx = 1
    sy = 1
  }
  c.anim.setHeight(this.size(c) * hMul, sx, sy)
  c.anim.sprite.position.set(c.x + lungeOff, gy + c.jy + bob, c.z)
  c.shadow.position.set(c.x + lungeOff, this.stage.heightAt(c.x, c.z) + 0.03, c.z)
  c.shadow.scale.setScalar(this.size(c) * hMul * 0.9 * (1 - Math.min(0.5, c.jy * 0.4)))
  if (c.carryMesh) {
    if (c.state === 'work') {
      // 資材をかなづち代わりに ふりおろす
      const reach = c.anim.facing * (0.3 + Math.max(0, Math.sin(this.time * 22)) * 0.15)
      c.carryMesh.position.set(c.x + reach * this.faceR.x, gy + c.jy + this.size(c) * (0.55 + Math.sin(this.time * 22) * 0.2), c.z + reach * this.faceR.z)
      c.carryMesh.rotation.z = Math.sin(this.time * 22) * 0.8
    } else {
      c.carryMesh.position.set(c.x, gy + c.jy + this.size(c) * 0.92, c.z)
      c.carryMesh.rotation.z = 0
    }
    c.carryMesh.rotation.y += dt * 2
  }
}

/** 止まっている時の表情：おなかがすいた・ねむい・うれしい・おこっている・こまっている */
export function faceOf(this: World, c: Creature): 'idle' | Face {
  const s = c.state
  if (s === 'fight' || s === 'assist' || s === 'raid' || s === 'march' || s === 'hunt') return 'angry'
  if (c.sp.tier === 0) return c.sp.temper === 'wild' ? 'angry' : 'idle'
  if (c.hp < c.maxHp * 0.3 || c.detour || c.stuck > 0) return 'worry'
  if (c.hunger < 28) return 'hungry'
  if (c.energy < 25) return 'sleepy'
  const wave = Math.sin(this.time * 0.4 + c.phase)
  if ((this.weather === 'rain' || this.weather === 'ember') && !c.inside && c.team !== 'wild' && wave > 0.2) return 'worry'
  if (this.ally(c) && c.hunger > 60 && c.energy > 50 && wave > 0.35) return 'glad'
  return 'idle'
}

export function burst(this: World, x: number, y: number, z: number, kind: keyof ReturnType<typeof FX_SHEETS>, n: number, power: number, grav = 6) {
  for (let i = 0; i < n; i++) {
    if (this.fx.length > 140) return
    const a = new SpriteAnim(this.fxSheets[kind], kind === 'zzz' ? 0.22 : kind === 'cube' ? 0.12 : 0.2)
    a.sprite.center.set(0.5, 0.5)
    a.sprite.position.set(x, y, z)
    this.scene.add(a.sprite)
    const ang = Math.random() * Math.PI * 2
    const sp = power * (0.3 + Math.random() * 0.7)
    const life = kind === 'zzz' ? 1.4 : 0.6 + Math.random() * 0.4
    this.fx.push({ sprite: a.sprite, vx: Math.cos(ang) * sp * 0.5, vz: Math.sin(ang) * sp * 0.5, vy: kind === 'zzz' ? 0.6 : sp, life, max: life, grav })
  }
}

export function updateFx(this: World, dt: number) {
  for (const f of [...this.fx]) {
    f.life -= dt
    f.vy -= f.grav * dt
    f.sprite.position.x += f.vx * dt
    f.sprite.position.y += f.vy * dt
    f.sprite.position.z += f.vz * dt
    if (f.life <= 0) {
      this.scene.remove(f.sprite)
      ;(f.sprite.material as THREE.SpriteMaterial).map?.dispose()
      f.sprite.material.dispose()
      this.fx.splice(this.fx.indexOf(f), 1)
    }
  }
  for (const p of [...this.popups]) {
    p.t += dt
    p.pos.y += dt * (p.big ? 0.25 : 0.8)
    if (p.t > (p.big ? 1.1 : 0.9)) this.popups.splice(this.popups.indexOf(p), 1)
  }
}

export function updateCamera(this: World, dt: number) {
  // 霧は「カメラからの距離」でかかるので、みおろしで引いた分だけ 霧の始まりと終わりも遠くへ（引くと白くかすまないように）
  const fog = this.scene.fog as THREE.Fog | null
  if (fog) {
    const [n, f] = this.stage.fogRange ?? [14, 34]
    const extra = this.view === 'top' ? Math.max(0, CAM_OFF.length() * (this.camZoom - 1)) : 0
    fog.near = n + extra
    fog.far = f + extra
  }
  const p = this.pet
  // ペットの向き：動いた方向から求める（止まっている時は前の向きのまま）
  const mx = p.x - this.petLast.x
  const mz = p.z - this.petLast.y
  this.petLast.set(p.x, p.z)
  if (Math.hypot(mx, mz) > dt * 0.4 && Math.hypot(mx, mz) < 1) this.petYaw = Math.atan2(mx, mz)
  if (p.state === 'fight' && p.foe) this.petYaw = Math.atan2(p.foe.x - p.x, p.foe.z - p.z)
  let d = this.petYaw - this.camYaw
  d = Math.atan2(Math.sin(d), Math.cos(d))
  this.camYaw += d * Math.min(1, dt * (this.view === 'eye' ? 4 : 2))
  const fx = Math.sin(this.camYaw)
  const fz = Math.cos(this.camYaw)
  const gy = this.ground(p)

  this.shake = Math.max(0, this.shake - dt)
  const jolt = () => {
    if (this.shake <= 0) return
    const k = this.shake * (this.reducedMotion ? 0.07 : 0.5)
    this.camera.position.x += (Math.random() - 0.5) * k
    this.camera.position.y += (Math.random() - 0.5) * k
  }
  if (this.view === 'top' && this.diorama && !this.follow) {
    // 自由に動かした場所 / おまかせ
    if (this.auto) {
      this.autoT -= dt
      if (this.autoT <= 0) {
        const s = this.pickAutoSpot()
        this.autoTo.set(s.x, 0, s.z)
        this.autoT = 12 + Math.random() * 6
      }
      // ゆっくり 動きだして ゆっくり 止まる（遠い 所へは すこし 速く。速さに 上限）
      const dx = this.autoTo.x - this.freeLook.x
      const dz = this.autoTo.z - this.freeLook.z
      const dist = Math.hypot(dx, dz)
      if (dist > 0.01) {
        const want = Math.min(4 + dist * 0.25, dist * 0.9)
        this.autoV += (want - this.autoV) * Math.min(1, dt * 1.5)
        const step = Math.min(dist, this.autoV * dt)
        this.freeLook.x += (dx / dist) * step
        this.freeLook.z += (dz / dist) * step
      } else this.autoV = 0
    }
    const target = this.dioLook.set(this.freeLook.x, this.stage.heightAt(this.freeLook.x, this.freeLook.z) + 0.4, this.freeLook.z)
    this.look.lerp(target, 1 - Math.exp(-dt * 6))
    this.camera.position.copy(this.look).addScaledVector(CAM_OFF, this.camZoom)
    this.camera.lookAt(this.look)
    // 引いても 見ている 所は うごかさない（昔は 島の まんなかへ 寄せていたが、大きな世界では 遠くへ すべって 見えた）
    this.diorama.tick(dt)
    this.liftCam(this.look, dt)
    this.diorama.aim(this.dioCenter.copy(this.look), this.camZoom)
    jolt()
    return
  }
  if (this.view === 'top') {
    const focusX = this.heroFollow ? this.hero.x : p.x
    const focusZ = this.heroFollow ? this.hero.z : p.z
    const target = new THREE.Vector3(focusX, 0, focusZ)
    // 家（城）の 中で 寝ている 間は 見えないので、入口あたりで 止める。たたかいの 時は あいてとの まんなか
    if (!this.heroFollow && p.state === 'fight' && p.foe && Math.hypot(p.foe.x - p.x, p.foe.z - p.z) < 6) target.set((p.x + p.foe.x) / 2, 0, (p.z + p.foe.z) / 2)
    // 2 本指でずらした分を足す（ペットを追いかけつつ、見たい所を見られる）
    target.x += this.camPan.x
    target.z += this.camPan.y
    const lim = HALF - 1.5
    target.x = THREE.MathUtils.clamp(target.x, -lim, lim)
    target.z = THREE.MathUtils.clamp(target.z, -lim, lim + 1)
    // 起伏に合わせて見る高さも変える
    target.y = this.stage.heightAt(target.x, target.z) + (this.heroFollow ? 0.65 : 0.4)
    this.look.lerp(target, 1 - Math.exp(-(this.heroFollow ? this.realDt * 7 : dt * 3)))
    this.camera.position.copy(this.look).addScaledVector(CAM_OFF, this.camZoom)
    this.camera.lookAt(this.look)
    if (this.diorama) {
      // 引くほど、島のまんなかへ寄せる（いちばん引くと島ぜんたいが画面の中央に）
      // 1 まいの 小さな 箱庭だけ、引くほど 島の まんなかへ 寄せる（島ぜんたいが 画面に 入る）
      const k = this.worldMode ? 0 : THREE.MathUtils.clamp((this.camZoom - 1) / 0.7, 0, 1)
      this.diorama.tick(dt)
      this.liftCam(this.look, dt)
      this.diorama.aim(this.dioLook.copy(this.look).lerp(this.dioCenter.set(0, 0.4, 0), k), this.camZoom)
    }
    jolt()
    return
  }
  if (this.view === 'walk') {
    this.walkCamera(this.realDt)
    jolt()
    return
  }
  // 主人公視点：ペットの後ろ / 目線（2 本指の横ドラッグで向きを回す、縦で見上げ・見下ろし）
  const yaw = this.camYaw + this.camPan.x
  const ex = Math.sin(yaw)
  const ez = Math.cos(yaw)
  const back = this.view === 'behind' ? 3.3 * this.camZoom : -0.15
  const up = this.view === 'behind' ? 2.0 * this.camZoom + this.camPan.y : this.size(p) * 0.7
  const want = new THREE.Vector3(p.x - ex * back, gy + up, p.z - ez * back)
  // 箱庭の外（デジタル空間）へカメラが出ないように
  want.x = THREE.MathUtils.clamp(want.x, -HALF - 0.5, HALF + 0.5)
  want.z = THREE.MathUtils.clamp(want.z, -HALF - 0.5, HALF + 0.5)
  // 地面にめりこまないように
  want.y = Math.max(want.y, this.stage.heightAt(want.x, want.z) + 0.35)
  // うしろ視点はペットが画面の中ほどに来るよう、少し手前の低い所を見る
  const ahead = this.view === 'behind' ? 1.4 : 3
  const lookY = this.view === 'behind' ? 0.25 : up - 0.15 - this.camPan.y
  const lookAt = new THREE.Vector3(p.x + ex * ahead, gy + lookY, p.z + ez * ahead)
  this.camera.position.lerp(want, 1 - Math.exp(-dt * 6))
  this.look.lerp(lookAt, 1 - Math.exp(-dt * 6))
  // めせんはピンチで望遠
  const fov = this.view === 'eye' ? THREE.MathUtils.clamp(42 * this.camZoom, 18, 70) : 42
  if (Math.abs(this.camera.fov - fov) > 0.01) {
    this.camera.fov = fov
    this.camera.updateProjectionMatrix()
  }
  this.camera.lookAt(this.look)
  jolt()
  void fx
  void fz
}

/** スティックの 右・奥が さす 地面の 向き（いまの カメラから） */
export function moveAxes(this: World) {
  if (this.view === 'top') return this.diorama.screenAxes()
  const yaw = this.view === 'walk' ? this.walk.yaw : this.camYaw + this.camPan.x
  const f = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
  return { r: new THREE.Vector3(-f.z, 0, f.x), f }
}

/**
 * さんぽカメラ（2026-12-23）：主人公の うしろから 見あげる 遠近の カメラ。
 * 進む 先を すこし 先に 見る・横へ 歩くと ゆっくり うしろへ まわりこむ（自分で まわした あと 2.5 秒は しない）。
 * 手前の 山は 見おろす 角度を 上げて よけ、建物と 木は psx.ts の 切りぬき（cutU）で 主人公の 所だけ すかす
 */
export function walkCamera(this: World, dt: number) {
  const w = this.walk
  const h = this.hero
  const k = (s: number) => (w.snap ? 1 : 1 - Math.exp(-dt * s))
  const jump = Math.hypot(h.x - w.last.x, h.z - w.last.y)
  if (jump > 4) w.snap = true
  const moving = !w.snap && jump > dt * 0.3
  const turn = Math.abs(h.inputX) > 0.25 ? h.inputX : 0
  w.hold = Math.max(0, w.hold - dt)
  if (moving && turn && !w.hold) w.yawTo -= turn * dt * 0.75
  w.yaw += (w.yawTo - w.yaw) * k(9)
  w.near += (w.dist - w.near) * k(8)
  const ax = moving ? ((h.x - w.last.x) / jump) * 1.2 : 0
  const az = moving ? ((h.z - w.last.y) / jump) * 1.2 : 0
  w.ahead.x += (ax - w.ahead.x) * k(2.2)
  w.ahead.y += (az - w.ahead.y) * k(2.2)
  w.last.set(h.x, h.z)

  const gy = h.group.position.y
  const target = this.dioLook.set(h.x + w.ahead.x, gy + 0.55 + w.near * 0.07, h.z + w.ahead.y)
  this.look.x += (target.x - this.look.x) * k(10)
  this.look.z += (target.z - this.look.z) * k(10)
  this.look.y += (target.y - this.look.y) * k(5)

  // 手前の 山：主人公が 見えて、カメラが 地面より 上に なる いちばん 低い 角度
  const sx = Math.sin(w.yaw)
  const sz = Math.cos(w.yaw)
  // まよいの みやの 中は 上から のぞく（道が 見える）。自分で かたむけた 時は そのまま
  const base = !w.moved && this.mazes.some((m) => inMaze(m, h.x, h.z)) ? Math.max(w.pitch, 50) : w.pitch
  let need = base
  const lim = this.nav.half - 0.5
  const ground = (x: number, z: number) => this.nav.h[this.nav.cellOf(x, z).k]
  for (let d = 1; d <= w.near; d += 0.5) {
    const x = this.look.x - sx * d
    const z = this.look.z - sz * d
    if (Math.abs(x) > lim || Math.abs(z) > lim) break
    need = Math.max(need, THREE.MathUtils.radToDeg(Math.atan2(ground(x, z) + 0.4 + d * 0.1 - this.look.y, d)))
  }
  w.lift += (Math.max(0, Math.min(62, need) - w.pitch) - w.lift) * k(3.5)
  const e = THREE.MathUtils.degToRad(w.pitch + w.lift)
  const c = Math.cos(e) * w.near
  const cx = this.look.x - sx * c
  const cz = this.look.z - sz * c
  // 角度が おいつく 前でも、カメラは 地面に もぐらせない
  const floor = Math.abs(cx) > lim || Math.abs(cz) > lim ? -9 : ground(cx, cz) + 0.6
  this.camera.position.set(cx, Math.max(floor, this.look.y + Math.sin(e) * w.near), cz)
  this.camera.lookAt(this.look)
  w.snap = false
}

/** ピンチ：f < 1 で寄る、f > 1 で引く */
export function zoomBy(this: World, f: number) {
  if (this.view === 'walk') {
    this.walk.dist = THREE.MathUtils.clamp(this.walk.dist * f, 2.4, 24)
    this.walk.moved = true
    return
  }
  // 島が広いほど 大きく引ける（島ぜんたいが見えるまで）
  this.camZoom = THREE.MathUtils.clamp(this.camZoom * f, 0.22, 2.3 * Math.max(1, SIZE / 20))
}

/** 視点を 自由に まわす：yaw（ラジアン）と かたむき（度）。みおろしと さんぽで 使う */
export function orbitBy(this: World, yaw: number, tilt: number) {
  if (this.view === 'walk') {
    this.walk.yawTo += yaw
    this.walk.pitch = THREE.MathUtils.clamp(this.walk.pitch + tilt, 4, 76)
    this.walk.hold = 4
    this.walk.moved = true
  } else if (this.view === 'top') {
    this.diorama.turn(yaw / (Math.PI / 2))
    if (tilt) this.diorama.setTilt(this.diorama.tilt + tilt)
  } else this.panBy(-yaw / 3, tilt / 60)
}

/** いつもの 向き・角度・近さに もどす */
export function resetCam(this: World) {
  if (this.view === 'walk') {
    // 主人公の 背中がわへ
    Object.assign(this.walk, { pitch: 18, dist: 6.5, hold: 0, moved: false })
    const to = this.hero.heading()
    if (to !== null) this.walk.yawTo = this.walk.yaw + Math.atan2(Math.sin(to - this.walk.yaw), Math.cos(to - this.walk.yaw))
    return
  }
  this.camZoom = 1
  this.camPan.set(0, 0)
  this.diorama.home()
}

/** 1 本指ドラッグ（画面の高さに対する割合） */
export function panBy(this: World, dx: number, dy: number) {
  if (this.view === 'walk') {
    this.orbitBy(-dx * 4.5, dy * 75)
    return
  }
  if (this.view === 'top' && this.diorama) {
    // 新しい見た目：指でつかんだ地面が指についてくるように、見る所を自由に動かす（ついていく・おまかせは止まる）
    if (this.follow || this.auto) this.freeLook.copy(this.look)
    this.follow = false
    this.auto = false
    const { r, f } = this.diorama.screenAxes()
    const W = 2 * this.diorama.half * this.camZoom
    this.freeLook.addScaledVector(r, -dx * W).addScaledVector(f, dy * W * Math.min(2, 1 / Math.sin(THREE.MathUtils.degToRad(this.diorama.elev))))
    const lim = HALF + 1
    this.freeLook.x = THREE.MathUtils.clamp(this.freeLook.x, -lim, lim)
    this.freeLook.z = THREE.MathUtils.clamp(this.freeLook.z, -lim, lim)
    return
  }
  if (this.view === 'top') {
    // 指を動かした方向に景色がついてくる
    const k = 9 * this.camZoom
    this.camPan.x = THREE.MathUtils.clamp(this.camPan.x - dx * k, -HALF, HALF)
    this.camPan.y = THREE.MathUtils.clamp(this.camPan.y - dy * k, -HALF, HALF)
  } else {
    this.camPan.x = THREE.MathUtils.clamp(this.camPan.x - dx * 3, -Math.PI, Math.PI)
    this.camPan.y = THREE.MathUtils.clamp(this.camPan.y + dy * 3, -1.2, 1.6)
  }
}

export function setView(this: World, v: World['view']) {
  // さんぽは いまの みおろしと 同じ 向きから はじめる（スティックの 向きが かわらない）
  if (v === 'walk') {
    const { f } = this.diorama.screenAxes()
    Object.assign(this.walk, { yaw: Math.atan2(f.x, f.z), yawTo: Math.atan2(f.x, f.z), pitch: 18, dist: 6.5, near: 6.5, lift: 0, hold: 0, snap: true, moved: false })
    this.auto = false
    this.follow = true
    this.heroFollow = true
  }
  this.view = v
  this.camZoom = 1
  this.camPan.set(0, 0)
  this.camera.fov = 42
  // カメラのすぐ前にある木や仲間で画面がふさがらないよう、近くは描かない
  this.camera.near = v === 'behind' ? 1.2 : v === 'eye' ? 0.35 : v === 'walk' ? 0.4 : 0.1
  this.camera.updateProjectionMatrix()
  this.camYaw = this.petYaw
  // 切り替え直後に遠くから飛んでこないよう、すぐ近くへ置く
  const p = this.pet
  if (v === 'top') this.look.set(p.x, this.stage.heightAt(p.x, p.z) + 0.4, p.z)
  else {
    this.camera.position.set(p.x - Math.sin(this.camYaw) * 2.8, this.ground(p) + 1.5, p.z - Math.cos(this.camYaw) * 2.8)
    this.look.set(p.x, this.ground(p) + 0.6, p.z)
  }
  this.say(v === 'top' ? 'してん：みおろし' : v === 'walk' ? 'してん：さんぽ' : v === 'behind' ? `してん：${this.nm(p)}の うしろ` : `してん：${this.nm(p)}の めせん`)
}

/**
 * 画面のタップ（u, v は 0〜1、v は下が 0）。アイコン・ショップ・ステータスをタッチで操作する。
 * 戻り値 true = HUD で使った
 */
export function tap(this: World, u: number, v: number): boolean {
  this.hudNow = true
  if (this.warp > 0) return true
  if (this.cleanView) return false
  const x = u * RES.w
  const y = (1 - v) * RES.h
  if (this.shopOpen) {
    const hit = shopTap(x, y, this.shopCursor)
    if (hit.type === 'outside') {
      this.shopOpen = false
      this.onSfx('cancel')
    } else if (hit.type === 'tab') {
      if (catOf(this.shopCursor) !== hit.cat) {
        this.shopCursor = catIndexes(hit.cat)[0]
        this.onSfx('select')
      }
    } else if (hit.type === 'row') {
      if (hit.index === this.shopCursor) this.buy(SHOP[hit.index])
      else {
        this.shopCursor = hit.index
        this.onSfx('select')
      }
    } else if (hit.type === 'buy') this.buy(SHOP[this.shopCursor])
    return true
  }
  if (this.showStatus) {
    this.showStatus = false
    this.onSfx('cancel')
    return true
  }
  if (!this.hudLite && (y < 24 || y > RES.h - 24)) {
    const i = (y < 24 ? 0 : 4) + Math.min(3, Math.floor(x / 80))
    this.cursor = i
    this.run(i)
    return true
  }
  // 箱庭の中の物をタップ：情報を出す（もう一度さがして、べつの物ならそちらへ）
  if (this.picked && this.tapInfo(x, y)) return true
  const hit = this.pickAt(x, y)
  if (hit) {
    this.picked = hit
    if (hit.type === 'chest') this.sendToChest(hit.ref)
    this.onSfx('select')
    return true
  }
  return false
}

/** 敵の出てくる場所：ペットと仲間から min マス以上はなれた所（なるべく島のはし）。見つからなければ freePos */
export function farPos(this: World, min: number) {
  const allies = this.creatures.filter((c) => this.ally(c))
  for (let i = 0; i < 120; i++) {
    // はしに寄せる：片方の座標を外側 3 割から選ぶ
    const edge = (Math.random() < 0.5 ? -1 : 1) * (HALF * (0.7 + Math.random() * 0.3))
    const along = (Math.random() * 2 - 1) * HALF
    const [x, z] = Math.random() < 0.5 ? [edge, along] : [along, edge]
    if (allies.some((a) => Math.hypot(a.x - x, a.z - z) < (a === this.pet ? min : min - 2))) continue
    if (this.obstacles().some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.6)) continue
    if (this.mazes.some((m) => inMaze(m, x, z, 1))) continue
    // 山・崖・壁の急な坂は えらばない（家や建物が平らな所に建つように。歩く先も）
    const h = this.stage.heightAt
    if (Math.max(Math.abs(h(x + 0.6, z) - h(x - 0.6, z)), Math.abs(h(x, z + 0.6) - h(x, z - 0.6))) > 0.45) continue
    return { x, z }
  }
  return this.freePos(min)
}

/** 手前の 山で 見えない 時に みおろしの カメラを 持ち上げる（大きな 世界だけ。高さは 道さがしの 升目から 引く） */
export function liftCam(this: World, look: THREE.Vector3, dt: number) {
  if (!this.worldMode || !this.nav) return
  const nav = this.nav
  this.diorama.lift(look, this.camZoom, dt, (x, z) => (Math.abs(x) >= nav.half || Math.abs(z) >= nav.half ? null : nav.h[nav.cellOf(x, z).k]))
}

export function freePos(this: World, minFromPet: number, cx = 0, cz = 0, radius = 99) {
  for (let i = 0; i < 80; i++) {
    const x = THREE.MathUtils.clamp(cx + (Math.random() * 2 - 1) * Math.min(radius, HALF), -HALF, HALF)
    const z = THREE.MathUtils.clamp(cz + (Math.random() * 2 - 1) * Math.min(radius, HALF), -HALF, HALF)
    if (this.pet && Math.hypot(x - this.pet.x, z - this.pet.z) < minFromPet) continue
    if (this.obstacles().some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.6)) continue
    // 山・崖・壁の急な坂は えらばない（家や建物が平らな所に建つように。歩く先も）
    const h = this.stage.heightAt
    if (Math.max(Math.abs(h(x + 0.6, z) - h(x - 0.6, z)), Math.abs(h(x, z + 0.6) - h(x, z - 0.6))) > 0.45) continue
    return { x, z }
  }
  return { x: 0, z: 0 }
}

/**
 * 小さな 小物（花・小石・きのこ など 半径 0.35 より 小さい 物）は、見ている 所から 遠いと かくす（描く 回数を へらす）。
 * 引いて 見るほど 近くまで かくす（遠くからは 1 ドットにも ならない）。名前つきの 部品と 点の 粒は さわらない。
 * 大きな世界だけ（1 まいの ステージは 小さいので いつも 出す）。0.5 秒ごと
 */
const ROUND = new Set(['IcosahedronGeometry', 'SphereGeometry', 'OctahedronGeometry', 'DodecahedronGeometry'])
export function cullSmall(this: World, dt: number) {
  if (!this.stage.cull) return
  if ((this.smallT -= dt) > 0) return
  this.smallT = 0.5
  if (this.smallOf !== this.stage) {
    this.smallOf = this.stage
    this.small = []
    this.stage.group.updateMatrixWorld(true)
    // 地方の 中の 小物 1 つ（木なら 木ぜんたい）の 大きさで きめる。部品ごとに 見ると 木の みきだけ 消えたり するので
    const box = new THREE.Box3()
    const sph = new THREE.Sphere()
    const named = (o: THREE.Object3D) => {
      let n = false
      o.traverse((q) => (n ||= !!q.name || !!q.userData.backdrop))
      return n
    }
    for (const tile of this.stage.group.children) {
      for (const o of tile.children) {
        if (!o.visible || named(o) || (o as THREE.Points).isPoints) continue
        box.setFromObject(o)
        if (box.isEmpty()) continue
        box.getBoundingSphere(sph)
        if (sph.radius < 0.35) {
          this.small.push({ o, x: sph.center.x, z: sph.center.z })
          continue
        }
        // 大きな 小物（木）の 中の 小さな まるい 部品（木の実・花の たま）は 遠いと かくす。みきは のこす
        o.traverse((q) => {
          const m = q as THREE.Mesh
          if (!m.isMesh || q === o || !ROUND.has(m.geometry.type)) return
          if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere()
          const e = q.matrixWorld.elements
          const sc = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]))
          if ((m.geometry.boundingSphere?.radius ?? 1) * sc < 0.3) this.small.push({ o: q, x: sph.center.x, z: sph.center.z })
        })
      }
    }
  }
  const r = this.camZoom > 1.6 ? 0 : 11 + 5 * Math.max(1, this.camZoom)
  const lx = this.look.x
  const lz = this.look.z
  for (const s of this.small) s.o.visible = r > 0 && Math.abs(s.x - lx) < r && Math.abs(s.z - lz) < r
  // 20x20 チャンク距離ベースの動的オブジェクト（アイテム・食べ物・資材・家・施設）カリング
  const dynR = 24 + 18 * Math.max(1, this.camZoom)
  for (const it of this.items) if (it.stage === this.stageIndex && it.mesh) it.mesh.visible = Math.abs(it.x - lx) < dynR && Math.abs(it.z - lz) < dynR
  for (const f of this.foods) f.mesh.visible = Math.abs(f.x - lx) < dynR && Math.abs(f.z - lz) < dynR
  for (const res of this.resources) res.mesh.visible = Math.abs(res.x - lx) < dynR && Math.abs(res.z - lz) < dynR
  for (const h of this.houses) if (h.mesh) h.mesh.visible = Math.abs(h.x - lx) < dynR + 6 && Math.abs(h.z - lz) < dynR + 6
  for (const st of this.structs) if (st.mesh) st.mesh.visible = Math.abs(st.x - lx) < dynR + 6 && Math.abs(st.z - lz) < dynR + 6
}

/**
 * 夜の 光だまり（2026-11-16）：城の 窓・街灯・ごはんや・いちば・みはりとうの まわりだけ あたたかく 照らす。
 * 見ている 所に 近い 光の 元を 1 秒ごとに えらび、点の 光を 置く（高 6 こ / 低 2 こ。数は かえない = 材質を 作りなおさない）。
 * 夜・雨・ひのこの 時だけ ともる（ランタンと たき火は 置き物が 自分の 光を もつ）
 */
export function updateLightPools(this: World, dt: number) {
  const N = 6
  if (!this.pools.length) {
    for (let i = 0; i < N; i++) {
      const l = new THREE.PointLight('#ffa040', 0, 7.5, 1.3)
      l.castShadow = false
      this.scene.add(l)
      this.pools.push(l)
    }
  }
  const want = Math.max(this.night, this.weather === 'rain' ? 0.45 : 0, this.weather === 'ember' ? 0.35 : 0)
  if ((this.poolT -= dt) <= 0) {
    this.poolT = 1
    lightGlows(want)
    const src: { x: number; y: number; z: number; k: number }[] = []
    const st = this.stage.start
    if (st && this.keepMesh) {
      // 城：まわりの 4 か所（窓の あかりが もれる）+ 入口
      const r = keepRadius(this.townEra(), this.castleRooms())
      const gy = this.stage.heightAt(st.x, st.z)
      for (let i = 0; i < 4; i++) {
        const a = i * (Math.PI / 2) + Math.PI / 4
        src.push({ x: st.x + Math.cos(a) * r * 0.75, y: gy + 1.6, z: st.z + Math.sin(a) * r * 0.75, k: 1 })
      }
    }
    for (const g of [this.decor, this.roadProps]) for (const p of (g?.userData.lamps as { x: number; y: number; z: number }[] | undefined) ?? []) src.push({ ...p, k: 0.8 })
    // ほかの 地方の 城：正面の 左右から てらす
    for (const o of this.outposts) if (o.rooms > 0) for (const q of [-0.6, 0.6]) src.push({ x: o.x + Math.sin(o.rot + q) * 4, y: this.stage.heightAt(o.x, o.z) + 2.2, z: o.z + Math.cos(o.rot + q) * 4, k: 1.7 })
    for (const l of this.life.lamps) if (l.recs.length) src.push({ x: l.x, y: this.stage.heightAt(l.x, l.z) + 1.5, z: l.z, k: 0.7 + Math.min(0.5, l.recs.length * 0.08) })
    for (const b of this.structs) {
      if (b.stage !== this.stageIndex || !this.structDone(b)) continue
      if (b.kind === 'diner' || b.kind === 'market' || b.kind === 'tower' || b.kind === 'fort') src.push({ x: b.x, y: this.stage.heightAt(b.x, b.z) + 1.4, z: b.z + 0.6, k: b.kind === 'diner' ? 1 : 0.8 })
    }
    const lx = this.look.x
    const lz = this.look.z
    src.sort((a, b) => Math.hypot(a.x - lx, a.z - lz) - Math.hypot(b.x - lx, b.z - lz))
    const n = this.high ? N : 2
    this.pools.forEach((l, i) => {
      const s = i < n ? src[i] : undefined
      l.userData.on = s ? s.k : 0
      if (s) l.position.set(s.x, s.y, s.z)
    })
  }
  // 街灯の 足もとの あかり（点の 光が とどかない 遠くの 街灯も 明るく 見える）
  for (const g of [this.decor, this.roadProps]) {
    const halo = g?.userData.halo as THREE.Mesh | undefined
    if (!halo) continue
    halo.visible = want > 0.05
    ;(halo.material as THREE.MeshBasicMaterial).opacity = want * 0.75
    ;(halo.userData.lamp as THREE.MeshBasicMaterial).color.setRGB(0.9 + want * 2.2, 0.68 + want * 1.3, 0.3 + want * 0.5)
  }
  // ゆらめき（たき火ほどでは ない）
  this.pools.forEach((l, i) => {
    const target = (l.userData.on ?? 0) * want * 5 * (0.92 + 0.08 * Math.sin(this.time * 7 + i * 1.7))
    l.intensity += (target - l.intensity) * Math.min(1, dt * 3)
  })
}

/** 住民どうしの ふきだし会話：数秒ごとに カメラ付近の 近い なかま 2 匹で 短い 掛け合いを 始める */
export function updateChats(this: World, dt: number) {
  this.chatT -= dt
  if (this.chatT > 0) return
  this.chatT = 4.5 + Math.random() * 4.5
  const now = this.time
  // すでに ふきだしが 出ている 間は 増やさない（最大 1 ペア = 2 個まで）
  for (let i = 0; i < this.creatures.length; i++) {
    const c = this.creatures[i]
    if (c.chat && c.chat.until > now) return
  }
  const lx = this.look.x
  const lz = this.look.z
  const cand: Creature[] = []
  for (let i = 0; i < this.creatures.length; i++) {
    const c = this.creatures[i]
    if (!this.ally(c) || c.state === 'dead' || c.state === 'fight' || c.state === 'sleep' || c.inside) continue
    if (Math.hypot(c.x - lx, c.z - lz) < 14) cand.push(c)
  }
  if (cand.length < 2) return
  // 近い 2 匹を さがす（推しが いれば 少し 優先）
  let bestA: Creature | null = null
  let bestB: Creature | null = null
  let bestD = 3.2
  for (let i = 0; i < cand.length; i++) {
    for (let j = i + 1; j < cand.length; j++) {
      const a = cand[i]
      const b = cand[j]
      const d = Math.hypot(a.x - b.x, a.z - b.z)
      const score = d - (a.fav || b.fav ? 0.6 : 0)
      if (d < 3.2 && score < bestD) {
        bestD = score
        bestA = a
        bestB = b
      }
    }
  }
  if (!bestA || !bestB) return
  const [lineA, lineB] = pickChatPair({
    weather: this.weather,
    night: this.night > 0.5,
    festival: !!this.festival,
    era: this.townEra(),
    roleA: bestA.role,
    roleB: bestB.role,
    fav: !!(bestA.fav || bestB.fav),
  })
  bestA.chat = { text: lineA, start: now, until: now + 3.4 }
  bestB.chat = { text: lineB, start: now + 1.1, until: now + 4.5 }
  if ((bestA.fav || bestB.fav) && Math.random() < 0.4) {
    this.say(`♥ ${this.nm(bestA)}「${lineA}」`)
  }
}
