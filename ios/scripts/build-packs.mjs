// せかいパック（非公開）の 絵・フォント・目録を アプリに 入れる。usage: PACKS_DIR=../penworld-packs node ios/scripts/build-packs.mjs
// PACKS_DIR が 無ければ からっぽ（お店の 無い アプリ）。どちらの 時も XcodeGen 用の ios/project.packs.yml を つくる
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ios = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(ios, 'Packs')
rmSync(out, { recursive: true, force: true })
// からっぽでも 目録と フォルダは いつも おく（XcodeGen の optional は、無い ファイルの 参照を のこす）
for (const d of ['Art', 'Fonts', 'Shop']) mkdirSync(join(out, d), { recursive: true })
const root = process.env.PACKS_DIR ? resolve(join(ios, '..'), process.env.PACKS_DIR) : ''
const packs = []
if (root) {
  for (const d of readdirSync(root, { withFileTypes: true })) {
    const file = join(root, d.name, 'pack.json')
    if (!d.isDirectory() || !existsSync(file)) continue
    const pack = JSON.parse(readFileSync(file, 'utf8'))
    packs.push(pack)
    for (const [from, to] of [['widget/out/Art', 'Art'], ['widget/out/Fonts', 'Fonts'], ['shop', 'Shop']]) {
      // 旅人の ふく だけの パックには ウィジェットの 絵が 無い
      if (!pack.family && from !== 'shop') continue
      cpSync(join(root, d.name, from), join(out, to), { recursive: true })
    }
  }
  if (!packs.length) throw new Error(`せかいパックが 見つからない: ${root}`)
  for (const p of packs) for (const i of p.items) if (!existsSync(join(out, 'Shop', `${i.image}.png`))) throw new Error(`お店の 絵が 無い: ${i.image}`)
}
writeFileSync(join(out, 'packs.json'), JSON.stringify(packs))
// ウィジェットの フォントは Info.plist に 名前が いる
const fonts = readdirSync(join(out, 'Fonts')).sort()
const spec = readFileSync(join(ios, 'project.yml'), 'utf8')
const key = '        UIAppFonts:\n'
if (!spec.includes(key)) throw new Error('project.yml に UIAppFonts が 無い')
writeFileSync(join(ios, 'project.packs.yml'), spec.replace(key, key + fonts.map((f) => `          - ${f}\n`).join('')))
console.log(`==> せかいパック：${packs.map((p) => p.id).join(', ') || 'なし'}（フォント ${fonts.length}）`)
