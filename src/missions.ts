/**
 * 季節・実績（バッジ）。
 * World は出来事のたびに `stat(key)` で数を足し、1 秒ごとに `BadgeBook.check()` へ渡す（画面は ずかんの 中）。
 * ここは three.js に依存しない（データの定義と判定だけ）。
 */

// ================= 季節 =================
export type Season = 'spring' | 'summer' | 'autumn' | 'winter'
export const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter']
export const isSeason = (v: unknown): v is Season => typeof v === 'string' && (SEASONS as string[]).includes(v)

export const SEASON_INFO: Record<Season, { name: string; event: string; msg: string; egg: string; color: string }> = {
  spring: { name: 'はる', event: 'おはなみ', msg: 'はるが きた！ はなびらが まっている', egg: 'はるの かざりたまご', color: '#ffb3d1' },
  summer: { name: 'なつ', event: 'なつまつり', msg: 'なつが きた！ よるは ちょうちんが ともる', egg: 'なつの かざりたまご', color: '#ffd23f' },
  autumn: { name: 'あき', event: 'しゅうかくまつり', msg: 'あきが きた！ たべものが よく みのるよ', egg: 'あきの かざりたまご', color: '#ff9a3c' },
  winter: { name: 'ふゆ', event: 'ゆきまつり', msg: 'ふゆが きた！ ゆきが ふりやすくなる', egg: 'ふゆの かざりたまご', color: '#bfe3ff' },
}

/** 月から季節（北半球）：3-5 春 / 6-8 夏 / 9-11 秋 / 12-2 冬 */
export const seasonOfDate = (d: Date): Season => {
  const m = d.getMonth() + 1
  return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter'
}

/** いまの季節。URL に `?season=spring|summer|autumn|winter` を付けると固定できる（確認用） */
export function seasonNow(d: Date = new Date()): Season {
  try {
    const q = new URLSearchParams(location.search).get('season')
    if (isSeason(q)) return q
  } catch {
    /* noop */
  }
  return seasonOfDate(d)
}

// ================= 日付 =================
const pad = (n: number) => String(n).padStart(2, '0')
/** ローカル日付 YYYY-MM-DD */
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

// ================= 数え方 =================
/** 通算の数（出来事のたびに増える） */
export type Stats = Record<string, number>
/** いまの状態の値（ずかんの数、仲間の数など） */
export type Gauges = Record<string, number>

export const STAT_KEY = /^[a-z][a-z0-9_]{0,23}$/

// ================= 実績（バッジ）=================
export interface Badge { id: string; name: string; desc: string; coins: number; test: (s: Stats, g: Gauges) => boolean }
const at = (k: string, n: number) => (s: Stats) => (s[k] ?? 0) >= n
const gt = (k: string, n: number) => (_s: Stats, g: Gauges) => (g[k] ?? 0) >= n
export const ACHIEVEMENTS: Badge[] = [
  { id: 'firstFriend', name: 'はじめての なかま', desc: 'なかまが できた', coins: 20, test: at('friends', 1) },
  { id: 'firstEvolve', name: 'はじめての しんか', desc: 'なかまか ペットが しんかした', coins: 30, test: at('evolves', 1) },
  { id: 'firstHatch', name: 'たまごが かえった', desc: 'たまごを かえした', coins: 20, test: at('hatched', 1) },
  { id: 'firstHouse', name: 'わが家', desc: 'いえを 1けん かんせいさせた', coins: 30, test: at('houseDone', 1) },
  { id: 'rebirth', name: 'せだいこうたい', desc: 'ペットが つぎの だいに うまれかわった', coins: 80, test: at('rebirths', 1) },
  { id: 'dex10', name: 'ずかん 10しゅ', desc: 'なかまを 10しゅ あつめた', coins: 50, test: gt('dexOwned', 10) },
  { id: 'dex30', name: 'ずかん 30しゅ', desc: 'なかまを 30しゅ あつめた', coins: 150, test: gt('dexOwned', 30) },
  { id: 'dex49', name: 'ずかん コンプリート', desc: 'なかまを 49しゅ ぜんぶ あつめた', coins: 500, test: gt('dexOwned', 49) },
  { id: 'boss', name: 'ボスを たおした', desc: 'てきぐんの ボスを たおした', coins: 100, test: at('bosses', 1) },
  { id: 'army1', name: 'はじめての ぼうえい', desc: 'てきぐんを おいはらった', coins: 40, test: at('armies', 1) },
  { id: 'army10', name: 'むらの まもりがみ', desc: 'てきぐんを 10かい おいはらった', coins: 200, test: at('armies', 10) },
  { id: 'houses6', name: 'おおきな いえ', desc: 'いえ 6けんを すべて ぞうちくした', coins: 200, test: gt('houses4', 6) },
  { id: 'town', name: 'まちに なった', desc: 'むらを まちまで そだてた', coins: 60, test: gt('village', 2) },
  { id: 'castleTown', name: 'じょうかまち', desc: 'むらを じょうかまちまで そだてた', coins: 150, test: gt('village', 3) },
  { id: 'friends5', name: 'にぎやかな まち', desc: 'なかまが 5ひき そろった', coins: 80, test: gt('friends', 5) },
  { id: 'tier4', name: 'かんせいき', desc: 'いちばん そだった すがたに なった', coins: 100, test: gt('tier4', 1) },
  { id: 'trains50', name: 'トレーニング 50かい', desc: 'たくさん きたえた', coins: 60, test: at('trains', 50) },
  { id: 'wins30', name: '30しょう', desc: 'バトルに 30かい かった', coins: 80, test: at('wins', 30) },
  { id: 'meals30', name: 'ぐるめ', desc: 'ごはんを 30かい たべた', coins: 40, test: at('meals', 30) },
  { id: 'structs10', name: 'たてもの 10こ', desc: 'たてものを 10こ かんせいさせた', coins: 100, test: at('structs', 10) },
  { id: 'rich', name: 'おかねもち', desc: 'コインを あわせて 1000 ためた', coins: 100, test: at('earned', 1000) },
  { id: 'evolves10', name: 'しんかの たつじん', desc: '10かい しんかを みた', coins: 120, test: at('evolves', 10) },
  { id: 'fourSeasons', name: 'しきを あじわう', desc: 'はる・なつ・あき・ふゆ を すべて すごした', coins: 150, test: (s) => SEASONS.every((k) => (s[`seen_${k}`] ?? 0) >= 1) },
  { id: 'firstLight', name: 'あかりの つぎて', desc: 'のこされた ひかりを まちに ともした', coins: 60, test: at('lights', 1) },
  { id: 'firstOutpost', name: 'はじめての きょてん', desc: 'よその ちほうの きょてんを とった', coins: 60, test: at('outposts', 1) },
  { id: 'firstRoad', name: 'つながる みち', desc: 'よその ちほうの しろと みちが つながった', coins: 100, test: at('roads', 1) },
  { id: 'conquest', name: 'へいわを とりもどす', desc: 'てきの しろを おとした', coins: 200, test: at('conquests', 1) },
  { id: 'greatWork', name: 'だいこうじ', desc: 'まちの だいこうじを ひとつ おえた', coins: 100, test: at('works', 1) },
  // 色ちがい（べつの機能）が `world.stat('shiny')` を呼ぶと取れる
  { id: 'shiny', name: 'いろちがいを みつけた', desc: 'めずらしい いろの なかまを みつけた', coins: 150, test: at('shiny', 1) },
]

// ================= 進捗と保存 =================
const sane = (v: unknown, min: number, max: number, def: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : def)

/** もらった バッジと、さいごに 見た 季節。昔の セーブに ある 日替わりの おねがいの 項目は 読みとばす */
export class BadgeBook {
  badges: Record<string, string> = {}
  /** 最後に見た季節（変わった時にお知らせする） */
  season = ''

  /** 実績を調べる（あたらしく 取ったものを返す） */
  check(stats: Stats, g: Gauges, day: string): Badge[] {
    const got = ACHIEVEMENTS.filter((a) => !this.badges[a.id] && a.test(stats, g))
    for (const a of got) this.badges[a.id] = day
    return got
  }

  toJSON() {
    return { badges: this.badges, season: this.season }
  }

  /** セーブデータ・読み込んだコードは信用しない：形と範囲を検査して取り込む */
  static from(raw: unknown): BadgeBook {
    const b = new BadgeBook()
    if (!raw || typeof raw !== 'object') return b
    const d = raw as Record<string, unknown>
    if (isSeason(d.season)) b.season = d.season
    if (d.badges && typeof d.badges === 'object' && !Array.isArray(d.badges))
      for (const a of ACHIEVEMENTS) {
        const v = (d.badges as Record<string, unknown>)[a.id]
        if (typeof v === 'string') b.badges[a.id] = v.slice(0, 10)
      }
    return b
  }
}

/** セーブから通算の数を取り込む（キーの形と数の範囲を検査） */
export function sanitizeStats(raw: unknown): Stats {
  const out: Stats = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  let n = 0
  for (const [k, v] of Object.entries(raw)) {
    if (!STAT_KEY.test(k) || n >= 80) continue
    out[k] = sane(v, 0, 1e9, 0)
    n++
  }
  return out
}
