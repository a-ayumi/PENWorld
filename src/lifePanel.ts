/**
 * いのちの あかりの 画面（#life-panel）：ひかりに ふれると その 子の 一生、だいに ふれると ともした 子の ならび。
 * 文字は textContent だけで 入れる（名前や きろくは セーブから 来る）。
 */
import './life.css'
import type { World } from './world/World'
import { portraitFor, variantOf } from './world/monsters'
import { FLAME, LAMPS, kindName, type LifeOpen, type LifeRec } from './world/parts/lights'

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}
/** 箱庭の 1 分 = 1 さい */
const years = (sec: number) => `${Math.floor(sec / 60)}さい`

export function initLifePanel(world: World) {
  const panel = el('section')
  panel.id = 'life-panel'
  panel.hidden = true
  panel.setAttribute('aria-label', 'いのちの あかり')
  const top = el('div', 'lf-top')
  const title = el('h2')
  const close = el('button', 'lf-close', 'とじる')
  close.type = 'button'
  top.append(title, close)
  const body = el('div')
  panel.append(top, body)
  document.body.append(panel)

  const hide = () => {
    panel.hidden = true
  }
  close.addEventListener('click', hide)
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'click'] as const) panel.addEventListener(t, (e) => e.stopPropagation())
  window.addEventListener('keydown', (e) => {
    if (panel.hidden || e.key !== 'Escape') return
    e.stopImmediatePropagation()
    hide()
  }, true)

  const button = (text: string, run: () => void, main = false) => {
    const b = el('button', main ? 'lf-btn main' : 'lf-btn', text)
    b.type = 'button'
    b.addEventListener('click', run)
    return b
  }
  const face = (r: LifeRec) => {
    const src = portraitFor(r.sp, variantOf(r.seed, r.rare))
    const c = el('canvas', 'lf-face')
    c.width = src.width
    c.height = src.height
    c.getContext('2d')!.drawImage(src, 0, 0)
    c.style.borderColor = FLAME[r.bias]
    c.setAttribute('aria-hidden', 'true')
    return c
  }

  /** 一生：顔・なまえ・としと できごと・数 */
  function story(r: LifeRec) {
    const head = el('div', 'lf-head')
    const who = el('div')
    who.append(el('b', undefined, `${r.rare ? '★' : ''}${r.name}`), el('span', undefined, `${kindName(r.sp)}・${years(r.age)}まで いきた`))
    if (r.by) who.append(el('span', undefined, `${r.by}の あかりを うけついだ 子`))
    head.append(face(r), who)
    const list = el('ol', 'lf-life')
    for (const [t, s] of r.ev) {
      const li = el('li')
      li.append(el('time', undefined, years(t)), el('span', undefined, s))
      list.append(li)
    }
    const n = r.n
    const sum = [n.mats && `はこんだ しざい ${n.mats}`, n.wins && `かち ${n.wins}`, n.meals && `とどけた ごはん ${n.meals}`, n.heals && `なおした けが ${n.heals}`, n.pats && `なでられた ${n.pats}`].filter(Boolean).join('・')
    body.append(head, list)
    if (sum) body.append(el('p', 'lf-sum', sum))
  }

  /** ランタンに うつした あと：どの だいへ はこぶか */
  function where(r: LifeRec) {
    title.textContent = 'どこに ともす？'
    body.replaceChildren(el('p', 'lf-note', `${r.name}の ひかりは ランタンの なか。ともした ところで、つぎに うまれる 子が かわる。`))
    LAMPS.forEach((l, i) => {
      const b = button('', () => {
        world.life.goal = i
        hide()
      })
      b.classList.add('lf-place')
      b.append(el('b', undefined, l.name), el('span', undefined, r.pet ? `いまの ペットに ${{ power: 'ちから', guard: 'まもり', spirit: 'こころ' }[l.bias]}が つたわる` : `→ ${l.child}`))
      body.append(b)
    })
    panel.scrollTop = 0
  }

  function open(o: LifeOpen) {
    body.replaceChildren()
    if (o.kind === 'light') {
      const l = world.life.wait[o.i]
      if (!l) return
      title.textContent = `${l.rec.name}の いっしょう`
      story(l.rec)
      body.append(
        button('ランタンに うつす', () => {
          // ひらいて いる 間に 自分で だいへ いった 時は 何も しない
          const i = world.life.wait.indexOf(l)
          if (i >= 0 && world.takeLight(i)) where(l.rec)
          else hide()
        }, true),
        button('そっと しておく', hide),
      )
    } else if (o.kind === 'rec') {
      title.textContent = `${o.rec.name}の いっしょう`
      story(o.rec)
    } else {
      const lamp = world.life.lamps[o.i]
      const spec = LAMPS[o.i]
      if (!lamp) return
      title.textContent = spec.name
      const r = world.life.carry
      if (r) {
        body.append(
          el('p', 'lf-note', r.pet ? `${r.name}の おもいが いまの ペットに つたわる。` : `ここに ともすと、つぎに ${spec.child}が うまれる。`),
          button(`${r.name}の あかりを ともす`, () => {
            if (world.life.carry === r) world.lightLamp(o.i, r, true)
            hide()
          }, true),
          button('ほかの だいに する', () => where(r)),
        )
      } else body.append(el('p', 'lf-note', `ここに ひかりを ともすと、つぎに ${spec.child}が うまれる。`))
      if (lamp.recs.length) body.append(el('h3', undefined, `ここに ともる あかり ${lamp.recs.length}`))
      else body.append(el('p', 'lf-note', 'まだ だれの あかりも ともっていない。'))
      for (const q of [...lamp.recs].reverse()) {
        const b = button('', () => {
          open({ kind: 'rec', rec: q })
          body.append(button('もどる', () => open(o)))
        })
        b.classList.add('lf-row')
        const t = el('div')
        t.append(el('b', undefined, q.name), el('span', undefined, `${kindName(q.sp)}・${years(q.age)}`))
        b.append(face(q), t)
        body.append(b)
      }
    }
    panel.scrollTop = 0
    panel.hidden = false
  }
  world.onLife = open
}
