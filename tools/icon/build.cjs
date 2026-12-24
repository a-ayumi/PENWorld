// アプリの アイコンを つくる（ランタンの 中の 小さな 町と、輪の ある 星）。usage: node tools/icon/build.cjs
const { chromium } = require('playwright')
const fs = require('fs'), path = require('path')
const root = path.join(__dirname, '../..')
// まどの 中は 1 目 = 1 の ドット絵（22×20）。文字 = 色
const COLORS = { '.': '#1f3348', '-': '#2c4a5c', s: '#fff3c4', o: '#f2b134', g: '#5f8f5a', d: '#3f6b4c', r: '#c4553d', w: '#efe6d2', y: '#ffd166', b: '#7a4a32', k: '#1f2a33' }
const PIC = `
......................
..s........s..........
...........s.......s..
.........o.s.o........
.......ooosssoo.......
......o.sssssss.o.....
.......ooosssooo......
.........o.s.o........
....s......s..........
..................s...
..........s...........
.........rr...........
........rrrr....d.....
----...rrrrrr..ddd..--
------.wwwwww..ddd.---
-----g.wyywbw.ddddd---
--ggggggyyybwgggbgggg-
gggggggwwwwbwgggbggggg
ggddggggggggggggggddgg
dddddddddddddddddddddd`.trim().split('\n')
let px = ''
PIC.forEach((row, y) => { for (let x = 0; x < 22;) { let n = 1; while (row[x + n] === row[x] && x + n < 22) n++; if (row[x] !== '.') px += `<rect x="${21 + x}" y="${25 + y}" width="${n}" height="1" fill="${COLORS[row[x]]}"/>`; x += n } })
const art = `
  <path d="M21 13a11 9 0 0 1 22 0" fill="none" stroke="#d9cba8" stroke-width="2.4"/>
  <rect x="27" y="2.6" width="10" height="3.6" rx="1.2" fill="#f2b134"/>
  <path d="M27 10h10l1 3H26z" fill="#1f4f53"/>
  <path d="M23 13h18l9 6H14z" fill="#3a8387"/>
  <rect x="13" y="19" width="38" height="2.6" fill="#1f4f53"/>
  <rect x="15" y="21.6" width="34" height="33" fill="#2f6f73"/>
  <rect x="17.4" y="21.6" width="29.2" height="33" fill="#efe6d2"/>
  <rect x="19.6" y="23.6" width="24.8" height="22.8" rx="1" fill="#2b2d2f"/>
  <rect x="21" y="25" width="22" height="20" fill="${COLORS['.']}"/>
  <g shape-rendering="crispEdges">${px}</g>
  <rect x="21" y="48.6" width="4" height="4" rx="2" fill="#f2b134"/><rect x="27.4" y="48.8" width="9.4" height="3.6" rx=".8" fill="#f2b134"/><rect x="39.4" y="48.8" width="3.6" height="3.6" rx=".8" fill="#2f6f73"/>
  <path d="M13.6 54.6h36.8l1.6 4.4H12z" fill="#1f4f53"/>`
const svg = (rx, k = 1) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${rx}" fill="#1d1a17"/><g transform="translate(${32 - 32 * k} ${32 - 31 * k}) scale(${k})">${art}</g></svg>`
;(async () => {
  const icons = path.join(root, 'public/icons')
  fs.writeFileSync(path.join(icons, 'icon.svg'), svg(14, 0.94) + '\n')
  const b = await chromium.launch()
  const shot = async (file, size, s) => {
    const p = await b.newPage({ viewport: { width: size, height: size } })
    await p.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${s}`)
    await p.screenshot({ path: file, omitBackground: !s.includes('rx="0" fill="#1d1a17"') })
    await p.close()
  }
  await shot(path.join(icons, 'icon-192.png'), 192, svg(14, 0.94))
  await shot(path.join(icons, 'icon-512.png'), 512, svg(14, 0.94))
  await shot(path.join(icons, 'maskable-512.png'), 512, svg(0, 0.76))
  // iOS は 角まる・透明なし
  await shot(path.join(root, 'ios/App/Resources/AppIcon.png'), 1024, svg(0, 0.94))
  fs.copyFileSync(path.join(root, 'ios/App/Resources/AppIcon.png'), path.join(root, 'ios/App/Resources/Assets.xcassets/AppIcon.appiconset/AppIcon.png'))
  await b.close()
})()
