/** World.ts から分けた「events」のメソッド。this は World（World.ts のクラスのつなぎの行から呼ばれる） */
/** 中身：できごと：敵軍・天気・バッジ・季節・資材の 出現 */
import * as THREE from 'three'
import { BUILD_SCALE } from '../eras'
import { keepRadius } from './village'
import { SpriteAnim, iconSheet } from '../sprites'
import { armyBoss, armyMember, familyOf, type SpeciesId } from '../monsters'
import { Tex } from '../textures'
import { fxU } from '../fx'
import { fxLod } from '../fxprops'
import { HALF, SIZE } from '../stages'
import { STRUCTS } from '../structures'
import { SHOP } from '../shop'
import { ACHIEVEMENTS, SEASONS, SEASON_INFO, STAT_KEY, dateKey, seasonNow, type Badge, type Gauges, type Season } from '../../missions'
import type { World } from '../World'
import { Creature, ResKind, Army, Weather, syncSeasonShop, SEASON_WEATHER, MAX_RES, WEATHER_MSG, WEATHER_W, WX, WX_TINT, EMBER_SUN, TMP, BOW_LEN, BOSSES } from '../World'

export function makeAmbient(this: World) {
  for (const a of this.ambient) {
    this.scene.remove(a.s.sprite)
    a.s.dispose()
  }
  this.ambient = []
  const bfSheets = ['#ffd23f', '#ff8fb1', '#9fd8ff', '#ffffff', '#b48cff'].map((col) => iconSheet(['.....', 'oo.oo', 'ooxoo', 'oo.oo', '.....'], { o: col, x: '#3d2a1e' }))
  const ff = iconSheet(['.....', '..o..', '.ooo.', '..o..', '.....'], { o: '#d8ff7a' })
  const ice = iconSheet(['.....', '..o..', '.ooo.', '..o..', '.....'], { o: this.stageIndex === 5 ? '#ffb347' : '#aef0ff' })
  for (let i = 0; i < 12; i++) {
    const kind: 'bf' | 'ff' | 'ice' = this.stageIndex === 4 || this.stageIndex === 5 ? 'ice' : i < 7 ? 'bf' : 'ff'
    const sheet = kind === 'bf' ? bfSheets[i % bfSheets.length] : kind === 'ff' ? ff : ice
    const s = new SpriteAnim(sheet, kind === 'bf' ? 0.32 : kind === 'ff' ? 0.3 : 0.22)
    s.sprite.center.set(0.5, 0.5)
    s.sprite.visible = false
    this.scene.add(s.sprite)
    this.ambient.push({ s, kind, cx: (Math.random() * 2 - 1) * HALF * 0.8, cz: (Math.random() * 2 - 1) * HALF * 0.8, r: 0.8 + Math.random() * 1.6, ph: Math.random() * 10, sp: 0.5 + Math.random() * 0.6, y: 0.7 + Math.random() * 0.8, bx: s.sprite.scale.x, by: s.sprite.scale.y })
  }
  // 春は花びら、秋は落ち葉がひらひら舞い落ちる
  if (this.season === 'spring' || this.season === 'autumn') {
    const petal = this.season === 'spring'
    const cols = petal ? ['#ffb3d1', '#ffd6e6', '#ffffff'] : ['#ff9a3c', '#d9531e', '#e8c030']
    const sheets = cols.map((col) => iconSheet(petal ? ['.....', '.oo..', 'ooooo', '..oo.', '.....'] : ['..o..', '.ooo.', 'ooooo', '.ooo.', '..o..'], { o: col }))
    for (let i = 0; i < 26; i++) {
      const kind = petal ? 'petal' : 'leaf'
      const s = new SpriteAnim(sheets[i % sheets.length], petal ? 0.36 : 0.44)
      s.sprite.center.set(0.5, 0.5)
      s.sprite.visible = false
      this.scene.add(s.sprite)
      this.ambient.push({ s, kind, cx: (Math.random() * 2 - 1) * HALF, cz: (Math.random() * 2 - 1) * HALF, r: 0.4 + Math.random() * 0.9, ph: Math.random() * 10, sp: 0.5 + Math.random() * 0.5, y: 0, bx: s.sprite.scale.x, by: s.sprite.scale.y })
    }
  }
}

/** 季節を変える（見た目・ショップ・天気の重みが切り替わる）。ふだんは日付から自動で呼ばれる */
export function setSeason(this: World, season: Season) {
  if (season === this.season && this.seasonDeco !== null) return
  this.season = season
  syncSeasonShop(season)
  this.shopCursor = Math.min(this.shopCursor, SHOP.length - 1)
  this.makeAmbient()
  this.buildSeasonDeco()
}

/** 夏まつりのちょうちん（夜に明るくなる）。ほかの季節は何も置かない */
export function buildSeasonDeco(this: World) {
  if (this.seasonDeco) {
    this.scene.remove(this.seasonDeco)
    this.seasonDeco.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      ;(m.material as THREE.Material | undefined)?.dispose?.()
    })
  }
  const g = new THREE.Group()
  this.seasonDeco = g
  this.scene.add(g)
  if (this.season !== 'summer') return
  const wood = this.lam('#6d4c41')
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.3
    let x = THREE.MathUtils.clamp(Math.cos(a) * HALF * 1.2, -HALF * 0.9, HALF * 0.9)
    let z = THREE.MathUtils.clamp(Math.sin(a) * HALF * 1.2, -HALF * 0.9, HALF * 0.9)
    // 木や岩・水とかさなる所は、すこし内側にずらす
    for (let tries = 0; tries < 6; tries++) {
      const hit = this.stage.obstacles.find((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.5)
      if (!hit) break
      x *= 0.92
      z *= 0.92
    }
    const lamp = new THREE.Group()
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.5, 5), wood)
    pole.position.y = 0.75
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: '#c0502f' }))
    body.scale.set(1, 1.25, 1)
    body.position.y = 1.5
    body.name = 'lamp'
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }))
    halo.position.y = 1.5
    halo.name = 'halo'
    lamp.add(pole, body, halo)
    lamp.position.set(x, this.stage.heightAt(x, z), z)
    g.add(lamp)
  }
}

export function updateSeasonDeco(this: World) {
  if (this.season !== 'summer' || !this.seasonDeco) return
  const dim = new THREE.Color('#9a4a30')
  const lit = new THREE.Color('#ffb347')
  for (const lamp of this.seasonDeco.children) {
    lamp.traverse((o) => {
      const m = o as THREE.Mesh
      if (o.name === 'lamp') (m.material as THREE.MeshBasicMaterial).color.copy(dim).lerp(lit, this.night)
      else if (o.name === 'halo') (m.material as THREE.MeshBasicMaterial).opacity = this.night * (0.2 + 0.05 * Math.sin(this.time * 3 + lamp.position.x))
    })
  }
}

export function updateAmbient(this: World, dt: number) {
  const calm = this.weather === 'sun' || this.weather === 'cloud'
  const beds = this.items.filter((it) => it.stage === this.stageIndex && it.kind === 'flowerbed' && it.mesh)
  for (const a of this.ambient) {
    const show =
      a.kind === 'bf' ? this.night < 0.4 && calm && this.season !== 'winter'
      : a.kind === 'ff' ? this.night > 0.5 && this.weather !== 'rain'
      : a.kind === 'petal' || a.kind === 'leaf' ? this.weather !== 'ember' && this.weather !== 'rain'
      : this.weather !== 'ember'
    a.s.sprite.visible = show
    if (!show) continue
    if (a.kind === 'petal' || a.kind === 'leaf') {
      // ゆっくり落ちながら左右にゆれる（地面につくと上にもどる）
      const t = this.time * a.sp + a.ph
      const fall = (this.time * 0.18 * a.sp + a.ph * 0.37) % 1
      const x = THREE.MathUtils.clamp(a.cx + Math.sin(t * 1.4) * a.r, -HALF, HALF)
      const z = THREE.MathUtils.clamp(a.cz + Math.cos(t * 1.1) * a.r, -HALF, HALF)
      a.s.sprite.position.set(x, this.stage.heightAt(x, z) + 0.1 + (1 - fall) * 3.4, z)
      a.s.material.rotation = Math.sin(t * 2.2) * 0.9
      a.s.sprite.scale.x = a.bx * (0.5 + 0.5 * Math.abs(Math.cos(t * 3.1)))
      continue
    }
    a.cx += Math.sin(this.time * 0.13 + a.ph) * dt * 0.4
    a.cz += Math.cos(this.time * 0.11 + a.ph) * dt * 0.4
    // はなだんの ちかくへ ちょうちょが あつまる
    if (a.kind === 'bf' && beds.length) {
      const bed = beds[Math.floor(a.ph) % beds.length]
      a.cx += (bed.x - a.cx) * dt * 0.35
      a.cz += (bed.z - a.cz) * dt * 0.35
      a.r = Math.min(a.r, 0.9)
    }
    a.cx = THREE.MathUtils.clamp(a.cx, -HALF, HALF)
    a.cz = THREE.MathUtils.clamp(a.cz, -HALF, HALF)
    const t = this.time * a.sp + a.ph
    const x = a.cx + Math.cos(t) * a.r
    const z = a.cz + Math.sin(t * 1.3) * a.r
    a.s.sprite.position.set(x, this.stage.heightAt(x, z) + a.y + Math.sin(t * 2.3) * 0.15, z)
    if (a.kind === 'bf') a.s.sprite.scale.x = a.bx * (0.35 + 0.65 * Math.abs(Math.sin(this.time * 13 + a.ph)))
    else a.s.sprite.scale.setScalar(a.bx * (0.7 + 0.5 * Math.sin(this.time * 5 + a.ph * 3)))
  }
}

export function applyLight(this: World, dt = 0.03) {
  const s = this.stage
  const k = (1 - this.night * 0.68) * this.weatherDim
  this.hemi.intensity = s.hemi[2] * k
  this.sun.intensity = s.sun.intensity * k
  const fog = this.scene.fog as THREE.Fog
  fog.color.set(s.fog)
  // 天気で空気の色を変える（色も強さも なめらかに追いかける）
  const tint = WX_TINT[this.weather]
  const k2 = 1 - Math.exp(-dt * 0.9)
  if (tint) this.tintC.lerp(TMP.set(tint), k2)
  const tk = tint ? (1 - this.weatherDim) * 1.6 + (this.weather === 'snow' ? 0.35 : 0) : 0
  this.tintK += (tk - this.tintK) * k2
  if (this.tintK > 0.001) fog.color.lerp(this.tintC, Math.min(1, this.tintK))
  fog.color.multiplyScalar(1 - this.night * 0.7)
  // 朝もや・雨・ゆきで、遠くがかすむ
  fog.near = 14 - 5 * this.wx.mist
  fog.far = 34 - 8 * this.wx.mist
  this.sun.color.set(s.sun.color)
  this.hemi.color.set(s.hemi[0])
  if (this.wx.ember > 0.001) {
    this.sun.color.lerp(EMBER_SUN, 0.55 * this.wx.ember)
    this.hemi.color.lerp(EMBER_SUN, 0.35 * this.wx.ember)
  }
  this.scene.background = fog.color
  // ドット絵の 生き物にも 箱庭の 光を あてる（ライトを 受けない 材質なので 色で かける）：
  // 夜は 暗く 青く、くもり・雨は すこし 暗く、日の 色（夕方・ひのこ）を すこし うつす
  const lit = 0.52 + 0.48 * k
  this.creatureTint.setRGB(1, 1, 1).lerp(this.sun.color, 0.22).multiplyScalar(lit)
  if (this.night > 0.01) this.creatureTint.lerp(NIGHT_TINT, this.night * 0.35)
}
const NIGHT_TINT = new THREE.Color('#5a6aa0')

/** 出来事を数える（バッジが 使う）。例：`world.stat('wins')` */
export function stat(this: World, key: string, n = 1) {
  if (!STAT_KEY.test(key) || !Number.isFinite(n)) return
  this.counters[key] = Math.min(1e9, (this.counters[key] ?? 0) + n)
}

/** いまの状態の値（バッジが 見る） */
export function gauges(this: World): Gauges {
  const friends = this.creatures.filter((c) => c.team === 'friend' && c.state !== 'dead')
  const allies = [this.pet, ...friends]
  const fam: Record<string, number> = {}
  let sameFam = 0
  for (const c of allies) {
    const f = familyOf(c.sp.id)
    if (f === 'plain') continue
    fam[f] = (fam[f] ?? 0) + 1
    sameFam = Math.max(sameFam, fam[f])
  }
  const info = this.dexInfo()
  return {
    friends: friends.length, sameFam, dexOwned: info.owned, dexSeen: info.seen, dexTotal: info.all,
    houses3: this.houses.filter((h) => h.level >= 3).length + this.castleRooms(), houses4: this.houses.filter((h) => h.level >= 4).length + Math.floor(this.castleRooms() / 2),
    village: this.vLv, tier4: allies.filter((c) => c.sp.tier >= 4).length,
    gen: this.stats.gen,
  }
}

export function notify(this: World, title: string, sub: string, color: string) {
  this.notices.push({ title, sub, color })
  if (this.notices.length === 1) this.noticeT = 3.4
}

/** バッジを もらった：ごほうびと お知らせ */
export function gotBadge(this: World, e: Badge) {
  this.earn(e.coins)
  this.onSfx('win')
  this.notify('バッジを てにいれた！', `${e.name}  コイン+${e.coins}`, '#ffb3d1')
  this.say(`バッジ「${e.name}」を てにいれた！ コイン+${e.coins}`)
}

export function updateBadges(this: World, dt: number) {
  // コインの出入りを数える
  const dc = this.coins - this.coinMark
  if (dc > 0) this.stat('earned', dc)
  else if (dc < 0) this.stat('spent', -dc)
  this.coinMark = this.coins
  if (this.noticeT > 0) {
    this.noticeT -= dt
    if (this.noticeT <= 0) {
      this.notices.shift()
      if (this.notices.length) this.noticeT = 3.4
    }
  }
  this.missionT -= dt
  if (this.missionT > 0) return
  this.missionT = 1
  const now = new Date()
  // 季節：変わったらお知らせして見た目を切り替える
  const season = seasonNow(now)
  if (season !== this.season) this.setSeason(season)
  if (this.book.season !== season) {
    if (this.book.season) {
      this.say(SEASON_INFO[season].msg)
      this.notify(`${SEASON_INFO[season].name}に なった`, SEASON_INFO[season].event, SEASON_INFO[season].color)
    }
    this.book.season = season
  }
  if (!this.counters[`seen_${season}`]) this.counters[`seen_${season}`] = 1
  const g = this.gauges()
  const got = this.book.check(this.counters, g, dateKey(now))
  if (!got.length) return
  for (const a of got) this.gotBadge(a)
  // ごほうびは「ためた」に 数えない
  this.coinMark = this.coins
  this.save()
}

/** ずかんの「きせつ」と「バッジ」に 出す 物 */
export function badgeInfo(this: World) {
  return {
    season: this.season,
    badges: ACHIEVEMENTS.map((a) => ({ name: a.name, desc: a.desc, coins: a.coins, got: !!this.book.badges[a.id] })),
    seasons: SEASONS.map((k) => ({ id: k, name: SEASON_INFO[k].name, event: SEASON_INFO[k].event, seen: (this.counters[`seen_${k}`] ?? 0) > 0 })),
  }
}

/** 敵軍をよぶ（村がある程度育つと自分でも来る）。n = 敵の数 */
export function callArmy(this: World, n?: number) {
  if (this.army) return
  this.armyWave++
  this.calcVillage()
  const castle = this.structs.some((b) => b.stage === this.stageIndex && b.kind === 'castle')
  // とうだいがあると はやく気づける（水べなら さらに長い）
  const lh = this.lighthouse()
  this.army = { phase: 'warn', t: 18 + (lh ? (lh.water ? 16 : 10) : 0), left: [], n: n ?? Math.min(12, 3 + Math.floor(this.vScore * 0.7)), castle, wave: this.armyWave }
  if (this.festival) this.endFestival(true)
  this.say(lh ? 'とうだいが てきぐんを みつけた！ そなえよう' : 'てきぐんが ちかづいている…！ そなえよう')
  this.onSfx('alarm')
  this.shake = Math.max(this.shake, 0.3)
  this.rallyAllies()
}

/** 敵軍が 来る 向きの 集まり場所（城の 前・敵の 城の 方） */
export function rallyPoint(this: World) {
  const c = this.townCenter()
  const f = this.stage.foeStart ?? { x: c.x, z: c.z - 10 }
  const len = Math.hypot(f.x - c.x, f.z - c.z) || 1
  const r = (this.stage.start ? keepRadius(this.townEra(), this.castleRooms()) : 3) + 3
  return { x: c.x + ((f.x - c.x) / len) * r, z: c.z + ((f.z - c.z) / len) * r }
}

/** 敵襲：おとなの なかまは 作業を やめて 集まる（攻めてきたら 近くの 敵へ）。こどもは 城（家）に かくれる */
export function rallyAllies(this: World) {
  if (!this.army) return
  const rp = this.rallyPoint()
  for (const c of this.creatures) {
    if (!this.ally(c) || !this.alive(c) || c.state === 'fight' || c.retired) continue
    this.dropCarry(c, true)
    if (c.res) c.res.taken = null
    c.res = null
    c.site = null
    c.wallRing = null
    if (c.inside) {
      c.inside = false
      c.anim.sprite.visible = true
      c.shadow.visible = true
    }
    if (c.grow > 0) {
      const home = this.homeOf(c)
      const door = home?.castle ? this.castleSpot(c) : null
      if (home) {
        c.tx = door ? door.x : home.x
        c.tz = door ? door.z : home.z + 1.25 * BUILD_SCALE
        c.inside = true
        this.setState(c, 'rest', 12)
      }
      continue
    }
    const foe = this.army.phase === 'on' ? this.nearest(c, (o) => o.army, 40) : null
    if (foe) {
      c.foe = foe
      this.setState(c, 'hunt', 10)
    } else {
      c.tx = rp.x + (Math.random() - 0.5) * 3
      c.tz = rp.z + (Math.random() - 0.5) * 3
      this.setState(c, 'wander', 12)
    }
  }
  this.mark(rp.x, rp.z, 3)
}

export function launchArmy(this: World, a: Army) {
  a.phase = 'on'
  a.t = 150
  const mult = 1 + 0.15 * (a.wave - 1)
  for (let i = 0; i < a.n; i++) {
    const boss = i === 0 && a.wave % 3 === 0
    // 編成：ふつうの兵は もとの敵 + そのステージの亜種、3 回に 1 回は専用の姿のボス
    const id: SpeciesId = boss ? armyBoss(this.stageIndex, a.wave) : armyMember(this.stageIndex, a.wave)
    // 敵の 町が あれば、その 門から 出てくる（無ければ 北の はし）
    const fs = this.stage.foeStart
    const gate = fs && (this.foeRooms[this.stageIndex] ?? 0) >= 3 ? (this.foeWalls[this.stageIndex] ?? []).slice(-1)[0] : undefined
    let x = THREE.MathUtils.clamp((Math.random() * 2 - 1) * (HALF - 1), -HALF, HALF)
    let z = -HALF + 0.6 + Math.random() * 1.2
    if (fs) {
      const gx = gate ? gate.cx + Math.cos(gate.gate) * (gate.r + 1.5) : fs.x + Math.cos(Math.atan2(-fs.z, -fs.x)) * 5
      const gz = gate ? gate.cz + Math.sin(gate.gate) * (gate.r + 1.5) : fs.z + Math.sin(Math.atan2(-fs.z, -fs.x)) * 5
      x = THREE.MathUtils.clamp(gx + (Math.random() - 0.5) * 2.5, -HALF + 1, HALF - 1)
      z = THREE.MathUtils.clamp(gz + (Math.random() - 0.5) * 2.5, -HALF + 1, HALF - 1)
    }
    const c = this.spawn(id, 'wild', x, z)
    c.army = true
    c.maxHp = Math.round(c.sp.hp * mult * (boss ? 2.5 : 1))
    c.hp = c.maxHp
    c.atk = c.sp.atk * mult * (boss ? 1.4 : 1)
    if (boss) {
      this.ring(x, z, '#ff7a2a', 3.4, 1)
      this.popups.push({ pos: new THREE.Vector3(x, this.size(c) + 0.6, z), text: `ボス ${c.sp.name}！`, color: '#ff7a2a', t: 0, big: true })
      BOSSES.add(c)
    }
    this.setState(c, 'march', 8)
    a.left.push(c)
  }
  const bossName = a.left.find((c) => c.sp.boss)?.sp.name
  this.say(`てきぐん ${a.n}たいが せめてきた！${bossName ? ` ボス ${bossName}もいる！` : ''}`)
  this.onSfx(bossName ? 'boss' : 'boom')
  this.shake = Math.max(this.shake, 0.4)
  this.rallyAllies()
}

export function updateArmy(this: World, dt: number) {
  const a = this.army
  if (!a) {
    this.armyCd -= dt
    if (this.armyCd <= 0) {
      if (this.vScore >= 5 && this.alive(this.pet) && !this.calm) this.callArmy()
      else this.armyCd = 40
    }
    return
  }
  a.t -= dt
  if (a.phase === 'warn') {
    if (a.t <= 0) this.launchArmy(a)
    return
  }
  a.left = a.left.filter((c) => this.creatures.includes(c) && c.state !== 'dead')
  for (const c of a.left) {
    c.energy = Math.max(c.energy, 60)
    c.hunger = Math.max(c.hunger, 50)
  }
  if (!a.left.length) {
    const reward = 20 + a.n * 5 + (a.castle && this.structs.some((b) => b.kind === 'castle' && b.stage === this.stageIndex) ? 20 : 0)
    this.stat('armies')
    this.say(`てきぐんを おいはらった！ コイン+${reward}`)
    this.earn(reward)
    this.onSfx('victory')
    for (let i = 0; i < 3; i++) this.spawnResource(undefined, undefined, undefined, true)
    this.army = null
    this.armyCd = 200 + Math.random() * 60
  } else if (a.t <= 0) {
    for (const c of a.left) this.setState(c, 'dead', 0.8)
    this.say('てきぐんは ひきあげていった')
    this.army = null
    this.armyCd = 200 + Math.random() * 60
  }
}

// ---- 大軍勢（最終章のボス戦）----

export function spawnResource(this: World, x?: number, z?: number, want?: ResKind, force = false) {
  // いっぱいの 時は、町から とおくて だれも ひろわない 物を 1 つ かたづけて あける（大きな世界で 枠が うまらないように）
  if (this.resources.length >= MAX_RES + (force ? 8 : 0)) {
    const c = this.townCenter()
    const far = this.resources.filter((r) => !r.taken && Math.hypot(r.x - c.x, r.z - c.z) > 22).sort((a, b) => Math.hypot(b.x - c.x, b.z - c.z) - Math.hypot(a.x - c.x, a.z - c.z))[0]
    if (!far) return
    this.removeResource(far)
  }
  const kind: ResKind = want ?? (Math.random() < 0.55 ? 'wood' : 'stone')
  if (x === undefined || z === undefined) {
    // 木や岩のそばに落ちている
    // 広い 箱庭では 町の 近く（16 マス いない）の 木や 岩を 7 わり えらぶ（運ぶ 道のりを みじかく）
    const land = this.stage.obstacles.filter((o) => !o.water)
    const c = this.townCenter()
    const near = land.filter((o) => Math.hypot(o.x - c.x, o.z - c.z) < 16)
    const pool = near.length && Math.random() < 0.85 ? near : land
    const o = pool[Math.floor(Math.random() * pool.length)]
    if (!o) return
    const a = Math.random() * Math.PI * 2
    x = o.x + Math.cos(a) * (o.r + 0.6 + Math.random() * 0.7)
    z = o.z + Math.sin(a) * (o.r + 0.6 + Math.random() * 0.7)
  }
  x = THREE.MathUtils.clamp(x, -HALF, HALF)
  z = THREE.MathUtils.clamp(z, -HALF, HALF)
  // 城・建物・へいの 中に 出たら：ふつうは やめる。かならず 出す 時（めぐみ・風車など）は 近くの 空いた 所へ
  if (force) {
    const p = this.openSpot(x, z)
    if (!p) return
    x = p.x
    z = p.z
  } else if (this.obstacles().some((o) => Math.hypot(o.x - x!, o.z - z!) < o.r + 0.2)) return
  const mesh =
    kind === 'wood'
      ? new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.5, 6).rotateZ(Math.PI / 2), this.lam('#8a5a34', { map: Tex.bark() }))
      : new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 0), this.lam('#9aa1ab', { map: Tex.rock() }))
  mesh.position.set(x, this.stage.heightAt(x, z) + 0.08, z)
  mesh.rotation.y = Math.random() * Math.PI
  this.scene.add(mesh)
  this.resources.push({ kind, x, z, mesh, taken: null })
}

/** 当たりの 中や 歩けない 所なら、いちばん 近い 空いた 所を さがす（まわりへ 0.6 マスずつ・12 マスまで）。無ければ null */
export function openSpot(this: World, x: number, z: number): { x: number; z: number } | null {
  const obs = this.obstacles()
  const free = (px: number, pz: number) =>
    Math.abs(px) <= HALF && Math.abs(pz) <= HALF && !obs.some((o) => Math.hypot(o.x - px, o.z - pz) < o.r + 0.3) && (!this.nav || this.nav.standable(px, pz, false))
  if (free(x, z)) return { x, z }
  for (let k = 1; k <= 20; k++) {
    const n = 6 + k * 2
    const a0 = Math.random() * Math.PI * 2
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI * 2
      const px = x + Math.cos(a) * k * 0.6
      const pz = z + Math.sin(a) * k * 0.6
      if (free(px, pz)) return { x: px, z: pz }
    }
  }
  return null
}

/** 落ちている 資材を 1 つ けす */
export function removeResource(this: World, r: World['resources'][number]) {
  const i = this.resources.indexOf(r)
  if (i < 0) return
  this.scene.remove(r.mesh)
  r.mesh.geometry.dispose()
  ;(r.mesh.material as THREE.Material).dispose()
  this.resources.splice(i, 1)
}

/**
 * 資材が 枠を ふさがない ように する（1 秒ごと）。町が 育たなくなる 原因が 3 つ あった：
 * ひろう 子が 戦いなどに うつっても「予約」が のこる / 大きくなった 城の 下に うまる / 行けない 所に ある
 */
export function tidyResources(this: World) {
  const obs = this.obstacles()
  for (const r of [...this.resources]) {
    const c = r.taken
    if (c && !(this.alive(c) && this.creatures.includes(c) && c.res === r && c.state === 'gather')) {
      r.taken = null
      if (c.res === r) c.res = null
    }
    if (r.taken) continue
    if ((r.fail ?? 0) >= 3) {
      this.removeResource(r)
      continue
    }
    if (!obs.some((o) => Math.hypot(o.x - r.x, o.z - r.z) < o.r + 0.05)) continue
    const p = this.openSpot(r.x, r.z)
    if (!p) {
      this.removeResource(r)
      continue
    }
    r.x = p.x
    r.z = p.z
    r.mesh.position.set(p.x, this.stage.heightAt(p.x, p.z) + 0.08, p.z)
  }
}

export function updateResources(this: World, dt: number) {
  this.resT += dt
  if (this.resT > (this.structs.some((b) => b.stage === this.stageIndex && b.mats < STRUCTS[b.kind].need) ? 3.2 : 6)) {
    this.resT = 0
    this.spawnResource()
  }
}

/** 運んでいた資材をその場に落とす（落とした物はまた拾える） */
export function dropCarry(this: World, c: Creature, leave: boolean) {
  if (!c.carryMesh) {
    c.carry = null
    return
  }
  this.scene.remove(c.carryMesh)
  if (leave && c.carry && this.resources.length < MAX_RES) {
    c.carryMesh.scale.setScalar(1)
    c.carryMesh.position.set(c.x, this.stage.heightAt(c.x, c.z) + 0.08, c.z)
    this.scene.add(c.carryMesh)
    this.resources.push({ kind: c.carry, x: c.x, z: c.z, mesh: c.carryMesh, taken: null })
  } else {
    c.carryMesh.geometry.dispose()
    ;(c.carryMesh.material as THREE.Material).dispose()
  }
  c.carry = null
  c.carryMesh = null
}

/** 天気・たまごの 表の 番号（大きな世界では その 場所の 地方） */
export function regionId(this: World, x = this.look.x, z = this.look.z): number {
  return this.stage.region ? this.stage.region(x, z).id : this.stageIndex
}

export function pickWeather(this: World): Weather {
  const w = WEATHER_W[this.regionId()] ?? WEATHER_W[0]
  const sw = SEASON_WEATHER[this.season]
  // 雨・雪・ひのこは 続けて 同じに ならないように（晴れは そのまま 続いてよい）
  const list = (Object.keys(w) as Weather[]).filter((k) => k === 'sun' || k === 'cloud' || k !== this.weather)
  const wt = (k: Weather) => (w[k] ?? 0) * (sw[k] ?? 1) * (k === this.weather && k === 'cloud' ? 0.4 : 1)
  const total = list.reduce((a, k) => a + wt(k), 0)
  let r = Math.random() * total
  for (const k of list) {
    r -= wt(k)
    if (r <= 0) return k
  }
  return 'sun'
}

export function setWeather(this: World, w: Weather, quiet = false) {
  const changed = w !== this.weather
  // 雨あがりににじ（まだ雨がのこっている間に はれた時）
  if (changed && this.weather === 'rain' && w === 'sun' && this.wx.rain > 0.3 && this.night < 0.5) {
    this.wx.bowT = BOW_LEN
    // にじは、そのとき見ている向きに かかる
    const d = this.camera.getWorldDirection(new THREE.Vector3())
    const h = Math.hypot(d.x, d.z)
    fxU.uBowDir.value.set(h > 0.2 ? d.x / h : 0, 0, h > 0.2 ? d.z / h : -1)
    if (!quiet) this.after(2.5, () => this.say('にじが かかった！'))
  }
  this.weather = w
  // はれは 4〜7 分、くもりは 3〜5 分、雨・雪・ひのこは 2〜3.5 分ほど ゆっくり 移り変わる
  this.weatherT = w === 'sun' ? 240 + Math.random() * 180 : w === 'cloud' ? 180 + Math.random() * 120 : 120 + Math.random() * 90
  // ステージを切りかえた時は、粒と空を すぐ今の天気に合わせる（ワープの画面のゆがみでかくれる）
  if (quiet) {
    const T = WX[w]
    Object.assign(this.wx, { rain: T.rain, snow: T.snow, ember: T.ember, wind: T.wind, cloud: T.cloud, grey: T.grey, mist: Math.max(T.mist, this.morning ? 0.85 : 0) })
  }
  if (changed && !quiet) this.say(WEATHER_MSG[w])
}

/** 朝はもやが出る（main.ts が時間帯を渡す） */
export function setDayPart(this: World, part: string) {
  this.morning = part === 'morning'
}

/** 画質。低 = 雨・雪・火の粉を減らし、雲の影・水たまり・波紋・風のゆれ・もや・熱のゆらぎ・水面のきらめきを切る */
export function setQuality(this: World, q: 'high' | 'low') {
  this.high = q === 'high'
  fxU.uHigh.value = this.high ? 1 : 0
  this.wfx.setQuality(this.high)
  fxLod(this.stage.group, this.high)
  this.setItemQuality(q)
}

export function updateWeather(this: World, dt: number) {
  // 大きな世界：べつの 地方を 見はじめたら 名前の バナーを 出し、少し滞在したら その地方の天気に連動する
  if (this.stage.region) {
    const rg = this.stage.region(this.look.x, this.look.z)
    if (rg.name !== this.regionName) {
      const first = !this.regionName
      this.regionName = rg.name
      this.bannerText = { name: rg.name, sub: rg.sub }
      if (!first) {
        this.banner = 3.5
        this.regionStayT = 3.5
      }
    } else if (this.regionStayT > 0) {
      this.regionStayT -= dt
      if (this.regionStayT <= 0) {
        const w = WEATHER_W[rg.id] ?? WEATHER_W[0]
        if (!w[this.weather] || (w[this.weather] ?? 0) < 0.15) this.setWeather(this.pickWeather(), true)
      }
    }
  }
  this.weatherT -= dt
  if (this.weatherT <= 0) this.setWeather(this.pickWeather())
  const target = { sun: 1, cloud: 0.72, rain: 0.6, snow: 0.86, ember: 0.78 }[this.weather]
  this.weatherDim += (target - this.weatherDim) * Math.min(1, dt * 0.8)

  // 天気の強さを目標へ なめらかに（約 4 秒で入れかわる）
  const T = WX[this.weather]
  const wx = this.wx
  const k = 1 - Math.exp(-dt * 0.7)
  wx.rain += (T.rain - wx.rain) * k
  wx.snow += (T.snow - wx.snow) * k
  wx.ember += (T.ember - wx.ember) * k
  wx.wind += (T.wind - wx.wind) * k * 0.6
  wx.cloud += (T.cloud - wx.cloud) * k * 0.5
  wx.grey += (T.grey - wx.grey) * k * 0.5
  wx.mist += (Math.max(T.mist, this.morning ? 0.85 : 0) - wx.mist) * k * 0.4
  // ぬれ：雨で上がり、止むとゆっくりかわく / 雪：降るほど積もり、止むと溶ける（ひのこ・はれは早い）
  wx.wet = THREE.MathUtils.clamp(wx.wet + (this.weather === 'rain' ? dt / 14 : this.weather === 'ember' ? -dt / 25 : -dt / 70), 0, 1)
  const melt = this.weather === 'ember' ? 22 : this.weather === 'sun' ? 50 : 80
  wx.cover = THREE.MathUtils.clamp(wx.cover + (this.weather === 'snow' ? (dt / 80) * wx.snow : -dt / melt), 0, 1)
  // にじ（出て、しばらくして消える）
  if (wx.bowT > 0) {
    wx.bowT = Math.max(0, wx.bowT - dt)
    wx.bow = Math.pow(Math.sin(Math.PI * (1 - wx.bowT / BOW_LEN)), 0.6)
  } else wx.bow = 0

  // 共通の uniform（地形・木・水・空のシェーダーが読む）
  const ang = 0.55 + Math.sin(this.time * 0.04) * 0.5
  fxU.uWindDir.value.set(Math.cos(ang), Math.sin(ang))
  fxU.uDrift.value.addScaledVector(fxU.uWindDir.value, (0.18 + wx.wind * 0.5) * dt)
  fxU.uTime.value = this.time
  fxU.uWind.value = wx.wind
  fxU.uWet.value = wx.wet
  fxU.uRain.value = wx.rain
  fxU.uSnow.value = wx.cover
  fxU.uCloud.value = wx.cloud * (1 - this.night) * (1 - wx.grey * 0.6)
  fxU.uNight.value = this.night
  fxU.uGlint.value = (1 - this.night * 0.5) * Math.max(0, 1 - wx.grey * 1.15)
  fxU.uGrey.value = wx.grey
  fxU.uEmber.value = wx.ember
  fxU.uBow.value = wx.bow
  this.post.uniforms.heat.value = this.high ? wx.ember : 0
  const fog = this.scene.fog as THREE.Fog
  this.wfx.update(this.look, this.stage.heightAt(this.look.x, this.look.z), { rain: wx.rain, snow: wx.snow, ember: wx.ember, mist: wx.mist }, fog.color)
  // 空：雲・さしこむ 陽の光（晴れた昼。朝のもや・雨あがりの にじ の時は 強く）・雷（雨が強い時）
  const storm = Math.max(wx.rain, wx.snow * 0.7, wx.grey * 0.6)
  // 空が暗いステージ（こおりの回路峰・ほむらのかざん）は 光の帯を ひかえめに
  const dim = this.stageIndex === 4 || this.stageIndex === 5 ? 0.3 : 1
  const sunny = Math.max(0, 1 - this.night * 1.4) * Math.max(0, 1 - wx.grey * 1.3) * (1 - storm) * dim
  this.skyfx.update(dt, this.time, SIZE, storm, sunny, Math.min(1, wx.mist + wx.bow), this.high)
  if (wx.rain > 0.65) {
    this.boltT -= dt
    if (this.boltT <= 0) {
      this.boltT = 12 + Math.random() * 18
      // 見ている所の 少し奥の 高い所へ（生き物には あたらない・音と光だけ）
      let bx = this.look.x
      let bz = this.look.z
      let bh = -1
      for (let i = 0; i < 8; i++) {
        const x = THREE.MathUtils.clamp(this.look.x + (Math.random() - 0.5) * 22, -HALF, HALF)
        const z = THREE.MathUtils.clamp(this.look.z - 3 - Math.random() * 12, -HALF, HALF)
        const h = this.stage.heightAt(x, z)
        if (h > bh) {
          bh = h
          bx = x
          bz = z
        }
      }
      this.skyfx.strike(bx, bh, bz)
      this.flash = Math.max(this.flash, this.reducedMotion ? 0.08 : 0.3)
      this.after(0.35 + Math.random() * 0.5, () => this.onSfx('boom'))
    }
  } else this.boltT = Math.min(this.boltT, 6)
}

/** ふわふわ漂う光の粒（ほたる・花びら・オーロラなど）。grav 0 でゆっくり動く */
export function glow(this: World, x: number, y: number, z: number, color: string, n: number, o: { life: number; spread: number; rise: number; size?: number; fall?: number }) {
  for (let i = 0; i < n; i++) {
    if (this.fx.length > 230) return
    const a = new SpriteAnim(this.orb(color), (o.size ?? 0.16) * (0.7 + Math.random() * 0.6))
    a.sprite.center.set(0.5, 0.5)
    const ang = Math.random() * Math.PI * 2
    const d = Math.random() * o.spread
    a.sprite.position.set(x + Math.cos(ang) * d, y + Math.random() * 0.6, z + Math.sin(ang) * d)
    this.scene.add(a.sprite)
    const life = o.life * (0.7 + Math.random() * 0.6)
    this.fx.push({ sprite: a.sprite, vx: (Math.random() - 0.5) * 0.5, vz: (Math.random() - 0.5) * 0.5, vy: o.rise * (0.3 + Math.random() * 0.7), life, max: life, grav: o.fall ?? 0 })
  }
}
