/**
 * いのちの あかりの 画面（#life-panel）：ひかりに ふれると その 子の 一生、だいに ふれると ともした 子の ならび。
 * 文字は textContent だけで 入れる（名前や きろくは セーブから 来る）。
 */
import './life.css'
import type { World } from './world/World'
import { portraitFor, variantOf } from './world/monsters'
import { LOOKS, LOOK_AT } from './world/character'
import { PACKS } from './packs'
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
      b.append(el('b', undefined, l.name), el('span', undefined, r.pet ? `いまの ペットに ${{ power: 'ちから', guard: 'まもり', spirit: 'こころ' }[l.bias]}が つたわる` : `→ ${l.child}`), el('span', undefined, `まちは「${LOOKS[i].name}」に ちかづく`))
      body.append(b)
    })
    panel.scrollTop = 0
  }

  /** 5 つの すがたの つよさの 棒（いまの すがたは 色つき） */
  function gauges(mark = -1) {
    const p = world.lookPoints()
    const box = el('div', 'lf-looks')
    LOOKS.forEach((l, i) => {
      const row = el('div', i === world.life.look.k ? 'now' : '')
      const bar = el('i')
      bar.style.width = `${Math.min(100, (p[i] / LOOK_AT[2]) * 100)}%`
      bar.style.background = l.flag
      const track = el('span', 'lf-bar')
      track.append(bar)
      row.append(el('b', undefined, l.name), track, el('small', undefined, LAMPS[i].name + (i === mark ? '（ここ）' : '')))
      box.append(row)
    })
    return box
  }

  /** 町の すがた：いま どんな 町か・なぜか・どうすると かわるか */
  function town() {
    const k = world.life.look
    title.textContent = k.k < 0 ? 'まちの すがた' : `${LOOKS[k.k].name}の まち ${'◆'.repeat(k.lv)}${'◇'.repeat(3 - k.lv)}`
    if (k.k >= 0) body.append(el('p', 'lf-note', `${LOOKS[k.k].desc}。${LOOKS[k.k].effect}。`))
    else body.append(el('p', 'lf-note', 'まだ どの すがたにも なっていない。'))
    body.append(gauges(), el('p', 'lf-note', 'いのちの あかりを ともした だいと、すんでいる 子の しごとで、まちの やねや かざりが かわっていく。ちがう だいに ともしつづけると、べつの すがたに なる。'))
  }

  /** ほかの 地方の 城の 一覧：だんかい・街道の できぐあい。つながって いれば 旅人が 行ける */
  function castles() {
    const list = world.castleList()
    if (!list.length) return
    body.append(el('h3', undefined, 'みちで つながる しろ'))
    for (const c of list) {
      const b = button('', () => {
        world.goCastle(c.tile)
        hide()
      })
      b.classList.add('lf-place')
      b.disabled = !c.linked
      const state = c.owner === 'foe' ? 'てきの ものに なっている' : c.owner === 'none' ? 'まだ きょてんを とっていない' : !c.lv ? 'きょてんを とった。もうすぐ しろが たつ' : c.linked ? 'みちが つながっている' : `みちを つくっている（あと ${c.left} マス）`
      b.append(el('b', undefined, `${c.place}${c.lv ? `「${c.name}」` : ''}`), el('span', undefined, `${c.lv ? '◆'.repeat(c.lv) + '◇'.repeat(4 - c.lv) + ' ' : ''}${state}`))
      if (c.linked) b.append(el('span', undefined, '→ みに いく'))
      else if (c.lv) {
        const bar = el('i')
        bar.style.width = `${c.road * 100}%`
        bar.style.background = '#d8c08a'
        const track = el('span', 'lf-bar')
        track.append(bar)
        b.append(track)
      }
      body.append(b)
    }
  }

  /** せかいパック（もって いる 時だけ）：町と てきの 着せかえ */
  function themes() {
    for (const p of PACKS.filter((q) => world.ownPacks.includes(q.id))) {
      const town = world.theme.town === p.id
      const foe = world.theme.foe === p.id
      body.append(el('h3', undefined, `せかいパック「${p.name}」`), el('p', 'lf-note', `${p.town.desc}。みためだけが かわり、つよさや めぐみは おなじ。`))
      body.append(button(town ? 'まちを もとに もどす' : `まちを「${p.town.name}」に する`, () => {
        world.setTheme({ town: town ? '' : p.id })
        open({ kind: 'town' })
      }, !town))
      body.append(button(foe ? 'てきを もとに もどす' : 'てきも パックの すがたに する', () => {
        world.setTheme({ foe: foe ? '' : p.id })
        open({ kind: 'town' })
      }))
    }
  }

  /** まだ もって いない パックが あれば、アプリの お店へ */
  function shop() {
    if (!world.onShop || PACKS.every((p) => world.ownPacks.includes(p.id))) return
    body.append(button('ほかの まちなみを みる（せかいパック）', () => {
      hide()
      world.onShop?.()
    }))
  }

  function castle(tile: number) {
    const c = world.castleList().find((o) => o.tile === tile)
    const op = world.outposts.find((o) => o.tile === tile)
    if (!c) return
    const s = world.castleSpec(tile)
    title.textContent = `${c.name} ${'◆'.repeat(c.lv)}${'◇'.repeat(4 - c.lv)}`
    if (op && s) body.append(el('p', 'lf-note', `${s.desc}。${op.owner === 'foe' ? 'いまは てきの もの。' : ''}`))
    body.append(el('p', 'lf-note', (c.lv === 4 ? 'かんせいした しろは てきに とられない。' : '') + (c.linked ? 'まちと みちで つながっている。めぐみが 2ばい とどき、なかまが たびに くる。' : c.lv ? `まちからの みちは あと ${c.left} マス。つながると めぐみが 2ばいに なる。` : '')))
    // だれの 城でも えらべる（落とした てきの 城は かえられない）
    if (op && s) for (const p of PACKS.filter((q) => world.ownPacks.includes(q.id))) {
      const on = world.theme.castles[tile] === p.id
      body.append(button(on ? 'もとの しろに もどす' : `「${p.castle.name}」に する`, () => {
        const next = { ...world.theme.castles }
        if (on) delete next[tile]
        else next[tile] = p.id
        world.setTheme({ castles: next })
        open({ kind: 'castle', tile })
      }))
    }
    if (c.linked) body.append(button('まちへ もどる', () => {
      world.goCastle(-1)
      hide()
    }, true))
    castles()
  }

  function open(o: LifeOpen) {
    body.replaceChildren()
    if (o.kind === 'town') {
      town()
      themes()
      shop()
      castles()
    } else if (o.kind === 'castle') castle(o.tile)
    else if (o.kind === 'light') {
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
      body.append(el('h3', undefined, `まちが「${LOOKS[o.i].name}」の すがたに ちかづく`), gauges(o.i))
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
