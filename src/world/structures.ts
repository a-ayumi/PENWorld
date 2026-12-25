import * as THREE from 'three'
import { BUILD_SCALE, type Era } from './eras'

/**
 * 家のほかの建物（はたけ・いど・みはりとう・ゆりかごごや・へい・おしろ・はし・ふんすい・ふうしゃ・とうだい・いちば・あそびば・いしのとりで）の定義と 3D モデル。
 * モデルは単純な箱・筒・円すいだけで作る（World 側で psx() の材質に包まれる）。
 * 建設中は World 側で縦に縮めて足場（buildScaffold）を立てるので、ここでは完成形だけ作る。
 *
 * モデルの中の「名前つきの部品」は World が動かす：
 *   flag = 旗（ゆれる） / lit = 窓・ランプ（夜と雨と雪で光る） / snow = 雪の屋根（雪の間だけ見える）
 *   chimney = けむりの出口 / blades = ふうしゃの羽根 / beam = とうだいの光 / jet・water・curtain = ふんすい / swing = ブランコ
 */
export type StructKind = 'farm' | 'well' | 'tower' | 'cradle' | 'wall' | 'castle' | 'bridge' | 'fountain' | 'windmill' | 'lighthouse' | 'market' | 'playground' | 'fort' | 'crate' | 'diner'
  // 町の 大工事（形は works.ts・進めかたと 動きは parts/works.ts）
  | 'skygarden' | 'bigclock' | 'balloon'

export interface StructSpec {
  name: string
  /** 完成に必要な資材の数 */
  need: number
  hp: number
  /** 当たり判定の半径（0 = 歩ける） */
  r: number
  /** 村のにぎわい度に足される点 */
  score: number
  /** 同じ物をいくつまで建てられるか（なければ 3） */
  max?: number
  /** 場所をとる広さ（建てる場所さがしで、ほかの物との間をあける） */
  foot?: number
}

export const STRUCTS: Record<StructKind, StructSpec> = {
  farm: { name: 'はたけ', need: 4, hp: 30, r: 0, score: 1 },
  well: { name: 'いど', need: 3, hp: 40, r: 0.5, score: 1 },
  tower: { name: 'みはりとう', need: 6, hp: 90, r: 0.9, score: 1.5, foot: 1.5 },
  cradle: { name: 'ゆりかごごや', need: 5, hp: 60, r: 0.7, score: 1 },
  wall: { name: 'へい', need: 2, hp: 60, r: 0.6, score: 0.25 },
  castle: { name: 'おしろ', need: 14, hp: 260, r: 1.5, score: 4 },
  bridge: { name: 'はし', need: 4, hp: 40, r: 0, score: 1 },
  fountain: { name: 'ふんすい', need: 6, hp: 50, r: 0.9, score: 1.5, max: 1, foot: 1.2 },
  windmill: { name: 'ふうしゃ', need: 7, hp: 60, r: 0.7, score: 1.5, max: 2, foot: 1.0 },
  lighthouse: { name: 'とうだい', need: 9, hp: 100, r: 0.6, score: 2, max: 1, foot: 0.9 },
  market: { name: 'いちば', need: 8, hp: 70, r: 1.1, score: 2, max: 1, foot: 1.6 },
  playground: { name: 'あそびば', need: 6, hp: 50, r: 0, score: 1.5, max: 2, foot: 1.4 },
  fort: { name: 'いしのとりで', need: 12, hp: 200, r: 1.1, score: 3, max: 2, foot: 1.5 },
  // 発注した 置き物の 組み立て場（できあがると 置き物に かわる。Struct.item）
  crate: { name: 'くみたてば', need: 2, hp: 20, r: 0, score: 0, max: 99, foot: 0.6 },
  // ごはんや：たべものを ためて、ごはんがかりが くばる（村が 育つと 住民が 自分で 計画する）
  diner: { name: 'ごはんや', need: 6, hp: 60, r: 0.85, score: 1.5, max: 1, foot: 1.2 },
  // 大工事：資材が たくさん いる。こわれない・かたづけられない
  skygarden: { name: 'そらの にわ', need: 40, hp: 300, r: 1.1, score: 2, max: 1, foot: 1.25 },
  bigclock: { name: 'おおどけい', need: 60, hp: 300, r: 1.0, score: 2, max: 1, foot: 1.25 },
  balloon: { name: 'ききゅうの みなと', need: 80, hp: 300, r: 1.2, score: 3, max: 1, foot: 1.5 },
}

/**
 * 建物の高さ [タップの当たり, 情報ウィンドウの矢印, HUD のバー]。
 * 建設中の足場の高さ（バーの 85%）にも使う。
 */
export const STRUCT_H: Record<StructKind, [number, number, number]> = {
  farm: [0.8, 1.2, 1.2],
  well: [1.4, 1.7, 1.6],
  tower: [2.8, 3.47, 3.33],
  cradle: [1.5, 1.8, 1.7],
  wall: [0.9, 1.2, 1.1],
  castle: [3.2, 3.6, 3.5],
  bridge: [0.4, 0.9, 0.9],
  fountain: [1.0, 1.6, 1.5],
  windmill: [2.0, 3.3, 3.2],
  lighthouse: [3.2, 4.2, 4.1],
  market: [1.2, 1.9, 1.8],
  playground: [1.0, 1.7, 1.6],
  fort: [2.2, 3.0, 2.9],
  crate: [0.6, 1.0, 1.0],
  diner: [1.6, 2.0, 1.9],
  skygarden: [3.4, 4.4, 4.3],
  bigclock: [5.0, 7.2, 7.1],
  balloon: [2.6, 4.9, 4.8],
}

/** 家と 同じく 1.5 倍（へい・はしは 長さが 決まっているので そのまま）。当たり判定・場所の 広さ・高さに 掛ける */
export const STRUCT_SCALED = (k: StructKind) => k !== 'wall' && k !== 'bridge'
for (const k of Object.keys(STRUCTS) as StructKind[]) {
  if (!STRUCT_SCALED(k)) continue
  STRUCTS[k].r *= BUILD_SCALE
  if (STRUCTS[k].foot) STRUCTS[k].foot! *= BUILD_SCALE
  else STRUCTS[k].foot = BUILD_SCALE
  STRUCT_H[k] = STRUCT_H[k].map((v) => v * BUILD_SCALE) as [number, number, number]
}

export const isStructKind = (v: unknown): v is StructKind => typeof v === 'string' && Object.prototype.hasOwnProperty.call(STRUCTS, v)

/** ステージごとの建物の色（家のかべ・石・屋根のもと） */
export interface BuildStyle { wall: string; stone: string; roof: string; accent: string; water: string }
export const STYLES: BuildStyle[] = [
  { wall: '#a0703f', stone: '#9aa1ab', roof: '#b85a4a', accent: '#ffd23f', water: '#3fa7e8' }, // はじまりの森
  { wall: '#d9c38a', stone: '#c9b27a', roof: '#4fb8c8', accent: '#fff27a', water: '#46c2d8' }, // ガラスの砂丘
  { wall: '#f2b6a8', stone: '#e6cfc4', roof: '#3fa0c8', accent: '#ff9ecb', water: '#35c6c0' }, // さんごの入り江
  { wall: '#f1eee6', stone: '#d6dfea', roof: '#7f9fd8', accent: '#ffffff', water: '#8fc4f0' }, // わたゆきの原
  { wall: '#bfe3f2', stone: '#9cc4da', roof: '#e8f6ff', accent: '#7fe8ff', water: '#7fe8ff' }, // こおりの回路峰
  { wall: '#4a3a3e', stone: '#2e2830', roof: '#c8482a', accent: '#ffb347', water: '#4fb0d8' }, // ほむらのかざん
  { wall: '#b9c4a8', stone: '#8fa08c', roof: '#4f8a6a', accent: '#9dffd0', water: '#5fd0c0' }, // こだいのいせき
]
export const styleOf = (stage: number) => STYLES[stage] ?? STYLES[0]

export interface ModelCtx {
  lam: (color: string, map?: THREE.Texture) => THREE.Material
  basic: (color: string) => THREE.Material
  rock: THREE.Texture
  bark: THREE.Texture
  style: BuildStyle
}

const box = (w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  m.position.set(x, y, z)
  return m
}
const cyl = (rt: number, rb: number, h: number, seg: number, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat)
  m.position.set(x, y, z)
  return m
}
const cone = (r: number, h: number, seg: number, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat)
  m.position.set(x, y, z)
  return m
}

const mix = (a: string, b: string, t: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()

/** 窓・ランプ：World が夜・雨・雪で明るくする（名前 'lit'） */
function lit(ctx: ModelCtx, w: number, h: number, d: number, x: number, y: number, z: number, color = '#ffd27a') {
  const m = box(w, h, d, ctx.basic(color), x, y, z)
  m.name = 'lit'
  return m
}
/** 雪の屋根（円すいの上半分に白い帽子）。名前 'snow'：雪の天気の間だけ見える */
function snowCap(ctx: ModelCtx, r: number, h: number, y: number, seg: number, x = 0, z = 0, rotY = 0) {
  const m = cone(r * 0.56, h * 0.52, seg, ctx.lam('#f4f8ff'), x, y + h * 0.24, z)
  m.rotation.y = rotY
  m.name = 'snow'
  m.visible = false
  return m
}
/** 雪の平らな屋根（ひさし・板） */
function snowSlab(ctx: ModelCtx, w: number, d: number, x: number, y: number, z: number, rotX = 0) {
  const m = box(w, 0.05, d, ctx.lam('#f4f8ff'), x, y, z)
  m.rotation.x = rotX
  m.name = 'snow'
  m.visible = false
  return m
}

function flag(ctx: ModelCtx, x: number, y: number, z: number) {
  const g = new THREE.Group()
  g.add(cyl(0.015, 0.015, 0.5, 4, ctx.lam('#3d2a1e'), 0, 0.25, 0))
  // 旗は ポールを軸に ゆれる（World が name === 'flag' を回す）
  const pivot = new THREE.Group()
  pivot.name = 'flag'
  pivot.position.set(0, 0, 0)
  pivot.add(box(0.28, 0.16, 0.02, ctx.basic(ctx.style.accent), 0.15, 0.42, 0))
  g.add(pivot)
  g.position.set(x, y, z)
  return g
}

export function buildStructModel(kind: StructKind, ctx: ModelCtx, len = 3, era: Era = 3): THREE.Group {
  const g = new THREE.Group()
  // 石は家より明るめにして、遠くからでも見分けやすくする
  const stone = ctx.lam('#' + new THREE.Color(ctx.style.stone).lerp(new THREE.Color('#ffffff'), 0.45).getHexString(), ctx.rock)
  const wood = ctx.lam(ctx.style.wall, ctx.bark)
  const dark = ctx.lam('#3d2a1e')
  const roof = ctx.lam(ctx.style.roof)
  const iron = ctx.lam('#38404e')
  const copper = ctx.lam('#b8763a')
  const brass = ctx.lam('#c9a44a')
  const gold = ctx.lam('#d9b84a')
  const white = ctx.lam('#f2f0e8')
  const brick = ctx.lam('#9e523e', ctx.rock)
  const steel = ctx.lam('#4a6078')
  const dsteel = ctx.lam('#2a3646')
  const moss = ctx.lam('#4d7a46')
  switch (kind) {
    case 'diner': {
      // ごはんや：時代ごとに 丸太小屋 → 木組み食堂 → 石の酒場 → 白いテラス → れんが蒸気キッチン → まざり食堂 → きかいフードステーション
      if (era <= 2) {
        // 初期：素朴な丸太小屋・わら屋根・石かまど大鍋・切り株テーブル
        g.add(box(1.46, 0.06, 1.16, stone, 0, 0.03, 0))
        g.add(box(1.16, 0.72, 0.78, wood, 0, 0.42, -0.16))
        for (const y of [0.22, 0.44, 0.66]) {
          g.add(cyl(0.055, 0.055, 1.28, 6, dark, 0, y, 0.24).rotateZ(Math.PI / 2))
          g.add(cyl(0.055, 0.055, 0.88, 6, dark, -0.59, y, -0.16).rotateX(Math.PI / 2))
          g.add(cyl(0.055, 0.055, 0.88, 6, dark, 0.59, y, -0.16).rotateX(Math.PI / 2))
        }
        const rf = cone(1.04, 0.58, 4, ctx.lam('#c9a850'), 0, 1.08, -0.16)
        rf.rotation.y = Math.PI / 4
        rf.scale.set(1, 1, 0.78)
        g.add(rf)
        g.add(snowCap(ctx, 1.04, 0.58, 1.08, 4, 0, -0.16, Math.PI / 4))
        g.add(box(0.28, 0.46, 0.04, dark, -0.22, 0.29, 0.24))
        g.add(lit(ctx, 0.2, 0.16, 0.04, 0.28, 0.52, 0.24))
        // 石かまど＋大鍋＋切り株テーブル
        g.add(box(0.44, 0.24, 0.38, stone, 0.38, 0.18, 0.48))
        g.add(cyl(0.19, 0.14, 0.15, 8, iron, 0.38, 0.38, 0.48))
        g.add(cyl(0.16, 0.16, 0.02, 8, ctx.basic('#ffb45a'), 0.38, 0.46, 0.48))
        const steam = box(0.06, 0.06, 0.06, dark, 0.38, 0.5, 0.48)
        steam.name = 'chimney'
        g.add(steam)
        g.add(cyl(0.2, 0.24, 0.28, 7, wood, -0.4, 0.14, 0.52))
        g.add(new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 4), ctx.basic('#ff8a5a')).translateX(-0.42).translateY(0.32).translateZ(0.52))
      } else if (era === 3) {
        // 木組みの食堂：しっくい壁＋柱梁＋かわら屋根＋暖簾＋かまど＋おわん看板
        g.add(box(1.5, 0.08, 1.2, stone, 0, 0.04, 0))
        g.add(box(1.2, 0.82, 0.82, ctx.lam('#eadcc4'), 0, 0.49, -0.15))
        for (const x of [-0.6, 0, 0.6]) for (const z of [-0.56, 0.26]) g.add(box(0.08, 0.88, 0.08, dark, x, 0.48, z))
        for (const y of [0.46, 0.89]) g.add(box(1.28, 0.07, 0.07, dark, 0, y, 0.26))
        const rf = cone(1.08, 0.62, 4, roof, 0, 1.21, -0.15)
        rf.rotation.y = Math.PI / 4
        rf.scale.set(1, 1, 0.78)
        g.add(rf)
        g.add(snowCap(ctx, 1.08, 0.62, 1.21, 4, 0, -0.15, Math.PI / 4))
        // ひさしと暖簾
        g.add(box(0.52, 0.04, 0.28, roof, -0.24, 0.68, 0.36).rotateX(0.25))
        for (let i = 0; i < 3; i++) g.add(box(0.11, 0.16, 0.02, ctx.lam(i % 2 ? '#f7f2e6' : ctx.style.roof), -0.36 + i * 0.12, 0.54, 0.44))
        g.add(box(0.3, 0.5, 0.04, dark, -0.24, 0.33, 0.27))
        g.add(lit(ctx, 0.26, 0.18, 0.04, 0.3, 0.6, 0.27))
        g.add(box(0.46, 0.28, 0.4, stone, 0.38, 0.22, 0.5))
        g.add(cyl(0.2, 0.15, 0.16, 8, iron, 0.38, 0.44, 0.5))
        g.add(cyl(0.17, 0.17, 0.02, 8, ctx.basic('#ffb45a'), 0.38, 0.52, 0.5))
        const steam = box(0.06, 0.06, 0.06, dark, 0.38, 0.56, 0.5)
        steam.name = 'chimney'
        g.add(steam)
        g.add(cyl(0.22, 0.22, 0.05, 8, wood, -0.42, 0.34, 0.55))
        g.add(cyl(0.05, 0.06, 0.32, 5, dark, -0.42, 0.16, 0.55))
        g.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), ctx.basic('#ff8a5a')).translateX(-0.45).translateY(0.42).translateZ(0.55))
        g.add(cyl(0.13, 0.13, 0.3, 7, wood, 0.72, 0.15, -0.5))
        g.add(box(0.5, 0.04, 0.04, dark, -0.78, 0.86, 0.25))
        const sign = box(0.3, 0.24, 0.04, ctx.lam(ctx.style.accent), -0.92, 0.68, 0.25)
        sign.name = 'flag'
        g.add(sign)
        g.add(cyl(0.08, 0.05, 0.05, 6, ctx.basic('#fff2d0'), -0.92, 0.68, 0.28).rotateX(Math.PI / 2))
      } else if (era <= 5) {
        // 石の酒場・食堂：石積み2階風＋太い石煙突＋切妻屋根＋吊り看板＋樽と外テーブル
        g.add(box(1.6, 0.12, 1.3, stone, 0, 0.06, 0))
        g.add(box(1.3, 0.52, 0.88, stone, 0, 0.38, -0.12))
        g.add(box(1.38, 0.54, 0.94, ctx.lam('#e4dac8'), 0, 0.91, -0.12))
        for (const x of [-0.66, 0, 0.66]) g.add(box(0.07, 0.54, 0.07, dark, x, 0.91, 0.35))
        g.add(box(1.42, 0.07, 0.07, dark, 0, 1.18, 0.35))
        const rf = cone(1.18, 0.66, 4, roof, 0, 1.51, -0.12)
        rf.rotation.y = Math.PI / 4
        rf.scale.set(1.04, 1, 0.8)
        g.add(rf)
        g.add(snowCap(ctx, 1.18, 0.66, 1.51, 4, 0, -0.12, Math.PI / 4))
        // 太い石煙突
        const chim = box(0.24, 0.95, 0.24, stone, 0.54, 1.38, -0.44)
        chim.name = 'chimney'
        g.add(chim)
        g.add(box(0.3, 0.07, 0.3, dark, 0.54, 1.86, -0.44))
        // 入口と窓
        g.add(box(0.34, 0.48, 0.05, dark, -0.24, 0.36, 0.33))
        g.add(lit(ctx, 0.24, 0.18, 0.05, 0.32, 0.42, 0.33))
        g.add(lit(ctx, 0.22, 0.2, 0.05, -0.32, 0.92, 0.36))
        g.add(lit(ctx, 0.22, 0.2, 0.05, 0.32, 0.92, 0.36))
        // 外テーブルと大樽
        g.add(cyl(0.24, 0.24, 0.05, 8, wood, -0.44, 0.36, 0.6))
        g.add(cyl(0.05, 0.06, 0.32, 6, dark, -0.44, 0.18, 0.6))
        g.add(cyl(0.16, 0.15, 0.34, 8, wood, 0.44, 0.24, 0.54))
        g.add(cyl(0.165, 0.165, 0.04, 8, iron, 0.44, 0.33, 0.54))
        g.add(cyl(0.165, 0.165, 0.04, 8, iron, 0.44, 0.16, 0.54))
        // 吊り看板とランタン
        g.add(box(0.48, 0.04, 0.04, iron, -0.82, 1.12, 0.32))
        const sign = box(0.3, 0.24, 0.04, ctx.lam(ctx.style.accent), -0.94, 0.94, 0.32)
        sign.name = 'flag'
        g.add(sign)
        g.add(lit(ctx, 0.09, 0.11, 0.09, -0.68, 0.98, 0.36))
      } else if (era === 6) {
        // 白い城：白亜のテラスカフェ・青い屋根・金の縁取り・パラソル
        g.add(box(1.66, 0.12, 1.36, white, 0, 0.06, 0))
        g.add(box(1.36, 0.94, 0.88, white, 0, 0.59, -0.14))
        g.add(box(1.42, 0.06, 0.94, gold, 0, 1.07, -0.14))
        for (const x of [-0.66, -0.22, 0.22, 0.66]) g.add(cyl(0.055, 0.065, 0.94, 8, white, x, 0.59, 0.32))
        const rf = cone(1.16, 0.64, 4, roof, 0, 1.4, -0.14)
        rf.rotation.y = Math.PI / 4
        rf.scale.set(1.04, 1, 0.8)
        g.add(rf)
        g.add(snowCap(ctx, 1.16, 0.64, 1.4, 4, 0, -0.14, Math.PI / 4))
        g.add(cyl(0.04, 0.04, 0.22, 6, gold, 0, 1.78, -0.14))
        const chim = cyl(0.1, 0.12, 0.62, 8, white, 0.52, 1.38, -0.4)
        chim.name = 'chimney'
        g.add(chim)
        g.add(box(0.34, 0.54, 0.05, dark, 0, 0.39, 0.31))
        g.add(lit(ctx, 0.2, 0.3, 0.05, -0.44, 0.62, 0.31, '#fff4d8'))
        g.add(lit(ctx, 0.2, 0.3, 0.05, 0.44, 0.62, 0.31, '#fff4d8'))
        // テラスパラソルと白テーブル
        g.add(cyl(0.24, 0.24, 0.04, 8, white, -0.42, 0.34, 0.58))
        g.add(cyl(0.035, 0.04, 0.92, 6, gold, -0.42, 0.52, 0.58))
        g.add(cone(0.42, 0.2, 8, roof, -0.42, 1.02, 0.58))
        g.add(flag(ctx, 0.72, 1.08, 0.32))
      } else if (era === 7) {
        // じょうき：れんがの蒸気キッチン・銅ボイラー釜・鉄煙突・歯車
        g.add(box(1.62, 0.12, 1.32, iron, 0, 0.06, 0))
        g.add(box(1.32, 0.96, 0.88, brick, 0, 0.6, -0.14))
        for (const x of [-0.66, 0.66]) g.add(box(0.08, 1.0, 0.92, iron, x, 0.6, -0.14))
        g.add(box(1.42, 0.12, 0.96, iron, 0, 1.12, -0.14))
        g.add(box(1.26, 0.22, 0.76, roof, 0, 1.28, -0.14))
        g.add(snowSlab(ctx, 1.3, 0.8, 0, 1.4, -0.14))
        // 太い鉄煙突＋銅ボイラー＆パイプ
        const chim = cyl(0.13, 0.16, 1.0, 8, iron, 0.5, 1.56, -0.36)
        chim.name = 'chimney'
        g.add(chim)
        g.add(cyl(0.17, 0.17, 0.07, 8, copper, 0.5, 1.98, -0.36))
        g.add(cyl(0.22, 0.22, 0.56, 8, copper, 0.44, 0.4, 0.5).rotateZ(Math.PI / 2))
        g.add(cyl(0.04, 0.04, 0.65, 6, copper, 0.52, 0.72, 0.36))
        g.add(cyl(0.04, 0.04, 0.42, 6, copper, 0.52, 1.04, 0.15).rotateX(Math.PI / 2))
        // 歯車飾り（正面）
        const gear = cyl(0.18, 0.18, 0.05, 8, brass, -0.42, 0.88, 0.33)
        gear.rotation.x = Math.PI / 2
        g.add(gear)
        g.add(box(0.32, 0.5, 0.05, iron, -0.22, 0.37, 0.31))
        g.add(lit(ctx, 0.28, 0.22, 0.05, 0.28, 0.7, 0.31, '#ffb347'))
        g.add(lit(ctx, 0.11, 0.14, 0.11, -0.58, 0.72, 0.38, '#ffd27a'))
        g.add(flag(ctx, -0.66, 1.18, 0.32))
      } else if (era === 8) {
        // まざり：石と木の食堂＋光る電光メニュー画面・ケーブル・アンテナ・ツタ
        g.add(box(1.56, 0.1, 1.26, stone, 0, 0.05, 0))
        g.add(box(1.26, 0.88, 0.86, ctx.lam('#8f9a8c', ctx.rock), 0, 0.54, -0.14))
        const rf = cone(1.1, 0.56, 4, roof, 0, 1.26, -0.14)
        rf.rotation.y = Math.PI / 4
        rf.scale.set(1, 1, 0.8)
        g.add(rf)
        g.add(snowCap(ctx, 1.1, 0.56, 1.26, 4, 0, -0.14, Math.PI / 4))
        // 光るメニュー画面＆自販機風ボックス
        g.add(box(0.56, 0.34, 0.06, dsteel, -0.28, 0.86, 0.32))
        g.add(box(0.48, 0.26, 0.07, ctx.basic('#7dffc0'), -0.28, 0.86, 0.33))
        g.add(box(0.32, 0.52, 0.24, steel, 0.44, 0.36, 0.44))
        g.add(box(0.22, 0.2, 0.25, ctx.basic('#5ef2ff'), 0.44, 0.44, 0.45))
        // ツタ・苔・アンテナ・ダクト
        g.add(box(0.24, 0.52, 0.08, moss, -0.64, 0.52, 0.24))
        g.add(box(0.32, 0.14, 0.2, moss, 0.48, 1.0, 0.2))
        g.add(cyl(0.025, 0.03, 0.65, 5, iron, -0.45, 1.56, -0.35))
        g.add(box(0.34, 0.03, 0.03, iron, -0.45, 1.72, -0.35))
        const chim = cyl(0.09, 0.11, 0.55, 6, iron, 0.46, 1.24, -0.38)
        chim.name = 'chimney'
        g.add(chim)
        g.add(box(0.3, 0.48, 0.05, dark, -0.22, 0.34, 0.3))
        g.add(lit(ctx, 0.24, 0.18, 0.05, 0.3, 0.68, 0.3, '#7dffc0'))
      } else {
        // きかい（時代 9）：鋼鉄フードステーション・シアン回路・ホロメニュー・配膳ドーム
        g.add(box(1.66, 0.12, 1.36, dsteel, 0, 0.06, 0))
        g.add(box(1.36, 0.92, 0.9, steel, 0, 0.58, -0.12))
        g.add(box(1.44, 0.08, 0.98, dsteel, 0, 1.08, -0.12))
        g.add(box(1.4, 0.04, 0.94, ctx.basic('#5ef2ff'), 0, 1.02, -0.12))
        g.add(box(0.96, 0.22, 0.64, dsteel, 0, 1.22, -0.12))
        g.add(snowSlab(ctx, 1.4, 0.94, 0, 1.14, -0.12))
        // ホロ看板（flag でゆれる）
        g.add(box(0.56, 0.04, 0.04, dsteel, 0, 1.38, 0.22))
        const holo = box(0.66, 0.24, 0.03, ctx.basic('#5ef2ff'), 0, 1.54, 0.22)
        holo.name = 'flag'
        g.add(holo)
        // 配膳ドーム＆排気ダクト
        g.add(cyl(0.24, 0.28, 0.36, 8, dsteel, 0.42, 0.3, 0.52))
        g.add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), ctx.basic('#7fe8ff')).translateX(0.42).translateY(0.5).translateZ(0.52))
        const chim = cyl(0.11, 0.13, 0.5, 8, dsteel, -0.5, 1.44, -0.34)
        chim.name = 'chimney'
        g.add(chim)
        g.add(box(0.36, 0.52, 0.05, dsteel, -0.24, 0.38, 0.34))
        g.add(lit(ctx, 0.32, 0.2, 0.05, 0.3, 0.68, 0.34, '#5ef2ff'))
        g.add(cyl(0.02, 0.03, 0.55, 5, dsteel, 0.54, 1.48, -0.34))
      }
      break
    }
    case 'crate': {
      // 木箱と つつみ（なわで しばってある）
      g.add(box(0.5, 0.4, 0.5, wood, 0, 0.2, 0))
      g.add(box(0.54, 0.06, 0.54, dark, 0, 0.2, 0))
      g.add(box(0.06, 0.44, 0.54, dark, 0, 0.2, 0))
      g.add(box(0.3, 0.24, 0.3, ctx.lam('#e8d9a8'), 0.42, 0.12, 0.2))
      g.add(box(0.32, 0.04, 0.05, ctx.basic(ctx.style.accent), 0.42, 0.25, 0.2))
      break
    }
    case 'farm': {
      // はたけ：丸太畑 → 木枠畑 → 石段畑 → 白亜庭園 → れんが温室 → まざりLED畑 → 水耕栽培ユニット
      const crops = (y0: number, glow = false) => {
        for (const z of [-0.45, 0, 0.45]) {
          g.add(box(1.6, 0.06, 0.16, era === 9 ? dsteel : ctx.lam('#3f2a1b'), 0, y0, z))
          for (let i = 0; i < 5; i++) {
            g.add(cone(0.1, 0.3, 5, ctx.lam(i % 2 ? '#5cc25a' : '#7fd05a'), -0.65 + i * 0.32, y0 + 0.15, z))
            if (i % 2) g.add(box(0.07, 0.07, 0.07, ctx.basic(glow ? '#7dffc0' : '#ff7a4a'), -0.65 + i * 0.32, y0, z + 0.08))
          }
        }
      }
      if (era <= 2) {
        g.add(box(1.9, 0.1, 1.5, ctx.lam('#5a3d28'), 0, 0.05, 0))
        crops(0.12)
        for (const [x, z] of [[-0.95, -0.75], [0.95, -0.75], [-0.95, 0.75], [0.95, 0.75]]) g.add(cyl(0.04, 0.05, 0.38, 5, dark, x, 0.19, z))
        g.add(cyl(0.03, 0.03, 0.7, 4, wood, 0.8, 0.45, 0))
        g.add(box(0.5, 0.05, 0.05, wood, 0.8, 0.6, 0))
        g.add(box(0.16, 0.16, 0.16, ctx.lam('#e8d9a8'), 0.8, 0.86, 0))
      } else if (era <= 5) {
        const rim = era >= 4 ? stone : wood
        g.add(box(1.96, 0.12, 1.56, ctx.lam('#5a3d28'), 0, 0.06, 0))
        for (const z of [-0.78, 0.78]) g.add(box(2.04, 0.18, 0.1, rim, 0, 0.1, z))
        for (const x of [-0.98, 0.98]) g.add(box(0.1, 0.18, 1.56, rim, x, 0.1, 0))
        crops(0.14)
        // かかし＋水桶（時代 4〜5 は石の水槽＋小さな屋根棚）
        g.add(cyl(0.03, 0.03, 0.72, 4, wood, 0.82, 0.46, 0))
        g.add(box(0.52, 0.05, 0.05, wood, 0.82, 0.62, 0))
        g.add(box(0.16, 0.16, 0.16, ctx.lam('#e8d9a8'), 0.82, 0.88, 0))
        g.add(cone(0.15, 0.14, 4, roof, 0.82, 1.02, 0).rotateY(Math.PI / 4))
        if (era >= 4) {
          g.add(box(0.38, 0.24, 0.38, stone, -0.82, 0.2, -0.6))
          g.add(box(0.28, 0.03, 0.28, ctx.basic(ctx.style.water), -0.82, 0.33, -0.6))
        }
      } else if (era === 6) {
        // 白い城：白大理石の花壇庭園＋金アーチ
        g.add(box(1.98, 0.12, 1.58, ctx.lam('#5a3d28'), 0, 0.06, 0))
        for (const z of [-0.79, 0.79]) g.add(box(2.08, 0.2, 0.1, white, 0, 0.1, z))
        for (const x of [-0.99, 0.99]) g.add(box(0.1, 0.2, 1.58, white, x, 0.1, 0))
        for (const [x, z] of [[-0.99, -0.79], [0.99, -0.79], [-0.99, 0.79], [0.99, 0.79]]) g.add(box(0.14, 0.28, 0.14, gold, x, 0.14, z))
        crops(0.14)
        for (const x of [-0.45, 0.45]) g.add(cyl(0.035, 0.04, 0.86, 6, gold, x, 0.52, -0.74))
        g.add(box(0.96, 0.05, 0.05, gold, 0, 0.96, -0.74))
      } else if (era === 7) {
        // じょうき：鉄骨温室フレーム＋れんが枠＋銅散水パイプ
        g.add(box(1.98, 0.12, 1.58, ctx.lam('#5a3d28'), 0, 0.06, 0))
        for (const z of [-0.79, 0.79]) g.add(box(2.06, 0.22, 0.1, brick, 0, 0.11, z))
        for (const x of [-0.99, 0.99]) g.add(box(0.1, 0.22, 1.58, brick, x, 0.11, 0))
        crops(0.14)
        for (const x of [-0.92, 0, 0.92]) {
          for (const z of [-0.72, 0.72]) g.add(box(0.045, 0.86, 0.045, iron, x, 0.55, z))
          g.add(box(0.045, 0.045, 1.48, iron, x, 0.98, 0))
        }
        g.add(cyl(0.03, 0.03, 1.88, 6, copper, 0, 0.92, 0).rotateZ(Math.PI / 2))
        g.add(cyl(0.14, 0.14, 0.44, 8, copper, -0.84, 0.44, -0.58))
      } else if (era === 8) {
        // まざり：石枠＋育成LEDバー＋苔
        g.add(box(1.96, 0.12, 1.56, ctx.lam('#5a3d28'), 0, 0.06, 0))
        for (const z of [-0.78, 0.78]) g.add(box(2.04, 0.18, 0.1, stone, 0, 0.1, z))
        for (const x of [-0.98, 0.98]) g.add(box(0.1, 0.18, 1.56, stone, x, 0.1, 0))
        crops(0.14, true)
        for (const x of [-0.9, 0.9]) g.add(box(0.05, 0.86, 0.05, iron, x, 0.52, -0.68))
        g.add(box(1.86, 0.06, 0.08, dsteel, 0, 0.94, -0.68))
        g.add(box(1.72, 0.04, 0.04, ctx.basic('#7dffc0'), 0, 0.9, -0.68))
        g.add(box(0.32, 0.18, 0.18, moss, -0.88, 0.2, 0.68))
      } else {
        // きかい（時代 9）：鋼鉄水耕栽培ユニット・シアン水槽・育成ライトバー
        g.add(box(2.04, 0.18, 1.64, dsteel, 0, 0.09, 0))
        g.add(box(1.88, 0.04, 1.48, ctx.basic('#38b8e0'), 0, 0.19, 0))
        crops(0.22, true)
        for (const [x, z] of [[-0.94, -0.74], [0.94, -0.74], [-0.94, 0.74], [0.94, 0.74]]) g.add(box(0.06, 0.9, 0.06, steel, x, 0.54, z))
        for (const z of [-0.45, 0.45]) {
          g.add(box(1.92, 0.05, 0.07, dsteel, 0, 0.98, z))
          g.add(box(1.76, 0.03, 0.04, ctx.basic('#5ef2ff'), 0, 0.95, z))
        }
        g.add(box(0.24, 0.48, 0.18, steel, 0.86, 0.42, 0.68))
        g.add(lit(ctx, 0.16, 0.14, 0.04, 0.86, 0.5, 0.78, '#5ef2ff'))
      }
      break
    }
    case 'well': {
      // いど：丸石＋わら → 木組み → 石造り切妻 → 白亜ガゼボ → れんが蒸気ポンプ → まざり電動井戸 → 鋼鉄給水コア
      const waterMesh = (r: number, y: number, col = ctx.style.water) => {
        const w = new THREE.Mesh(new THREE.CircleGeometry(r, 10).rotateX(-Math.PI / 2), ctx.basic(col))
        w.position.y = y
        g.add(w)
      }
      if (era <= 3) {
        g.add(cyl(0.42, 0.46, 0.4, 10, stone, 0, 0.2, 0))
        waterMesh(0.34, 0.36)
        for (const x of [-0.4, 0.4]) g.add(box(0.07, 0.85, 0.07, era <= 2 ? dark : wood, x, 0.8, 0))
        g.add(box(0.95, 0.07, 0.07, wood, 0, 1.2, 0))
        const rf = cone(0.62, 0.34, 4, era <= 2 ? ctx.lam('#c9a850') : roof, 0, 1.4, 0)
        rf.rotation.y = Math.PI / 4
        g.add(rf)
        g.add(snowCap(ctx, 0.62, 0.34, 1.4, 4, 0, 0, Math.PI / 4))
        g.add(cyl(0.09, 0.07, 0.14, 6, wood, 0, 0.88, 0))
      } else if (era <= 5) {
        g.add(cyl(0.56, 0.62, 0.12, 8, stone, 0, 0.06, 0))
        g.add(cyl(0.44, 0.48, 0.44, 8, stone, 0, 0.34, 0))
        waterMesh(0.35, 0.52)
        for (const x of [-0.44, 0.44]) g.add(box(0.1, 0.92, 0.1, stone, x, 0.94, 0))
        g.add(box(1.04, 0.08, 0.1, dark, 0, 1.38, 0))
        const rf = cone(0.68, 0.42, 4, roof, 0, 1.62, 0)
        rf.rotation.y = Math.PI / 4
        g.add(rf)
        g.add(snowCap(ctx, 0.68, 0.42, 1.62, 4, 0, 0, Math.PI / 4))
        g.add(lit(ctx, 0.09, 0.11, 0.09, 0.44, 1.22, 0.12))
      } else if (era === 6) {
        // 白亜ガゼボ井戸
        g.add(cyl(0.56, 0.62, 0.12, 10, white, 0, 0.06, 0))
        g.add(cyl(0.44, 0.46, 0.42, 10, white, 0, 0.33, 0))
        g.add(cyl(0.47, 0.47, 0.05, 10, gold, 0, 0.54, 0))
        waterMesh(0.36, 0.52)
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + Math.PI / 4
          g.add(cyl(0.04, 0.05, 0.9, 6, white, Math.cos(a) * 0.44, 0.94, Math.sin(a) * 0.44))
        }
        g.add(cone(0.64, 0.46, 8, roof, 0, 1.6, 0))
        g.add(snowCap(ctx, 0.64, 0.46, 1.6, 8))
        g.add(cyl(0.03, 0.03, 0.18, 6, gold, 0, 1.9, 0))
      } else if (era === 7) {
        // じょうき：れんが台＋蒸気ポンプ塔＋銅パイプ＋歯車
        g.add(cyl(0.56, 0.6, 0.14, 8, iron, 0, 0.07, 0))
        g.add(cyl(0.44, 0.48, 0.44, 8, brick, 0, 0.34, 0))
        waterMesh(0.35, 0.52)
        g.add(cyl(0.16, 0.2, 0.96, 8, copper, -0.34, 0.96, -0.14))
        g.add(cyl(0.045, 0.045, 0.46, 6, copper, -0.06, 1.18, -0.14).rotateZ(Math.PI / 2))
        g.add(cyl(0.14, 0.14, 0.05, 8, brass, -0.34, 0.88, 0.08).rotateX(Math.PI / 2))
        const chim = cyl(0.07, 0.09, 0.46, 6, iron, -0.34, 1.56, -0.14)
        chim.name = 'chimney'
        g.add(chim)
        g.add(lit(ctx, 0.1, 0.12, 0.1, 0.36, 0.72, 0.22, '#ffb347'))
      } else if (era === 8) {
        // まざり：石井戸＋電動ポンプボックス＋光る水位計＋苔
        g.add(cyl(0.46, 0.5, 0.44, 10, stone, 0, 0.22, 0))
        waterMesh(0.36, 0.4)
        g.add(box(0.28, 0.42, 0.24, steel, 0.46, 0.32, 0))
        g.add(box(0.06, 0.26, 0.06, ctx.basic('#7dffc0'), 0.46, 0.34, 0.13))
        g.add(cyl(0.03, 0.03, 0.54, 6, iron, 0.22, 0.62, 0).rotateZ(Math.PI / 2))
        g.add(box(0.24, 0.2, 0.14, moss, -0.44, 0.22, 0.2))
        g.add(lit(ctx, 0.1, 0.1, 0.1, 0.46, 0.6, 0, '#7dffc0'))
      } else {
        // きかい（時代 9）：鋼鉄給水コア・シアン発光タンク
        g.add(cyl(0.56, 0.62, 0.14, 8, dsteel, 0, 0.07, 0))
        g.add(cyl(0.38, 0.42, 0.86, 8, steel, 0, 0.56, 0))
        g.add(cyl(0.41, 0.41, 0.26, 8, ctx.basic('#5ef2ff'), 0, 0.58, 0))
        g.add(cyl(0.46, 0.42, 0.12, 8, dsteel, 0, 1.04, 0))
        g.add(lit(ctx, 0.14, 0.14, 0.14, 0, 1.2, 0, '#5ef2ff'))
        g.add(snowSlab(ctx, 0.72, 0.72, 0, 1.12, 0))
      }
      break
    }
    case 'tower': {
      g.add(cyl(0.42, 0.52, 1.5, 8, stone, 0, 0.75, 0))
      g.add(cyl(0.6, 0.5, 0.2, 8, stone, 0, 1.6, 0))
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2
        g.add(box(0.2, 0.2, 0.2, stone, Math.cos(a) * 0.52, 1.82, Math.sin(a) * 0.52))
      }
      g.add(cone(0.48, 0.6, 8, roof, 0, 2.15, 0))
      g.add(snowCap(ctx, 0.48, 0.6, 2.15, 8))
      g.add(lit(ctx, 0.1, 0.3, 0.06, 0, 1.1, 0.46))
      g.add(lit(ctx, 0.1, 0.3, 0.06, 0, 1.1, -0.46))
      g.add(flag(ctx, 0, 2.4, 0))
      break
    }
    case 'cradle': {
      // ゆりかごごや：丸太わら小屋 → かわいい保育小屋 → 石造り保育舎 → 白亜ドーム → れんがふ化器 → まざり保育室 → 鋼鉄バイオふ化ポッド
      const topEgg = (y: number, col = '#fff3d6', dot = '#7fd1ff') => {
        const egg = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), era === 9 ? ctx.basic('#e8fbff') : ctx.lam(col))
        egg.scale.set(1, 1.3, 1)
        egg.position.set(0, y, 0)
        g.add(egg)
        for (let i = 0; i < 3; i++) g.add(box(0.055, 0.055, 0.055, ctx.basic(dot), -0.075 + i * 0.075, y - 0.06 + i * 0.05, 0.15))
      }
      if (era <= 2) {
        g.add(cyl(0.62, 0.68, 0.5, 8, wood, 0, 0.25, 0))
        g.add(cone(0.86, 0.56, 8, ctx.lam('#c9a850'), 0, 0.78, 0))
        g.add(snowCap(ctx, 0.86, 0.56, 0.78, 8))
        g.add(box(0.26, 0.36, 0.05, dark, 0, 0.2, 0.65))
        topEgg(1.2)
      } else if (era <= 5) {
        const body = era >= 4 ? stone : ctx.lam('#f6d6e0')
        g.add(cyl(0.66, 0.74, 0.58, 10, body, 0, 0.29, 0))
        if (era >= 4) g.add(cyl(0.7, 0.7, 0.08, 10, ctx.lam('#f6d6e0'), 0, 0.58, 0))
        g.add(cone(0.92, 0.62, 10, ctx.lam(mix(ctx.style.accent, '#ff9ecb', 0.6)), 0, 0.9, 0))
        g.add(snowCap(ctx, 0.92, 0.62, 0.9, 10))
        g.add(box(0.28, 0.4, 0.05, dark, 0, 0.22, 0.72))
        g.add(lit(ctx, 0.16, 0.16, 0.05, 0.42, 0.36, 0.56))
        topEgg(1.34)
      } else if (era === 6) {
        g.add(cyl(0.68, 0.74, 0.56, 10, white, 0, 0.28, 0))
        g.add(cyl(0.72, 0.72, 0.06, 10, gold, 0, 0.58, 0))
        g.add(cone(0.88, 0.64, 10, roof, 0, 0.92, 0))
        g.add(snowCap(ctx, 0.88, 0.64, 0.92, 10))
        g.add(box(0.28, 0.42, 0.05, dark, 0, 0.22, 0.72))
        g.add(lit(ctx, 0.16, 0.2, 0.05, 0.42, 0.36, 0.56, '#fff4d8'))
        topEgg(1.38, '#fff7e0', '#ffd23f')
      } else if (era === 7) {
        // れんがのあったかふ化器＋銅パイプ＋煙突
        g.add(cyl(0.66, 0.74, 0.58, 8, brick, 0, 0.29, 0))
        g.add(cyl(0.72, 0.72, 0.08, 8, iron, 0, 0.6, 0))
        g.add(cone(0.84, 0.52, 8, copper, 0, 0.88, 0))
        g.add(snowCap(ctx, 0.84, 0.52, 0.88, 8))
        const chim = cyl(0.08, 0.1, 0.55, 6, iron, 0.48, 0.96, -0.3)
        chim.name = 'chimney'
        g.add(chim)
        g.add(cyl(0.035, 0.035, 0.54, 6, copper, -0.68, 0.42, 0))
        g.add(lit(ctx, 0.2, 0.2, 0.05, 0, 0.34, 0.7, '#ffb347'))
        topEgg(1.28, '#fff2d0', '#ffb347')
      } else if (era === 8) {
        g.add(cyl(0.66, 0.72, 0.56, 10, ctx.lam('#8f9a8c', ctx.rock), 0, 0.28, 0))
        g.add(cone(0.88, 0.56, 10, roof, 0, 0.84, 0))
        g.add(snowCap(ctx, 0.88, 0.56, 0.84, 10))
        g.add(box(0.32, 0.22, 0.06, dsteel, 0.44, 0.36, 0.52))
        g.add(box(0.24, 0.16, 0.07, ctx.basic('#7dffc0'), 0.44, 0.36, 0.53))
        g.add(box(0.22, 0.3, 0.12, moss, -0.64, 0.24, 0.2))
        topEgg(1.28, '#e8ffe8', '#7dffc0')
      } else {
        // きかい（時代 9）：バイオふ化ポッド
        g.add(cyl(0.7, 0.76, 0.22, 8, dsteel, 0, 0.11, 0))
        g.add(cyl(0.56, 0.62, 0.64, 8, steel, 0, 0.54, 0))
        g.add(cyl(0.58, 0.58, 0.1, 8, ctx.basic('#5ef2ff'), 0, 0.56, 0))
        g.add(cyl(0.62, 0.56, 0.14, 8, dsteel, 0, 0.92, 0))
        g.add(lit(ctx, 0.22, 0.18, 0.05, 0, 0.36, 0.6, '#5ef2ff'))
        topEgg(1.24, '#e8fbff', '#5ef2ff')
      }
      break
    }
    case 'wall': {
      g.add(box(1.2, 0.7, 0.34, stone, 0, 0.35, 0))
      for (const x of [-0.4, 0, 0.4]) g.add(box(0.26, 0.16, 0.34, stone, x, 0.78, 0))
      break
    }
    case 'castle': {
      g.add(box(2.6, 0.5, 2.2, stone, 0, 0.25, 0))
      g.add(box(1.3, 1.7, 1.2, stone, 0, 1.35, 0))
      for (const [x, z] of [[-0.5, -0.45], [0.5, -0.45], [-0.5, 0.45], [0.5, 0.45], [0, -0.45], [0, 0.45]]) g.add(box(0.22, 0.2, 0.22, stone, x, 2.3, z))
      const kr = cone(0.9, 0.9, 4, roof, 0, 2.75, 0)
      kr.rotation.y = Math.PI / 4
      g.add(kr)
      g.add(snowCap(ctx, 0.9, 0.9, 2.75, 4, 0, 0, Math.PI / 4))
      for (const [x, z] of [[-1.15, -0.95], [1.15, -0.95], [-1.15, 0.95], [1.15, 0.95]]) {
        g.add(cyl(0.32, 0.38, 1.5, 8, stone, x, 1.25, z))
        g.add(cone(0.44, 0.55, 8, roof, x, 2.25, z))
        g.add(snowCap(ctx, 0.44, 0.55, 2.25, 8, x, z))
        g.add(lit(ctx, 0.08, 0.22, 0.05, x, 1.4, z + 0.33))
      }
      g.add(box(0.5, 0.62, 0.06, dark, 0, 0.8, 0.62))
      g.add(lit(ctx, 0.2, 0.26, 0.05, -0.3, 1.7, 0.62))
      g.add(lit(ctx, 0.2, 0.26, 0.05, 0.3, 1.7, 0.62))
      g.add(flag(ctx, 0, 3.1, 0))
      g.add(flag(ctx, -1.15, 2.5, -0.95))
      g.add(flag(ctx, 1.15, 2.5, -0.95))
      break
    }
    case 'bridge': {
      const n = Math.max(3, Math.round(len / 0.3))
      for (let i = 0; i < n; i++) g.add(box(0.28, 0.07, 1.0, wood, -len / 2 + (i + 0.5) * (len / n), 0.03, 0))
      for (const z of [-0.5, 0.5]) {
        g.add(box(len, 0.07, 0.06, wood, 0, 0.3, z))
        for (let i = 0; i <= 4; i++) g.add(box(0.07, 0.34, 0.07, wood, -len / 2 + (i / 4) * len, 0.17, z))
      }
      break
    }
    case 'fountain': {
      // ふんすい：素朴な湧き水池 → 石の2段噴水 → 白大理石3段噴水 → れんが＆銅の蒸気噴水 → 苔＋光る噴水 → 鋼鉄エネルギー噴水
      const water = era === 9 ? '#5ef2ff' : era === 8 ? '#68e8c8' : ctx.style.water
      const basinMat = era <= 2 ? stone : era === 6 ? white : era === 7 ? brick : era === 9 ? dsteel : stone
      const trimMat = era === 6 ? gold : era === 7 ? copper : era === 9 ? steel : era <= 2 ? wood : stone
      const postMat = era === 6 ? gold : era >= 7 ? iron : dark
      const bulbCol = era === 6 ? '#fff4d8' : era === 7 ? '#ffb347' : era === 8 ? '#7dffc0' : era === 9 ? '#5ef2ff' : ctx.style.accent
      g.add(cyl(1.02, 1.1, 0.3, 14, basinMat, 0, 0.15, 0))
      if (era >= 6) g.add(cyl(1.06, 1.06, 0.05, 14, era === 9 ? ctx.basic('#5ef2ff') : trimMat, 0, 0.31, 0))
      const w1 = new THREE.Mesh(new THREE.CircleGeometry(0.88, 14).rotateX(-Math.PI / 2), ctx.basic(water))
      w1.position.y = 0.305
      w1.name = 'water'
      g.add(w1)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        const m = box(0.24, 0.12, 0.2, trimMat, Math.cos(a) * 1.02, 0.34, Math.sin(a) * 1.02)
        m.rotation.y = -a
        g.add(m)
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4
        g.add(cyl(0.035, 0.05, era >= 6 ? 0.85 : 0.75, 5, postMat, Math.cos(a) * 1.28, 0.4, Math.sin(a) * 1.28))
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), ctx.basic(bulbCol))
        bulb.position.set(Math.cos(a) * 1.28, era >= 6 ? 0.88 : 0.8, Math.sin(a) * 1.28)
        bulb.name = 'lit'
        g.add(bulb)
      }
      g.add(cyl(0.2, 0.3, 0.5, 8, trimMat, 0, 0.5, 0))
      g.add(cyl(0.58, 0.24, 0.16, 12, basinMat, 0, 0.82, 0))
      const w2 = new THREE.Mesh(new THREE.CircleGeometry(0.5, 12).rotateX(-Math.PI / 2), ctx.basic(water))
      w2.position.y = 0.91
      w2.name = 'water'
      g.add(w2)
      g.add(cyl(0.07, 0.09, era >= 6 ? 0.5 : 0.4, 6, trimMat, 0, 1.12, 0))
      if (era === 6) g.add(cyl(0.3, 0.14, 0.1, 10, gold, 0, 1.22, 0))
      if (era === 7) {
        g.add(cyl(0.22, 0.22, 0.06, 8, brass, 0, 1.15, 0))
        const chim = cyl(0.06, 0.08, 0.3, 6, copper, 0, 1.38, 0)
        chim.name = 'chimney'
        g.add(chim)
      }
      if (era === 8) g.add(box(0.32, 0.18, 0.18, moss, -0.92, 0.26, 0.42))
      if (era === 9) g.add(cyl(0.36, 0.36, 0.05, 10, ctx.basic('#5ef2ff'), 0, 1.18, 0))
      const cur = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.68, 0.5, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: water, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }),
      )
      cur.position.y = 0.58
      cur.name = 'curtain'
      g.add(cur)
      const jetMat = new THREE.MeshBasicMaterial({ color: mix(water, '#ffffff', 0.45), transparent: true, opacity: 0.85 })
      for (const [x, z, h] of [[0, 0, 0.6], [0.14, 0, 0.4], [-0.14, 0.04, 0.4], [0, -0.14, 0.36]] as const) {
        const j = cyl(0.03, 0.05, h, 5, jetMat, x, 1.32 + h / 2, z)
        j.name = 'jet'
        j.userData.h = h
        g.add(j)
      }
      break
    }
    case 'windmill': {
      // ふうしゃ：時代ごとに 丸太やぐら → 木組み風車 → 石塔風車 → 白亜の尖塔風車 → れんが蒸気風車 → まざり風車 → 鋼鉄エネルギー風力タワー
      const blades = new THREE.Group()
      blades.name = 'blades'
      let hubY = 1.75
      let hubZ = 0.72
      if (era <= 2) {
        // 初期：丸太のやぐら＋小さな木小屋＋素朴な板羽根
        for (const [sx, sz] of [[-0.44, -0.44], [0.44, -0.44], [-0.44, 0.44], [0.44, 0.44]]) {
          const p = cyl(0.06, 0.08, 1.4, 6, dark, sx * 0.78, 0.68, sz * 0.78)
          p.rotation.z = sx > 0 ? 0.14 : -0.14
          p.rotation.x = sz > 0 ? -0.14 : 0.14
          g.add(p)
        }
        g.add(box(0.86, 0.08, 0.86, wood, 0, 1.18, 0))
        g.add(box(0.68, 0.68, 0.68, wood, 0, 1.56, 0))
        const rf = cone(0.58, 0.44, 4, ctx.lam('#c9a850'), 0, 2.12, 0)
        rf.rotation.y = Math.PI / 4
        g.add(rf)
        g.add(snowCap(ctx, 0.58, 0.44, 2.12, 4, 0, 0, Math.PI / 4))
        g.add(lit(ctx, 0.14, 0.16, 0.05, 0, 1.5, 0.36))
        hubY = 1.72
        hubZ = 0.58
        g.add(cyl(0.05, 0.05, 0.4, 6, dark, 0, hubY, 0.38).rotateX(Math.PI / 2))
        blades.add(cyl(0.08, 0.08, 0.12, 6, dark).rotateX(Math.PI / 2))
        for (let i = 0; i < 4; i++) {
          const arm = new THREE.Group()
          arm.rotation.z = (i * Math.PI) / 2
          arm.add(box(0.055, 1.1, 0.04, dark, 0, 0.56, 0))
          arm.add(box(0.26, 0.72, 0.025, wood, 0.15, 0.66, 0.02))
          blades.add(arm)
        }
      } else if (era === 3) {
        // 木組みの風車小屋
        g.add(cyl(0.64, 0.72, 0.3, 8, stone, 0, 0.15, 0))
        g.add(cyl(0.4, 0.56, 1.5, 8, wood, 0, 1.05, 0))
        g.add(cyl(0.45, 0.47, 0.1, 8, ctx.lam(ctx.style.accent), 0, 1.0, 0))
        g.add(box(0.3, 0.5, 0.06, dark, 0, 0.55, 0.55))
        g.add(lit(ctx, 0.14, 0.18, 0.05, 0, 1.35, 0.46))
        g.add(cone(0.52, 0.5, 8, roof, 0, 2.05, 0))
        g.add(snowCap(ctx, 0.52, 0.5, 2.05, 8))
        g.add(cyl(0.05, 0.05, 0.5, 6, dark, 0, hubY, 0.45).rotateX(Math.PI / 2))
        blades.add(cyl(0.09, 0.09, 0.14, 6, dark).rotateX(Math.PI / 2))
        for (let i = 0; i < 4; i++) {
          const arm = new THREE.Group()
          arm.rotation.z = (i * Math.PI) / 2
          arm.add(box(0.06, 1.2, 0.04, wood, 0, 0.62, 0))
          arm.add(box(0.3, 0.8, 0.025, ctx.lam(i % 2 ? '#f7f2e6' : ctx.style.accent), 0.17, 0.72, 0.03))
          for (const y of [0.45, 0.72, 0.98]) arm.add(box(0.32, 0.03, 0.03, wood, 0.17, y, 0.03))
          blades.add(arm)
        }
      } else if (era <= 5) {
        // 石塔風車：厚い石塔＋石バルコニー＋大きな格子羽根＋旗
        g.add(cyl(0.72, 0.82, 0.36, 8, stone, 0, 0.18, 0))
        g.add(cyl(0.48, 0.64, 1.65, 8, stone, 0, 1.18, 0))
        g.add(cyl(0.68, 0.6, 0.1, 8, dark, 0, 1.08, 0))
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2
          g.add(box(0.05, 0.2, 0.05, dark, Math.cos(a) * 0.64, 1.22, Math.sin(a) * 0.64))
        }
        g.add(box(0.32, 0.52, 0.06, dark, 0, 0.6, 0.62))
        g.add(lit(ctx, 0.15, 0.22, 0.05, 0, 1.5, 0.52))
        g.add(cone(0.58, 0.58, 8, roof, 0, 2.28, 0))
        g.add(snowCap(ctx, 0.58, 0.58, 2.28, 8))
        g.add(flag(ctx, 0, 2.58, 0))
        hubY = 1.92
        hubZ = 0.78
        g.add(cyl(0.06, 0.06, 0.54, 6, iron, 0, hubY, 0.5).rotateX(Math.PI / 2))
        blades.add(cyl(0.11, 0.11, 0.16, 8, iron).rotateX(Math.PI / 2))
        for (let i = 0; i < 4; i++) {
          const arm = new THREE.Group()
          arm.rotation.z = (i * Math.PI) / 2
          arm.add(box(0.07, 1.32, 0.05, dark, 0, 0.68, 0))
          arm.add(box(0.34, 0.88, 0.025, ctx.lam('#f4efe2'), 0.19, 0.78, 0.03))
          for (const y of [0.46, 0.76, 1.06]) arm.add(box(0.36, 0.03, 0.03, dark, 0.19, y, 0.03))
          blades.add(arm)
        }
      } else if (era === 6) {
        // 白い城：白亜の八角尖塔＋青い屋根＋金のリング＋6 枚羽根
        g.add(cyl(0.7, 0.78, 0.34, 8, white, 0, 0.17, 0))
        g.add(cyl(0.44, 0.6, 1.72, 8, white, 0, 1.2, 0))
        g.add(cyl(0.56, 0.56, 0.07, 8, gold, 0, 1.1, 0))
        g.add(cyl(0.47, 0.47, 0.07, 8, gold, 0, 2.02, 0))
        g.add(box(0.3, 0.54, 0.06, dark, 0, 0.6, 0.58))
        g.add(lit(ctx, 0.14, 0.28, 0.05, 0, 1.5, 0.49, '#fff4d8'))
        g.add(cone(0.54, 0.72, 8, roof, 0, 2.42, 0))
        g.add(snowCap(ctx, 0.54, 0.72, 2.42, 8))
        g.add(cyl(0.035, 0.04, 0.28, 6, gold, 0, 2.86, 0))
        hubY = 1.94
        hubZ = 0.74
        g.add(cyl(0.055, 0.055, 0.52, 8, gold, 0, hubY, 0.48).rotateX(Math.PI / 2))
        blades.add(cyl(0.11, 0.11, 0.16, 8, gold).rotateX(Math.PI / 2))
        for (let i = 0; i < 6; i++) {
          const arm = new THREE.Group()
          arm.rotation.z = (i * Math.PI) / 3
          arm.add(box(0.05, 1.28, 0.04, gold, 0, 0.65, 0))
          arm.add(box(0.24, 0.84, 0.025, i % 2 ? white : roof, 0.14, 0.76, 0.025))
          blades.add(arm)
        }
      } else if (era === 7) {
        // じょうき：れんが風車工場＋銅ボイラー＋鉄煙突＋6 枚真鍮タービン羽根
        g.add(cyl(0.72, 0.8, 0.34, 8, iron, 0, 0.17, 0))
        g.add(cyl(0.48, 0.62, 1.66, 8, brick, 0, 1.17, 0))
        for (const y of [0.8, 1.48, 2.0]) g.add(cyl(0.58 - y * 0.05, 0.6 - y * 0.05, 0.07, 8, iron, 0, y, 0))
        g.add(cyl(0.54, 0.54, 0.22, 8, iron, 0, 2.12, 0))
        g.add(cone(0.56, 0.36, 8, roof, 0, 2.4, 0))
        g.add(snowCap(ctx, 0.56, 0.36, 2.4, 8))
        // 銅ボイラー＆鉄煙突
        g.add(cyl(0.22, 0.22, 0.74, 8, copper, -0.68, 0.7, -0.15))
        g.add(cyl(0.045, 0.045, 0.46, 6, copper, -0.45, 1.0, -0.15).rotateZ(Math.PI / 2))
        const chim = cyl(0.1, 0.13, 0.9, 8, iron, 0.46, 2.24, -0.34)
        chim.name = 'chimney'
        g.add(chim)
        g.add(box(0.32, 0.5, 0.06, iron, 0, 0.58, 0.6))
        g.add(lit(ctx, 0.18, 0.2, 0.05, 0, 1.48, 0.52, '#ffb347'))
        hubY = 1.9
        hubZ = 0.76
        g.add(cyl(0.07, 0.07, 0.54, 8, copper, 0, hubY, 0.5).rotateX(Math.PI / 2))
        blades.add(cyl(0.14, 0.14, 0.16, 8, brass).rotateX(Math.PI / 2))
        for (let i = 0; i < 6; i++) {
          const arm = new THREE.Group()
          arm.rotation.z = (i * Math.PI) / 3
          arm.add(box(0.06, 1.24, 0.04, iron, 0, 0.63, 0))
          arm.add(box(0.26, 0.78, 0.03, i % 2 ? copper : brass, 0.15, 0.74, 0.025))
          blades.add(arm)
        }
      } else if (era === 8) {
        // まざり：石塔にソーラー風パネル・ケーブル・苔・光るハブの羽根
        g.add(cyl(0.68, 0.76, 0.32, 8, stone, 0, 0.16, 0))
        g.add(cyl(0.44, 0.58, 1.62, 8, ctx.lam('#8f9a8c', ctx.rock), 0, 1.13, 0))
        g.add(box(0.28, 0.7, 0.14, moss, -0.5, 0.7, 0.2))
        g.add(box(0.46, 0.05, 0.34, steel, 0.56, 0.56, 0.34).rotateX(0.45))
        g.add(box(0.4, 0.06, 0.28, ctx.basic('#5ef2ff'), 0.56, 0.58, 0.34).rotateX(0.45))
        g.add(cone(0.52, 0.44, 8, roof, 0, 2.16, 0))
        g.add(snowCap(ctx, 0.52, 0.44, 2.16, 8))
        g.add(cyl(0.025, 0.03, 0.6, 5, iron, 0, 2.62, 0))
        g.add(lit(ctx, 0.16, 0.2, 0.05, 0, 1.4, 0.48, '#7dffc0'))
        hubY = 1.84
        hubZ = 0.72
        g.add(cyl(0.06, 0.06, 0.5, 6, iron, 0, hubY, 0.46).rotateX(Math.PI / 2))
        blades.add(cyl(0.12, 0.12, 0.14, 8, ctx.basic('#7dffc0')).rotateX(Math.PI / 2))
        for (let i = 0; i < 4; i++) {
          const arm = new THREE.Group()
          arm.rotation.z = (i * Math.PI) / 2
          arm.add(box(0.06, 1.24, 0.04, iron, 0, 0.63, 0))
          arm.add(box(0.28, 0.82, 0.025, i % 2 ? steel : ctx.lam('#7dffc0'), 0.16, 0.74, 0.03))
          blades.add(arm)
        }
      } else {
        // きかい（時代 9）：鋼鉄エネルギー風力タワー・シアン発光コア・3 枚ブレード
        g.add(cyl(0.68, 0.78, 0.28, 8, dsteel, 0, 0.14, 0))
        g.add(cyl(0.26, 0.44, 1.92, 8, steel, 0, 1.22, 0))
        for (const y of [0.7, 1.25, 1.8]) g.add(cyl(0.4 - y * 0.07, 0.42 - y * 0.07, 0.05, 8, ctx.basic('#5ef2ff'), 0, y, 0))
        g.add(box(0.38, 0.34, 0.68, dsteel, 0, 2.26, 0.06))
        g.add(lit(ctx, 0.14, 0.14, 0.14, 0, 2.5, 0.04, '#5ef2ff'))
        g.add(snowSlab(ctx, 0.4, 0.68, 0, 2.45, 0.06))
        hubY = 2.26
        hubZ = 0.46
        blades.add(cyl(0.13, 0.13, 0.16, 8, ctx.basic('#5ef2ff')).rotateX(Math.PI / 2))
        for (let i = 0; i < 3; i++) {
          const arm = new THREE.Group()
          arm.rotation.z = (i * Math.PI * 2) / 3
          arm.add(box(0.14, 1.38, 0.035, white, 0, 0.72, 0))
          arm.add(box(0.04, 1.1, 0.045, ctx.basic('#5ef2ff'), 0, 0.68, 0))
          blades.add(arm)
        }
      }
      blades.position.set(0, hubY, hubZ)
      g.add(blades)
      // 麦袋 / 資材（時代 1〜6 は小麦袋、7〜9 はタンク/コンテナ）
      if (era <= 6) {
        for (const [x, z, s] of [[0.62, 0.55, 1], [0.8, 0.4, 0.8]] as const) {
          const sack = new THREE.Mesh(new THREE.SphereGeometry(0.15 * s, 6, 5), ctx.lam('#e8d9a8'))
          sack.scale.y = 1.2
          sack.position.set(x, 0.14 * s + 0.02, z)
          g.add(sack)
        }
      } else {
        g.add(box(0.32, 0.28, 0.28, era === 7 ? copper : dsteel, 0.68, 0.16, 0.48))
        g.add(box(0.24, 0.05, 0.24, era === 7 ? brass : ctx.basic('#5ef2ff'), 0.68, 0.31, 0.48))
      }
      break
    }
    case 'lighthouse': {
      // とうだい：丸太かがり火やぐら → しま模様の石灯台 → 白亜と金の尖塔灯台 → れんが蒸気灯台 → パラボラまざり灯台 → 鋼鉄レーザービーコン
      const beamCol = era === 9 ? '#5ef2ff' : era === 8 ? '#7dffc0' : '#fff2a8'
      let lampY = 3.15
      if (era <= 2) {
        // 初期：丸太やぐら＋かがり火台
        for (const [sx, sz] of [[-0.46, -0.46], [0.46, -0.46], [-0.46, 0.46], [0.46, 0.46]]) {
          const p = cyl(0.06, 0.09, 2.5, 6, dark, sx * 0.72, 1.25, sz * 0.72)
          p.rotation.z = sx > 0 ? 0.1 : -0.1
          p.rotation.x = sz > 0 ? -0.1 : 0.1
          g.add(p)
        }
        g.add(box(0.86, 0.1, 0.86, wood, 0, 2.48, 0))
        g.add(cyl(0.32, 0.24, 0.22, 8, iron, 0, 2.64, 0))
        const fire = cone(0.28, 0.42, 7, ctx.basic('#ffb347'), 0, 2.94, 0)
        fire.name = 'lit'
        g.add(fire)
        lampY = 2.94
      } else if (era <= 5) {
        const w = ctx.lam('#f2eee4')
        g.add(cyl(0.66, 0.74, 0.3, 8, stone, 0, 0.15, 0))
        g.add(cyl(0.5, 0.6, 0.85, 8, w, 0, 0.72, 0))
        g.add(cyl(0.43, 0.5, 0.8, 8, roof, 0, 1.55, 0))
        g.add(cyl(0.37, 0.43, 0.8, 8, w, 0, 2.35, 0))
        g.add(cyl(0.55, 0.42, 0.14, 8, stone, 0, 2.82, 0))
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2
          g.add(box(0.04, 0.22, 0.04, dark, Math.cos(a) * 0.52, 3.0, Math.sin(a) * 0.52))
        }
        g.add(box(0.26, 0.4, 0.06, dark, 0, 0.5, 0.6))
        g.add(lit(ctx, 0.1, 0.16, 0.05, 0, 1.55, 0.46))
        g.add(lit(ctx, 0.09, 0.14, 0.05, 0, 2.35, 0.4))
        const lamp = cyl(0.27, 0.27, 0.46, 8, ctx.basic('#ffe9a0'), 0, 3.15, 0)
        lamp.name = 'lit'
        g.add(lamp)
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + Math.PI / 4
          g.add(box(0.05, 0.5, 0.05, dark, Math.cos(a) * 0.28, 3.15, Math.sin(a) * 0.28))
        }
        g.add(cone(0.4, 0.4, 8, roof, 0, 3.6, 0))
        g.add(snowCap(ctx, 0.4, 0.4, 3.6, 8))
      } else if (era === 6) {
        // 白い城：白亜と金の尖塔灯台
        g.add(cyl(0.68, 0.76, 0.34, 8, white, 0, 0.17, 0))
        g.add(cyl(0.4, 0.56, 2.46, 8, white, 0, 1.56, 0))
        for (const y of [1.1, 2.0, 2.8]) g.add(cyl(0.56 - y * 0.04, 0.56 - y * 0.04, 0.07, 8, gold, 0, y, 0))
        g.add(box(0.26, 0.46, 0.06, dark, 0, 0.56, 0.56))
        g.add(lit(ctx, 0.1, 0.22, 0.05, 0, 1.55, 0.47, '#fff4d8'))
        const lamp = cyl(0.28, 0.28, 0.48, 8, ctx.basic('#fff4d8'), 0, 3.12, 0)
        lamp.name = 'lit'
        g.add(lamp)
        g.add(cone(0.42, 0.58, 8, roof, 0, 3.66, 0))
        g.add(snowCap(ctx, 0.42, 0.58, 3.66, 8))
        g.add(cyl(0.035, 0.04, 0.28, 6, gold, 0, 4.06, 0))
      } else if (era === 7) {
        // じょうき：れんが＆鉄骨の蒸気灯台＋銅パイプ
        g.add(cyl(0.68, 0.76, 0.32, 8, iron, 0, 0.16, 0))
        g.add(cyl(0.44, 0.58, 2.42, 8, brick, 0, 1.52, 0))
        for (const y of [1.0, 1.85, 2.74]) g.add(cyl(0.56 - y * 0.04, 0.56 - y * 0.04, 0.08, 8, iron, 0, y, 0))
        g.add(cyl(0.05, 0.05, 2.3, 6, copper, -0.52, 1.48, 0))
        g.add(lit(ctx, 0.12, 0.18, 0.05, 0, 1.5, 0.5, '#ffb347'))
        const lamp = cyl(0.3, 0.3, 0.48, 8, ctx.basic('#ffd27a'), 0, 3.08, 0)
        lamp.name = 'lit'
        g.add(lamp)
        g.add(cone(0.42, 0.36, 8, copper, 0, 3.5, 0))
        g.add(snowCap(ctx, 0.42, 0.36, 3.5, 8))
      } else if (era === 8) {
        // まざり：石灯台＋パラボラアンテナ＋苔＋緑光
        g.add(cyl(0.66, 0.74, 0.3, 8, stone, 0, 0.15, 0))
        g.add(cyl(0.4, 0.56, 2.42, 8, ctx.lam('#8f9a8c', ctx.rock), 0, 1.5, 0))
        g.add(box(0.28, 0.9, 0.14, moss, -0.5, 0.9, 0.2))
        g.add(cyl(0.34, 0.1, 0.14, 8, steel, 0.52, 2.2, 0.2).rotateZ(-0.9))
        g.add(lit(ctx, 0.12, 0.18, 0.05, 0, 1.5, 0.48, '#7dffc0'))
        const lamp = cyl(0.28, 0.28, 0.46, 8, ctx.basic('#7dffc0'), 0, 3.08, 0)
        lamp.name = 'lit'
        g.add(lamp)
        g.add(cone(0.4, 0.38, 8, roof, 0, 3.5, 0))
        g.add(snowCap(ctx, 0.4, 0.38, 3.5, 8))
        g.add(cyl(0.025, 0.03, 0.65, 5, iron, 0, 3.92, 0))
      } else {
        // きかい（時代 9）：鋼鉄レーザービーコンタワー
        g.add(cyl(0.68, 0.78, 0.28, 8, dsteel, 0, 0.14, 0))
        g.add(cyl(0.28, 0.48, 2.55, 8, steel, 0, 1.55, 0))
        for (const y of [0.9, 1.6, 2.3]) g.add(cyl(0.48 - y * 0.06, 0.48 - y * 0.06, 0.06, 8, ctx.basic('#5ef2ff'), 0, y, 0))
        g.add(cyl(0.44, 0.36, 0.14, 8, dsteel, 0, 2.86, 0))
        const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), ctx.basic('#5ef2ff'))
        lamp.position.y = 3.24
        lamp.name = 'lit'
        g.add(lamp)
        lampY = 3.24
      }
      // 光（夜だけ見える。World が回す）
      const beam = new THREE.Group()
      beam.name = 'beam'
      beam.position.y = lampY
      const bm = new THREE.MeshBasicMaterial({ color: beamCol, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending })
      beam.add(box(2.6, 0.14, 0.3, bm, 1.55, 0, 0))
      beam.add(box(2.6, 0.14, 0.3, bm, -1.55, 0, 0))
      beam.visible = false
      g.add(beam)
      break
    }
    case 'market': {
      // いちば：時代ごとに 丸太の露店 → 木組みの市場 → 石畳アーケード → 白大理石バザール → 鉄骨蒸気アーケード → まざり電光市場 → 鋼鉄トレードハブ
      const plank = ctx.lam(mix(ctx.style.wall, '#000000', 0.15), ctx.bark)
      const goodsA = ['#ff7a4a', '#7fd05a', '#ffd23f', '#ff8fb1', '#ff7a4a']
      const goodsB = ['#9fd8ff', '#ffe9a8', '#c9a8ff', '#7fd05a', '#ffe9a8']
      const putGoods = (x: number, y: number, z: number, goods: string[]) => {
        goods.forEach((col, i) => {
          const px = x - 0.36 + i * 0.18
          if (i % 2) g.add(box(0.11, 0.11, 0.11, ctx.basic(col), px, y, z))
          else g.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), ctx.basic(col)).translateX(px).translateY(y).translateZ(z))
        })
      }
      if (era <= 2) {
        // 初期：地面に素朴な丸太の露店 2 軒＋わら/布ひさし＋石かまど
        const stall = (x: number, awn: string, goods: string[]) => {
          g.add(box(0.92, 0.44, 0.48, wood, x, 0.22, 0.2))
          for (const sx of [-0.44, 0.44]) {
            g.add(cyl(0.035, 0.045, 1.05, 5, dark, x + sx, 0.52, 0.44))
            g.add(cyl(0.035, 0.045, 1.22, 5, dark, x + sx, 0.61, -0.18))
          }
          const rf = box(1.06, 0.05, 0.86, ctx.lam(awn), x, 1.12, 0.14)
          rf.rotation.x = 0.28
          g.add(rf)
          g.add(snowSlab(ctx, 1.08, 0.86, x, 1.16, 0.14, 0.28))
          putGoods(x, 0.52, 0.2, goods)
          g.add(lit(ctx, 0.09, 0.09, 0.09, x + 0.44, 0.94, 0.48))
        }
        stall(-0.7, '#c9a850', goodsA)
        stall(0.7, '#b58d52', goodsB)
        g.add(box(0.4, 0.24, 0.3, stone, 0, 0.12, -0.52))
        const chim = box(0.1, 0.3, 0.1, stone, 0.06, 0.38, -0.55)
        chim.name = 'chimney'
        g.add(chim)
        g.add(cyl(0.13, 0.14, 0.3, 7, wood, 0, 0.15, 0.48))
      } else if (era === 3) {
        // 木組みの市場：板床・しまひさし・かまど・コイン看板
        g.add(box(2.7, 0.06, 1.7, plank, 0, 0.03, 0))
        const stall = (x: number, awn: string, goods: string[]) => {
          g.add(box(0.95, 0.5, 0.5, wood, x, 0.31, 0.2))
          g.add(box(1.02, 0.05, 0.58, plank, x, 0.58, 0.2))
          for (const sx of [-0.47, 0.47]) {
            g.add(box(0.05, 1.12, 0.05, wood, x + sx, 0.6, 0.5))
            g.add(box(0.05, 1.3, 0.05, wood, x + sx, 0.69, -0.2))
          }
          for (let i = 0; i < 5; i++) {
            const m = box(0.22, 0.04, 0.9, ctx.lam(i % 2 ? '#f7f2e6' : awn), x - 0.44 + i * 0.22, 1.2, 0.14)
            m.rotation.x = 0.3
            g.add(m)
          }
          g.add(snowSlab(ctx, 1.12, 0.9, x, 1.24, 0.14, 0.3))
          putGoods(x, 0.67, 0.22, goods)
          g.add(lit(ctx, 0.1, 0.1, 0.1, x + 0.47, 1.02, 0.56))
        }
        stall(-0.72, ctx.style.roof, goodsA)
        stall(0.72, ctx.style.accent === '#ffffff' ? '#ffb4c8' : ctx.style.accent, goodsB)
        g.add(box(0.42, 0.34, 0.3, stone, 0, 0.23, -0.55))
        g.add(cyl(0.1, 0.09, 0.1, 6, dark, -0.08, 0.45, -0.55))
        const chim = box(0.12, 0.5, 0.12, stone, 0.1, 0.65, -0.6)
        chim.name = 'chimney'
        g.add(chim)
        g.add(cyl(0.14, 0.14, 0.34, 8, wood, 0, 0.23, 0.52))
        g.add(box(0.26, 0.26, 0.26, wood, 0.26, 0.19, 0.62))
        g.add(box(0.04, 1.3, 0.04, dark, 0, 0.68, -0.28))
        g.add(box(0.5, 0.28, 0.04, ctx.lam(ctx.style.accent), 0, 1.3, -0.26))
        g.add(cyl(0.09, 0.09, 0.05, 8, ctx.basic('#ffd23f'), 0, 1.3, -0.22).rotateX(Math.PI / 2))
      } else if (era <= 5) {
        // 石畳の広場市場：石畳＋石柱アーケード＋中央の石時計柱＆紋章旗
        g.add(box(2.8, 0.1, 1.8, stone, 0, 0.05, 0))
        const stall = (x: number, awn: string, goods: string[]) => {
          g.add(box(0.98, 0.52, 0.52, stone, x, 0.36, 0.2))
          g.add(box(1.06, 0.06, 0.6, wood, x, 0.64, 0.2))
          for (const sx of [-0.48, 0.48]) {
            g.add(box(0.09, 1.24, 0.09, stone, x + sx, 0.72, 0.48))
            g.add(box(0.09, 1.38, 0.09, stone, x + sx, 0.79, -0.22))
          }
          g.add(box(1.08, 0.08, 0.09, stone, x, 1.32, 0.48))
          for (let i = 0; i < 5; i++) {
            const m = box(0.23, 0.05, 0.94, ctx.lam(i % 2 ? '#f4efe2' : awn), x - 0.46 + i * 0.23, 1.38, 0.13)
            m.rotation.x = 0.22
            g.add(m)
          }
          g.add(snowSlab(ctx, 1.15, 0.94, x, 1.43, 0.13, 0.22))
          putGoods(x, 0.74, 0.22, goods)
          g.add(lit(ctx, 0.1, 0.12, 0.1, x + 0.48, 1.16, 0.56))
        }
        stall(-0.76, ctx.style.roof, goodsA)
        stall(0.76, ctx.style.accent, goodsB)
        // 中央の石柱＋時計＋旗＋かまど
        g.add(box(0.32, 1.5, 0.32, stone, 0, 0.85, -0.34))
        g.add(cone(0.28, 0.32, 4, roof, 0, 1.76, -0.34).rotateY(Math.PI / 4))
        g.add(cyl(0.11, 0.11, 0.04, 8, ctx.basic('#fff2d0'), 0, 1.34, -0.17).rotateX(Math.PI / 2))
        g.add(flag(ctx, 0, 1.92, -0.34))
        const chim = box(0.14, 0.48, 0.14, stone, 0, 0.56, -0.68)
        chim.name = 'chimney'
        g.add(chim)
        g.add(cyl(0.15, 0.15, 0.34, 8, wood, 0, 0.27, 0.54))
      } else if (era === 6) {
        // 白い城：白大理石バザール・青金アーチ・中央の装飾柱
        g.add(box(2.84, 0.1, 1.84, white, 0, 0.05, 0))
        g.add(box(2.88, 0.04, 1.88, gold, 0, 0.11, 0))
        const stall = (x: number, awn: string, goods: string[]) => {
          g.add(box(0.98, 0.52, 0.52, white, x, 0.38, 0.2))
          g.add(box(1.04, 0.05, 0.58, gold, x, 0.66, 0.2))
          for (const sx of [-0.46, 0.46]) {
            g.add(cyl(0.055, 0.065, 1.24, 8, white, x + sx, 0.74, 0.48))
            g.add(cyl(0.055, 0.065, 1.34, 8, white, x + sx, 0.79, -0.22))
          }
          g.add(box(1.06, 0.06, 0.08, gold, x, 1.36, 0.48))
          const rf = box(1.12, 0.06, 0.94, ctx.lam(awn), x, 1.42, 0.13)
          rf.rotation.x = 0.2
          g.add(rf)
          g.add(snowSlab(ctx, 1.12, 0.94, x, 1.46, 0.13, 0.2))
          putGoods(x, 0.75, 0.22, goods)
          g.add(lit(ctx, 0.1, 0.12, 0.1, x + 0.46, 1.2, 0.54, '#fff4d8'))
        }
        stall(-0.76, ctx.style.roof, goodsA)
        stall(0.76, '#5c8be0', goodsB)
        g.add(cyl(0.14, 0.18, 1.54, 8, white, 0, 0.89, -0.32))
        g.add(cone(0.24, 0.36, 8, roof, 0, 1.84, -0.32))
        g.add(cyl(0.04, 0.04, 0.2, 6, gold, 0, 2.08, -0.32))
        g.add(flag(ctx, 0, 2.12, -0.32))
        const chim = cyl(0.07, 0.09, 0.36, 6, white, 0, 0.44, -0.68)
        chim.name = 'chimney'
        g.add(chim)
      } else if (era === 7) {
        // じょうき：鉄骨アーケード市場・れんが台・銅パイプ・歯車時計塔・蒸気かまど
        g.add(box(2.8, 0.1, 1.8, iron, 0, 0.05, 0))
        const stall = (x: number, goods: string[]) => {
          g.add(box(0.98, 0.52, 0.52, brick, x, 0.36, 0.2))
          g.add(box(1.04, 0.05, 0.58, copper, x, 0.64, 0.2))
          for (const sx of [-0.48, 0.48]) {
            g.add(box(0.06, 1.26, 0.06, iron, x + sx, 0.73, 0.48))
            g.add(box(0.06, 1.38, 0.06, iron, x + sx, 0.79, -0.22))
          }
          const rf = box(1.12, 0.06, 0.92, iron, x, 1.38, 0.13)
          rf.rotation.x = 0.22
          g.add(rf)
          g.add(box(1.12, 0.03, 0.06, copper, x, 1.3, 0.56))
          g.add(snowSlab(ctx, 1.12, 0.92, x, 1.42, 0.13, 0.22))
          putGoods(x, 0.73, 0.22, goods)
          g.add(lit(ctx, 0.11, 0.13, 0.11, x + 0.48, 1.18, 0.56, '#ffb347'))
        }
        stall(-0.76, goodsA)
        stall(0.76, goodsB)
        // 中央の時計＆歯車タワー＋蒸気煙突
        g.add(box(0.32, 1.56, 0.32, brick, 0, 0.88, -0.34))
        g.add(box(0.38, 0.1, 0.38, iron, 0, 1.66, -0.34))
        g.add(cyl(0.14, 0.14, 0.04, 8, brass, 0, 1.38, -0.16).rotateX(Math.PI / 2))
        g.add(cyl(0.1, 0.1, 0.05, 8, ctx.basic('#ffe9a8'), 0, 1.38, -0.15).rotateX(Math.PI / 2))
        const chim = cyl(0.09, 0.11, 0.68, 8, iron, 0.22, 1.56, -0.42)
        chim.name = 'chimney'
        g.add(chim)
        g.add(cyl(0.035, 0.035, 1.5, 6, copper, 0, 1.32, -0.22).rotateZ(Math.PI / 2))
      } else if (era === 8) {
        // まざり：石と木の露店＋頭上ケーブル・光る電光看板・苔
        g.add(box(2.74, 0.08, 1.74, stone, 0, 0.04, 0))
        const stall = (x: number, awn: string, goods: string[]) => {
          g.add(box(0.96, 0.5, 0.5, ctx.lam('#8f9a8c', ctx.rock), x, 0.33, 0.2))
          for (const sx of [-0.46, 0.46]) {
            g.add(box(0.06, 1.2, 0.06, iron, x + sx, 0.68, 0.48))
            g.add(box(0.06, 1.32, 0.06, iron, x + sx, 0.74, -0.22))
          }
          const rf = box(1.1, 0.05, 0.9, ctx.lam(awn), x, 1.3, 0.13)
          rf.rotation.x = 0.24
          g.add(rf)
          g.add(snowSlab(ctx, 1.1, 0.9, x, 1.34, 0.13, 0.24))
          putGoods(x, 0.66, 0.22, goods)
          g.add(lit(ctx, 0.1, 0.1, 0.1, x + 0.46, 1.1, 0.54, '#7dffc0'))
        }
        stall(-0.74, ctx.style.roof, goodsA)
        stall(0.74, '#4a6078', goodsB)
        // 頭上電光看板＆ケーブル＆苔
        g.add(box(0.72, 0.34, 0.07, dsteel, 0, 1.56, -0.24))
        g.add(box(0.62, 0.24, 0.08, ctx.basic('#7dffc0'), 0, 1.56, -0.23))
        g.add(cyl(0.025, 0.025, 1.55, 5, dsteel, 0, 1.38, -0.22).rotateZ(Math.PI / 2))
        g.add(cyl(0.025, 0.03, 0.6, 5, iron, 0.32, 1.9, -0.24))
        g.add(box(0.28, 0.22, 0.12, moss, -1.24, 0.22, 0.4))
        const chim = cyl(0.08, 0.1, 0.46, 6, iron, 0, 0.5, -0.62)
        chim.name = 'chimney'
        g.add(chim)
      } else {
        // きかい（時代 9）：鋼鉄トレードハブ・発光ゲート・ホロディスプレイ 2 基・中央データタワー
        g.add(box(2.86, 0.1, 1.84, dsteel, 0, 0.05, 0))
        g.add(box(2.8, 0.03, 1.78, ctx.basic('#5ef2ff'), 0, 0.11, 0))
        const pod = (x: number, goods: string[]) => {
          g.add(box(0.98, 0.5, 0.54, steel, x, 0.36, 0.2))
          g.add(box(1.02, 0.04, 0.58, dsteel, x, 0.63, 0.2))
          for (const sx of [-0.46, 0.46]) g.add(box(0.07, 1.3, 0.07, dsteel, x + sx, 0.76, -0.2))
          g.add(box(1.08, 0.07, 0.86, dsteel, x, 1.38, 0.14))
          g.add(box(1.02, 0.03, 0.06, ctx.basic('#5ef2ff'), x, 1.33, 0.56))
          g.add(snowSlab(ctx, 1.08, 0.86, x, 1.43, 0.14))
          putGoods(x, 0.72, 0.22, goods)
          g.add(lit(ctx, 0.14, 0.1, 0.06, x, 1.24, 0.52, '#5ef2ff'))
        }
        pod(-0.76, goodsA)
        pod(0.76, goodsB)
        // 中央データタワー＆ホロ看板
        g.add(box(0.32, 1.66, 0.32, dsteel, 0, 0.94, -0.34))
        g.add(box(0.36, 0.05, 0.36, ctx.basic('#5ef2ff'), 0, 1.3, -0.34))
        g.add(box(0.36, 0.05, 0.36, ctx.basic('#5ef2ff'), 0, 1.62, -0.34))
        const holo = box(0.7, 0.22, 0.03, ctx.basic('#5ef2ff'), 0, 1.94, -0.26)
        holo.name = 'flag'
        g.add(holo)
        const chim = cyl(0.08, 0.1, 0.46, 8, dsteel, 0, 0.5, -0.66)
        chim.name = 'chimney'
        g.add(chim)
      }
      break
    }
    case 'playground': {
      // あそびば：砂場・ブランコ・すべり台の材質と飾りを時代 1〜9 ごとに進化
      const floorCol = era === 9 ? '#263444' : era === 6 ? '#f0ece2' : '#e6d29a'
      const frame = era <= 2 ? dark : era === 3 ? wood : era <= 5 ? stone : era === 6 ? white : era === 7 ? iron : era === 8 ? iron : steel
      const post = era === 6 ? gold : era === 7 ? iron : era === 9 ? dsteel : era <= 2 ? dark : wood
      const seatA = era === 9 ? ctx.basic('#5ef2ff') : era === 7 ? copper : ctx.lam(ctx.style.roof)
      const seatB = era === 9 ? ctx.basic('#7dffc0') : era === 7 ? brass : ctx.lam(ctx.style.accent)
      g.add(box(2.5, 0.05, 2.0, ctx.lam(floorCol), 0, 0.025, 0))
      const sandSnow = box(2.5, 0.02, 2.0, ctx.lam('#f4f8ff'), 0, 0.06, 0)
      sandSnow.name = 'snow'
      sandSnow.visible = false
      g.add(sandSnow)
      for (const z of [-1.0, 1.0]) g.add(box(2.58, 0.13, 0.08, frame, 0, 0.07, z))
      for (const x of [-1.25, 1.25]) g.add(box(0.08, 0.13, 2.0, frame, x, 0.07, 0))
      if (era === 9) g.add(box(2.44, 0.03, 1.94, ctx.basic('#5ef2ff'), 0, 0.06, 0))
      // ブランコ
      const sw = new THREE.Group()
      sw.position.set(-0.5, 0, -0.25)
      for (const sx of [-0.62, 0.62])
        for (const sz of [-1, 1]) {
          const leg = box(0.06, 1.24, 0.06, post, sx, 0.6, sz * 0.15)
          leg.rotation.x = -sz * 0.245
          sw.add(leg)
        }
      sw.add(box(1.4, 0.07, 0.07, post, 0, 1.2, 0))
      for (const sx of [-0.28, 0.28]) {
        const pv = new THREE.Group()
        pv.name = 'swing'
        pv.position.set(sx, 1.2, 0)
        pv.userData.ph = sx > 0 ? 1.7 : 0
        for (const cz of [-0.08, 0.08]) pv.add(box(0.016, 0.82, 0.016, era >= 7 ? iron : dark, 0, -0.41, cz))
        pv.add(box(0.28, 0.04, 0.2, sx > 0 ? seatA : seatB, 0, -0.84, 0))
        sw.add(pv)
      }
      g.add(sw)
      // すべりだい（ミニ屋根つき）
      const sl = new THREE.Group()
      sl.position.set(0.72, 0, -0.45)
      for (const sx of [-0.22, 0.22])
        for (const sz of [-0.22, 0.22]) sl.add(box(0.05, 1.12, 0.05, post, sx, 0.56, sz))
      sl.add(box(0.55, 0.05, 0.55, frame, 0, 0.65, 0))
      const rf = cone(0.5, 0.32, 4, era <= 2 ? ctx.lam('#c9a850') : era === 7 ? copper : era === 9 ? dsteel : roof, 0, 1.28, 0)
      rf.rotation.y = Math.PI / 4
      sl.add(rf)
      sl.add(snowCap(ctx, 0.5, 0.32, 1.28, 4, 0, 0, Math.PI / 4))
      if (era >= 4 && era <= 6) sl.add(flag(ctx, 0, 1.44, 0))
      for (const sx of [-0.14, 0.14]) {
        const rail = box(0.04, 0.78, 0.04, post, sx, 0.34, -0.4)
        rail.rotation.x = 0.28
        sl.add(rail)
      }
      for (const y of [0.15, 0.3, 0.45, 0.6]) sl.add(box(0.3, 0.03, 0.03, post, 0, y, -0.4 + (0.65 - y) * 0.27))
      const slide = new THREE.Group()
      slide.position.set(0, 0.37, 0.52)
      slide.rotation.x = 0.55
      slide.add(box(0.36, 0.04, 1.15, era === 7 ? copper : era === 9 ? ctx.basic('#5ef2ff') : ctx.lam(ctx.style.accent), 0, 0, 0))
      for (const sx of [-0.19, 0.19]) slide.add(box(0.03, 0.1, 1.15, post, sx, 0.05, 0))
      sl.add(slide)
      g.add(sl)
      // 時代ごとの小物（砂山バケツ / 歯車 / 電光ボード / ホバードーム）
      if (era <= 6) {
        g.add(cone(0.16, 0.2, 6, ctx.lam('#d6bf80'), -0.2, 0.15, 0.75))
        g.add(cyl(0.07, 0.06, 0.1, 6, ctx.lam(ctx.style.roof), 0.0, 0.1, 0.8))
      } else if (era === 7) {
        g.add(cyl(0.16, 0.16, 0.06, 8, brass, -0.15, 0.2, 0.75).rotateX(Math.PI / 2))
        g.add(lit(ctx, 0.1, 0.12, 0.1, -1.18, 0.65, 0.9, '#ffb347'))
      } else if (era === 8) {
        g.add(box(0.46, 0.32, 0.06, dsteel, -0.1, 0.46, 0.85))
        g.add(box(0.38, 0.24, 0.07, ctx.basic('#7dffc0'), -0.1, 0.46, 0.86))
        g.add(box(0.24, 0.16, 0.14, moss, -1.1, 0.14, 0.8))
      } else {
        g.add(cyl(0.26, 0.3, 0.14, 8, dsteel, -0.15, 0.12, 0.75))
        g.add(new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), ctx.basic('#5ef2ff')).translateX(-0.15).translateY(0.34).translateZ(0.75))
      }
      break
    }
    case 'fort': {
      const dstone = ctx.lam(mix(ctx.style.stone, '#44485a', 0.35), ctx.rock)
      g.add(box(2.3, 0.55, 1.9, dstone, 0, 0.275, 0))
      g.add(box(1.7, 0.95, 1.4, stone, 0, 1.025, 0))
      for (const x of [-0.7, -0.35, 0, 0.35, 0.7])
        for (const z of [-0.6, 0.6]) g.add(box(0.2, 0.2, 0.2, stone, x, 1.6, z))
      for (const z of [-0.3, 0, 0.3])
        for (const x of [-0.75, 0.75]) g.add(box(0.2, 0.2, 0.2, stone, x, 1.6, z))
      // 土台の上の歩廊のとっき
      for (const x of [-0.5, -0.17, 0.17, 0.5]) g.add(box(0.2, 0.16, 0.14, dstone, x, 0.63, 0.85))
      // 角の塔（前は高くて屋根つき、うしろは低くて平ら）
      for (const [x, z] of [[-1.0, 0.7], [1.0, 0.7]]) {
        g.add(cyl(0.3, 0.35, 1.55, 8, dstone, x, 0.78, z))
        g.add(cone(0.42, 0.5, 8, roof, x, 1.8, z))
        g.add(snowCap(ctx, 0.42, 0.5, 1.8, 8, x, z))
        g.add(lit(ctx, 0.07, 0.2, 0.05, x, 1.1, z + 0.31))
        g.add(flag(ctx, x, 2.05, z))
      }
      for (const [x, z] of [[-1.0, -0.7], [1.0, -0.7]]) {
        g.add(cyl(0.28, 0.33, 1.2, 8, dstone, x, 0.6, z))
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + Math.PI / 4
          g.add(box(0.14, 0.14, 0.14, dstone, x + Math.cos(a) * 0.24, 1.27, z + Math.sin(a) * 0.24))
        }
      }
      // 門とはね門、矢狭間、紋章
      g.add(box(0.5, 0.46, 0.06, ctx.lam('#2c2018'), 0, 0.26, 0.96))
      for (const x of [-0.14, 0, 0.14]) g.add(box(0.03, 0.46, 0.08, wood, x, 0.26, 0.97))
      g.add(lit(ctx, 0.07, 0.22, 0.05, -0.42, 1.1, 0.71))
      g.add(lit(ctx, 0.07, 0.22, 0.05, 0.42, 1.1, 0.71))
      g.add(box(0.3, 0.36, 0.04, ctx.lam(ctx.style.accent), 0, 1.05, 0.72))
      g.add(box(0.06, 0.3, 0.05, ctx.lam('#3d2a1e'), 0, 1.05, 0.73))
      g.add(box(0.24, 0.06, 0.05, ctx.lam('#3d2a1e'), 0, 1.1, 0.73))
      // 本丸の上：かがり火、えんとつ、旗
      g.add(cyl(0.1, 0.07, 0.14, 6, ctx.lam('#2c2018'), -0.4, 1.57, -0.2))
      g.add(lit(ctx, 0.1, 0.1, 0.1, -0.4, 1.7, -0.2, '#ff9f43'))
      const chim = box(0.14, 0.4, 0.14, stone, 0.45, 1.7, -0.35)
      chim.name = 'chimney'
      g.add(chim)
      g.add(flag(ctx, 0, 1.5, 0))
      // 木の柵（正面、門だけあけて）
      for (let i = -6; i <= 6; i++) {
        const x = i * 0.2
        if (Math.abs(x) < 0.3) continue
        g.add(cyl(0.05, 0.06, 0.48, 5, wood, x, 0.24, 1.3))
        g.add(cone(0.06, 0.14, 5, wood, x, 0.55, 1.3))
      }
      g.add(box(2.5, 0.05, 0.05, wood, 0, 0.3, 1.3))
      break
    }
  }
  return g
}

/** 建設中の 3 段階表現：地ならし(p<0.25) → 足場(0.25<=p<0.55) → 骨組み(0.55<=p<1) */
export function buildScaffold(kind: StructKind, ctx: ModelCtx, p: number, len = 3): THREE.Group {
  const g = new THREE.Group()
  const wood = ctx.lam(ctx.style.wall, ctx.bark)
  const ropeMat = ctx.lam('#d8c49a')
  const dirtMat = ctx.lam('#8c7450')
  const stoneMat = ctx.lam(ctx.style.stone, ctx.rock)
  if (kind === 'bridge') {
    for (const x of [-len / 2, len / 2])
      for (const z of [-0.55, 0.55]) g.add(cyl(0.03, 0.04, 0.5, 5, wood, x, 0.25, z))
    return g
  }
  const spec = STRUCTS[kind]
  const w = spec.foot ? spec.foot * 0.9 + 0.2 : Math.max(0.8, spec.r + 0.35)
  const d = w * 0.8

  // 共通：資材の山（木 3 本と石 2 こ）
  const bx = w * 0.55
  const bz = d + 0.5
  for (let i = 0; i < 3; i++) {
    const lg = cyl(0.06, 0.07, 0.5, 6, wood, bx + (i % 2) * 0.08, 0.06 + Math.floor(i / 2) * 0.12, bz - 0.06 * i)
    lg.rotation.z = Math.PI / 2
    g.add(lg)
  }
  for (let i = 0; i < 2; i++) g.add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), stoneMat).translateX(bx - 0.4 - i * 0.2).translateY(0.1).translateZ(bz))

  // Stage 0: 地ならし（整地パッド＋四隅の杭＋測量なわ）
  if (p < 0.25) {
    g.add(box(w * 2.05, 0.05, d * 2.05, dirtMat, 0, 0.025, 0))
    for (const [x, z] of [[-w, -d], [w, -d], [-w, d], [w, d]]) g.add(cyl(0.035, 0.045, 0.42, 5, wood, x, 0.21, z))
    for (const z of [-d, d]) g.add(box(w * 2, 0.025, 0.025, ropeMat, 0, 0.34, z))
    for (const x of [-w, w]) g.add(box(0.025, 0.025, d * 2, ropeMat, x, 0.34, 0))
    return g
  }

  // Stage 1: 足場（石の土台＋木組み足場＋作業板＋滑車クレーン）
  // Stage 2: 骨組み（さらに棟木・垂木の骨組み＋上段足場＋旗）
  const H = Math.max(0.65, (STRUCT_H[kind][2] / (STRUCT_SCALED(kind) ? BUILD_SCALE : 1)) * 0.85 * (0.35 + 0.65 * p) + 0.25)
  g.add(box(w * 1.92, 0.18, d * 1.92, stoneMat, 0, 0.09, 0))
  for (const [x, z] of [[-w, -d], [w, -d], [-w, d], [w, d]]) g.add(box(0.055, H, 0.055, wood, x, H / 2, z))
  const levels = p >= 0.55 || H > 1.2 ? [0.42, 0.82] : [0.55]
  for (const k of levels) {
    for (const z of [-d, d]) g.add(box(w * 2, 0.045, 0.045, wood, 0, H * k, z))
    for (const x of [-w, w]) g.add(box(0.045, 0.045, d * 2, wood, x, H * k, 0))
  }
  // 作業足場板（正面）
  g.add(box(w * 1.85, 0.035, 0.22, ctx.lam('#b99768', ctx.bark), 0, H * levels[0] + 0.03, d + 0.08))
  // 正面のななめの筋交い
  const brace = box(0.038, Math.hypot(w * 2, H * 0.42), 0.038, wood, 0, H * 0.22, d)
  brace.rotation.z = -Math.atan2(w * 2, H * 0.42)
  g.add(brace)

  if (p < 0.55) {
    // 簡易クレーン（滑車柱＋吊りロープ）
    g.add(box(0.06, H + 0.45, 0.06, wood, w * 0.65, (H + 0.45) / 2, -d * 0.6))
    g.add(box(0.75, 0.05, 0.05, wood, w * 0.3, H + 0.4, -d * 0.6))
    g.add(box(0.02, 0.45, 0.02, ropeMat, w * 0.0, H + 0.18, -d * 0.6))
  } else {
    // Stage 2: 骨組み（屋根の棟木＆垂木フレーム）
    const ridgeY = H + 0.35
    g.add(box(w * 1.7, 0.06, 0.06, wood, 0, ridgeY, 0))
    for (const x of [-w * 0.75, 0, w * 0.75]) {
      for (const s of [-1, 1]) {
        const rafterLen = Math.hypot(d, 0.38)
        const raf = box(0.045, 0.045, rafterLen, wood, x, H + 0.18, s * d * 0.48)
        raf.rotation.x = s * Math.atan2(0.38, d)
        g.add(raf)
      }
    }
  }

  // てっぺんの小さな建設旗
  const pv = new THREE.Group()
  pv.name = 'flag'
  pv.position.set(-w, H, -d)
  pv.add(box(0.22, 0.12, 0.02, ctx.basic(ctx.style.accent), 0.12, 0.08, 0))
  g.add(pv)
  return g
}
