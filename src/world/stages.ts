import type { Street } from './street'
import type { RoadPlan } from './roads'
import type { MazeSite } from './mazes'
import * as THREE from 'three'
import { psx, SNAP_GLSL, snapUniform } from './psx'
import { Tex, rng } from './textures'
import { fxU } from './fx'
import { floaters, grass, swayify, waterSurface } from './fxprops'
import type { EggKind, SpeciesId } from './monsters'
import { STAGES2 } from './stages2'
import { FLORA, tree } from './flora'

/**
 * オリジナルのステージ 5 種。どれも「デジタル空間に浮かぶ四角い箱庭」。
 * 地形・小物はローポリ + Gouraud（頂点ライティング）+ Nearest テクスチャで PS1 風に。
 */
export let SIZE = 64
export let HALF = SIZE / 2 - 0.8
/** 箱庭の広さ（かいたくで ひろがる）。ステージを作り直す前に呼ぶ */
export const LAND_SIZES = [64, 80, 96]
export function setLandSize(n: number) {
  SIZE = n
  HALF = n / 2 - 0.8
}
/** 広くなったぶん、木や岩などの小物も増やす */
// 広い 箱庭ほど ひらけた 土地に（数は 面積に 比例させず、40 マスの 2.4 倍で 止める = 重くしない）
const dens = (n: number) => Math.round(n * Math.min((SIZE / 20) ** 2, 9.6))

/** water = 水場（泳げる/浮けるモンスターだけ入れる）。lava = 溶岩（water の仲間。見た目と はしの扱いだけ ちがう） */
export interface Obstacle { x: number; z: number; r: number; water?: boolean; lava?: boolean; /** 旅人が ジャンプで のれる ひくい 物（住民は とおれない） */ low?: boolean }
export interface FoodSpot { x: number; z: number }

export interface Stage {
  id: number
  name: string
  sub: string
  group: THREE.Group
  heightAt(x: number, z: number): number
  obstacles: Obstacle[]
  /** 食べ物が実る場所（木の根元・結晶のそば など） */
  foodSpots: FoodSpot[]
  food: { name: string; color: string; leaf: string }
  residents: SpeciesId[]
  /** 大きな世界：地方ごとの 敵（その 地方の まんなか ox, oz の まわりに 出す。region = 亜種の 表の 番号） */
  regionResidents?: { id: SpeciesId; region: number; ox: number; oz: number }[]
  fog: string
  sky: [string, string, string]
  sun: { color: string; intensity: number; dir: [number, number, number] }
  hemi: [string, string, number]
  /** フォグの近さ・遠さ（既定 14〜34）。霧のステージは近く */
  fogRange?: [number, number]
  /** たからばこの場所（行き止まりの ごほうび。World が あける・しばらくして中身がもどる） */
  treasures?: { x: number; z: number; mesh: THREE.Object3D }[]
  /** はじめに 立つ場所（町が 始まる所）。無ければ まんなか */
  start?: { x: number; z: number }
  /** 町の 大通り（street.ts）。道が 先に あって、建物と 門が それに そろう。無ければ 今までの 輪の 町 */
  street?: Street
  /** 大きな世界：ほかの 地方の 城の 場所と、町からの 道すじ（roads.ts） */
  roads?: RoadPlan
  /** まよいの みや（mazes.ts）の 場所 */
  mazes?: MazeSite[]
  /** 敵の 町が 育つ 場所（計画 B6）。無ければ 敵の 町は 無い */
  foeStart?: { x: number; z: number }
  /** 読みこみ範囲（ひとつづきの 世界）：見ている 所 x, z から r より 遠い 所を かくす */
  cull?(x: number, z: number, r: number): void
  /** 大きな世界：その 場所の 地方（id = 天気・たまごの 表の 番号） */
  region?(x: number, z: number): { id: number; name: string; sub: string; family: EggKind }
  /** 大きな世界：地方の まんなか（0〜8・左上から 右へ）。戦争の 拠点を 置く */
  tiles?: { ox: number; oz: number; name: string }[]
  /** 夜のヤミカゲの数の上限（既定 2） */
  shadows?: number
  update(t: number, night: number): void
  dispose(): void
}

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}
/** なだらかな丘（ガウス状のこぶ）をいくつか重ねる */
function mounds(x: number, z: number, list: [number, number, number, number][]) {
  let h = 0
  for (const [cx, cz, r, height] of list) h += height * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r))
  return h
}
/** 箱庭のふちに向かって平らにする */
/** ひとつづきの 世界では 地方の ふちを 下げない（となりと なめらかに つなぐ） */
let EDGE_OFF = false
export function setEdgeOff(v: boolean) {
  EDGE_OFF = v
}
const edge = (x: number, z: number) => (EDGE_OFF ? 1 : smooth(SIZE / 2, SIZE / 2 - 2.5, Math.max(Math.abs(x), Math.abs(z))))

// ---------- 共通パーツ ----------
/** opt.rock = 岩はだの 2 色（既定は灰色）、opt.snowLine = 雪をかぶる高さ（既定 8.2、Infinity で なし） */
function terrain(
  heightAt: (x: number, z: number) => number, map: THREE.Texture, tint: [string, string], snowy = true,
  opt: { rock?: [string, string]; snowLine?: number; area?: { cx: number; cz: number; size: number; keep?: (x: number, z: number) => boolean } } = {},
) {
  // 起伏をなめらかに見せるため 1 マスを 2 分割（PS1 っぽさは頂点スナップで残る）。area = ひとつづきの 世界の 一部だけ 作る
  const ar = opt.area
  const sz = ar?.size ?? SIZE
  const geo = new THREE.PlaneGeometry(sz, sz, Math.round(sz * 2), Math.round(sz * 2)).rotateX(-Math.PI / 2)
  if (ar) geo.translate(ar.cx, 0, ar.cz)
  const pos = geo.attributes.position
  const a = new THREE.Color(tint[0])
  const b = new THREE.Color(tint[1])
  const r = rng(42)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    // 土台の上面（y=0.2）より下に地面が沈まないようにする
    pos.setY(i, Math.max(0.24, heightAt(x, z)))
  }
  // 面ごとに色をつける：急な面（崖）は地層の色（高さで 2 色のしま）、ふつうの面は少しずつ ちがう明るさ
  // なめらかな 法線（つながった 頂点で 平均）：三角ごとの 明暗の つぎはぎを 出さない（2026-11-16・ドット絵らしく）
  geo.computeVertexNormals()
  const flat = geo.toNonIndexed()
  geo.dispose()
  const fp = flat.attributes.position
  const fn = flat.attributes.normal
  // 地面のテクスチャ（草など）と かけ合わせるので、明るめの色にしておく
  const strata = [new THREE.Color('#e0b48a'), new THREE.Color('#f4d0a0'), new THREE.Color('#c8946a')]
  const rockC = (opt.rock ?? ['#d8d4cc', '#bfb8ae']).map((c) => new THREE.Color(c))
  const snowC = [new THREE.Color('#f4f8ff'), new THREE.Color('#dfe8f6')]
  // 面を 3 組に分ける：0 = 地面のテクスチャ / 1 = 岩はだ（高い所の急な面・山の上のほう）/ 2 = 雪（山の てっぺん）
  const fu = flat.attributes.uv
  const buckets: { p: number[]; n: number[]; u: number[]; c: number[] }[] = [0, 1, 2].map(() => ({ p: [], n: [], u: [], c: [] }))
  for (let f = 0; f < fp.count; f += 3) {
    if (ar?.keep && !ar.keep((fp.getX(f) + fp.getX(f + 1) + fp.getX(f + 2)) / 3, (fp.getZ(f) + fp.getZ(f + 1) + fp.getZ(f + 2)) / 3)) continue
    const ny = (fn.getY(f) + fn.getY(f + 1) + fn.getY(f + 2)) / 3
    const y = (fp.getY(f) + fp.getY(f + 1) + fp.getY(f + 2)) / 3
    let g = 0
    let c: THREE.Color
    if (y > (opt.snowLine ?? 8.2) + r() * 1.2) {
      // 山の てっぺん（高さ 8 より上）は 雪をかぶる
      g = 2
      c = snowC[ny > 0.6 ? 0 : 1]
    } else if (y > 2.6 && (ny < 0.72 || y > 5.5 + r() * 1.5)) {
      // 高い所の急な面と 山の上のほうは 岩はだ
      g = 1
      c = rockC[Math.floor(y / 0.5) % 2]
    } else {
      // 2026-11-17：草地の 色は 場所で きまる 大きな やわらかい むら（三角ごとに ちがう 色だと かけらの 筋に 見えた）
      const cx = (fp.getX(f) + fp.getX(f + 1) + fp.getX(f + 2)) / 3
      const cz = (fp.getZ(f) + fp.getZ(f + 1) + fp.getZ(f + 2)) / 3
      const m = 0.5 + 0.09 * (Math.sin(cx * 0.19 + cz * 0.11) + Math.sin(cz * 0.23 - cx * 0.09 + 1.3))
      c = ny < 0.72 ? strata[Math.floor(y / 0.32) % 3] : a.clone().lerp(b, m)
    }
    const B = buckets[g]
    for (let k = f; k < f + 3; k++) {
      B.p.push(fp.getX(k), fp.getY(k), fp.getZ(k))
      B.n.push(fn.getX(k), fn.getY(k), fn.getZ(k))
      B.u.push(fu.getX(k), fu.getY(k))
      B.c.push(c.r, c.g, c.b)
    }
  }
  const out = new THREE.BufferGeometry()
  const cat = (key: 'p' | 'n' | 'u' | 'c') => buckets.flatMap((B) => B[key])
  out.setAttribute('position', new THREE.Float32BufferAttribute(cat('p'), 3))
  out.setAttribute('normal', new THREE.Float32BufferAttribute(cat('n'), 3))
  out.setAttribute('uv', new THREE.Float32BufferAttribute(cat('u'), 2))
  out.setAttribute('color', new THREE.Float32BufferAttribute(cat('c'), 3))
  let start = 0
  buckets.forEach((B, g) => {
    const cnt = B.p.length / 3
    if (cnt) out.addGroup(start, cnt, g)
    start += cnt
  })
  flat.dispose()
  const fxo = { ground: true, snow: snowy }
  const mesh = new THREE.Mesh(out, [
    psx(new THREE.MeshLambertMaterial({ map, vertexColors: true }), fxo),
    psx(new THREE.MeshLambertMaterial({ map: Tex.rock(), vertexColors: true }), fxo),
    psx(new THREE.MeshLambertMaterial({ vertexColors: true }), fxo),
  ])
  return mesh
}

function base(kind: 'grass' | 'sand' | 'snow') {
  const side = psx(new THREE.MeshLambertMaterial({ map: Tex.side(kind) }))
  const bottom = new THREE.MeshBasicMaterial({ color: '#0d1530' })
  const box = new THREE.Mesh(new THREE.BoxGeometry(SIZE, 3, SIZE), [side, side, bottom, bottom, side, side])
  box.position.y = -1.5 + 0.2
  return box
}

/** 箱庭の下に広がるデジタル空間（格子 + 漂うキューブ） */
function voidSpace(color: string) {
  const g = new THREE.Group()
  g.userData.backdrop = true
  const grid = new THREE.GridHelper(160, 80, color, color)
  grid.position.y = -9
  const gm = grid.material as THREE.LineBasicMaterial
  gm.transparent = true
  gm.opacity = 0.45
  g.add(grid)
  const cubes = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.5, 0.5, 0.5),
    psx(new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 })),
    36,
  )
  const r = rng(9)
  const data = Array.from({ length: 36 }, () => {
    const a = r() * Math.PI * 2
    const d = SIZE * 0.65 + r() * 14
    return { x: Math.cos(a) * d, z: Math.sin(a) * d, y: -6 + r() * 12, s: 0.4 + r() * 1.2, p: r() * 10 }
  })
  g.add(cubes)
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  const update = (t: number) => {
    data.forEach((c, i) => {
      e.set(t * 0.3 + c.p, t * 0.5 + c.p, 0)
      q.setFromEuler(e)
      m.compose(new THREE.Vector3(c.x, c.y + Math.sin(t * 0.6 + c.p) * 0.6, c.z), q, new THREE.Vector3(c.s, c.s, c.s))
      cubes.setMatrixAt(i, m)
    })
    cubes.instanceMatrix.needsUpdate = true
  }
  return { group: g, update }
}

/** グラデーションの空（夜は星、雪原はオーロラ） */
function skyDome(colors: [string, string, string], aurora: number) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(colors[0]) }, mid: { value: new THREE.Color(colors[1]) }, bot: { value: new THREE.Color(colors[2]) },
      time: { value: 0 }, night: { value: 0 }, aurora: { value: aurora }, uSnap: snapUniform,
      uGrey: fxU.uGrey, uEmber: fxU.uEmber, uBow: fxU.uBow, uBowDir: fxU.uBowDir,
    },
    vertexShader: /* glsl */ `
      ${SNAP_GLSL}
      varying vec3 vDir;
      void main() { vDir = normalize(position); gl_Position = psxSnap(projectionMatrix * modelViewMatrix * vec4(position, 1.0)); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 top; uniform vec3 mid; uniform vec3 bot; uniform float time; uniform float night; uniform float aurora; uniform float uGrey; uniform float uEmber; uniform float uBow; uniform vec3 uBowDir;
      varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        float y = vDir.y;
        vec3 c = y > 0.0 ? mix(mid, top, smoothstep(0.0, 0.6, y)) : mix(mid, bot, smoothstep(0.0, -0.4, y));
        // 天気：くもり・あめは灰色に、ひのこは赤く煙る
        c = mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))) * vec3(0.86, 0.9, 0.98) * 0.9, uGrey);
        c = mix(c, mix(vec3(0.5, 0.1, 0.06), vec3(1.0, 0.42, 0.16), smoothstep(0.45, -0.05, y)), uEmber * 0.85);
        c = mix(c, c * vec3(0.18, 0.22, 0.45), night);
        // 星（ゆっくり回る。曇りは見えない）
        float ang = atan(vDir.z, vDir.x) + time * 0.012;
        vec2 g = floor(vec2(ang * 60.0, y * 60.0));
        float s = step(0.992, hash(g)) * smoothstep(0.05, 0.4, y);
        c += vec3(s) * (night * 0.9 * (1.0 - uGrey) + aurora * 0.6) * (0.6 + 0.4 * sin(time * 2.0 + hash(g) * 30.0));
        // 月（ほそい月が空をゆっくり横切る）
        if (night > 0.02) {
          float ma = time * 0.02 + 2.2;
          vec3 md = normalize(vec3(cos(ma) * 0.85, 0.48 + 0.12 * sin(ma * 0.7), sin(ma) * 0.85));
          vec3 t1 = normalize(cross(md, vec3(0.0, 1.0, 0.0)));
          vec3 t2 = cross(t1, md);
          vec2 mp = vec2(dot(vDir, t1), dot(vDir, t2)) / 0.075;
          float inFront = step(0.0, dot(vDir, md));
          float disc = step(length(mp), 1.0) * inFront;
          float bite = step(length(mp - vec2(0.5, 0.25)), 0.88);
          float halo = smoothstep(2.6, 1.0, length(mp)) * inFront;
          c += (disc * (1.0 - bite) * vec3(1.0, 0.96, 0.78) + halo * vec3(0.05, 0.06, 0.1)) * night * (1.0 - uGrey * 0.9);
        }
        // にじ（雨あがり。太陽の反対がわに 7 色の弧）
        if (uBow > 0.01) {
          vec3 bc = normalize(vec3(uBowDir.x, -0.35, uBowDir.z));
          float bd = acos(clamp(dot(vDir, bc), -1.0, 1.0)) - 0.66;
          float bi = floor(bd / 0.017);
          if (bi >= 0.0 && bi < 7.0) {
            vec3 rb = bi < 1.0 ? vec3(1.0, 0.25, 0.25) : bi < 2.0 ? vec3(1.0, 0.6, 0.2) : bi < 3.0 ? vec3(1.0, 0.95, 0.35) : bi < 4.0 ? vec3(0.4, 0.9, 0.4) : bi < 5.0 ? vec3(0.35, 0.8, 1.0) : bi < 6.0 ? vec3(0.4, 0.45, 1.0) : vec3(0.7, 0.4, 0.95);
            c = mix(c, rb, uBow * 0.55 * smoothstep(-0.02, 0.12, y));
          }
        }
        // オーロラ
        float band = sin(atan(vDir.z, vDir.x) * 5.0 + time * 0.25) * 0.08 + 0.32;
        float a = smoothstep(0.12, 0.0, abs(y - band)) * aurora;
        c += a * mix(vec3(0.2, 1.0, 0.7), vec3(0.6, 0.4, 1.0), sin(time * 0.3 + vDir.x * 3.0) * 0.5 + 0.5) * 0.7;
        gl_FragColor = vec4(c, 1.0);
      }`,
  })
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(70, 16, 12), mat)
  // ピクセル・ジオラマの見た目では、空は仕上げで描くので隠す（diorama.ts）
  mesh.userData.backdrop = true
  return { mesh, mat }
}

/** 地面から立ちのぼるデータの粒 */
function motes(color: string, count = 60, fall = false) {
  const geo = new THREE.BufferGeometry()
  const p = new Float32Array(count * 3)
  const r = rng(5)
  for (let i = 0; i < count; i++) {
    p[i * 3] = (r() - 0.5) * SIZE
    p[i * 3 + 1] = r() * 6
    p[i * 3 + 2] = (r() - 0.5) * SIZE
  }
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3))
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, color: { value: new THREE.Color(color) }, fall: { value: fall ? 1 : 0 }, uSnap: snapUniform },
    vertexShader: /* glsl */ `
      ${SNAP_GLSL}
      uniform float time; uniform float fall;
      void main() {
        vec3 q = position;
        float sp = mix(0.35, -0.9, fall);
        q.y = mod(q.y + time * sp, 6.0);
        q.x += sin(time * 0.7 + position.z) * mix(0.2, 0.6, fall);
        vec4 mv = modelViewMatrix * vec4(q, 1.0);
        gl_Position = psxSnap(projectionMatrix * mv);
        gl_PointSize = mix(2.0, 3.0, fall);
      }`,
    fragmentShader: /* glsl */ `uniform vec3 color; void main(){ gl_FragColor = vec4(color, 0.9); }`,
  })
  return new THREE.Points(geo, mat)
}

function lambert(color: string, extra: THREE.MeshLambertMaterialParameters = {}) {
  return psx(new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra }), { snow: !extra.emissive })
}

/** 小物の置き場所を選ぶ（中央と既存の物を避ける） */
function placer(seed: number, obstacles: Obstacle[], avoid: { x: number; z: number; r: number }[] = [], heightAt?: (x: number, z: number) => number) {
  const r = rng(seed)
  // 急な坂（山・崖・壁）には置かない（heightAt を渡した時だけ）
  const steep = (x: number, z: number) => !!heightAt && Math.max(Math.abs(heightAt(x + 0.5, z) - heightAt(x - 0.5, z)), Math.abs(heightAt(x, z + 0.5) - heightAt(x, z - 0.5))) > 0.7
  return (rad: number, minCenter = 2.5) => {
    for (let i = 0; i < 300; i++) {
      const x = (r() * 2 - 1) * (HALF - 0.6)
      const z = (r() * 2 - 1) * (HALF - 0.6)
      if (Math.hypot(x, z) < minCenter || steep(x, z)) continue
      if ([...obstacles, ...avoid].some((o) => Math.hypot(o.x - x, o.z - z) < o.r + rad + 0.9)) continue
      return { x, z, r }
    }
    return null
  }
}

/** たからばこ（ふたは 'lid'、中の光は 'glow'。World が あける） */
function chestModel() {
  const g = new THREE.Group()
  const wood = lambert('#a0612f')
  const band = lambert('#ffd23f')
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.36, 0.42), wood)
  box.position.y = 0.18
  const lid = new THREE.Group()
  lid.name = 'lid'
  lid.position.set(0, 0.36, -0.21)
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.44), wood)
  top.position.set(0, 0.07, 0.21)
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.46), band)
  strap.position.set(0, 0.07, 0.21)
  lid.add(top, strap)
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.04), band)
  lock.position.set(0, 0.3, 0.23)
  const glow = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.32), new THREE.MeshBasicMaterial({ color: '#fff2a8' }))
  glow.name = 'glow'
  glow.position.y = 0.37
  g.add(box, lid, lock, glow)
  return g
}

// =====================================================================
// 1. はじまりの森（Seed Grove）
// =====================================================================
function seedGrove(): Stage {
  // 地形は 20 マスの島を元に作り、広さに合わせて ひろげる（k = 広さ / 20。u() = 島の上の位置 → 元の 20 マスの位置）
  const k = SIZE / 20
  const HU = HALF / k
  // 計画 B3（2026-11-15）：西半分は 町と城の ための 広い 平地。山なみ（北と 東）・高台・岩の壁・川は 東へ 寄せた（もとの形の 左右を 入れかえ）
  const spring = { x: -1.6 * k, z: 7.0 * k, r: 1.3 * Math.sqrt(k) }
  const START = { x: -5.2 * k, z: 1.0 * k }
  // 入り組んだ地形（計画 D の見本）：北西の高台（まわりは崖・東の坂だけ のぼれる）/ 高台のふもとから南へ流れる川（まんなかに浅瀬）/ 南東の深い森の帯
  // 入り組んだ地形（計画 D の見本）：
  //  奥（北と西のふち）= のぼれない山なみ / 北西 = 2 段の高台（東の坂 → 南の坂の つづら折り）
  //  西 = くねる岩の壁（まんなかに切り通し 1 つ）と、その西の谷を 蛇行する川（浅瀬 1 つ）/ 手前 = なだらかな丘
  const B = -HU + 2.0 // 山なみの内がわの線（うすく：歩ける所を広く）
  const borderDrop = (x: number, z: number) => smooth(SIZE / 2, SIZE / 2 - 0.7 * k, Math.max(Math.abs(x), Math.abs(z)) * k)
  const mountains = (x: number, z: number) => {
    // x, z は元の 20 マスの位置
    const north = smooth(B, B - 2.2, z)
    // 東西の ふちの 山なみは 無くした（計画 B3：手前に 来て 町を かくすため）。北だけ
    const west = 0 * x
    const m = Math.max(north, west)
    if (m <= 0) return 0
    const ridge = Math.abs(Math.sin(x * 0.55 + 0.7) + 0.6 * Math.sin(x * 1.35 + z * 0.8) + 0.45 * Math.sin(z * 1.15 - 0.4))
    // 峰は 高く・とがらせる（いちばん高い所で 16 ほど）。広げた島ほど 高く
    const peak = Math.pow(ridge / 2.05, 1.6)
    // 島のふちの ぎりぎりまで のぼりつづける（てっぺんに 平らな所を 作らない）
    return m * (4.5 + 10 * peak) * Math.sqrt(k) * 0.85 * smooth(SIZE / 2, SIZE / 2 - 0.2 * k, Math.max(Math.abs(x), Math.abs(z)) * k)
  }
  // 段々の高台：1 段目（x, z < -1.2・高さ 1.2・東の z -4.8〜-3.0 だけ坂）/ 2 段目（x, z < -3.8・高さ 2.4・南の x -5.9〜-4.6 だけ坂）
  const step = (out: number, soft: number) => smooth(soft, 0, out)
  const terraces = (x: number, z: number) => {
    const r1 = smooth(-5.4, -4.6, z) * smooth(-2.4, -3.2, z) * (x > -2.2 ? 1 : 0)
    const t1 = 1.8 * step(Math.max(x + 1.2, z + 1.2), 1.0 + r1 * 2.2)
    const r2 = smooth(-6.5, -5.7, x) * smooth(-4.0, -4.8, x) * (z > -4.4 ? 1 : 0)
    const t2 = 1.8 * step(Math.max(x + 3.8, z + 3.8), 1.0 + r2 * 2.2)
    return t1 + t2
  }
  // 岩の壁：くねりながら南へ。切り通しが 3 つ（z 1.6 / 4.2 / 7.4 のあたりは 通れる）
  const wallX = (z: number) => 3.4 - Math.sin(z * 0.55) * 0.9
  const wall = (x: number, z: number) => {
    if (z < 0) return 0
    const cut = Math.min(Math.abs(z - 1.6), Math.abs(z - 4.2), Math.abs(z - 7.4))
    const gap = smooth(0.0, 0.5, cut - 0.6)
    return 2.6 * smooth(0.8, 0.05, Math.abs(x - wallX(z))) * gap * smooth(0, 1.2, z) * borderDrop(x, z)
  }
  const riverXu = (z: number) => 6.4 - Math.sin(z * 0.6 + 0.5) * 1.0
  const riverX = (z: number) => riverXu(z / k) * k
  const RIVER_Z0 = -0.6
  // 浅瀬（歩いてわたれる所）は 2 つ
  const FORDS = [1.6, 6.2]
  const isFord = (zu: number) => FORDS.some((f) => Math.abs(zu - f) < 0.8)
  const river = (x: number, z: number) => (z < RIVER_Z0 ? 0 : smooth(0.95, 0.45, Math.abs(x - riverXu(z))))
  const heightAt = (wx: number, wz: number) => {
    const x = wx / k
    const z = wz / k
    let h = 0.25 + (Math.sin(x * 0.42) * Math.cos(z * 0.36) * 0.25 + mounds(x, z, [[1.6, 7.6, 1.6, 1.0]])) * edge(wx, wz)
    const ds = Math.hypot(wx - spring.x, wz - spring.z)
    h = THREE.MathUtils.lerp(0.24, h, smooth(spring.r, spring.r + 1.2, ds))
    // 村を建てる まんなかは 広く平らに
    // 西半分（町と城の土地）は 平らに
    h = THREE.MathUtils.lerp(0.3, h, smooth(-0.2, 1.8, x))
    h += terraces(-x, z) * borderDrop(x, z)
    h = Math.max(h, mountains(0.45 - x, z) + 0.25)
    h += wall(x, z)
    // 川は少し低く（浅瀬は ほんの少し）
    h -= river(x, z) * (isFord(z) ? 0.06 : 0.22)
    return Math.max(0.24, h)
  }
  const group = new THREE.Group()
  group.add(terrain(heightAt, Tex.grass(), ['#b4c898', '#96b07c']), base('grass'))
  const obstacles: Obstacle[] = [{ ...spring, r: spring.r - 0.2 }]
  const foodSpots: FoodSpot[] = []
  // 川：水の円を ならべる（浅瀬の所は 通れる）。見た目は 水面の円を重ねる
  const riverMat = waterSurface({ deep: '#2a86c8', shallow: '#7fe0f0', rings: true })
  const fordMat = waterSurface({ deep: '#6fc8d8', shallow: '#c8f4f0', rings: true })
  for (let zu = RIVER_Z0; zu <= HU + 0.6; zu += 0.6 / k) {
    const z = zu * k
    const x = riverX(z)
    const ford = isFord(zu)
    const disk = new THREE.Mesh(new THREE.CircleGeometry(0.62 * k, 10).rotateX(-Math.PI / 2), ford ? fordMat : riverMat)
    disk.position.set(x, heightAt(x, z) + 0.05, z)
    group.add(disk)
    if (!ford) obstacles.push({ x, z, r: 0.5 * k, water: true })
  }
  // 深い森の帯は 無くした（東は 高台・壁・川で いっぱい）
  const band: { x: number; z: number }[] = []
  // たからばこ：高台のおく と 森の帯のむこう（行き止まりの ごほうび）
  const treasures: { x: number; z: number; mesh: THREE.Object3D }[] = []
  for (const [tx, tz] of [[5.2 * k, -5.2 * k], [4.9 * k, HALF - 1.6], [HALF - 1.0, HALF - 1.4]]) {
    const ch = chestModel()
    ch.position.set(tx, heightAt(tx, tz), tz)
    ch.rotation.y = Math.PI * 0.25
    group.add(ch)
    treasures.push({ x: tx, z: tz, mesh: ch })
    obstacles.push({ x: tx, z: tz, r: 0.3 })
  }
  // 町が 始まる所の まわりは 木を 置かない（ひらけた 土地）
  const put = placer(11, obstacles, [{ x: START.x, z: START.z, r: 4.0 * k }], heightAt)

  // データの泉（光る水面。さざ波・泡・きらめきは waterSurface）
  const springMat = waterSurface({ deep: '#1f8fd8', shallow: '#78f0ff', rings: true })
  const water = new THREE.Mesh(new THREE.CircleGeometry(spring.r, 10).rotateX(-Math.PI / 2), springMat)
  water.position.set(spring.x, 0.27, spring.z)
  group.add(water)
  floaters(group, spring, 0.27, 'pad', 4, 11)
  const stoneMat = lambert('#9aa1ab', { map: Tex.rock() })
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2
    const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), stoneMat)
    s.position.set(spring.x + Math.cos(a) * (spring.r + 0.15), 0.3, spring.z + Math.sin(a) * (spring.r + 0.15))
    group.add(s)
  }

  // 木（実がなる）
  const bark = lambert('#6d4c41', { map: Tex.bark() })
  // 木（実がなる）：まるい木と、ときどき 花の咲く木（計画 E2）
  const fruitMat = lambert('#d8483e')
  for (let i = 0; i < dens(7); i++) {
    const p = put(0.6)
    if (!p) break
    const s = 0.9 + p.r() * 0.5
    const bloom = p.r() < 0.28
    const t = tree(bloom ? 'bloom' : 'round', 100 + i, bloom ? FLORA[p.r() < 0.5 ? 'bloom' : 'bloomPink'] : FLORA[p.r() < 0.5 ? 'round' : 'roundB'])
    // 実（飾り）
    for (let k = 0; k < 4; k++) {
      const fr = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 0), fruitMat)
      const a = k * 1.7 + p.r()
      fr.position.set(Math.cos(a) * 0.95, 1.35 + k * 0.16, Math.sin(a) * 0.95)
      t.add(fr)
    }
    t.scale.setScalar(s)
    t.position.set(p.x, heightAt(p.x, p.z) - 0.05, p.z)
    t.rotation.y = p.r() * Math.PI
    group.add(t)
    obstacles.push({ x: p.x, z: p.z, r: 0.35 * s })
    foodSpots.push({ x: p.x, z: p.z })
  }
  // 森の帯の木（実はならない）：針葉樹と まるい木を まぜる
  const br = rng(77)
  band.forEach((b, i) => {
    const t = tree(br() < 0.6 ? 'conifer' : 'round', 300 + i)
    t.scale.setScalar(0.8 + br() * 0.35)
    t.position.set(b.x, heightAt(b.x, b.z) - 0.05, b.z)
    t.rotation.y = br() * Math.PI
    group.add(t)
  })
  // 大きな針葉樹（北がわに ぽつぽつ）と、花のしげみ（当たり判定なし）
  for (let i = 0; i < dens(3); i++) {
    const p = put(0.6)
    if (!p) break
    const t = tree('conifer', 500 + i)
    t.scale.setScalar(1.15 + p.r() * 0.4)
    t.position.set(p.x, heightAt(p.x, p.z) - 0.05, p.z)
    group.add(t)
    obstacles.push({ x: p.x, z: p.z, r: 0.4 })
  }
  for (let i = 0; i < dens(12); i++) {
    const p = put(0.2, 1.5)
    if (!p) break
    const t = tree('bush', 700 + i)
    t.scale.setScalar(0.8 + p.r() * 0.6)
    t.position.set(p.x, heightAt(p.x, p.z) - 0.03, p.z)
    group.add(t)
  }
  // きのこ・岩
  const capMat = psx(new THREE.MeshLambertMaterial({ map: Tex.mushroom() }))
  const stemMat = lambert('#f4ead6')
  for (let i = 0; i < dens(7); i++) {
    const p = put(0.25, 1.5)
    if (!p) break
    const m = new THREE.Group()
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.3, 5), stemMat)
    st.position.y = 0.15
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2), capMat)
    cap.position.y = 0.28
    m.add(st, cap)
    m.scale.setScalar(0.8 + p.r() * 0.9)
    m.position.set(p.x, heightAt(p.x, p.z), p.z)
    group.add(m)
  }
  for (let i = 0; i < dens(5); i++) {
    const p = put(0.5)
    if (!p) break
    const s = 0.35 + p.r() * 0.35
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), stoneMat)
    rock.scale.set(s * 1.2, s * 0.8, s)
    rock.position.set(p.x, heightAt(p.x, p.z) + s * 0.3, p.z)
    rock.rotation.set(p.r(), p.r() * 3, p.r())
    group.add(rock)
    obstacles.push({ x: p.x, z: p.z, r: s })
  }
  // 看板
  const sign = new THREE.Group()
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.1), bark)
  post.position.y = 0.4
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 0.06), [bark, bark, bark, bark, psx(new THREE.MeshLambertMaterial({ map: Tex.sign('SEED') })), bark])
  board.position.y = 0.85
  sign.add(post, board)
  sign.position.set(-2.2, heightAt(-2.2, 2.4), 2.4)
  sign.rotation.y = 0.3
  group.add(sign)
  obstacles.push({ x: -2.2, z: 2.4, r: 0.3 })

  group.add(grass(heightAt, obstacles, SIZE, { count: dens(230), colors: ['#2a6e30', '#8fe070'], flowers: ['#ff8fb1', '#ffd23f', '#ffffff', '#b48cff'], flowerRate: 0.2, height: 0.34, seed: 301 }))
  const sky = skyDome(['#3f7fe0', '#a8dcff', '#1b2a5a'], 0)
  const vs = voidSpace('#5ef2ff')
  const mt = motes('#c8fff4', 50)
  group.add(sky.mesh, vs.group, mt)

  return {
    id: 0, start: START, foeStart: { x: 2.4 * k, z: -2.4 * k }, name: 'はじまりの森', sub: 'SEED GROVE', group, heightAt, obstacles, foodSpots, treasures,
    food: { name: 'ほしリンゴ', color: '#ff5a6e', leaf: '#5cc25a' },
    residents: ['noiz', 'togebug'],
    fog: '#bfe6ff', sky: ['#3f7fe0', '#a8dcff', '#1b2a5a'],
    sun: { color: '#fff1d6', intensity: 2.2, dir: [5, 9, 4] }, hemi: ['#d8efff', '#4a7a3a', 1.4],
    update(t, night) {
      sky.mat.uniforms.time.value = t
      sky.mat.uniforms.night.value = night
      ;(mt.material as THREE.ShaderMaterial).uniforms.time.value = t
      vs.update(t)
    },
    dispose: () => disposeTree(group),
  }
}

// =====================================================================
// 2. ガラスの砂丘（Glass Dunes）— むかしの建物の跡が残る
// =====================================================================
function glassDunes(): Stage {
  // 入り組んだ地形（計画 D）。森と同じく 20 マスの島を元に作り、k = 広さ / 20 倍に ひろげる
  //  北東 = テーブルの台地（まわりは地層の崖・西の坂だけ のぼれる・上に いせきの門）/ 南東 = 細い岩の塔（のぼれない）
  //  南西 = 一段高い砂の台地と、それを切りこむ 涸れ谷（わき道の行き止まりに たからばこ）/ 西 = オアシス / 東 = 砂の波
  const k = SIZE / 20
  const MESA = { x: 3.6, z: -4.4, r: 2.4, h: 4.2 }
  const SPIRE = { x: 6.6, z: 5.6 }
  const oasis = { x: -6.0 * k, z: -1.8 * k, r: 1.5 * Math.sqrt(k) }
  const canyonX = (z: number) => -2.6 + Math.sin(z * 0.75 + 0.4) * 1.4
  const PLAT_Z = 3.4
  const mesa = (x: number, z: number) => {
    const a = Math.atan2(z - MESA.z, x - MESA.x)
    const r0 = MESA.r + Math.sin(a * 3) * 0.35 + Math.sin(a * 5 + 1) * 0.2
    const d = Math.hypot(x - MESA.x, z - MESA.z)
    const top = MESA.h * smooth(r0 + 0.4, r0, d)
    // 西の坂（はばは 2.6 マス。はばいっぱい 同じ高さで のぼる・わきは崖）
    // 坂は 崖が立ちあがる前（r0 + 0.5）に のぼりきる（段差を のこさない）
    const x0 = MESA.x - r0 - 4.4
    const t = Math.min(1, Math.max(0, (x - x0) / 3.9))
    const ramp = x > x0 && x < MESA.x ? MESA.h * t * smooth(1.7, 1.3, Math.abs(z - MESA.z)) : 0
    return Math.max(top, ramp)
  }
  const spire = (x: number, z: number) => {
    const d = Math.hypot(x - SPIRE.x, z - SPIRE.z)
    return 7.5 * Math.pow(smooth(1.3, 0, d), 1.4)
  }
  // 南西の台地（高さ 1.8）。北のふちは崖、x -6.2 と 0.6 のあたりは なだらかな坂
  const plateau = (x: number, z: number) => {
    if (x > 2.6) return 0
    const soft = 0.4 + 2.4 * Math.max(smooth(1.0, 0.3, Math.abs(x + 6.2)), smooth(1.0, 0.3, Math.abs(x - 0.6)))
    const north = smooth(PLAT_Z, PLAT_Z + soft, z)
    const east = smooth(2.6, 2.0, x)
    let h = 1.8 * north * east
    // 涸れ谷：台地を南へ切りこむ（底は 0.3）。z 6.2 で 西へ わき道（行き止まり）
    const main = smooth(0.6, 1.15, Math.abs(x - canyonX(z)))
    const side = x < canyonX(6.2) && x > -7.2 ? smooth(0.55, 1.05, Math.abs(z - 6.2)) : 1
    h *= Math.min(main, side)
    return h
  }
  const heightAt = (wx: number, wz: number) => {
    const x = wx / k
    const z = wz / k
    // 東は 砂の波（尾根が南北に ならぶ）
    const wave = Math.pow(Math.sin(x * 1.15 + Math.sin(z * 0.5) * 1.4) * 0.5 + 0.5, 1.5) * 2.3 * smooth(1.5, 4.5, x) * smooth(-2.0, 1.0, z)
    let h = 0.26 + (wave + Math.sin(x * 0.4 + z * 0.3) * 0.18 + 0.18) * edge(wx, wz)
    // 村を建てる まんなかは 平らに
    h = THREE.MathUtils.lerp(0.3, h, smooth(3.0, 5.0, Math.hypot(x - 0.0, z - 0.2)))
    const dOa = Math.hypot(wx - oasis.x, wz - oasis.z)
    h = THREE.MathUtils.lerp(0.24, h, smooth(oasis.r, oasis.r + 1.4, dOa))
    h = Math.max(h, mesa(x, z) + 0.26, spire(x, z) + 0.26)
    h += plateau(x, z) * edge(wx, wz)
    return Math.max(0.24, h)
  }
  const group = new THREE.Group()
  group.add(terrain(heightAt, Tex.sand(), ['#ffffff', '#ffe2c4'], true, { rock: ['#f0b48a', '#d89470'], snowLine: Infinity }), base('sand'))
  const obstacles: Obstacle[] = [{ x: oasis.x, z: oasis.z, r: oasis.r - 0.2, water: true }]
  const foodSpots: FoodSpot[] = []
  // オアシスの水と やしの木
  const oMat = waterSurface({ deep: '#1f9fc8', shallow: '#8ff0e0', rings: true })
  const oWater = new THREE.Mesh(new THREE.CircleGeometry(oasis.r, 12).rotateX(-Math.PI / 2), oMat)
  oWater.position.set(oasis.x, 0.27, oasis.z)
  group.add(oWater)
  const trunkM = lambert('#a0703a', { map: Tex.bark() })
  const frondM = lambert('#3fae5a')
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + 0.3
    const px = oasis.x + Math.cos(a) * (oasis.r + 0.6)
    const pz = oasis.z + Math.sin(a) * (oasis.r + 0.6)
    const palm = new THREE.Group()
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.15, 1.8, 5), trunkM)
    tr.position.y = 0.9
    tr.rotation.z = 0.12
    palm.add(tr)
    for (let f = 0; f < 5; f++) {
      const fr = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.1, 3), frondM)
      fr.position.set(Math.cos(f * 1.26) * 0.42 + 0.1, 1.78, Math.sin(f * 1.26) * 0.42)
      fr.rotation.set(Math.sin(f * 1.26) * 1.25, 0, -Math.cos(f * 1.26) * 1.25)
      palm.add(fr)
    }
    swayify(palm)
    palm.position.set(px, heightAt(px, pz) - 0.05, pz)
    group.add(palm)
    obstacles.push({ x: px, z: pz, r: 0.25 })
    foodSpots.push({ x: px, z: pz })
  }
  // たからばこ：台地の上（いせきの門の下）・涸れ谷の わき道の おく・岩の塔の うら
  const treasures: { x: number; z: number; mesh: THREE.Object3D }[] = []
  for (const [ux, uz] of [[MESA.x + 0.4, MESA.z - 0.6], [-6.6, 6.2], [SPIRE.x + 1.4, SPIRE.z + 1.6]]) {
    const tx = THREE.MathUtils.clamp(ux * k, -HALF + 0.8, HALF - 0.8)
    const tz = THREE.MathUtils.clamp(uz * k, -HALF + 0.8, HALF - 0.8)
    const ch = chestModel()
    ch.position.set(tx, heightAt(tx, tz), tz)
    ch.rotation.y = -Math.PI * 0.2
    group.add(ch)
    treasures.push({ x: tx, z: tz, mesh: ch })
    obstacles.push({ x: tx, z: tz, r: 0.3 })
  }
  // 岩の塔は 歩けない（まわりの崖で のぼれないが、ねんのため ふさぐ）
  obstacles.push({ x: SPIRE.x * k, z: SPIRE.z * k, r: 0.9 * k })
  const put = placer(23, obstacles, [{ x: MESA.x * k - (MESA.r + 2) * k, z: MESA.z * k, r: 1.6 * k }], heightAt)

  // けっしょう
  const crystalMats = [
    lambert('#5ef2ff', { emissive: '#1a6f88' }),
    lambert('#ff7ad9', { emissive: '#7a1f68' }),
  ]
  for (let i = 0; i < dens(8); i++) {
    const p = put(0.6)
    if (!p) break
    const c = new THREE.Group()
    const mat = crystalMats[i % 2]
    for (let k = 0; k < 3 + Math.floor(p.r() * 2); k++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), mat)
      m.scale.y = 2 + p.r() * 1.6
      m.position.set((p.r() - 0.5) * 0.7, 0.35, (p.r() - 0.5) * 0.7)
      m.rotation.set((p.r() - 0.5) * 0.7, p.r() * 3, (p.r() - 0.5) * 0.7)
      c.add(m)
    }
    c.position.set(p.x, heightAt(p.x, p.z), p.z)
    group.add(c)
    obstacles.push({ x: p.x, z: p.z, r: 0.5 })
    foodSpots.push({ x: p.x, z: p.z })
  }
  // 遺跡の柱とアーチ
  const ruin = psx(new THREE.MeshLambertMaterial({ map: Tex.ruin() }), { snow: true })
  const pillar = (x: number, z: number, h: number, tilt: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.55, h, 0.55), ruin)
    m.position.set(x, heightAt(x, z) + h / 2 - 0.2, z)
    m.rotation.z = tilt
    group.add(m)
    obstacles.push({ x, z, r: 0.45 })
  }
  // いせきの門は 台地の上に
  const gx = MESA.x * k
  const gz = (MESA.z + 0.6) * k
  pillar(gx - 1.1, gz, 2.6, 0)
  pillar(gx + 1.1, gz, 2.6, 0)
  const beam = new THREE.Mesh(new THREE.BoxGeometry(3, 0.45, 0.6), ruin)
  beam.position.set(gx, heightAt(gx - 1.1, gz) + 2.5, gz)
  beam.rotation.z = 0.05
  group.add(beam)
  for (let i = 0; i < dens(4); i++) {
    const p = put(0.5)
    if (!p) break
    pillar(p.x, p.z, 0.8 + p.r() * 1.6, (p.r() - 0.5) * 0.5)
  }
  // 倒れた柱
  const fallen = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 0.5), ruin)
  fallen.position.set(3.2 * k, heightAt(3.2 * k, 3.0 * k) + 0.15, 3.0 * k)
  fallen.rotation.set(0, 0.6, 0.08)
  group.add(fallen)
  obstacles.push({ x: 3.2 * k, z: 3.0 * k, r: 0.8 })

  group.add(grass(heightAt, obstacles, SIZE, { count: dens(90), colors: ['#8a6a3a', '#e8cf86'], height: 0.36, seed: 302 }))
  const sky = skyDome(['#5b3a8a', '#ff9b6a', '#2a1a3a'], 0)
  const vs = voidSpace('#ff7ad9')
  const mt = motes('#ffe6a8', 40)
  group.add(sky.mesh, vs.group, mt)

  return {
    id: 1, name: 'ガラスの砂丘', sub: 'GLASS DUNES', group, heightAt, obstacles, foodSpots, treasures,
    food: { name: 'けっしょう糖', color: '#5ef2ff', leaf: '#ff7ad9' },
    residents: ['noiz', 'togebug', 'gougan'],
    fog: '#f0a878', sky: ['#5b3a8a', '#ff9b6a', '#2a1a3a'],
    sun: { color: '#ffb27a', intensity: 2.4, dir: [-6, 5, 3] }, hemi: ['#ffd2b0', '#7a4a3a', 1.2],
    update(t, night) {
      sky.mat.uniforms.time.value = t
      sky.mat.uniforms.night.value = night
      ;(mt.material as THREE.ShaderMaterial).uniforms.time.value = t
      vs.update(t)
    },
    dispose: () => disposeTree(group),
  }
}

// =====================================================================
// 3. こおりの回路峰（Frost Circuit）
// =====================================================================
function frostCircuit(): Stage {
  // 入り組んだ地形（計画 D）。20 マスの島を元に作り、k = 広さ / 20 倍に ひろげる
  //  北西 = 2 だんの 峰（南の坂 → 1 だんめ → 東の坂 → てっぺん = つづら折り。上に アンテナ塔と たからばこ）
  //  東 = 南北に くねる 氷の壁（切り通し 1 つ・むこうに たからばこ）/ 北東 = のぼれない 氷の山なみ
  //  南 = なだらかな 雪の丘（南西の すみに たからばこ）/ まんなか = 村のための 平らな 雪原
  const k = SIZE / 20
  const LOW = { x: -4.8, z: -4.6, r: 3.4, h: 2.0 }
  const TOP = { x: -5.4, z: -4.8, r: 1.5, h: 2.0 }
  const GAP_Z = 1.2
  const wallX = (z: number) => 5.2 + Math.sin(z * 0.8 + 0.5) * 0.7
  const peak = (x: number, z: number) => {
    const a = Math.atan2(z - LOW.z, x - LOW.x)
    const r0 = LOW.r + Math.sin(a * 3) * 0.15
    const d = Math.hypot(x - LOW.x, z - LOW.z)
    // 1 だんめ：南の坂（はば 2.6 マス）
    const z1 = LOW.z + r0 + 3.0
    const t = Math.min(1, Math.max(0, (z1 - z) / 2.6))
    const ramp = z < z1 && z > LOW.z ? LOW.h * t * smooth(1.7, 1.3, Math.abs(x - LOW.x)) : 0
    let h = Math.max(LOW.h * smooth(r0 + 0.4, r0, d), ramp)
    // 2 だんめ：1 だんめの 上から 東の坂で のぼる
    const d2 = Math.hypot(x - TOP.x, z - TOP.z)
    const x1 = TOP.x + TOP.r + 2.0
    const t2 = Math.min(1, Math.max(0, (x1 - x) / 1.6))
    const ramp2 = x < x1 && x > TOP.x ? TOP.h * t2 * smooth(1.2, 0.9, Math.abs(z - TOP.z)) : 0
    h += Math.max(TOP.h * smooth(TOP.r + 0.4, TOP.r, d2), ramp2)
    return h
  }
  // 氷の壁：てっぺんを とがらせる（平らな所を 作らない）。切り通しの所だけ 低い
  const wall = (x: number, z: number) => {
    if (z > 6.4) return 0
    const d = Math.abs(x - wallX(z))
    const gap = smooth(0.7, 1.5, Math.abs(z - GAP_Z))
    return 3.4 * Math.pow(Math.max(0, 1 - d / 0.95), 0.8) * gap * smooth(6.4, 5.0, z)
  }
  // 北東の 氷の山なみ：島のふちまで のぼりつづける
  const ridge = (x: number, z: number) => {
    const t = Math.max(0, (-6.6 - z) / 3.4) * smooth(-0.6, 1.4, x)
    const H = (7 + Math.sin(x * 1.3) * 2.2 + Math.sin(x * 2.9 + 1) * 1.2) * Math.sqrt(k)
    return H * Math.pow(t, 1.5)
  }
  const heightAt = (wx: number, wz: number) => {
    const x = wx / k
    const z = wz / k
    const hills = Math.pow(Math.sin(x * 0.55 + 0.6) * Math.sin(z * 0.5 + 0.3) * 0.5 + 0.5, 1.2) * 0.9 * smooth(3.5, 6.5, z)
    let h = 0.3 + (hills + Math.sin(x * 0.5) * Math.sin(z * 0.45) * 0.18 + 0.1) * edge(wx, wz)
    h = THREE.MathUtils.lerp(0.34, h, smooth(3.0, 5.0, Math.hypot(x - 0.6, z - 0.2)))
    h = Math.max(h, peak(x, z) + 0.26)
    return Math.max(0.24, h + wall(x, z) + ridge(x, z))
  }
  const group = new THREE.Group()
  group.add(terrain(heightAt, Tex.snow(), ['#ffffff', '#dfe9ff'], false, { rock: ['#8fa8cc', '#6a84b0'], snowLine: 5 }), base('snow'))
  const obstacles: Obstacle[] = []
  const foodSpots: FoodSpot[] = []
  // たからばこ：峰の てっぺん・氷の壁の むこう・南西の すみ
  const treasures: { x: number; z: number; mesh: THREE.Object3D }[] = []
  for (const [ux, uz] of [[TOP.x - 0.6, TOP.z + 0.7], [7.8, -4.6], [-7.8, 7.6]]) {
    const tx = THREE.MathUtils.clamp(ux * k, -HALF + 0.8, HALF - 0.8)
    const tz = THREE.MathUtils.clamp(uz * k, -HALF + 0.8, HALF - 0.8)
    const ch = chestModel()
    ch.position.set(tx, heightAt(tx, tz), tz)
    ch.rotation.y = -Math.PI * 0.15
    group.add(ch)
    treasures.push({ x: tx, z: tz, mesh: ch })
    obstacles.push({ x: tx, z: tz, r: 0.3 })
  }
  const TOWER = { x: (TOP.x - 0.2) * k, z: (TOP.z - 0.5) * k }
  const put = placer(37, obstacles, [
    { x: LOW.x * k, z: (LOW.z + LOW.r + 1.6) * k, r: 1.6 * k },
    { x: (TOP.x + TOP.r + 1) * k, z: TOP.z * k, r: 1.2 * k },
    { x: TOP.x * k, z: TOP.z * k, r: 1.5 * k },
    { x: wallX(GAP_Z) * k, z: GAP_Z * k, r: 1.4 * k },
  ], heightAt)

  for (let i = 0; i < dens(10); i++) {
    const p = put(0.5)
    if (!p) break
    const t = tree('conifer', 900 + i, FLORA.frost)
    const s = 0.9 + p.r() * 0.6
    t.scale.setScalar(s * 0.72)
    t.position.set(p.x, heightAt(p.x, p.z) - 0.05, p.z)
    group.add(t)
    obstacles.push({ x: p.x, z: p.z, r: 0.35 * s })
    if (i % 2 === 0) foodSpots.push({ x: p.x, z: p.z })
  }
  // こおりのトゲ
  const ice = lambert('#9be7ff', { emissive: '#1d5a78' })
  for (let i = 0; i < dens(7); i++) {
    const p = put(0.4)
    if (!p) break
    const g = new THREE.Group()
    for (let k = 0; k < 3; k++) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.8 + p.r() * 0.9, 5), ice)
      m.position.set((p.r() - 0.5) * 0.4, 0.4, (p.r() - 0.5) * 0.4)
      m.rotation.set((p.r() - 0.5) * 0.5, 0, (p.r() - 0.5) * 0.5)
      g.add(m)
    }
    g.position.set(p.x, heightAt(p.x, p.z), p.z)
    group.add(g)
    obstacles.push({ x: p.x, z: p.z, r: 0.35 })
    foodSpots.push({ x: p.x, z: p.z })
  }
  // 雪に半分うまった古いアンテナ塔
  const metal = lambert('#7c8794')
  const tower = new THREE.Group()
  for (const [x, z] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3, 0.08), metal)
    leg.position.set(x * 0.7, 1.5, z * 0.7)
    leg.rotation.set(z * 0.12, 0, -x * 0.12)
    tower.add(leg)
  }
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2.5), metal)
  dish.position.y = 3
  dish.rotation.x = 1.1
  const blink = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), new THREE.MeshBasicMaterial({ color: '#ff4d6d' }))
  blink.position.y = 3.2
  tower.add(dish, blink)
  tower.position.set(TOWER.x, heightAt(TOWER.x, TOWER.z) - 0.3, TOWER.z)
  tower.rotation.z = 0.08
  group.add(tower)
  obstacles.push({ x: TOWER.x, z: TOWER.z, r: 0.7 })

  group.add(grass(heightAt, obstacles, SIZE, { count: dens(80), colors: ['#4f7a7a', '#dff4ff'], height: 0.3, seed: 303 }))
  const sky = skyDome(['#0d1a3a', '#3a5a9a', '#0a1028'], 1)
  const vs = voidSpace('#9be7ff')
  const flakes = motes('#ffffff', 140, true)
  group.add(sky.mesh, vs.group, flakes)

  return {
    id: 2, name: 'こおりの回路峰', sub: 'FROST CIRCUIT', group, heightAt, obstacles, foodSpots, treasures,
    food: { name: 'ゆきベリー', color: '#b48cff', leaf: '#2e7a5e' },
    residents: ['noiz', 'gougan'],
    fog: '#7a90c0', sky: ['#0d1a3a', '#3a5a9a', '#0a1028'],
    sun: { color: '#cfe0ff', intensity: 1.6, dir: [4, 8, -3] }, hemi: ['#a8c8ff', '#3a4a6a', 1.3],
    update(t, night) {
      sky.mat.uniforms.time.value = t
      sky.mat.uniforms.night.value = night * 0.6
      ;(flakes.material as THREE.ShaderMaterial).uniforms.time.value = t
      blink.visible = Math.floor(t * 1.5) % 2 === 0
      vs.update(t)
    },
    dispose: () => disposeTree(group),
  }
}


// =====================================================================
// 4. さんごの入り江（Coral Cove）— 海ゾーン
// =====================================================================
function coralCove(): Stage {
  // 入り組んだ地形（計画 D）。20 マスの島を元に作り、k = 広さ / 20 倍に ひろげる
  //  北東 = 大きな ラグーン（海の岩の塔が 立つ）/ 北 = 小さな 入り江。2 つの あいだの 砂の道の先に みさき（たからばこ）
  //  北西 = 海の がけの 高台（東の坂だけ のぼれる・上に たからばこ）/ 南西 = なだらかな 砂丘と 打ち上げられた船（うらに たからばこ）
  //  南東 = しおだまり / まんなか = 村のための 平らな 砂浜
  const k = SIZE / 20
  const HEAD = { x: -5.6, z: -4.8, r: 2.1, h: 2.6 }
  const STACK = { x: 6.3, z: -5.6 }
  const pools = [
    { x: 5.8 * k, z: -5.0 * k, r: 2.5 * k },
    { x: 1.2 * k, z: -6.6 * k, r: 1.55 * k },
    { x: 5.6 * k, z: 4.9 * k, r: 1.4 * k },
  ]
  const head = (x: number, z: number) => {
    const a = Math.atan2(z - HEAD.z, x - HEAD.x)
    const r0 = HEAD.r + Math.sin(a * 3 + 0.6) * 0.3 + Math.sin(a * 5) * 0.15
    const d = Math.hypot(x - HEAD.x, z - HEAD.z)
    const top = HEAD.h * smooth(r0 + 0.4, r0, d)
    // 東の坂：崖が立ちあがる前に のぼりきる（はば 2.6 マス・わきは崖）
    const x1 = HEAD.x + r0 + 3.2
    const t = Math.min(1, Math.max(0, (x1 - x) / 2.7))
    const ramp = x < x1 && x > HEAD.x ? HEAD.h * t * smooth(1.7, 1.3, Math.abs(z - HEAD.z)) : 0
    return Math.max(top, ramp)
  }
  const heightAt = (wx: number, wz: number) => {
    const x = wx / k
    const z = wz / k
    // 南西は なだらかな 砂丘
    const dune = Math.pow(Math.sin(x * 0.9 + z * 0.55 + 0.8) * 0.5 + 0.5, 1.4) * 1.3 * smooth(-1.5, -4.5, x) * smooth(1.0, 3.5, z)
    let h = 0.36 + (dune + Math.sin(x * 0.4 + 1) * Math.cos(z * 0.33) * 0.22 + Math.sin(z * 0.8) * 0.06 + 0.1) * edge(wx, wz)
    h = THREE.MathUtils.lerp(0.4, h, smooth(3.0, 5.0, Math.hypot(x, z - 0.4)))
    for (const p of pools) h = THREE.MathUtils.lerp(0.24, h, smooth(p.r - 0.3, p.r + 1.0, Math.hypot(wx - p.x, wz - p.z)))
    // 南の ふちは 海（砂浜から 遠浅に 下がる。がけの 高台より 前で）
    h = THREE.MathUtils.lerp(h, 0.16, smooth(5.6, 7.4, z + Math.sin(x * 0.7) * 0.5))
    h = Math.max(h, head(x, z) + 0.26)
    // 海の岩の塔（ラグーンの中・のぼれない）
    h = Math.max(h, 6.5 * Math.pow(smooth(1.1, 0, Math.hypot(x - STACK.x, z - STACK.z)), 1.4))
    return Math.max(0.24, h)
  }
  const group = new THREE.Group()
  group.add(terrain(heightAt, Tex.beach(), ['#ffffff', '#ffeccc'], true, { rock: ['#e6c9a4', '#c4a07c'], snowLine: Infinity }), base('sand'))
  const obstacles: Obstacle[] = pools.map((p) => ({ x: p.x, z: p.z, r: p.r - 0.25, water: true }))
  const foodSpots: FoodSpot[] = []
  // たからばこ：がけの 高台の上・みさきの先・船の うら
  const BOAT = { x: -5.4 * k, z: 4.4 * k }
  const treasures: { x: number; z: number; mesh: THREE.Object3D }[] = []
  for (const [ux, uz] of [[HEAD.x - 0.5, HEAD.z - 0.3], [3.0, -8.2], [-7.8, 3.4]]) {
    const tx = THREE.MathUtils.clamp(ux * k, -HALF + 0.8, HALF - 0.8)
    const tz = THREE.MathUtils.clamp(uz * k, -HALF + 0.8, HALF - 0.8)
    const ch = chestModel()
    ch.position.set(tx, heightAt(tx, tz), tz)
    ch.rotation.y = Math.PI * 0.2
    group.add(ch)
    treasures.push({ x: tx, z: tz, mesh: ch })
    obstacles.push({ x: tx, z: tz, r: 0.3 })
  }
  // 南の 海：水の 面と、低い 所の 水の 当たり判定
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, 4.6 * k, 8, 4).rotateX(-Math.PI / 2), waterSurface({ deep: '#1468b8', shallow: '#4fd0e0' }))
  sea.position.set(0, 0.3, (10 - 2.3) * k)
  group.add(sea)
  for (let z = 5.4 * k; z < HALF; z += 1.6) for (let x = -HALF + 0.6; x < HALF; x += 1.6) if (heightAt(x, z) < 0.29) obstacles.push({ x, z, r: 1.05, water: true })
  const put = placer(51, obstacles, [{ x: (HEAD.x + HEAD.r + 1.6) * k, z: HEAD.z * k, r: 1.6 * k }, { x: 3.2 * k, z: -6.6 * k, r: 1.2 * k }], heightAt)

  const water = waterSurface({ deep: '#1d7fd1', shallow: '#5fe0e8' })
  for (const p of pools) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(p.r + 0.2, 14).rotateX(-Math.PI / 2), water)
    m.position.set(p.x, 0.34, p.z)
    group.add(m)
  }
  floaters(group, pools[0], 0.34, 'log', 3, 21)
  floaters(group, pools[1], 0.34, 'log', 2, 22)
  // さんご（水から顔を出す）
  const coralMats = ['#ff7aa8', '#ff9f43', '#b48cff', '#ff5e7a'].map((c) => lambert(c, { emissive: c, emissiveIntensity: 0.12 }))
  const r = rng(77)
  for (let i = 0; i < dens(9); i++) {
    const a = r() * Math.PI * 2
    const pool = pools[i % 3]
    const d = pool.r * (0.35 + r() * 0.5)
    const cx = pool.x + Math.cos(a) * d
    const cz = pool.z + Math.sin(a) * d
    const g = new THREE.Group()
    const mat = coralMats[i % coralMats.length]
    for (let k = 0; k < 4; k++) {
      const h = 0.3 + r() * 0.5
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, h, 5), mat)
      b.position.set((r() - 0.5) * 0.3, 0.3 + h / 2, (r() - 0.5) * 0.3)
      b.rotation.set((r() - 0.5) * 0.9, 0, (r() - 0.5) * 0.9)
      const tip = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0), mat)
      tip.position.y = h / 2
      b.add(tip)
      g.add(b)
    }
    g.position.set(cx, 0.1, cz)
    group.add(g)
  }
  // ヤシの木（実がなる）
  const trunkMat = lambert('#a0703f', { map: Tex.bark() })
  const palmMat = lambert('#3fae5a')
  const palmMat2 = lambert('#5ccf6e')
  const nutMat = lambert('#8a5a2b')
  for (let i = 0; i < dens(7); i++) {
    const p = put(0.5)
    if (!p) break
    const t = new THREE.Group()
    const lean = (p.r() - 0.5) * 0.6
    let top = new THREE.Vector3()
    for (let k = 0; k < 5; k++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.5, 6), trunkMat)
      seg.position.set(lean * k * k * 0.06, 0.25 + k * 0.48, 0)
      seg.rotation.z = -lean * k * 0.12
      t.add(seg)
      top = seg.position.clone().add(new THREE.Vector3(0, 0.25, 0))
    }
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.3, 4), k % 2 ? palmMat : palmMat2)
      leaf.scale.z = 0.25
      leaf.position.copy(top).add(new THREE.Vector3(Math.cos(a) * 0.5, -0.12, Math.sin(a) * 0.5))
      leaf.lookAt(top.clone().add(new THREE.Vector3(Math.cos(a) * 2, -1.4, Math.sin(a) * 2)))
      leaf.rotateX(Math.PI / 2)
      t.add(leaf)
    }
    for (let k = 0; k < 3; k++) {
      const n = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 0), nutMat)
      n.position.copy(top).add(new THREE.Vector3(Math.cos(k * 2.1) * 0.14, -0.15, Math.sin(k * 2.1) * 0.14))
      t.add(n)
    }
    swayify(t, 1.3)
    t.position.set(p.x, heightAt(p.x, p.z) - 0.05, p.z)
    t.rotation.y = p.r() * Math.PI * 2
    group.add(t)
    obstacles.push({ x: p.x, z: p.z, r: 0.3 })
    foodSpots.push({ x: p.x, z: p.z })
  }
  // 南国の 花の しげみ（計画 E5。当たり判定なし）
  for (let i = 0; i < dens(10); i++) {
    const p = put(0.2, 1.5)
    if (!p) break
    const t = tree('bush', 1400 + i, FLORA.tropic)
    t.scale.setScalar(0.8 + p.r() * 0.7)
    t.position.set(p.x, heightAt(p.x, p.z) - 0.03, p.z)
    group.add(t)
  }
  // 貝がら・岩
  const shellMats = [lambert('#ffd6e0'), lambert('#fff6e8')]
  for (let i = 0; i < dens(12); i++) {
    const p = put(0.1, 1)
    if (!p) break
    const sh = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.1, 6), shellMats[i % 2])
    sh.position.set(p.x, heightAt(p.x, p.z) + 0.04, p.z)
    group.add(sh)
  }
  const stoneMat = lambert('#8a919b', { map: Tex.rock() })
  for (let i = 0; i < dens(4); i++) {
    const p = put(0.5)
    if (!p) break
    const s = 0.35 + p.r() * 0.3
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), stoneMat)
    rock.scale.set(s * 1.3, s * 0.7, s)
    rock.position.set(p.x, heightAt(p.x, p.z) + s * 0.25, p.z)
    group.add(rock)
    obstacles.push({ x: p.x, z: p.z, r: s })
  }
  // 打ち上げられた古い船
  const wood = lambert('#7a4e2d', { map: Tex.bark() })
  const boat = new THREE.Group()
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.45, 0.8), wood)
  hull.position.y = 0.25
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.7, 4), wood)
  bow.rotation.z = -Math.PI / 2
  bow.rotation.x = Math.PI / 4
  bow.position.set(1.3, 0.25, 0)
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 5), wood)
  mast.position.set(-0.2, 0.9, 0)
  mast.rotation.z = 0.35
  boat.add(hull, bow, mast)
  boat.scale.setScalar(1.5)
  boat.position.set(BOAT.x, heightAt(BOAT.x, BOAT.z), BOAT.z)
  boat.rotation.set(0.12, 0.7, 0.15)
  group.add(boat)
  obstacles.push({ x: BOAT.x, z: BOAT.z, r: 1.5 })
  // 光るブイ
  const buoy = new THREE.Group()
  const bb = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.5, 8), lambert('#ff4d6d'))
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.12, 8), lambert('#ffffff'))
  const light = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: '#5ef2ff' }))
  light.position.y = 0.36
  buoy.add(bb, band, light)
  buoy.position.set(pools[0].x - 1.6, 0.45, pools[0].z + 1.4)
  group.add(buoy)

  group.add(grass(heightAt, obstacles, SIZE, { count: dens(100), colors: ['#5f8f3a', '#d6e87a'], flowers: ['#ff7aa8', '#fff6e8'], flowerRate: 0.1, height: 0.34, seed: 304 }))
  const sky = skyDome(['#2f8ff0', '#bfeeff', '#123a6a'], 0)
  const vs = voidSpace('#5fe0e8')
  const bubbles = motes('#e8ffff', 50)
  group.add(sky.mesh, vs.group, bubbles)
  return {
    id: 3, name: 'さんごの入り江', sub: 'CORAL COVE', group, heightAt, obstacles, foodSpots, treasures,
    food: { name: 'なみのみ', color: '#ffd166', leaf: '#3fae5a' },
    residents: ['noiz', 'togebug'],
    fog: '#bfe9ff', sky: ['#2f8ff0', '#bfeeff', '#123a6a'],
    sun: { color: '#fff6e0', intensity: 2.4, dir: [3, 10, 5] }, hemi: ['#dff6ff', '#c9a070', 1.4],
    update(t, night) {
      sky.mat.uniforms.time.value = t
      sky.mat.uniforms.night.value = night
      ;(bubbles.material as THREE.ShaderMaterial).uniforms.time.value = t
      buoy.position.y = 0.45 + Math.sin(t * 1.6) * 0.06
      buoy.rotation.z = Math.sin(t * 1.1) * 0.12
      light.visible = Math.floor(t * 2) % 2 === 0
      vs.update(t)
    },
    dispose: () => disposeTree(group),
  }
}

// =====================================================================
// 5. わたゆきの原（Cotton Snowfield）— 雪ゾーン（昼）
// =====================================================================
function cottonField(): Stage {
  // 入り組んだ地形（計画 D）。20 マスの島を元に作り、k = 広さ / 20 倍に ひろげる
  //  北 = のぼれない 雪山の つらなり（北東に 山に かこまれた くぼ地 = 行き止まりに たからばこ）
  //  西 = 大きな 凍った湖（上を歩ける・むこう岸に たからばこ）/ 東 = 雪の 高台（西の坂・上に かまくらの遺跡と たからばこ）
  //  南 = 雪の ふきだまりの 波 / まんなか = 村のための 平らな 雪原
  const k = SIZE / 20
  const MESA = { x: 5.8, z: 3.4, r: 2.2, h: 2.4 }
  const NOOK = { x: 4.4, z: -7.4 }
  const lake = { x: -5.6 * k, z: 1.4 * k, r: 2.3 * k }
  const mesa = (x: number, z: number) => {
    const a = Math.atan2(z - MESA.z, x - MESA.x)
    const r0 = MESA.r + Math.sin(a * 3) * 0.3 + Math.sin(a * 5 + 1) * 0.15
    const d = Math.hypot(x - MESA.x, z - MESA.z)
    const top = MESA.h * smooth(r0 + 0.4, r0, d)
    // 西の坂：崖が立ちあがる前に のぼりきる
    const x0 = MESA.x - r0 - 3.2
    const t = Math.min(1, Math.max(0, (x - x0) / 2.7))
    const ramp = x > x0 && x < MESA.x ? MESA.h * t * smooth(1.7, 1.3, Math.abs(z - MESA.z)) : 0
    return Math.max(top, ramp)
  }
  // 北の雪山：島のふちまで のぼりつづける（てっぺんに 平らな所を 作らない）。くぼ地の所だけ 山が 奥へ ひっこむ
  const ridge = (x: number, z: number) => {
    const z0 = -5.6 - 2.6 * Math.exp(-(((x - NOOK.x) / 1.25) ** 2))
    const t = Math.max(0, (z0 - z) / 3.6)
    const H = (7.5 + Math.sin(x * 1.1 + 1) * 2.4 + Math.sin(x * 2.3 + 0.4) * 1.3) * Math.sqrt(k)
    return H * Math.pow(t, 1.5)
  }
  const heightAt = (wx: number, wz: number) => {
    const x = wx / k
    const z = wz / k
    const drift = Math.pow(Math.sin(x * 0.85 + Math.sin(z * 0.6) * 1.2) * 0.5 + 0.5, 1.5) * 1.2 * smooth(1.0, 4.0, z) * smooth(4.0, 1.5, x)
    let h = 0.3 + (drift + Math.sin(x * 0.35) * Math.sin(z * 0.3 + 1) * 0.25 + Math.cos(x * 0.8 + z * 0.5) * 0.08 + 0.1) * edge(wx, wz)
    h = THREE.MathUtils.lerp(0.34, h, smooth(3.0, 5.0, Math.hypot(x - 0.4, z + 0.4)))
    h = THREE.MathUtils.lerp(0.26, h, smooth(lake.r, lake.r + 1.2, Math.hypot(wx - lake.x, wz - lake.z)))
    h = Math.max(h, mesa(x, z) + 0.26)
    return Math.max(0.24, h + ridge(x, z))
  }
  const group = new THREE.Group()
  group.add(terrain(heightAt, Tex.powder(), ['#ffffff', '#e8f0ff'], false, { rock: ['#b4c2d8', '#8c9cb8'], snowLine: 4.5 }), base('snow'))
  const obstacles: Obstacle[] = []
  const foodSpots: FoodSpot[] = []
  // たからばこ：高台の上（かまくらの よこ）・山の くぼ地の おく・湖の むこう岸
  const treasures: { x: number; z: number; mesh: THREE.Object3D }[] = []
  for (const [ux, uz] of [[MESA.x + 0.9, MESA.z + 0.9], [NOOK.x, NOOK.z], [-8.6, 1.6]]) {
    const tx = THREE.MathUtils.clamp(ux * k, -HALF + 0.8, HALF - 0.8)
    const tz = THREE.MathUtils.clamp(uz * k, -HALF + 0.8, HALF - 0.8)
    const ch = chestModel()
    ch.position.set(tx, heightAt(tx, tz), tz)
    ch.rotation.y = Math.PI * 0.15
    group.add(ch)
    treasures.push({ x: tx, z: tz, mesh: ch })
    obstacles.push({ x: tx, z: tz, r: 0.3 })
  }
  const put = placer(63, obstacles, [{ ...lake, r: lake.r }, { x: (MESA.x - MESA.r - 1.6) * k, z: MESA.z * k, r: 1.6 * k }, { x: NOOK.x * k, z: (NOOK.z + 1.2) * k, r: 1.3 * k }, { x: MESA.x * k, z: MESA.z * k, r: 1.4 * k }], heightAt)

  // 凍った湖（上を歩ける）
  const iceMat = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, uSnap: snapUniform },
    vertexShader: `${SNAP_GLSL} varying vec2 vUv; void main(){ vUv = uv; gl_Position = psxSnap(projectionMatrix * modelViewMatrix * vec4(position,1.0)); }`,
    fragmentShader: /* glsl */ `
      uniform float time; varying vec2 vUv;
      void main(){
        vec2 q = floor(vUv * 40.0) / 40.0;
        float streak = step(0.93, fract((q.x + q.y) * 6.0 + time * 0.05));
        float crack = step(0.985, fract(sin(dot(floor(q * 10.0), vec2(12.9898, 78.233))) * 43758.5));
        vec3 c = mix(vec3(0.42, 0.68, 0.94), vec3(0.66, 0.86, 1.0), q.y);
        c += streak * 0.15 + crack * 0.2;
        gl_FragColor = vec4(c, 1.0);
      }`,
  })
  const ice = new THREE.Mesh(new THREE.CircleGeometry(lake.r, 18).rotateX(-Math.PI / 2), iceMat)
  ice.position.set(lake.x, 0.28, lake.z)
  group.add(ice)

  // わたゆきの木（実がなる）
  const berry = lambert('#ff9ecb', { emissive: '#ff6fae', emissiveIntensity: 0.2 })
  for (let i = 0; i < dens(7); i++) {
    const p = put(0.55)
    if (!p) break
    const t = tree('round', 1100 + i, FLORA.cotton)
    for (let k = 0; k < 3; k++) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), berry)
      b.position.set(Math.cos(k * 2.2) * 0.95, 1.4 + k * 0.16, Math.sin(k * 2.2) * 0.95)
      t.add(b)
    }
    const s = 0.9 + p.r() * 0.5
    t.scale.setScalar(s * 0.85)
    t.position.set(p.x, heightAt(p.x, p.z) - 0.05, p.z)
    group.add(t)
    obstacles.push({ x: p.x, z: p.z, r: 0.35 * s })
    foodSpots.push({ x: p.x, z: p.z })
  }
  // 雪を かぶった 針葉樹と、わたの しげみ（計画 E5。しげみは 当たり判定なし）
  for (let i = 0; i < dens(4); i++) {
    const p = put(0.55)
    if (!p) break
    const t = tree('conifer', 1200 + i, FLORA.frost)
    t.scale.setScalar(0.75 + p.r() * 0.3)
    t.position.set(p.x, heightAt(p.x, p.z) - 0.05, p.z)
    group.add(t)
    obstacles.push({ x: p.x, z: p.z, r: 0.35 })
  }
  for (let i = 0; i < dens(9); i++) {
    const p = put(0.2, 1.5)
    if (!p) break
    const t = tree('bush', 1300 + i, FLORA.cottonBush)
    t.scale.setScalar(0.8 + p.r() * 0.6)
    t.position.set(p.x, heightAt(p.x, p.z) - 0.03, p.z)
    group.add(t)
  }
  // 雪だまのオブジェ（2 段の雪玉 + 小枝）
  const snowMat = lambert('#fbfdff')
  const twig = lambert('#6d4c41')
  for (let i = 0; i < dens(3); i++) {
    const p = put(0.5)
    if (!p) break
    const g = new THREE.Group()
    const a = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), snowMat)
    a.position.y = 0.38
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 1), snowMat)
    b.position.y = 0.92
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 4), twig)
    arm.position.set(0.35, 0.6, 0)
    arm.rotation.z = -1
    g.add(a, b, arm)
    g.position.set(p.x, heightAt(p.x, p.z), p.z)
    g.rotation.y = p.r() * 6
    group.add(g)
    obstacles.push({ x: p.x, z: p.z, r: 0.45 })
  }
  // かまくらの遺跡
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), psx(new THREE.MeshLambertMaterial({ map: Tex.blocks() })))
  const door = new THREE.Mesh(new THREE.CircleGeometry(0.4, 8, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#2a3a6a' }))
  door.position.set(0, 0.02, 1.08)
  const domeG = new THREE.Group()
  domeG.add(dome, door)
  const DOME = { x: (MESA.x - 0.3) * k, z: (MESA.z - 0.3) * k }
  domeG.position.set(DOME.x, heightAt(DOME.x, DOME.z) - 0.05, DOME.z)
  domeG.rotation.y = -0.5
  group.add(domeG)
  obstacles.push({ x: DOME.x, z: DOME.z, r: 1.15 })
  // 灯りの柱（デジタルのランタン）
  const post = lambert('#7c8794')
  const lamps: THREE.Mesh[] = []
  for (const [ux, uz] of [[-0.5, -2.6], [2.2, 3.4], [-2.6, 1.6], [3.6, -4.6]] as const) {
    const x = ux * k
    const z = uz * k
    const g = new THREE.Group()
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 0.1), post)
    pole.position.y = 0.6
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), new THREE.MeshBasicMaterial({ color: '#ffd27a' }))
    lamp.position.y = 1.3
    lamps.push(lamp)
    g.add(pole, lamp)
    g.position.set(x, heightAt(x, z), z)
    group.add(g)
    obstacles.push({ x, z, r: 0.2 })
  }

  group.add(grass(heightAt, obstacles, SIZE, { count: dens(90), colors: ['#8aa6c8', '#f4f8ff'], flowers: ['#ff9ecb'], flowerRate: 0.12, height: 0.3, seed: 305 }))
  const sky = skyDome(['#7fb2ff', '#e6f0ff', '#3a4a7a'], 0)
  const vs = voidSpace('#bcd4ff')
  const flakes = motes('#ffffff', 110, true)
  group.add(sky.mesh, vs.group, flakes)
  return {
    id: 4, name: 'わたゆきの原', sub: 'COTTON SNOWFIELD', group, heightAt, obstacles, foodSpots, treasures,
    food: { name: 'ゆきいちご', color: '#ff9ecb', leaf: '#7cf29b' },
    residents: ['noiz', 'togebug'],
    fog: '#e8f0ff', sky: ['#7fb2ff', '#e6f0ff', '#3a4a7a'],
    sun: { color: '#fff8ee', intensity: 2.0, dir: [-4, 9, 5] }, hemi: ['#eef4ff', '#8a9ac0', 1.5],
    update(t, night) {
      iceMat.uniforms.time.value = t
      sky.mat.uniforms.time.value = t
      sky.mat.uniforms.night.value = night
      ;(flakes.material as THREE.ShaderMaterial).uniforms.time.value = t
      const glow = 0.85 + Math.sin(t * 3) * 0.15
      lamps.forEach((l) => (l.material as THREE.MeshBasicMaterial).color.setRGB(1 * glow, 0.82 * glow, 0.48 * glow))
      vs.update(t)
    },
    dispose: () => disposeTree(group),
  }
}

function disposeTree(o: THREE.Object3D) {
  o.traverse((c) => {
    const m = c as THREE.Mesh
    m.geometry?.dispose()
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []
    mats.forEach((x) => {
      ;(x as THREE.MeshBasicMaterial).map?.dispose()
      x.dispose()
    })
  })
}

/** ワープで巡る順番 */
export const STAGES = [seedGrove, glassDunes, coralCove, cottonField, frostCircuit, ...STAGES2]
/** 追加ステージ（stages2.ts）が使う共通の道具 */
export { base, chestModel, terrain as terrainMesh, dens, disposeTree, edge, lambert, motes, mounds, placer, skyDome, smooth, terrain, voidSpace }
