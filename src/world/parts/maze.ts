import type { World } from '../World'
import { MAZE_SEEDS } from '../maze'
import { FAMILY_NAME, CHAINS, type EggKind } from '../families'
import { familyOf } from '../monsters'

/**
 * いけがきの めいろの あそび（2026-12-24）：旅人だけの あそび。
 * ひかる たねを 3 つ あつめる → まんなかの はこが あく → ごほうびの たまごが 町に とどく。
 * はこを あけて `REST` 秒 たち、旅人が はなれると、道が かわって また あそべる。
 */
const REST = 8 * 60
export interface MazeRun {
  /** クリアした 回数・いちばん 速い 秒（まだなら 0） */
  n: number
  best: number
  /** 取った たねの 番号 */
  got: number[]
  /** いまの 回の 秒（中に いる 間だけ すすむ） */
  t: number
  /** はこを あけた あとの のこり秒（0 = まだ あけて いない） */
  rest: number
  /** めいろの 中に いるか（出入りの 知らせ用・セーブしない） */
  in: boolean
  /** めいろの うわさを 知らせたか・旅人が 動きだしてからの 秒（セーブしない） */
  told: boolean
  walk: number
}
export const newMazeRun = (): MazeRun => ({ n: 0, best: 0, got: [], t: 0, rest: 0, in: false, told: false, walk: 0 })

/** ステージを 読んだ 時：セーブの とおりの 道に する */
export function setupMaze(this: World) {
  const m = this.stage.maze
  if (!m) return
  m.shuffle(this.mazeSeed, this.maze.got)
}

export function updateMaze(this: World, dt: number) {
  const m = this.stage.maze
  if (!m) return
  const s = this.maze
  const h = this.hero
  m.animate(this.time, dt, s.rest > 0)
  // まだ 行った ことが なければ、旅人が 歩きはじめて しばらくしたら 1 回だけ 知らせる
  if (!s.told && !s.n && h.userMoved && (s.walk += dt) > 60) {
    s.told = true
    this.say('まちの 北東、まんなかの おかに いけがきの めいろが あるらしい')
  }
  const inside = h.userMoved && m.inside(h.x, h.z)
  if (inside !== s.in) {
    s.in = inside
    s.told = true
    if (inside && !s.rest) this.say(s.got.length ? `いけがきの めいろ：ひかる たね ${s.got.length}/${MAZE_SEEDS}` : 'いけがきの めいろに はいった！ ひかる たねを 3つ さがそう')
  }
  if (s.rest > 0) {
    s.rest = Math.max(1e-3, s.rest - dt)
    // 旅人が はなれて いる 間に つくりかえる（目の前で かべが うごかない）
    if (s.rest <= 1e-3 && !m.inside(h.x, h.z, 6)) {
      Object.assign(s, { rest: 0, got: [], t: 0 })
      this.mazeSeed = 1 + Math.floor(Math.random() * 1e6)
      m.shuffle(this.mazeSeed)
      this.navKey = ''
      this.obsKey = ''
      this.say('いけがきの めいろの みちが かわった みたい')
    }
    return
  }
  if (!inside) return
  s.t += dt
  m.seeds.forEach((q, i) => {
    if (!q.mesh || Math.hypot(q.x - h.x, q.z - h.z) > 0.75) return
    m.take(i)
    s.got.push(i)
    this.burst(q.x, this.stage.heightAt(q.x, q.z) + 0.6, q.z, 'spark', 8, 1.6)
    this.onSfx('coin')
    this.say(s.got.length >= MAZE_SEEDS ? 'ひかる たねが そろった！ まんなかの はこへ' : `ひかる たねを みつけた！（${s.got.length}/${MAZE_SEEDS}）`)
  })
}

/** 旅人が はこの そばに いる 時の ボタンの 文字（いなければ null） */
export function mazeLabel(this: World): string | null {
  const m = this.stage.maze
  if (!m || Math.hypot(m.goal.x - this.hero.x, m.goal.z - this.hero.z) > 1.5) return null
  if (this.maze.rest > 0) return 'いりぐちへ もどる'
  return this.maze.got.length >= MAZE_SEEDS ? 'はこを あける' : 'しらべる（はこ）'
}

export function mazeAct(this: World) {
  const m = this.stage.maze!
  const s = this.maze
  if (s.rest > 0) {
    // 帰り道は かぜが おくって くれる
    this.burst(this.hero.x, this.stage.heightAt(this.hero.x, this.hero.z) + 0.5, this.hero.z, 'spark', 8, 1.6)
    this.hero.placeNear(m.gate.x, m.gate.z, this.stage.heightAt(m.gate.x, m.gate.z))
    this.onSfx('warp')
    return
  }
  const left = MAZE_SEEDS - s.got.length
  if (left > 0) {
    this.say(`はこには ${MAZE_SEEDS}つの くぼみ… ひかる たねが あと ${left}つ`)
    this.onSfx('select')
    return
  }
  const sec = Math.max(1, Math.round(s.t))
  const record = !s.best || sec < s.best
  s.n++
  if (record) s.best = sec
  s.rest = REST
  this.earn(100, m.goal.x, m.goal.z)
  this.burst(m.goal.x, this.stage.heightAt(m.goal.x, m.goal.z) + 1, m.goal.z, 'spark', 20, 2.8)
  this.onSfx('victory')
  this.say(`めいろを クリア！ ${sec}びょう${record && s.n > 1 ? '（さいこう きろく！）' : ''}`)
  this.mazeGift()
}

/** ごほうび：まだ なかまの 少ない 系統の たまごが 町に とどく（色ちがいが 出やすい）。たまごが いっぱいなら 食べ物 */
export function mazeGift(this: World) {
  const st = this.stage.start ?? this.pet
  if (this.eggs.length >= 5) {
    for (let i = 0; i < 5; i++) this.dropFood(st.x + (Math.random() - 0.5) * 6, st.z + 6 + Math.random() * 3, 1.5)
    this.say('はこの なかの たべものが まちに とどいた！')
    return
  }
  const kinds = CHAINS.map((c) => c.family as EggKind)
  const count = (k: string) => this.creatures.filter((c) => this.ally(c) && familyOf(c.sp.id) === k).length + this.eggs.filter((e) => e.kind === k).length
  const min = Math.min(...kinds.map(count))
  const pool = kinds.filter((k) => count(k) === min)
  const kind = pool[Math.floor(Math.random() * pool.length)]
  const p = this.freePos(0, st.x, st.z + 6, 7)
  this.layEgg(p.x, p.z, [], 60, kind, true, true)
  this.mark(p.x, p.z, 3)
  this.say(`はこの なかの ${FAMILY_NAME[kind]}のたまごが まちに とどいた！`)
}
