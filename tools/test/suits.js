// 旅人の ふくの パック：もって いない → きられない / ためす → もどる / 買う → きる / 返金 → もとの マント（パック 入りの ビルドだけ）
const T = window.__pulsar.suitTools
const all = T.all().map((s) => s.id)
if (!all.some((id) => id.startsWith('isho:'))) return 'いしょうばこが 無い'
const out = []
const ok = (name, cond, more = '') => out.push(`${cond ? 'ok' : 'NG'} ${name} ${more}`)
ok('番号が かさならない', new Set(all).size === all.length, all.length)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const chips = () => {
  const b = document.querySelector('#dress')
  b.click()
  const t = [...document.querySelectorAll('#suit-list .chip')].map((c) => [c.textContent, c.getAttribute('aria-pressed'), c.disabled])
  b.click()
  return t
}
w.setPacks([]); w.onShop = () => { window.__shop = 1 }
w.wearPack('isho'); ok('もって いない ふくは きられない', w.suit === 'plain')
ok('お店への 入口', chips().some((c) => c[0] === 'ほかの ふくを みる'))
ok('まだの ふくは えらべない', chips().filter((c) => c[2]).length === 6)
w.tryPack('isho'); ok('ためす', w.fitSuit() === 'isho:kitsune' && w.suit === 'plain')
w.tickFit(31); ok('つぎの ふく', w.fitSuit() === 'isho:hoshiyomi')
await sleep(600); ok('帯', /いしょうばこ/.test(document.getElementById('fit-bar').textContent))
w.save(); ok('ためす 間は セーブしない', JSON.parse(localStorage.getItem('pulsar-save-v1')).suit === 'plain')
w.tickFit(200); ok('もどる', !w.fit && !w.fitSuit())
w.tryPack('circus'); ok('町の パックでも', w.fitSuit() === 'circus:danin'); w.endFit()
w.tryPack('isho'); w.setPacks(['isho']); ok('ためして いる 間に 買うと きる', w.suit === 'isho:kitsune' && !w.fit)
ok('町は かわらない', !w.ownPacks.length && !w.theme.town)
w.wearSuit('isho:ryu'); const now = chips(); ok('えらべる', now.some((c) => c[0] === 'ちびりゅうの ころも' && c[1] === 'true'), JSON.stringify(now.map((c) => c[0])))
w.setPacks([]); ok('返金で もとの マント', chips()[0][1] === 'true')
w.setPacks(['circus']); w.wearPack('circus'); ok('サーカスで だんいん', w.suit === 'circus:danin' && w.theme.town === 'circus')
for (const j of [null, 5, 'nazo', '__proto__', {}]) { w.wearPack(j); w.tryPack(j) }
ok('へんな 番号', w.suit === 'circus:danin' && !w.fit)
return out
