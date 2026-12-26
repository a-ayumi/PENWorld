/**
 * お店の「ためす」の 間だけ 出る 小さな 帯：のこり 時間と「もとに もどす」。おわったら お店への 入口（20 秒で きえる）。
 * 文字は textContent だけで 入れる
 */
import './fitbar.css'
import type { World } from './world/World'
import { SUIT_PACKS } from './packs'

export function initFitBar(world: World) {
  const bar = document.createElement('div')
  bar.id = 'fit-bar'
  bar.hidden = true
  bar.setAttribute('role', 'status')
  const text = document.createElement('span')
  const main = document.createElement('button')
  const close = document.createElement('button')
  main.type = close.type = 'button'
  close.className = 'sub'
  close.textContent = 'とじる'
  bar.append(text, main, close)
  document.body.append(bar)
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'click'] as const) bar.addEventListener(t, (e) => e.stopPropagation())

  /** いま 出して いる 物：ためして いる パック / おわった お知らせを けす 時刻 */
  let id = ''
  let until = 0
  let stopped = false
  let shown = ''
  const hide = () => {
    until = 0
    bar.hidden = true
  }
  main.addEventListener('click', () => {
    if (world.fit) {
      stopped = true
      world.endFit()
    } else {
      hide()
      world.onShop?.()
    }
  })
  close.addEventListener('click', hide)

  const name = () => SUIT_PACKS.find((p) => p.id === id)?.name ?? ''
  return {
    tick() {
      const f = world.fit
      if (f) {
        id = f.id
        const s = Math.ceil(f.t)
        const line = `おためし「${name()}」 のこり ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
        if (line === shown && !bar.hidden) return
        text.textContent = shown = line
        main.textContent = 'もとに もどす'
        main.className = 'sub'
        close.hidden = true
        bar.hidden = false
        // 読み上げは はじめと おわりだけ（1 秒ごとに 読まない）
        bar.setAttribute('aria-live', 'off')
      } else if (id) {
        const bought = world.ownSuits.includes(id)
        if (bought || stopped || !world.onShop) hide()
        else {
          bar.setAttribute('aria-live', 'polite')
          text.textContent = `「${name()}」の おためしは ここまで。もとの 見た目に もどります`
          main.textContent = 'お店を みる'
          main.className = ''
          close.hidden = false
          until = performance.now() + 20000
        }
        id = shown = ''
        stopped = false
      } else if (until && performance.now() > until) hide()
    },
  }
}
