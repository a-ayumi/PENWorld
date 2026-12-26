/**
 * せかいパック（見た目だけの 着せかえ）の 差し込み口。
 * 中身（絵・形）は この 公開リポジトリには 入れない。ビルドの 時に 環境変数 `PACKS_DIR` が あれば `<PACKS_DIR>/index.ts` を 読む
 * （`vite.config.ts` の `virtual:packs`。無ければ からっぽ = Web 版）。
 * つよさ・育つ 速さ・めぐみは かえない。もって いる かどうかは アプリが 知らせる（`World.setPacks()`）
 */
import * as THREE from 'three'
import list from 'virtual:packs'
import type { World } from './world/World'
import { LOOKS, lookKey, roofMix } from './world/character'
import { CASTLES } from './world/regioncastle'
import { setFoeArt, type FoeArt } from './world/monsters'
import type { Suit } from './world/wardrobe'
import { addMovers, type MoverSpec } from './world/movers'

export type Lam = (c: string) => THREE.Material
export interface Pack {
  id: string
  name: string
  desc: string
  /** 町：屋根と 旗の 色・石の かべの 色 `wall`（無ければ 石の まま）・路地の 小物（v = 0〜）・城の まわりの しるし（原点 = 城・+z = 正面・R = 城の 半径） */
  town: { name: string; desc: string; roof: string; flag: string; wall?: string; prop: (v: number, lam: Lam) => THREE.Group; dress: (R: number, lam: Lam) => THREE.Group }
  /** ほかの 地方の 城：大きさは `castleR(lv)` に おさめる */
  castle: { name: string; desc: string; build: (lv: number, flag: string, lam: Lam) => THREE.Group }
  /** てき：もとの 種族ごとの 絵。無い 種族は null */
  foe: FoeArt
  /** 旅人の ふく（番号は `<パック>:<ふく>`） */
  suits?: Suit[]
  /** ウィジェットの 子が 箱庭へ ひっこした 時の すがた（おとな 3 + ぬし） */
  movers: Record<string, MoverSpec>
}
/** ウィジェットだけの パック：箱庭の 着せかえは 無く、ひっこして くる 子の すがただけ */
export type WidgetPack = Pick<Pack, 'id' | 'name' | 'movers' | 'suits'>
/** 旅人の ふく だけの パック */
export type SuitPack = Required<Pick<Pack, 'id' | 'name' | 'suits'>>
/** えらんで いる 着せかえ（セーブする）。'' = もとの まま */
export interface Theme { town: string; foe: string; castles: Record<number, string> }
export const noTheme = (): Theme => ({ town: '', foe: '', castles: {} })

export const PACKS: Pack[] = list.filter((p): p is Pack => 'town' in p)
/** ふくの 入って いる パック（ウィジェットだけの パックも） */
export const SUIT_PACKS: { id: string; name: string; suits?: Suit[] }[] = list
const suitsOf = (id: unknown) => SUIT_PACKS.find((p) => p.id === id)?.suits ?? []
setFoeArt(PACKS.map((p) => p.foe))
for (const p of list) if ('movers' in p) addMovers(p.movers)

const isPack = (v: unknown): v is string => typeof v === 'string' && PACKS.some((p) => p.id === v)
/** セーブは 信用しない：知らない パックは もとの まま に もどす */
export function themeOf(raw: unknown): Theme {
  const t = noTheme()
  if (!raw || typeof raw !== 'object') return t
  const r = raw as Record<string, unknown>
  if (isPack(r.town)) t.town = r.town
  if (isPack(r.foe)) t.foe = r.foe
  if (r.castles && typeof r.castles === 'object') for (const [k, v] of Object.entries(r.castles)) if (/^[0-8]$/.test(k) && isPack(v)) t.castles[+k] = v
  return t
}

/** いま つかえる パック（もって いて、中身も 入って いる） */
const usable = (w: World, id: string | undefined) => (id && w.ownPacks.includes(id) ? PACKS.find((p) => p.id === id) : undefined)

/** おためし（お店の「ためす」）の 長さ（ほんとうの 秒） */
export const FIT_TIME = 180
/** ためして いる パック。町・城・てきの ぜんぶに きく */
const fitting = (w: World) => (w.fit ? PACKS.find((p) => p.id === w.fit!.id) : undefined)

/** ためして いる ふく（いくつも ある パックは 30 秒ごとに つぎの ふく） */
export function fitSuit(this: World) {
  const all = this.fit ? suitsOf(this.fit.id) : []
  return all.length ? all[Math.floor((FIT_TIME - this.fit!.t) / 30) % all.length].id : ''
}

export function townPack(this: World) {
  return fitting(this) ?? usable(this, this.theme.town)
}
export function castlePack(this: World, tile: number) {
  return fitting(this) ?? usable(this, this.theme.castles[tile])
}
/** てきの 絵の 番号（-1 = もとの まま） */
export function foePack(this: World) {
  const p = fitting(this) ?? usable(this, this.theme.foe)
  return p ? PACKS.indexOf(p) : -1
}

/** 町の 見た目：パック → 無ければ 町の すがた（character.ts） */
export function townPaint(this: World): { name: string; desc: string; roof: string; flag: string; lv: number; t: number } | undefined {
  const p = this.townPack()
  if (p) return { ...p.town, lv: 3, t: roofMix(3) }
  const { k, lv } = this.life.look
  return k < 0 ? undefined : { ...LOOKS[k], lv, t: roofMix(lv) }
}
const HSL = { h: 0, s: 0, l: 0 }
/** 石の 色（灰色）だけを パックの かべの 色に よせる。明るさの ちがいは のこす */
export function wallDye(this: World): (c: string) => string {
  const wall = this.townPack()?.town.wall
  if (!wall) return (c) => c
  const to = new THREE.Color(wall).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace)
  return (c) => {
    const q = new THREE.Color(c)
    q.getHSL(HSL, THREE.SRGBColorSpace)
    if (HSL.s > 0.24 || HSL.l < 0.2 || HSL.l > 0.93) return c
    return '#' + q.setHSL(to.h, to.s, Math.min(0.9, to.l + (HSL.l - 0.6) * 0.75), THREE.SRGBColorSpace).getHexString()
  }
}
/** 見た目が かわった 目じるし（作りなおしの 判定） */
export function lookId(this: World) {
  const p = this.townPack()
  return p ? 100 + PACKS.indexOf(p) : lookKey(this.life.look)
}
/** その 地方の 城の 名前と 説明 */
export function castleSpec(this: World, tile: number) {
  return this.castlePack(tile)?.castle ?? CASTLES[tile]
}

/** アプリから：もって いる パック */
export function setPacks(this: World, ids: unknown) {
  this.ownSuits = Array.isArray(ids) ? SUIT_PACKS.map((p) => p.id).filter((id) => ids.includes(id)) : []
  const next = Array.isArray(ids) ? PACKS.map((p) => p.id).filter((id) => ids.includes(id)) : []
  // ふく だけの パックを ためして いる 間に 買った
  if (this.fit && !isPack(this.fit.id) && this.ownSuits.includes(this.fit.id)) this.wearPack(this.fit.id)
  if (next.join() === this.ownPacks.join()) return
  this.ownPacks = next
  const id = this.fit?.id
  if (id && next.includes(id)) {
    // ためして いる 間に 買った：そのまま 着せて おく
    this.fit = null
    this.wearPack(id)
  } else this.applyTheme()
}

/**
 * おためし：もって いない パックを 3 分だけ 箱庭に 着せる。`theme` は さわらず セーブも しない
 * （とちゅうで 閉じても、つぎは もとの 見た目で はじまる）
 */
export function tryPack(this: World, id: unknown) {
  if (typeof id !== 'string' || this.ownSuits.includes(id) || (!isPack(id) && !suitsOf(id).length)) return
  this.fit = { id, t: FIT_TIME }
  if (!isPack(id)) {
    // ふく だけの パック：旅人を うつす
    this.heroFollow = this.follow = true
    return
  }
  this.applyTheme()
  this.viewTown()
}
export function endFit(this: World) {
  if (!this.fit) return
  this.fit = null
  this.applyTheme()
}
/** ほんとうの 時間で 数える（main.ts から 毎フレーム） */
export function tickFit(this: World, dt: number) {
  if (this.fit && (this.fit.t -= dt) <= 0) this.endFit()
}
/** 町・てき・ぜんぶの 城を ひとつの パックに する（もって いる 時だけ） */
export function wearPack(this: World, id: unknown) {
  if (typeof id !== 'string' || !this.ownSuits.includes(id)) return
  const suit = suitsOf(id)[0]
  if (suit) this.suit = suit.id
  if (!isPack(id)) {
    this.fit = null
    this.save()
    return
  }
  this.setTheme({ town: id, foe: id, castles: Object.fromEntries(this.outposts.map((o) => [o.tile, id])) })
}
export function setTheme(this: World, patch: Partial<Theme>) {
  this.fit = null
  this.theme = themeOf({ ...this.theme, ...patch })
  this.applyTheme()
  this.save()
}
/** 着せかえを 箱庭に あてる：城は すぐ・町は updateTownEra と updateStructs が 順に 建てかえる */
export function applyTheme(this: World) {
  for (const o of this.outposts) if (o.rooms > 0) this.mountOutpost(o)
  this.eraT = 0
  this.dressT = 6
  this.decorT = 0
  const now = this.foePack()
  if (now === this.foeSkin) return
  this.foeSkin = now
  for (const c of this.creatures) if (c.team === 'wild' && c.sp.temper === 'wild') c.anim.setSpecies(c.sp.id, this.size(c), this.variant(c))
}
