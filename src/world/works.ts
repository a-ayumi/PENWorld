/**
 * 町の 大工事（2026-12-25）：住民が じっくり 時間を かけて つくる、大きな 名所 3 つの 形。
 * コインの 行き先と、ながめる 楽しみの ため。つよさには ひびかない。
 * 4 だんかいで 育ち（step 0 = じならし … 4 = 完成）、とちゅうの 姿も 1 つずつ つくる。
 * 大きさは 家と 同じ 1.5 倍の 箱の 中（mountStruct）。色は 町の 時代・すがた・せかいパックの 屋根と 旗の 色（style）。
 * 動く 部品の 名前：float = うかぶ 島 / gear = はぐるま / hour・minute = とけいの はり / balloon = ききゅう。動かすのは parts/works.ts
 */
import * as THREE from 'three'
import { Parts, glowMat } from './character'
import { mergeStatic } from './eras'
import { tree } from './flora'
import type { BuildStyle, StructKind } from './structures'

export type WorkKind = 'skygarden' | 'bigclock' | 'balloon'
export const WORKS: Record<WorkKind, { steps: [string, string, string, string]; done: string }> = {
  skygarden: {
    steps: ['みずの うけざらが できた', 'いわの しまが うかびはじめた', 'しまに くさが はえた', 'そらの にわが かんせい'],
    done: 'うかぶ しまから みずが おちてくる。みのった 実も ときどき ふってくる',
  },
  bigclock: {
    steps: ['どだいと とびらが できた', 'とうが たかく のびた', 'はぐるまが のった', 'おおどけいが かんせい'],
    done: 'ほんとうの じかんで はりが すすみ、1じかんごとに かねが なる',
  },
  balloon: {
    steps: ['はしらが たった', 'のりばが できた', 'ぬのが とどいた', 'ききゅうの みなとが かんせい'],
    done: 'ききゅうが まちの そらを ひとまわりして、おみやげを もってかえる',
  },
}
export const isWork = (k: StructKind): k is WorkKind => Object.prototype.hasOwnProperty.call(WORKS, k)

type Lam = (c: string) => THREE.Material
const named = <T extends THREE.Object3D>(o: T, name: string) => {
  o.name = name
  return o
}

/** 現場の かこい：くいと なわ・木と 石の 山（完成で きえる） */
function yard(s: Parts, r: number, st: BuildStyle) {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.39
    s.cyl(0.035, 0.045, 0.42, '#7a5a38', Math.cos(a) * r, 0.21, Math.sin(a) * r, 5)
    const m = a + Math.PI / 8
    const rope = s.box(0.02, 0.02, 2 * r * Math.sin(Math.PI / 8), '#d8c49a', Math.cos(m) * r * 0.924, 0.34, Math.sin(m) * r * 0.924)
    rope.rotation.y = -m
  }
  for (let i = 0; i < 5; i++) s.cyl(0.06, 0.06, 0.6, '#9a7248', r * 0.62 + (i % 3) * 0.13 - (i > 2 ? -0.06 : 0), i > 2 ? 0.17 : 0.06, r * 0.7, 6).rotation.x = Math.PI / 2
  for (let i = 0; i < 4; i++) s.ball(0.11, st.stone, -r * 0.62 + (i % 2) * 0.2, 0.09 + (i > 2 ? 0.14 : 0), r * 0.7 + (i > 1 ? 0.16 : 0))
}
/** 木の 足場：4 本の 柱と 板 */
function frame(s: Parts, w: number, h: number) {
  for (const x of [-w, w]) for (const z of [-w, w]) s.cyl(0.035, 0.045, h, '#8a6a44', x, h / 2, z, 5)
  for (let y = 0.7; y < h; y += 0.8) {
    for (const k of [-w, w]) {
      s.box(w * 2 + 0.2, 0.04, 0.12, '#a8845a', 0, y, k)
      s.box(0.12, 0.04, w * 2 + 0.2, '#a8845a', k, y, 0)
    }
  }
}

function skygarden(step: number, lam: Lam, st: BuildStyle) {
  const s = new Parts(lam)
  if (step < 4) yard(s, 1.45, st)
  if (step === 0) {
    s.cyl(0.95, 1.0, 0.06, '#8c7450', 0, 0.03, 0, 12)
    return s.g
  }
  // 水の うけざらと 4 本の 石の 柱
  s.cyl(1.0, 1.08, 0.2, st.stone, 0, 0.1, 0, 14)
  s.cyl(0.86, 0.86, 0.04, glowMat('#79c9e6'), 0, 0.2, 0, 14)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4
    const x = Math.cos(a) * 1.12
    const z = Math.sin(a) * 1.12
    s.box(0.26, 0.14, 0.26, st.stone, x, 0.07, z)
    s.cyl(0.08, 0.11, 0.8, st.stone, x, 0.5, z, 6)
    s.put(new THREE.OctahedronGeometry(0.13, 0), glowMat('#b8f4ff'), x, 1.04, z).scale.y = 1.5
  }
  if (step < 2) return s.g
  const y = [0, 0, 1.55, 2.5, 3.2][step]
  if (step < 4) for (let i = 0; i < 4; i++) {
    // ひきあげる つな
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4
    const from = new THREE.Vector3(Math.cos(a) * 1.12, 0.9, Math.sin(a) * 1.12)
    const to = new THREE.Vector3(Math.cos(a) * 0.9, y, Math.sin(a) * 0.9)
    const l = s.cyl(0.018, 0.018, from.distanceTo(to), '#d8c49a', (from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2, 4)
    l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize())
  }
  // うかぶ 島（まんなか = 地面の 高さ）
  const f = new Parts(lam)
  f.cyl(1.3, 1.12, 0.28, '#8a6a48', 0, -0.14, 0, 11)
  f.cyl(1.12, 0.62, 0.5, '#8d8478', 0, -0.52, 0, 9)
  f.cyl(0.62, 0.12, 0.6, '#746c64', 0, -1.05, 0, 8)
  f.cyl(0.3, 0.04, 0.42, '#8d8478', 0.62, -0.78, 0.2, 6)
  f.cyl(0.26, 0.04, 0.36, '#746c64', -0.55, -0.8, -0.3, 6)
  f.put(new THREE.OctahedronGeometry(0.16, 0), glowMat('#b8f4ff'), 0, -1.45, 0).scale.y = 1.7
  if (step >= 3) f.cyl(1.36, 1.3, 0.12, '#7da34c', 0, 0.02, 0, 13)
  if (step >= 4) {
    // あずまや・小川・花
    for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) f.cyl(0.035, 0.035, 0.62, '#efe6d2', x - 0.35, 0.38, z - 0.3, 5)
    f.cyl(0.03, 0.62, 0.42, st.roof, -0.35, 0.9, -0.3, 8)
    f.ball(0.07, glowMat('#ffe08a'), -0.35, 0.55, -0.3)
    f.box(0.3, 0.03, 1.0, glowMat('#79c9e6'), 0.35, 0.09, 0.75)
    f.box(0.3, 0.9, 0.05, glowMat('#a8e4f6'), 0.35, -0.36, 1.32)
    for (let i = 0; i < 9; i++) f.ball(0.05, ['#f4a8bc', '#ffe08a', '#f4f0e4'][i % 3], Math.cos(i * 2.4) * (0.5 + (i % 4) * 0.2), 0.12, Math.sin(i * 2.4) * (0.5 + (i % 4) * 0.2))
  }
  const float = named(new THREE.Group(), 'float')
  float.add(mergeStatic(f.g))
  if (step >= 4) for (const [k, x, z, size] of [['bloom', 0.62, -0.35, 0.62], ['round', -0.75, 0.45, 0.5]] as const) {
    const t = tree(k, 5, undefined)
    t.scale.multiplyScalar(size)
    t.position.set(x, 0.06, z)
    float.add(t)
  }
  float.position.y = y
  float.userData.y = y
  s.g.add(float)
  return s.g
}

function bigclock(step: number, lam: Lam, st: BuildStyle) {
  const s = new Parts(lam)
  if (step < 4) yard(s, 1.5, st)
  s.box(2.0, 0.14, 2.0, step ? st.stone : '#8c7450', 0, 0.07, 0)
  if (step === 0) {
    s.gear(0.5, '#b8863a', 0, 0.62, 0.2)
    return s.g
  }
  // どだい・とびら
  s.box(1.66, 0.3, 1.66, st.stone, 0, 0.28, 0)
  s.box(1.42, 1.2, 1.42, st.wall, 0, 0.98, 0)
  for (const x of [-0.7, 0.7]) for (const z of [-0.7, 0.7]) s.box(0.24, 1.36, 0.24, st.stone, x, 0.96, z)
  s.box(0.52, 0.8, 0.08, '#5a3e28', 0, 0.82, 0.72)
  s.box(0.66, 0.1, 0.14, st.stone, 0, 1.27, 0.74)
  s.box(1.66, 0.14, 1.66, st.stone, 0, 1.64, 0)
  if (step === 1) {
    frame(s, 0.95, 2.4)
    return s.g
  }
  // とう
  const top = step === 2 ? 2.9 : 3.5
  s.box(1.14, top - 1.7, 1.14, st.wall, 0, (top + 1.7) / 2, 0)
  for (const x of [-0.56, 0.56]) for (const z of [-0.56, 0.56]) s.box(0.16, top - 1.7, 0.16, st.stone, x, (top + 1.7) / 2, z)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    for (const y of [2.1, 2.75]) {
      if (y + 0.3 > top) continue
      const w = s.box(0.22, 0.38, 0.06, glowMat('#ffd27a'), Math.sin(a) * 0.57, y, Math.cos(a) * 0.57)
      w.rotation.y = a
    }
  }
  if (step === 2) {
    frame(s, 0.85, 3.7)
    return s.g
  }
  // はぐるまの 部屋（完成しても 横から 見える）
  s.box(1.5, 0.14, 1.5, st.stone, 0, 3.56, 0)
  for (const [x, y, r, k] of [[-0.62, 2.5, 0.34, 1], [-0.62, 3.05, 0.24, -1]] as const) {
    const p = new Parts(lam)
    p.gear(r, '#c8963c', 0, 0, 0)
    const g = named(mergeStatic(p.g), 'gear')
    g.rotation.y = Math.PI / 2
    g.position.set(x, y, 0.1)
    g.userData.k = k / r
    s.g.add(g)
  }
  if (step === 3) {
    for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) s.box(0.14, 1.3, 0.14, st.stone, x, 4.28, z)
    s.gear(0.5, '#b8863a', 0, 4.25, 0)
    s.gear(0.28, '#d8b060', 0.5, 4.75, 0.12)
    frame(s, 0.95, 5.0)
    return s.g
  }
  s.box(1.38, 1.36, 1.38, st.wall, 0, 4.3, 0)
  for (const x of [-0.7, 0.7]) for (const z of [-0.7, 0.7]) s.box(0.18, 1.44, 0.18, st.stone, x, 4.32, z)
  for (let i = 0; i < 4; i++) {
    // 文字ばん（4 つの 面）
    const f = new Parts(lam)
    f.cyl(0.6, 0.6, 0.06, '#c8963c', 0, 0, 0, 20).rotation.x = Math.PI / 2
    f.cyl(0.52, 0.52, 0.08, glowMat('#fbeecb'), 0, 0, 0, 20).rotation.x = Math.PI / 2
    for (let h = 0; h < 12; h++) {
      const a = (h / 12) * Math.PI * 2
      f.box(h % 3 ? 0.035 : 0.06, h % 3 ? 0.07 : 0.12, 0.03, '#4a3526', Math.sin(a) * 0.43, Math.cos(a) * 0.43, 0.045).rotation.z = -a
    }
    const face = mergeStatic(f.g)
    for (const [name, len, w] of [['hour', 0.27, 0.075], ['minute', 0.41, 0.05]] as const) {
      const hand = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.03).translate(0, len / 2 - 0.04, 0), lam('#33241a'))
      hand.position.z = name === 'hour' ? 0.07 : 0.09
      face.add(named(hand, name))
    }
    const a = (i * Math.PI) / 2
    const g = named(new THREE.Group(), 'face')
    g.add(face)
    g.rotation.y = a
    g.position.set(Math.sin(a) * 0.71, 4.32, Math.cos(a) * 0.71)
    s.g.add(g)
  }
  s.box(1.72, 0.14, 1.72, st.stone, 0, 5.06, 0)
  const roof = s.cyl(0.05, 1.2, 1.35, st.roof, 0, 5.8, 0, 4)
  roof.rotation.y = Math.PI / 4
  for (const x of [-0.76, 0.76]) for (const z of [-0.76, 0.76]) {
    s.cyl(0.1, 0.1, 0.3, st.stone, x, 5.26, z, 6)
    s.cyl(0.01, 0.15, 0.36, st.roof, x, 5.58, z, 6)
  }
  s.cyl(0.025, 0.03, 0.6, '#c8963c', 0, 6.65, 0, 5)
  s.put(new THREE.OctahedronGeometry(0.15, 0), glowMat(st.accent), 0, 6.98, 0).scale.y = 1.4
  return s.g
}

/** ききゅう：ぬのは 8 まい（屋根の 色と 旗の 色の しま）。y = 0 が かごの 底 */
function envelope(lam: Lam, st: BuildStyle) {
  const s = new Parts(lam)
  s.box(0.5, 0.34, 0.5, '#a87848', 0, 0.19, 0)
  s.box(0.56, 0.06, 0.56, '#7a5230', 0, 0.38, 0)
  for (const x of [-0.24, 0.24]) for (const z of [-0.24, 0.24]) s.cyl(0.014, 0.014, 0.62, '#d8c49a', x, 0.7, z, 4)
  s.ball(0.09, glowMat('#ffb45a'), 0, 0.72, 0)
  for (let i = 0; i < 8; i++) {
    const c = i % 2 ? '#f4ead2' : st.roof
    s.put(new THREE.SphereGeometry(1.05, 3, 9, (i / 8) * Math.PI * 2, Math.PI / 4, 0, Math.PI * 0.72), c, 0, 1.98, 0).scale.y = 1.08
    s.put(new THREE.CylinderGeometry(0.81, 0.3, 0.5, 2, 1, true, (i / 8) * Math.PI * 2 - Math.PI / 2, Math.PI / 4), c, 0, 1.06, 0).rotation.y = Math.PI
  }
  s.cyl(0.32, 0.27, 0.08, st.accent, 0, 0.84, 0, 10)
  s.ball(0.08, glowMat(st.accent), 0, 3.14, 0)
  return mergeStatic(s.g)
}

function balloon(step: number, lam: Lam, st: BuildStyle) {
  const s = new Parts(lam)
  if (step < 4) yard(s, 1.75, st)
  const D = 1.25
  const H = 1.3
  if (step === 0) {
    s.cyl(D, D + 0.05, 0.06, '#8c7450', 0, 0.03, 0, 8)
    return s.g
  }
  // 石の 足もと・柱・すじかい
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2
    const x = Math.cos(a) * D * 0.9
    const z = Math.sin(a) * D * 0.9
    s.box(0.26, 0.2, 0.26, st.stone, x, 0.1, z)
    s.cyl(0.07, 0.08, H, '#80603c', x, H / 2, z, 6)
  }
  s.cyl(0.3, 0.38, H, st.stone, 0, H / 2, 0, 8)
  if (step === 1) return s.g
  // のりば・階段・てすり
  s.cyl(D + 0.12, D + 0.12, 0.12, '#a8845a', 0, H + 0.04, 0, 8).rotation.y = Math.PI / 8
  s.cyl(D + 0.2, D + 0.2, 0.06, '#7a5a38', 0, H - 0.03, 0, 8).rotation.y = Math.PI / 8
  for (let i = 0; i < 6; i++) s.box(0.7, 0.08, 0.2, '#a8845a', 0, 0.14 + i * 0.21, D + 0.2 + (5 - i) * 0.17)
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2
    const r = D + 0.04
    s.cyl(0.03, 0.03, 0.36, '#7a5a38', Math.cos(a) * r, H + 0.27, Math.sin(a) * r, 5)
    if (i === 1) continue // 階段の 口
    const m = a + Math.PI / 8
    s.box(0.05, 0.05, 2 * r * Math.sin(Math.PI / 8), '#7a5a38', Math.cos(m) * r * 0.924, H + 0.43, Math.sin(m) * r * 0.924).rotation.y = -m
  }
  if (step === 2) return s.g
  // つなぎとめる 柱と 旗・あかり
  s.cyl(0.05, 0.07, 1.5, '#6a4a30', -0.95, H + 0.8, -0.55, 6)
  s.box(0.5, 0.05, 0.05, '#6a4a30', -0.72, H + 1.45, -0.55)
  s.ball(0.09, glowMat('#ffe08a'), -0.5, H + 1.33, -0.55)
  s.box(0.42, 0.26, 0.03, glowMat(st.accent), -0.72, H + 1.68, -0.55)
  s.box(0.3, 0.24, 0.3, '#a87848', 0.86, H + 0.22, -0.5)
  s.box(0.22, 0.2, 0.22, '#8a6038', 0.62, H + 0.2, -0.75)
  if (step === 3) {
    // とどいた ぬの：まだ ふくらんで いない
    for (let i = 0; i < 6; i++) s.put(new THREE.SphereGeometry(0.42, 6, 5), i % 2 ? '#f4ead2' : st.roof, -0.5 + i * 0.2, H + 0.16, 0.05 + (i % 2) * 0.12).scale.y = 0.42
    return s.g
  }
  const b = named(new THREE.Group(), 'balloon')
  b.add(envelope(lam, st))
  b.position.y = H + 0.12
  b.userData.y = b.position.y
  s.g.add(b)
  return s.g
}

/** step：0 = じならし … 4 = 完成 */
export function buildWork(kind: WorkKind, step: number, lam: Lam, style: BuildStyle): THREE.Group {
  return (kind === 'skygarden' ? skygarden : kind === 'bigclock' ? bigclock : balloon)(step, lam, style)
}
