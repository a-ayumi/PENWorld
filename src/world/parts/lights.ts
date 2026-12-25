/**
 * いのちの あかり（2026-12-24）：天に のぼった なかまは「ひかり」を のこす。
 * 旅人が ふれると その 子の 一生が 読めて、ランタンに うつして 町の 5 つの だいの どれかに ともせる。
 * ともした 所で、つぎに 生まれる 子の 性格と しごとが きまる。だれも 運ばなければ 10 分で 自分で だいへ いく（こまらない）。
 */
import * as THREE from 'three'
import type { Care } from '../monsters'
import { SPECIES, familyOf, nextForm, type EggKind, type SpeciesId } from '../monsters'
import { BABY, FAMILY_NAME } from '../families'
import type { Creature, Role, World } from '../World'
import { MAX_FRIENDS, MAX_KIDS, num, isSpecies } from '../World'
import { STRUCTS } from '../structures'
import { LOOKS, LOOK_AT, type TownLook } from '../character'
import { mergeByColor } from '../eras'
import { keepRadius } from './village'

type Tally = 'mats' | 'wins' | 'meals' | 'pats' | 'heals'
/** 生きて いる 間の 記録：できごと [生まれてからの 秒, 文] と 数 */
export interface Bio { by?: string; ev: [number, string][]; n: Record<Tally, number> }
/** ひかりに のこる 一生 */
export interface LifeRec extends Bio { name: string; sp: SpeciesId; seed: number; rare: boolean; bias: Care; age: number; pet?: boolean }
export interface Kindle { name: string; sp: SpeciesId; bias?: Care; role?: Role; lamp: number }
export interface Lamp { x: number; z: number; recs: LifeRec[] }
export interface LifeState {
  wait: { rec: LifeRec; x: number; z: number; t: number }[]
  carry: LifeRec | null
  /** 運んで いる 時の めあての だい（矢じるし） */
  goal: number
  lamps: Lamp[]
  queue: Kindle[]
  /** むかしの 住民の ひかりを もう 出したか */
  first: boolean
  /** だいを 路地の 中へ うつしたか */
  moved: boolean
  /** だいごとの あかりの つよさ（町の すがたを きめる）と、いまの すがた */
  heat: number[]
  look: TownLook
}
export type LifeOpen = { kind: 'town' } | { kind: 'castle'; tile: number } | { kind: 'light'; i: number } | { kind: 'lamp'; i: number } | { kind: 'rec'; rec: LifeRec }

/** 5 つの だい：なまえ・つぎに 生まれる 子・性格・しごと */
export const LAMPS: { name: string; child: string; bias: Care; role: Role }[] = [
  { name: 'もんの だい', child: 'つよくて、まちを みはる 子', bias: 'power', role: 'guard' },
  { name: 'かべぎわの だい', child: 'がまんづよく、へいを つむ 子', bias: 'guard', role: 'mason' },
  { name: 'しろうらの だい', child: 'ちからじまんで、ものを つくる 子', bias: 'power', role: 'builder' },
  { name: 'はたけの だい', child: 'やさしくて、はたけを せわする 子', bias: 'spirit', role: 'farmer' },
  { name: 'ひろばの だい', child: 'せわずきで、ごはんを くばる 子', bias: 'guard', role: 'cook' },
]
export const FLAME: Record<Care, string> = { power: '#ff9440', guard: '#7cc8ff', spirit: '#ffd76a' }
/** 1 つの だいに のこす 一生・待つ ひかりの 数・自分で だいへ いく までの 秒 */
const KEEP = 10
const WAIT = 5
const SELF = 600
const MAX_EV = 16

export const newLifeState = (): LifeState => ({ wait: [], carry: null, goal: -1, lamps: [], queue: [], first: false, moved: false, heat: [0, 0, 0, 0, 0], look: { k: -1, lv: 0 } })
const newBio = (): Bio => ({ ev: [], n: { mats: 0, wins: 0, meals: 0, pats: 0, heals: 0 } })
const ageOf = (w: World, c: Creature) => Math.round(c === w.pet ? w.stats.petAge : c.age)
/** あかりの しくみが ある 箱庭か（町の まんなかと 大通りが ある 所） */
const here = (w: World) => !!w.stage.start && !!w.stage.street

// ---------------- 一生の 記録 ----------------

/** 一生に 1 行 足す（同じ 文は 1 回だけ。いっぱいの 時は、はじめの 3 つを のこして 古い 物から けす） */
export function lifeNote(this: World, c: Creature, text: string) {
  if (!this.ally(c)) return
  const b = (c.bio ??= newBio())
  if (b.ev.some((e) => e[1] === text)) return
  b.ev.push([ageOf(this, c), text])
  if (b.ev.length > MAX_EV) b.ev.splice(3, 1)
}
/** 生まれた・やってきた：ここから 数えなおす */
export function lifeStart(this: World, c: Creature, text: string, by?: string) {
  c.bio = newBio()
  if (by) c.bio.by = by
  c.bio.ev.push([0, text])
}
const TALLY: Record<Tally, [number, string][]> = {
  mats: [[1, 'はじめて しざいを はこんだ'], [20, 'しざいを 20こ はこんだ'], [60, 'しざいを 60こ はこんだ'], [150, 'しざいを 150こ はこんだ']],
  wins: [[1, 'はじめて てきに かった'], [5, 'てきに 5かい かった'], [20, 'てきに 20かい かった']],
  meals: [[1, 'おなかの すいた 子に ごはんを とどけた'], [10, 'ごはんを 10かい とどけた']],
  pats: [[1, 'たびびとに はじめて なでられた'], [10, 'たびびとに 10かい なでられた']],
  heals: [[1, 'はじめて なかまの けがを なおした'], [10, 'けがを 10かい なおした']],
}
export function lifeCount(this: World, c: Creature, k: Tally, n = 1) {
  if (!this.ally(c)) return
  const b = (c.bio ??= newBio())
  const was = b.n[k]
  b.n[k] += n
  for (const [at, text] of TALLY[k]) if (was < at && b.n[k] >= at) this.lifeNote(c, text)
}
export function lifeRec(this: World, c: Creature): LifeRec {
  const b = c.bio ?? newBio()
  return { by: b.by, ev: b.ev.map((e) => [...e] as [number, string]), n: { ...b.n }, name: (c === this.pet ? 'せんだい' : '') + (c.nick ?? c.sp.name).slice(0, c === this.pet ? 4 : 8), sp: c.sp.id, seed: c.seed, rare: c.rare, bias: c.bias, age: ageOf(this, c), pet: c === this.pet || undefined }
}

// ---------------- ひかり ----------------

/** 天に のぼった 子の ひかりを のこす（しくみの 無い 箱庭では false） */
export function leaveLight(this: World, c: Creature): boolean {
  if (!here(this)) return false
  this.lifeNote(c, 'しずかに ねむりについた')
  const rec = this.lifeRec(c)
  for (const [o, t] of this.pals.get(c) ?? []) {
    if (t >= PAL) this.lifeNote(o, `ともだちの ${rec.name}を みおくった`)
    this.pals.get(o)?.delete(c)
  }
  this.pals.delete(c)
  const p = this.openSpot(c.x, c.z) ?? { x: c.x, z: c.z }
  // のぼりきるまでの 5 秒は 見せない（t が マイナス）。すぐ 入れておくので、とちゅうで とじても きえない
  this.life.wait.push({ rec, x: p.x, z: p.z, t: -5 })
  this.after(5, () => this.say(`${rec.name}の いたところに ちいさな ひかりが のこった`))
  return true
}

/** ひかりを ランタンに うつす */
export function takeLight(this: World, i: number): boolean {
  const l = this.life.wait[i]
  if (!l || this.life.carry) return false
  this.life.wait.splice(i, 1)
  this.life.carry = l.rec
  this.life.goal = -1
  this.lifeKey = ''
  this.burst(l.x, this.stage.heightAt(l.x, l.z) + 0.7, l.z, 'spark', 10, 1.8)
  this.onSfx('ok')
  this.say(`${l.rec.name}の ひかりを ランタンに うつした。どこに ともそう？`)
  return true
}

/** だいに ともす。hand = 旅人が えらんだ（つぎの 子の 性格と しごとが きまる） */
export function lightLamp(this: World, i: number, rec: LifeRec, hand: boolean) {
  const lamp = this.life.lamps[i]
  if (!lamp) return
  lamp.recs.push(rec)
  if (lamp.recs.length > KEEP) lamp.recs.shift()
  const y = this.stage.heightAt(lamp.x, lamp.z)
  this.burst(lamp.x, y + 1.4, lamp.z, 'spark', hand ? 18 : 6, 2.4)
  this.lifeKey = ''
  this.poolT = 0
  // 町の すがた：手で ともすと つよく・ほかの だいは すこし よわまる
  const h = this.life.heat
  for (let k = 0; k < h.length; k++) h[k] = k === i ? Math.min(HEAT_MAX, h[k] + (hand ? 2.4 : 1.5)) : h[k] * (hand ? 0.92 : 0.97)
  const spec = LAMPS[i]
  if (hand) {
    this.life.carry = null
    this.life.goal = -1
    this.ring(lamp.x, lamp.z, FLAME[rec.bias], 3.2, 1.1)
    this.mark(lamp.x, lamp.z, 3)
    this.onSfx('evolve')
    this.stat('lights')
    this.say(`${rec.name}の あかりを ${spec.name}に ともした`)
    // 手の あいて いる 子が 見に くる
    let n = 0
    for (const c of this.creatures) {
      if (n >= 4 || !this.ally(c) || c === this.pet || !this.alive(c) || c.inside || (c.state !== 'idle' && c.state !== 'wander') || Math.hypot(c.x - lamp.x, c.z - lamp.z) > 24) continue
      this.visitLamp(c, i)
      n++
    }
    if (rec.pet) {
      // ペットは もう 生まれかわって いる：いまの ペットの 育ちに ひびく
      this.care[spec.bias] += 8
      this.say(`${this.nm(this.pet)}に ${rec.name}の おもいが つたわった`)
      return
    }
  } else this.say(`${rec.name}の ひかりは じぶんで ${spec.name}へ とんでいった`)
  if (rec.pet || (!hand && Math.random() > 0.6)) return
  this.life.queue.push({ name: rec.name, sp: rec.sp, lamp: i, ...(hand ? { bias: spec.bias, role: spec.role } : {}) })
  if (this.life.queue.length > 6) this.life.queue.shift()
}

const HEAT_MAX = 16
/** 自分で いく 時の だい：その子の 一生に いちばん 合う 所（よく 運んだ 子は 城の うら・かった 子は 門 …） */
export function ownLamp(r: LifeRec): number {
  // 重みは ほうっておいた 町の 住民の 記録から：一生で しざい 3〜6・かち 1〜3・なおす 1〜3・とどける 0〜3 くらい
  const n = r.n
  const s = [n.wins * 1.6, r.bias === 'guard' ? n.mats + 1.5 : 0, r.bias === 'power' ? n.mats + 1.5 : 0, n.heals * 1.5 + (r.bias === 'spirit' ? 2.5 : 0), n.meals * 5 + n.pats * 2]
  return s.indexOf(Math.max(...s))
}

/** すがたごとの いまの 点数：あかり + 住民（あかりから うまれた 子 1・同じ しごとの 子 0.3） */
export function lookPoints(this: World): number[] {
  const folk = this.creatures.filter((c) => c.team === 'friend' && c.state !== 'dead')
  return LAMPS.map((l, i) => this.life.heat[i] + folk.reduce((n, c) => n + (c.calling === l.role ? 1 : c.role === l.role ? 0.3 : 0), 0))
}
/** 町の すがたの めぐみの だんかい（その すがたで なければ 0） */
export function lookBonus(this: World, k: number): number {
  return this.life.look.k === k ? this.life.look.lv : 0
}
/** 1 秒ごと：町の すがたを 見なおす。入れかわりは 1.25 倍を 60 秒 こえつづけた 時だけ（ちらつかない） */
export function tickLook(this: World, step: number) {
  const s = this.life
  const p = this.lookPoints()
  const top = p.indexOf(Math.max(...p))
  if (this.townEra() < 2) return
  const now = s.look.k
  if (now < 0 ? p[top] < LOOK_AT[0] : top !== now && p[top] >= LOOK_AT[0] && p[top] > p[now] * 1.25) this.lookT += now < 0 ? 0 : step
  else if (now >= 0) this.lookT = 0
  if ((now < 0 && p[top] >= LOOK_AT[0]) || (now >= 0 && this.lookT > 60)) {
    this.lookT = 0
    s.look = { k: top, lv: 1 }
    this.say(now < 0 ? `まちが「${LOOKS[top].name}の まち」の すがたに なりはじめた！` : `まちが「${LOOKS[now].name}」から「${LOOKS[top].name}の まち」へ かわりはじめた！`)
    this.onSfx('built')
    this.eraT = Math.min(this.eraT, 1.5)
    return
  }
  if (now < 0) return
  const v = p[now]
  const up = s.look.lv < 3 && v >= LOOK_AT[s.look.lv]
  const down = s.look.lv > 1 && v < LOOK_AT[s.look.lv - 1] - 2
  if (!up && !down) return
  s.look = { k: now, lv: s.look.lv + (up ? 1 : -1) }
  if (up) {
    this.say(s.look.lv === 3 ? `「${LOOKS[now].name}の まち」が かんせいした！` : `まちが ますます「${LOOKS[now].name}」らしく なった！`)
    this.onSfx('built')
  }
  this.eraT = Math.min(this.eraT, 1.5)
}

/** 近くの あかりを 見に いく */
export function visitLamp(this: World, c: Creature, i: number) {
  const l = this.life.lamps[i]
  const a = Math.random() * Math.PI * 2
  const p = this.nav.nearestStand(l.x + Math.cos(a) * 1.1, l.z + Math.sin(a) * 1.1, false)
  if (!p) return
  c.tx = p.x
  c.tz = p.z
  this.setState(c, 'wander', 4 + Math.hypot(c.tx - c.x, c.tz - c.z) / Math.max(0.6, c.sp.speed))
}

/** 旅人の いま できる こと（いちばん 近い ひかり / だい） */
export function lifeNear(this: World, x: number, z: number): LifeOpen | null {
  let best: LifeOpen | null = null
  let bd = 1.7
  this.life.wait.forEach((l, i) => {
    const d = Math.hypot(l.x - x, l.z - z)
    if (d < bd && l.t >= 0 && !this.life.carry) {
      bd = d
      best = { kind: 'light', i }
    }
  })
  // ひかりが 手の とどく 所に あれば、だいより 先
  if (best) return best
  bd = 1.9
  this.life.lamps.forEach((l, i) => {
    const d = Math.hypot(l.x - x, l.z - z)
    if (d < bd) {
      bd = d
      best = { kind: 'lamp', i }
    }
  })
  return best
}

/** 画面の 上の 1 行：ひかりの ある 方・めあての だい（矢じるしは いまの カメラから） */
export function lifeLine(this: World): string {
  const s = this.life
  const h = this.hero
  const way = (p: { x: number; z: number }) => {
    const { r, f } = this.moveAxes()
    const dx = p.x - h.x
    const dz = p.z - h.z
    const a = Math.atan2(dx * r.x + dz * r.z, dx * f.x + dz * f.z)
    return `${['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][(Math.round((a / Math.PI) * 4) + 8) % 8]} ${Math.round(Math.hypot(dx, dz))}ぽ`
  }
  if (s.carry) {
    if (!s.lamps.length) return ''
    const i = s.goal >= 0 ? s.goal : s.lamps.map((l, k) => [Math.hypot(l.x - h.x, l.z - h.z), k]).sort((a, b) => a[0] - b[0])[0][1]
    return `${s.carry.name}の ひかりを はこぶ：${LAMPS[i].name} ${way(s.lamps[i])}`
  }
  const l = s.wait.filter((q) => q.t >= 0).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0]
  return l ? `${l.rec.name}の ひかりが まっている ${way(l)}` : ''
}

// ---------------- 毎フレーム ----------------
const PAL = 45

/** だいの 場所：町の 5 か所。建物が できて ふさがったら 近くへ うごかす */
function placeLamps(w: World) {
  const s = w.life
  const st = w.stage.start!
  const road = w.stage.street!
  const rings = w.townWalls[w.stageIndex] ?? []
  const R = rings.length ? rings[rings.length - 1].r : 14
  const bs = w.structs.filter((b) => b.stage === w.stageIndex && b.kind !== 'wall' && b.kind !== 'bridge')
  const ok = (x: number, z: number, i: number) =>
    w.nav.standable(x, z, false) && road.sd(x, z) > 0.35 &&
    !bs.some((b) => Math.hypot(b.x - x, b.z - z) < Math.max(STRUCTS[b.kind].foot ?? 0, STRUCTS[b.kind].r) + 0.5) &&
    !w.items.some((o) => o.stage === w.stageIndex && Math.hypot(o.x - x, o.z - z) < 0.9) &&
    !s.lamps.some((l, k) => k !== i && Math.hypot(l.x - x, l.z - z) < 4)
  const find = (x: number, z: number, i: number) => {
    for (let r = 0; r < 9; r += 0.5) for (let k = 0; k < Math.max(1, r * 8); k++) {
      const a = (k / Math.max(1, r * 8)) * Math.PI * 2
      if (ok(x + Math.cos(a) * r, z + Math.sin(a) * r, i)) return { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r }
    }
    return null
  }
  const polar = (a: number, r: number) => ({ x: st.x + Math.cos(a) * r, z: st.z + Math.sin(a) * r })
  const farm = bs.filter((b) => b.kind === 'farm').sort((a, b) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(b.x - st.x, b.z - st.z))[0]
  const keep = keepRadius(w.townEra(), w.castleRooms())
  const want = () => [
    rings.length ? polar(w.ringGates(rings[rings.length - 1])[0] - 0.42, R - 2.4) : { x: road.at(8).x, z: road.at(8).z - 2 },
    polar(-2.5, R - 1.9), polar(-1.2, keep + 2.4),
    farm ? { x: farm.x + (farm.x < st.x ? -2.6 : 2.6), z: farm.z } : polar(2.8, keep + 3),
    { x: road.plaza.x + road.plaza.r + 0.6, z: road.plaza.z + 1 },
  ]
  // 路地が できたら、1 回だけ 路地の 中へ うつす
  const deep = !s.moved && w.alleys.length >= 20
  if (s.lamps.length !== LAMPS.length || deep) {
    const old = s.lamps
    s.lamps = []
    want().forEach((p, i) => {
      const q = find(p.x, p.z, i) ?? old[i] ?? p
      s.lamps.push({ x: q.x, z: q.z, recs: old[i]?.recs ?? [] })
    })
    if (deep) {
      s.moved = true
      if (old.length) w.say('いしくが あかりの だいを ろじの なかへ うつした')
    }
    w.lifeKey = ''
    return
  }
  s.lamps.forEach((l, i) => {
    if (w.nav.standable(l.x, l.z, false) && !bs.some((b) => Math.hypot(b.x - l.x, b.z - l.z) < STRUCTS[b.kind].r)) return
    const q = find(l.x, l.z, i)
    if (!q) return
    l.x = q.x
    l.z = q.z
    w.lifeKey = ''
  })
}

/** むかし ここに いた 子の ひかり：はじめて 遊ぶ 人が すぐ であえる */
function ancient(w: World): LifeRec {
  const fam = familyOf(w.pet.sp.id)
  const base = (fam === 'plain' ? 'mebu' : BABY[fam]) as SpeciesId
  const sp = nextForm(nextForm(base, 1, 'spirit'), 2, 'spirit')
  return {
    name: 'ハルノ', sp, seed: 5, rare: false, bias: 'spirit', age: 5400, n: { mats: 212, wins: 3, meals: 40, pats: 1, heals: 12 },
    ev: [[0, 'なにもない のはらで うまれた'], [900, 'ひとりで たきびを まもった'], [1800, 'さいしょの なかまと であった'], [3000, 'みちに いしを ならべはじめた'], [4300, 'ランタンを もった たびびとに あった'], [5400, 'この みちを だれかが あるくのを まっている']],
  }
}

export function updateLife(this: World, dt: number) {
  if (!here(this)) return
  this.tickLights(dt)
  if ((this.lifeT += dt) < 1) return
  const step = this.lifeT
  this.lifeT = 0
  const s = this.life
  const folk = this.creatures.filter((c) => this.ally(c) && c.state !== 'dead')
  for (const c of folk) if (!c.bio) this.lifeStart(c, 'この まちで くらしはじめた')
  // なかよし：手の あいた 2 匹が そばに いる 時間（1 匹に 2 匹まで）
  const idle = folk.filter((c) => !c.inside && (c.state === 'idle' || c.state === 'wander' || c.state === 'happy' || c.state === 'play' || c.state === 'sleep' || c.state === 'dance'))
  for (let i = 0; i < idle.length; i++) for (let j = i + 1; j < idle.length; j++) {
    const [a, b] = [idle[i], idle[j]]
    if (Math.hypot(a.x - b.x, a.z - b.z) > 2.2) continue
    const ma = this.pals.get(a) ?? new Map<Creature, number>()
    const mb = this.pals.get(b) ?? new Map<Creature, number>()
    this.pals.set(a, ma)
    this.pals.set(b, mb)
    const was = ma.get(b) ?? 0
    const full = (m: Map<Creature, number>) => [...m.values()].filter((v) => v >= PAL).length >= 2
    if (was < PAL && was + step >= PAL && (full(ma) || full(mb))) continue
    ma.set(b, was + step)
    mb.set(a, was + step)
    if (was < PAL && was + step >= PAL) {
      this.lifeNote(a, `${b.nick ?? b.sp.name}と ともだちに なった`)
      this.lifeNote(b, `${a.nick ?? a.sp.name}と ともだちに なった`)
    }
  }
  if (this.weather === 'snow') for (const c of folk) if (!c.inside) this.lifeNote(c, 'はじめて ゆきを みた')
  // ともった あかりの そばは おちつく：けがが すこしずつ なおる
  for (const l of s.lamps) if (l.recs.length) for (const c of folk) if (c.hp < c.maxHp && Math.hypot(c.x - l.x, c.z - l.z) < 3) c.hp = Math.min(c.maxHp, c.hp + step * 0.6)
  if (this.noAging) return
  if ((this.lampT -= step) <= 0) {
    this.lampT = 5
    placeLamps(this)
  }
  if (!s.first && s.lamps.length && this.hero.userMoved && (this.firstT += step) > 25) {
    s.first = true
    const p = this.openSpot(this.hero.x + 5, this.hero.z + 3)
    if (p) {
      s.wait.push({ rec: ancient(this), x: p.x, z: p.z, t: 0 })
      this.lifeKey = ''
      this.say('だれかの ちいさな ひかりが ゆれている…')
    }
  }
  this.tickLook(step)
  // だれも 運ばない ひかりは、その子の 一生に 合う だいへ 自分で いく
  for (const l of s.wait) l.t += step
  const go = s.wait.find((l) => l.t > SELF) ?? (s.wait.length > WAIT && s.wait[0].t >= 0 ? s.wait[0] : undefined)
  if (go && s.lamps.length) {
    s.wait.splice(s.wait.indexOf(go), 1)
    this.lightLamp(ownLamp(go.rec), go.rec, false)
  }
  // つぎの 子：なかまに あきが できたら、だいの そばに たまご
  const k = s.queue[0]
  if (k && this.eggs.length < 5 && this.kidCount() < MAX_KIDS && this.friendCount() + this.eggs.filter((e) => !e.wild).length < MAX_FRIENDS) {
    s.queue.shift()
    const l = s.lamps[k.lamp] ?? s.lamps[0]
    const p = l && (this.openSpot(l.x + 0.8, l.z + 0.5) ?? l)
    if (p) {
      const fam = familyOf(k.sp)
      this.layEgg(p.x, p.z, [k.sp], 30, fam === 'plain' ? 'inherit' : (fam as EggKind))
      this.eggs[this.eggs.length - 1].light = k
      this.say(`${k.name}の あかりの そばに たまごが うまれた！`)
      this.mark(p.x, p.z, 2)
      this.onSfx('egg')
    }
  }
}

// ---------------- 見た目 ----------------
let flameTex: THREE.Texture | null = null
let beamTex: THREE.Texture | null = null
function tex(rows: string[], map: Record<string, string>) {
  const cv = document.createElement('canvas')
  cv.width = rows[0].length
  cv.height = rows.length
  const g = cv.getContext('2d')!
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (!map[ch]) return
    g.fillStyle = map[ch]
    g.fillRect(x, y, 1, 1)
  }))
  const t = new THREE.CanvasTexture(cv)
  t.magFilter = t.minFilter = THREE.NearestFilter
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
/** ひかりの つぶ（ドット絵の ほのお。色は 材質で） */
const flame = () => (flameTex ??= tex(['....a....', '....a....', '...aba...', '..abbba..', '..abwba..', '.abwwwba.', '.abwwwba.', '..abwba..', '...aaa...'], { a: 'rgba(255,255,255,.45)', b: 'rgba(255,255,255,.85)', w: '#ffffff' }))
function beam() {
  if (beamTex) return beamTex
  const cv = document.createElement('canvas')
  cv.width = 8
  cv.height = 64
  const g = cv.getContext('2d')!
  for (let y = 0; y < 64; y++) for (let x = 0; x < 8; x++) {
    g.fillStyle = `rgba(255,255,255,${((y / 63) ** 1.6 * (1 - Math.abs(x - 3.5) / 4)).toFixed(3)})`
    g.fillRect(x, y, 1, 1)
  }
  beamTex = new THREE.CanvasTexture(cv)
  beamTex.magFilter = beamTex.minFilter = THREE.NearestFilter
  return beamTex
}
function glowSprite(map: THREE.Texture, color: string, w: number, h: number, opacity = 1, add = false) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: new THREE.Color(color).multiplyScalar(add ? 1 : 1.5), transparent: true, opacity, depthWrite: false, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }))
  s.renderOrder = 7
  s.scale.set(w, h, 1)
  return s
}

let poolTex: THREE.Texture | null = null
/** 足もとに ひろがる あかり（段の ある 丸） */
function glowPool(color: string, r: number, opacity: number) {
  if (!poolTex) {
    const cv = document.createElement('canvas')
    cv.width = cv.height = 32
    const g = cv.getContext('2d')!
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const a = Math.ceil(Math.max(0, 1 - Math.hypot(x - 15.5, y - 15.5) / 16) * 4) / 4
      g.fillStyle = `rgba(255,255,255,${a * a})`
      g.fillRect(x, y, 1, 1)
    }
    poolTex = new THREE.CanvasTexture(cv)
    poolTex.magFilter = poolTex.minFilter = THREE.NearestFilter
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: poolTex, color, transparent: true, opacity, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 }))
  m.rotation.x = -Math.PI / 2
  return m
}

/** だいの 大きさ */
const LS = 1.5
/** 石の だい：足・柱・火ぶくろ・屋根 */
function lampModel(w: World) {
  const g = new THREE.Group()
  const add = (geo: THREE.BufferGeometry, col: string, y: number, x = 0, z = 0, rot = 0) => {
    const m = new THREE.Mesh(geo, w.sharedLam(col))
    m.position.set(x, y, z)
    m.rotation.y = rot
    g.add(m)
  }
  add(new THREE.BoxGeometry(0.62, 0.14, 0.62), '#8b8f98', 0.07)
  add(new THREE.BoxGeometry(0.42, 0.1, 0.42), '#a2a7b0', 0.19)
  add(new THREE.CylinderGeometry(0.1, 0.13, 0.5, 6), '#9aa0aa', 0.48)
  add(new THREE.BoxGeometry(0.44, 0.08, 0.44), '#a2a7b0', 0.76)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.BoxGeometry(0.07, 0.3, 0.07), '#8b8f98', 0.95, sx * 0.16, sz * 0.16)
  add(new THREE.CylinderGeometry(0.06, 0.42, 0.24, 4), '#7c818b', 1.22, 0, 0, Math.PI / 4)
  const out = mergeByColor(g)
  g.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
  return out
}

/** ひかりと だいの 絵：かわった 時だけ 作りなおし、毎フレーム ゆらす */
export function tickLights(this: World, _dt: number) {
  const s = this.life
  const key = s.lamps.map((l) => `${l.x.toFixed(1)},${l.z.toFixed(1)}:${l.recs.length}:${l.recs[l.recs.length - 1]?.name ?? ''}`).join('|') + '#' + s.wait.map((l) => (l.t < 0 ? '-' : l.rec.name + l.x.toFixed(1))).join() + '#' + (s.carry?.name ?? '') + s.goal
  if (this.lifeKey !== key) {
    this.lifeKey = key
    if (this.lifeMesh) {
      this.scene.remove(this.lifeMesh)
      this.lifeMesh.traverse((o) => {
        const m = o as THREE.Mesh
        if ((o as THREE.Sprite).isSprite) (o as THREE.Sprite).material.dispose()
        else if (m.isMesh) {
          m.geometry.dispose()
          const mt = m.material as THREE.Material
          if (!mt.userData.shared) mt.dispose()
        }
      })
    }
    const g = new THREE.Group()
    s.lamps.forEach((l, i) => {
      const y = this.stage.heightAt(l.x, l.z)
      const m = lampModel(this)
      m.position.set(l.x, y, l.z)
      m.scale.setScalar(LS)
      g.add(m)
      const last = l.recs[l.recs.length - 1]
      if (last) {
        const core = glowSprite(flame(), FLAME[last.bias], 0.8, 0.8)
        core.position.set(l.x, y + 0.95 * LS, l.z)
        core.userData = { y: y + 0.95 * LS, ph: i, a: 0.03 }
        const pool = glowPool(FLAME[last.bias], 1.9, 0.5)
        pool.position.set(l.x, y + 0.06, l.z)
        pool.userData = { glow: true }
        g.add(core, pool)
      }
      // ともした 数だけ まわりに 小さな ひかりが まう
      l.recs.slice(-6).forEach((r, k) => {
        const f = glowSprite(flame(), FLAME[r.bias], 0.34, 0.34, 0.95)
        f.userData = { cx: l.x, cz: l.z, y: y + 2.1 + (k % 3) * 0.24, ph: k * 1.05 + i, r: 0.6 + (k % 2) * 0.24, a: 0.08 }
        g.add(f)
      })
      if (s.carry && (s.goal < 0 || s.goal === i)) {
        const b = glowSprite(beam(), '#ffe9b0', 0.9, 6, 0.7, true)
        b.center.set(0.5, 0)
        b.position.set(l.x, y + 1.5, l.z)
        g.add(b)
      }
    })
    for (const l of s.wait) {
      if (l.t < 0) continue
      const y = this.stage.heightAt(l.x, l.z)
      const f = glowSprite(flame(), FLAME[l.rec.bias], 0.95, 0.95)
      f.position.set(l.x, y + 0.7, l.z)
      f.userData = { y: y + 0.7, ph: l.x, a: 0.12 }
      const b = glowSprite(beam(), FLAME[l.rec.bias], 1, 7, 0.75, true)
      b.center.set(0.5, 0)
      b.position.set(l.x, y + 0.4, l.z)
      const pool = glowPool(FLAME[l.rec.bias], 1.5, 0.6)
      pool.position.set(l.x, y + 0.06, l.z)
      g.add(f, b, pool)
    }
    if (s.carry) {
      const f = glowSprite(flame(), FLAME[s.carry.bias], 0.42, 0.42)
      f.userData = { hero: true, y: 0, ph: 0, a: 0.08, r: 0.45 }
      g.add(f)
    }
    this.scene.add(g)
    this.lifeMesh = g
    this.hero.lanternLight.color.set(s.carry ? FLAME[s.carry.bias] : '#ffbd66')
  }
  const slow = this.reducedMotion ? 0.3 : 1
  for (const o of this.lifeMesh!.children) {
    // 足もとの あかりは 夜に あかるく
    if (o.userData.glow) ((o as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.2 + this.night * 0.55
    const u = o.userData as { hero?: boolean; cx?: number; cz?: number; r?: number; y?: number; ph: number; a?: number }
    if (u.y === undefined) continue
    const t = this.time * slow + u.ph
    const cx = u.hero ? this.hero.x : u.cx
    const cz = u.hero ? this.hero.z : u.cz
    if (cx !== undefined && cz !== undefined) {
      o.position.x = cx + Math.cos(t * 0.9) * u.r!
      o.position.z = cz + Math.sin(t * 0.9) * u.r!
    }
    o.position.y = (u.hero ? this.hero.group.position.y + 1.05 : u.y) + Math.sin(t * 2.2) * (u.a ?? 0)
  }
}

// ---------------- セーブ ----------------
const CARES: Care[] = ['power', 'guard', 'spirit']
const ROLES = new Set<string>(LAMPS.map((l) => l.role))
const nameOf = (v: unknown) => (typeof v === 'string' && /^[\u3040-\u30ffー]{1,8}$/.test(v) ? v : undefined)
export const isCalling = (v: unknown): v is Role => typeof v === 'string' && ROLES.has(v)
export function bioOf(v: unknown): Bio | undefined {
  if (!v || typeof v !== 'object') return undefined
  const d = v as { by?: unknown; ev?: unknown; n?: Record<string, unknown> }
  const b = newBio()
  b.by = nameOf(d.by)
  for (const e of (Array.isArray(d.ev) ? d.ev : []).slice(0, MAX_EV)) if (Array.isArray(e) && typeof e[1] === 'string') b.ev.push([num(e[0], 0, 1e6), e[1].slice(0, 40)])
  for (const k of Object.keys(b.n) as Tally[]) b.n[k] = num(d.n?.[k], 0, 1e6)
  return b
}
function recOf(v: unknown): LifeRec | null {
  const b = bioOf(v)
  const d = v as Record<string, unknown>
  if (!b || !isSpecies(d.sp as SpeciesId)) return null
  return { ...b, name: nameOf(d.name) ?? SPECIES[d.sp as SpeciesId].name.slice(0, 8), sp: d.sp as SpeciesId, seed: Math.round(num(d.seed, 0, 0x7fffffff)), rare: d.rare === true, bias: CARES.includes(d.bias as Care) ? (d.bias as Care) : 'spirit', age: num(d.age, 0, 1e6), pet: d.pet === true || undefined }
}
export function kindleOf(v: unknown): Kindle | undefined {
  const d = v as Record<string, unknown> | null
  if (!d || typeof d !== 'object' || !isSpecies(d.sp as SpeciesId)) return undefined
  return { name: nameOf(d.name) ?? 'だれか', sp: d.sp as SpeciesId, lamp: Math.round(num(d.lamp, 0, LAMPS.length - 1)), bias: CARES.includes(d.bias as Care) ? (d.bias as Care) : undefined, role: isCalling(d.role) ? d.role : undefined }
}
export function lifeStateOf(v: unknown, half: number): LifeState {
  const s = newLifeState()
  if (!v || typeof v !== 'object') return s
  const d = v as Record<string, unknown>
  const list = (x: unknown, n: number) => (Array.isArray(x) ? x : []).slice(0, n)
  for (const l of list(d.wait, WAIT + 1)) {
    const rec = recOf(l?.rec)
    if (rec) s.wait.push({ rec, x: num(l.x, -half, half), z: num(l.z, -half, half), t: num(l.t, -5, SELF) })
  }
  s.carry = recOf(d.carry)
  s.goal = Math.round(num(d.goal, -1, LAMPS.length - 1, -1))
  const lamps = list(d.lamps, LAMPS.length)
  if (lamps.length === LAMPS.length && lamps.every((l) => l && typeof l === 'object'))
    s.lamps = lamps.map((l) => ({ x: num(l.x, -half, half), z: num(l.z, -half, half), recs: list(l.recs, KEEP).map(recOf).filter((r): r is LifeRec => !!r) }))
  s.queue = list(d.queue, 6).map(kindleOf).filter((k): k is Kindle => !!k)
  // 前の 版の セーブ（つよさが 無い）は、だいに のこる 人数から
  const heat = list(d.heat, LAMPS.length)
  s.heat = LAMPS.map((_, i) => num(heat[i], 0, HEAT_MAX, s.lamps[i]?.recs.length ?? 0))
  const look = d.look as Record<string, unknown> | undefined
  const k = Math.round(num(look?.k, -1, LOOKS.length - 1, -1))
  s.look = k < 0 ? { k: -1, lv: 0 } : { k, lv: Math.round(num(look?.lv, 1, 3, 1)) }
  s.first = d.first === true
  s.moved = d.moved === true
  return s
}
/** その 子の 系統の 名前（画面で つかう） */
export const kindName = (id: SpeciesId) => `${SPECIES[id].name}・${FAMILY_NAME[familyOf(id)] ?? ''}`
