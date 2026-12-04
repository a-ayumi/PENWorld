/**
 * 住民どうしの ふきだし会話（掛け合いペア生成）。Three.js 非依存。
 * 天気・夜・おまつり・時代・役割に応じて、2 匹の 短い 掛け合いを 返す。
 */
export interface ChatCtx {
  weather: 'sun' | 'cloud' | 'rain' | 'snow' | 'ember'
  night: boolean
  festival: boolean
  era: number
  roleA: string
  roleB: string
  fav: boolean
}

type Pair = [string, string]

const DAILY: Pair[] = [
  ['いい てんき！', 'おさんぽ びよりだね'],
  ['おなか すいた〜', 'ごはん まだかな'],
  ['なにしてるの？', 'ちょっと ひといき'],
  ['いっしょに あそぼ！', 'いいよ！'],
  ['きょうも げんき？', 'ばっちり！'],
  ['そら ひろいね', 'きもちいい〜'],
  ['ねぇねぇ', 'なあに？'],
  ['ふふっ', 'なにか いいこと？'],
]

const RAIN: Pair[] = [
  ['あめ だね…', 'やねの した いく？'],
  ['ぷるぷる ぬれる', 'あまやどり しよ'],
  ['あめ おちつくね', 'しとしと〜'],
]

const SNOW: Pair[] = [
  ['つめたいね！', 'ゆきだるま つくろ'],
  ['まっしろ だ！', 'はしゃいじゃうね'],
  ['さむいね〜', 'くっついて よっか'],
]

const NIGHT: Pair[] = [
  ['ほし きれい…', 'いつまでも みちゃう'],
  ['もう ねむい〜', 'おやすみ また あした'],
  ['よるの まち すき', 'あかりが あたたかいね'],
]

const FEST: Pair[] = [
  ['おまつり だ！', 'わっしょい！'],
  ['にぎやか だね！', 'たのしい〜！'],
]

const ERA_MID: Pair[] = [
  ['おおきな まちだね', 'みんなで そだてたよ'],
  ['しろ りっぱだね！', 'もっと 大きくしよう'],
]

const ERA_HIGH: Pair[] = [
  ['きかい すごいね！', 'ピカピカ だ〜'],
  ['みらいの まちみたい', 'わくわく するね'],
]

const ROLE: Record<string, Pair[]> = {
  builder: [
    ['かべ つむよ！', 'がんばって！'],
    ['しざい たりる？', 'まだまだ はこぶよ'],
  ],
  cook: [
    ['いい におい！', 'もうすぐ できるよ'],
    ['おなか ペコペコ', 'まかせて！'],
  ],
  guard: [
    ['いじょう なし！', 'たのもしいね'],
    ['まちは まもるよ', 'ありがとう！'],
  ],
  farmer: [
    ['みのってきたよ', 'おいしそう！'],
  ],
}

const FAV_PAIR: Pair[] = [
  ['みてて くれてる！', 'えへへ うれしいね'],
  ['きょうも がんばる！', 'おうえん してるよ'],
]

const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)]

/** 状況に合った 2 匹の 掛け合い `[A のひとこと, B のかえし]` を選ぶ */
export function pickChatPair(ctx: ChatCtx): Pair {
  const pool: Pair[] = []
  if (ctx.festival) pool.push(...FEST, ...FEST)
  if (ctx.weather === 'rain') pool.push(...RAIN, ...RAIN)
  else if (ctx.weather === 'snow') pool.push(...SNOW, ...SNOW)
  if (ctx.night) pool.push(...NIGHT, ...NIGHT)
  if (ctx.era >= 7) pool.push(...ERA_HIGH)
  else if (ctx.era >= 4) pool.push(...ERA_MID)
  if (ROLE[ctx.roleA]) pool.push(...ROLE[ctx.roleA])
  if (ROLE[ctx.roleB]) pool.push(...ROLE[ctx.roleB])
  if (ctx.fav) pool.push(...FAV_PAIR)
  // 日常会話も混ぜる
  pool.push(pick(DAILY), pick(DAILY))
  return pick(pool)
}
