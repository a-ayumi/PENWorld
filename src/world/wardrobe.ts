/**
 * 旅人の ふく（見た目だけ）。もとの 絵の 青みどりの マントを 染めなおし、`paint` で 小物を 描きたす。
 * まよいの みやで ごほうびを もらうと ふえる（`need` = ごほうびの 数。1 つの 宮で 1 日 1 回）。
 * せかいパックの ふくは `Pack.suits`（もって いる 間だけ）
 */
import { SUIT_PACKS } from '../packs'

export interface Frame {
  /** コマの 左上と 大きさ・頭の てっぺん（コマの 中） */
  x: number; y: number; w: number; h: number; headX: number; headY: number
  pose: number
  back: boolean
}
export interface Suit {
  id: string
  name: string
  /** マントの 色（色相 0〜1・あざやかさ・明るさの 倍率） */
  dye: [number, number, number] | null
  need?: number
  paint?: (g: CanvasRenderingContext2D, f: Frame) => void
}
export const SUITS: Suit[] = [
  { id: 'plain', name: 'もりの マント', dye: null },
  { id: 'scarlet', name: 'ゆうやけの マント', dye: [0.02, 0.62, 1.1], need: 1 },
  { id: 'navy', name: 'よぞらの マント', dye: [0.63, 0.5, 1.0], need: 2 },
  { id: 'gold', name: 'むぎほの マント', dye: [0.11, 0.62, 1.35], need: 3 },
  { id: 'snow', name: 'しろかげの マント', dye: [0.6, 0.12, 1.9], need: 5 },
  { id: 'violet', name: 'まじゅつしの マント', dye: [0.78, 0.45, 1.05], need: 8 },
  { id: 'black', name: 'まよいびとの マント', dye: [0.7, 0.1, 0.55], need: 12 },
]
/** えらぶ 画面に ならべる ふく（パックの ふくは もって いる 時だけ） */
export const allSuits = (own: string[]) => [...SUITS, ...SUIT_PACKS.filter((p) => own.includes(p.id)).flatMap((p) => p.suits ?? [])]
/** パックの ふくも ふくめて。番号は `<パック>:<ふく>` */
export function suitOf(id: string, done: number, own: string[], fit?: string): Suit {
  const pack = SUIT_PACKS.find((p) => id.startsWith(p.id + ':'))
  if (pack && (own.includes(pack.id) || fit === pack.id)) return pack.suits?.find((s) => s.id === id) ?? SUITS[0]
  const s = SUITS.find((q) => q.id === id)
  return s && done >= (s.need ?? 0) ? s : SUITS[0]
}

/** 絵 1 まい（3×2 の 6 コマ）を その ふくに */
export function dressSheet(img: HTMLImageElement, suit: Suit, back: boolean) {
  const cv = document.createElement('canvas')
  cv.width = img.naturalWidth
  cv.height = img.naturalHeight
  const g = cv.getContext('2d', { willReadFrequently: true })!
  g.drawImage(img, 0, 0)
  const d = g.getImageData(0, 0, cv.width, cv.height)
  const p = d.data
  if (suit.dye) {
    const [hue, sat, light] = suit.dye
    for (let i = 0; i < p.length; i += 4) {
      const [r, gr, b] = [p[i], p[i + 1], p[i + 2]]
      const hi = Math.max(r, gr, b)
      const lo = Math.min(r, gr, b)
      // 青みどり（緑と 青が 赤より 強い）だけ。うしろ姿は マントの かげの こい 青も（ズボンは もっと 灰色）
      if (!p[i + 3] || hi - lo < 12 || r > gr || r > b || (gr < b * 0.8 && !(back && b - r > 32))) continue
      const l = Math.min(0.92, ((hi + lo) / 510) * light)
      const a = sat * Math.min(l, 1 - l)
      const f = (n: number) => {
        const k = (n + hue * 12) % 12
        return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
      }
      ;[p[i], p[i + 1], p[i + 2]] = [f(0), f(8), f(4)]
    }
    g.putImageData(d, 0, 0)
  }
  if (suit.paint) {
    const w = cv.width / 3
    const h = cv.height / 2
    for (let pose = 0; pose < 6; pose++) {
      const x = (pose % 3) * w
      const y = Math.floor(pose / 3) * h
      // 頭の てっぺん：いちばん 上の 不透明な 行の まんなか（手に もつ ランタンが 上に くる 時は 左がわ = 体の 上だけ 見る）
      let headY = -1
      let sum = 0
      let n = 0
      for (let j = 0; j < h && headY < 0; j++) for (let i = Math.floor(w * 0.2); i < w * 0.62; i++) if (p[((y + j) * cv.width + x + i) * 4 + 3] > 200) {
        headY = j
        sum += i
        n++
      }
      g.save()
      g.beginPath()
      g.rect(x, y, w, h)
      g.clip()
      g.translate(x, y)
      suit.paint(g, { x, y, w, h, headX: n ? Math.round(sum / n) : w / 2, headY: Math.max(0, headY), pose, back })
      g.restore()
    }
  }
  return cv
}
