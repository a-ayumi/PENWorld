import * as THREE from 'three'
import type { World } from '../World'
import { MAZES, buildMaze, inMaze, mazeGate, planMaze } from '../mazes'
import { SUITS } from '../wardrobe'
import { bakeColors, mergeByColor } from '../eras'

/** まよいの みやの 記録（セーブ）：地方の 番号 → ついた 回数・いちばん 速い 秒・さいごに ごほうびを もらった 日・ごほうびの 回数 */
export interface MazeLog { n: number; best: number; day: number; got: number }

export const today = () => {
  const d = new Date()
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000)
}
/** セーブは 信用しない */
export function mazeLogOf(raw: unknown): Record<number, MazeLog> {
  const out: Record<number, MazeLog> = {}
  if (!raw || typeof raw !== 'object') return out
  const int = (v: unknown, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(hi, Math.round(v))) : 0)
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!MAZES[+k] || !v || typeof v !== 'object') continue
    const q = v as Record<string, unknown>
    if (int(q.n, 99999)) out[+k] = { n: int(q.n, 99999), best: Math.max(1, int(q.best, 86400)), day: int(q.day, today()), got: int(q.got, 9999) }
  }
  return out
}
/** もらった ごほうびの 数（1 つの 宮で 1 日 1 回）= ふくの ふえる めやす */
export const mazeDone = (w: World) => Object.values(w.mazeLog).reduce((a, m) => a + m.got, 0)

/** 箱庭を 読む 時：今日の 道で 建てる（とちゅうで 日が かわっても、つぎに 読むまで そのまま） */
export function mountMazes(this: World) {
  for (const o of this.mazeMesh.values()) {
    this.scene.remove(o)
    o.traverse((c) => (c as THREE.Mesh).geometry?.dispose())
  }
  this.mazeMesh.clear()
  this.mazeRun = null
  const day = today()
  // 敵の 城や 味方に なった 城と かさなる 所には 建てない
  const taken = [...this.freed, ...(this.stage.foeStart ? [this.stage.foeStart] : [])]
  this.mazes = (this.stage.mazes ?? []).filter((m) => !taken.some((f) => inMaze(m, f.x, f.z, 9)))
  for (const m of this.mazes) {
    const plan = planMaze(m, day)
    this.stage.obstacles.push(...plan.circles)
    const raw = buildMaze(m, plan, (c) => this.sharedLam(c), (c) => this.mazeGlow(c))
    const mesh = bakeColors(mergeByColor(raw), this.paintLam())
    raw.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
    this.scene.add(mesh)
    this.mazeMesh.set(m.tile, mesh)
  }
  this.navKey = ''
}

/** 毎フレーム：遠い 宮を かくす・旅人の 時間を はかる・まんなかに ついたら ごほうび */
export function updateMazes(this: World, dt: number) {
  if (!this.mazes.length) return
  const far = 24 + 16 * (this.view === 'walk' ? 1 : this.camZoom)
  for (const m of this.mazes) this.mazeMesh.get(m.tile)!.visible = inMaze(m, this.look.x, this.look.z, far)
  const h = this.hero
  if (!h.userMoved) return
  const at = this.mazes.find((m) => inMaze(m, h.x, h.z, this.mazeRun?.tile === m.tile ? 2.5 : -0.4))
  if (!at) {
    this.mazeRun = null
    return
  }
  if (!this.mazeRun) {
    this.mazeRun = { tile: at.tile, t: 0, done: false }
    this.bannerText = { name: MAZES[at.tile].name, sub: 'LOST SHRINE' }
    this.banner = 2.6
    this.onSfx('select')
  }
  const run = this.mazeRun
  if (run.done) return
  run.t += dt
  if (Math.hypot(h.x - at.x, h.z - at.z) > 1.7) return
  run.done = true
  const sec = Math.max(1, Math.round(run.t))
  const old = this.mazeLog[at.tile]
  const had = mazeDone(this)
  const day = today()
  const fresh = !old || day > old.day
  this.mazeLog[at.tile] = { n: (old?.n ?? 0) + 1, best: old ? Math.min(old.best, sec) : sec, day: fresh ? day : old.day, got: (old?.got ?? 0) + (fresh ? 1 : 0) }
  const y = h.group.position.y
  this.burst(at.x, y + 2, at.z, 'spark', 26, 4)
  this.burst(at.x, y + 1.4, at.z, 'coin', 10, 3)
  this.onSfx('win')
  const time = `${sec}びょう`
  if (fresh) {
    // その日 はじめて：コインと、たまごか ごちそう
    const coins = old ? 120 : 400
    this.coins += coins
    if (Math.random() < 0.4 && this.eggs.length < 5) this.layEgg(at.x + 1.3, at.z + 0.6, [], 45, this.stageEggKind(at.x, at.z), true, Math.random() < 0.3)
    else for (const k of [0, 1, 2]) this.dropFood(at.x + Math.cos(k * 2.1) * 1.4, at.z + Math.sin(k * 2.1) * 1.4, 1.2, 'sweet')
    this.say(`${MAZES[at.tile].name}の まんなかに ついた！ ${time}・コイン +${coins}`)
  } else this.say(`${MAZES[at.tile].name}を ぬけた！ ${time}${sec < old.best ? '・さいこう きろく！' : `（さいこう ${old.best}びょう）`}`)
  const suit = fresh ? SUITS.find((s) => s.need === had + 1) : undefined
  if (suit) {
    this.say(`あたらしい ふく「${suit.name}」を てに いれた！（きせかえ で きがえられる）`)
    this.wearSuit(suit.id)
  }
  this.save()
}

/** 画面の 上の 1 行（中に いる 間だけ） */
export function mazeLine(this: World) {
  const r = this.mazeRun
  if (!r) return ''
  const best = this.mazeLog[r.tile]?.best
  if (r.done) return `${MAZES[r.tile].name}：まんなかに ついた！`
  return `あかりの とうへ：${Math.floor(r.t)}びょう${best ? `（さいこう ${best}）` : ''}`
}

/** ちずの 一覧 */
export function mazeList(this: World) {
  return this.mazes.map((m) => ({ tile: m.tile, name: MAZES[m.tile].name, log: this.mazeLog[m.tile], fresh: (this.mazeLog[m.tile]?.day ?? 0) < today() }))
}

/** 入口の 前へ ひとっとび */
export function goMaze(this: World, tile: number) {
  const m = this.mazes.find((q) => q.tile === tile)
  if (!m) return
  this.mazeRun = null
  const e = mazeGate(m, 0, 2.4)
  this.heroTo(e.x, e.z)
  this.hero.faceTo(m.x, m.z)
  this.walk.yaw = this.walk.yawTo = Math.atan2(-e.dx, -e.dz)
  this.onSfx('warp')
}
