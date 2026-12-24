import * as THREE from 'three'

/**
 * 本体の 3D モデル（オリジナルデザイン「PULSAR」）。
 * どの かたちも「中に 小さな 世界が 入っている 入れもの」：ランタン・おうち・びん・ラジオ・たんさくき。
 * 実在の 携帯ペットに 似せない：たまご形・丸い 3 つ ならびの ボタン・キーホルダーの 輪は つかわない。
 * 操作は 大きさも 形も ちがう 3 つ：回す つまみ（えらぶ）・横長の キー（きめる）・小さな キー（もどる）
 */
export interface Device {
  group: THREE.Group
  buttons: Record<'A' | 'B' | 'C', THREE.Mesh>
  screen: THREE.Mesh
  /** きせかえ（本体の色・柄） */
  setSkin(id: SkinId): void
}

const BEZEL = '#2b2d2f'

// ---------------- きせかえ（本体の柄）----------------
export type SkinId = 'teal' | 'sakura' | 'midnight' | 'clear' | 'dots' | 'camo' | 'soda'
interface Skin {
  name: string
  shell: string
  plate: string
  button: string
  ink: string
  groove: string
  /** シェルの柄（無地なら undefined） */
  pattern?: () => THREE.Texture
  /** 透明プラスチック */
  clear?: boolean
}

function patternTexture(draw: (g: CanvasRenderingContext2D, s: number) => void) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  draw(g, 256)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(1.6, 1.6)
  t.anisotropy = 8
  return t
}

export const SKINS: Record<SkinId, Skin> = {
  teal: { name: 'ティール', shell: '#2f6f73', plate: '#efe6d2', button: '#f2b134', ink: '#3b3a36', groove: '#244f52' },
  sakura: { name: 'さくら', shell: '#f2a5bd', plate: '#f6e6eb', button: '#ff6f91', ink: '#7a3a4e', groove: '#d07f99' },
  midnight: { name: 'ミッドナイト', shell: '#1d2033', plate: '#343a52', button: '#ffd166', ink: '#e8ecff', groove: '#121426' },
  clear: { name: 'クリア', shell: '#9fd8ff', plate: '#e2edf6', button: '#5ef2ff', ink: '#2a4a6a', groove: '#6fb2d8', clear: true },
  dots: {
    name: 'ドット', shell: '#ffffff', plate: '#f2ead8', button: '#ff5e5e', ink: '#3b3a36', groove: '#d9a800',
    pattern: () =>
      patternTexture((g, s) => {
        g.fillStyle = '#ffd23f'
        g.fillRect(0, 0, s, s)
        g.fillStyle = '#ffffff'
        for (const [x, y] of [[0, 0], [s, 0], [0, s], [s, s], [s / 2, s / 2]]) {
          g.beginPath()
          g.arc(x, y, s * 0.16, 0, Math.PI * 2)
          g.fill()
        }
      }),
  },
  camo: {
    name: 'めいさい', shell: '#ffffff', plate: '#e3dcc2', button: '#6b8e23', ink: '#3a3a2a', groove: '#3d4a2a',
    pattern: () =>
      patternTexture((g, s) => {
        g.fillStyle = '#7a8b5a'
        g.fillRect(0, 0, s, s)
        const cols = ['#4f5d36', '#a59c74', '#3a3326', '#6b7d48']
        let seed = 3
        const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
        for (let i = 0; i < 26; i++) {
          g.fillStyle = cols[i % cols.length]
          const x = rnd() * s
          const y = rnd() * s
          // 端をまたぐ形もタイルするよう 9 方向に描く
          for (const dx of [-s, 0, s])
            for (const dy of [-s, 0, s]) {
              g.beginPath()
              g.ellipse(x + dx, y + dy, 18 + rnd() * 26, 10 + rnd() * 16, rnd() * 3, 0, Math.PI * 2)
              g.fill()
            }
        }
      }),
  },
  soda: {
    name: 'ソーダ', shell: '#ffffff', plate: '#e3f0f5', button: '#ff8fb1', ink: '#2a5a7a', groove: '#4fb3d9',
    pattern: () =>
      patternTexture((g, s) => {
        const grad = g.createLinearGradient(0, 0, 0, s)
        grad.addColorStop(0, '#7fe0ff')
        grad.addColorStop(1, '#4fb3d9')
        g.fillStyle = grad
        g.fillRect(0, 0, s, s)
        g.strokeStyle = 'rgba(255,255,255,0.8)'
        g.lineWidth = 4
        for (const [x, y, r] of [[40, 60, 18], [150, 30, 10], [200, 150, 22], [90, 190, 12], [230, 230, 8], [20, 230, 9]]) {
          g.beginPath()
          g.arc(x, y, r, 0, Math.PI * 2)
          g.stroke()
        }
      }),
  },
}

function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape()
  const x = -w / 2
  const y = -h / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false)
  s.lineTo(x + w, y + h - r)
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false)
  s.lineTo(x + r, y + h)
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(x, y + r)
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false)
  return s
}

/** 本体のかたち */
export type ShapeId = 'lantern' | 'home' | 'jar' | 'radio' | 'scope'
export const SHAPES: Record<ShapeId, { name: string; kind: string }> = {
  lantern: { name: 'ランタン', kind: 'あかり' },
  home: { name: 'おうち', kind: 'かわいい' },
  jar: { name: 'びん', kind: 'かわいい' },
  radio: { name: 'ラジオ', kind: 'きかい' },
  scope: { name: 'たんさくき', kind: 'きかい' },
}
/** 前の かたちを えらんでいた 人は、いちばん 近い 新しい かたちに */
const OLD_SHAPES: Record<string, ShapeId> = { egg: 'lantern', bear: 'home', flower: 'jar', robo: 'radio', mecha: 'scope' }
export function shapeOf(v: string | null): ShapeId {
  if (v && Object.hasOwn(SHAPES, v)) return v as ShapeId
  return v && Object.hasOwn(OLD_SHAPES, v) ? OLD_SHAPES[v] : 'lantern'
}

/** 操作の ならび（x と 文字） */
const KEYS = [['A', -0.68, 'えらぶ'], ['B', 0.02, 'きめる'], ['C', 0.72, 'もどる']] as const
const KEY_Y = -0.56

/** フェイスプレートに印刷する文字 */
const SUBTITLE: Record<ShapeId, string> = {
  lantern: 'A LITTLE WORLD INSIDE', home: 'LITTLE TOWN HOUSE', jar: 'WORLD IN A BOTTLE', radio: 'WORLD RECEIVER', scope: 'FIELD SCOPE',
}
function printTexture(ink = '#3b3a36', shape: ShapeId = 'lantern') {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const g = c.getContext('2d')!
  g.clearRect(0, 0, c.width, c.height)
  g.fillStyle = ink
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = '700 38px system-ui, sans-serif'
  for (const [, x, label] of KEYS) g.fillText(label, 512 + (x / 1.9) * 1024, 238)
  // ロゴ：左よせの 小さな 文字と、星の 輪（星は ゆっくり 光る ランプ）
  g.font = '900 72px "Arial Black", system-ui, sans-serif'
  g.textAlign = 'left'
  g.letterSpacing = '10px'
  g.fillText('PULSAR', 190, 362)
  g.letterSpacing = '4px'
  g.font = '600 27px system-ui, sans-serif'
  g.globalAlpha = 0.7
  g.fillText(SUBTITLE[shape], 194, 424)
  g.globalAlpha = 1
  g.lineWidth = 7
  g.strokeStyle = ink
  g.beginPath()
  g.ellipse(112, 380, 58, 18, -0.4, 0, Math.PI * 2)
  g.stroke()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/** かどを斜めに落とした八角形（たんさくき用） */
function chamferRect(w: number, h: number, c: number) {
  const s = new THREE.Shape()
  const x = -w / 2
  const y = -h / 2
  s.moveTo(x + c, y)
  s.lineTo(x + w - c, y)
  s.lineTo(x + w, y + c)
  s.lineTo(x + w, y + h - c)
  s.lineTo(x + w - c, y + h)
  s.lineTo(x + c, y + h)
  s.lineTo(x, y + h - c)
  s.lineTo(x, y + c)
  s.closePath()
  return s
}

/** やねの ある 家の 形 */
function houseShape(w: number, h: number, roof: number) {
  const s = new THREE.Shape()
  s.moveTo(-w / 2, -h / 2)
  s.lineTo(w / 2, -h / 2)
  s.lineTo(w / 2, h / 2)
  s.lineTo(0, h / 2 + roof)
  s.lineTo(-w / 2, h / 2)
  s.closePath()
  return s
}

interface ShapeSpec { BW: number; BH: number; BEV: number; bevelSize: number; depth: number; shell: THREE.Shape; plate: THREE.Shape }
function shapeSpec(shape: ShapeId): ShapeSpec {
  switch (shape) {
    case 'home':
      return { BW: 2.5, BH: 3.0, BEV: 0.08, bevelSize: 0.06, depth: 0.9, shell: houseShape(2.5, 3.0, 0.95), plate: roundedRect(2.2, 2.74, 0.08) }
    case 'jar':
      return { BW: 2.5, BH: 2.95, BEV: 0.24, bevelSize: 0.14, depth: 0.6, shell: roundedRect(2.5, 2.95, 0.42), plate: roundedRect(2.18, 2.72, 0.26) }
    case 'radio':
      return { BW: 2.6, BH: 3.0, BEV: 0.1, bevelSize: 0.08, depth: 0.75, shell: roundedRect(2.6, 3.0, 0.2), plate: roundedRect(2.24, 2.76, 0.1) }
    case 'scope':
      return { BW: 2.72, BH: 3.1, BEV: 0.12, bevelSize: 0.08, depth: 0.6, shell: chamferRect(2.72, 3.1, 0.5), plate: chamferRect(2.24, 2.76, 0.28) }
    default:
      return { BW: 2.36, BH: 2.95, BEV: 0.1, bevelSize: 0.07, depth: 0.9, shell: chamferRect(2.36, 2.95, 0.18), plate: roundedRect(2.18, 2.76, 0.1) }
  }
}

export function buildDevice(screenTexture: THREE.Texture, shape: ShapeId = 'lantern'): Device {
  const group = new THREE.Group()
  const sp = shapeSpec(shape)
  const tech = shape === 'radio' || shape === 'scope'

  // ---- シェル ----
  const { BW, BH, BEV, depth: DEPTH } = sp
  const shellGeo = new THREE.ExtrudeGeometry(sp.shell, {
    depth: DEPTH, bevelEnabled: true, bevelThickness: BEV, bevelSize: sp.bevelSize, bevelSegments: shape === 'jar' ? 10 : 4, curveSegments: 32,
  })
  shellGeo.translate(0, 0, -DEPTH / 2)
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: '#2f6f73', roughness: tech ? 0.5 : 0.42, metalness: tech ? 0.25 : 0, clearcoat: 0.6, clearcoatRoughness: 0.25, sheen: 0.3, sheenColor: '#ffffff',
  })
  const shell = new THREE.Mesh(shellGeo, shellMat)
  shell.castShadow = true
  shell.receiveShadow = true
  group.add(shell)
  const front = DEPTH / 2 + BEV
  /** 柄の みぞの 色（やね・こしまわりに） */
  const grooveMat = new THREE.MeshStandardMaterial({ color: '#244f52', roughness: 0.7 })

  // ---- フェイスプレート ----
  const plateGeo = new THREE.ExtrudeGeometry(sp.plate, {
    depth: 0.03, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 4, curveSegments: 48,
  })
  const plateMat = new THREE.MeshPhysicalMaterial({ color: '#efe6d2', roughness: tech ? 0.4 : 0.55, metalness: tech ? 0.35 : 0, clearcoat: 0.3, clearcoatRoughness: 0.4 })
  const plate = new THREE.Mesh(plateGeo, plateMat)
  plate.position.z = front - 0.03
  plate.receiveShadow = true
  group.add(plate)
  const pz = front + 0.026

  // ---- 液晶（正方形のカラー液晶）----
  const SCREEN_Y = 0.46
  const bezel = new THREE.Mesh(
    new THREE.ShapeGeometry(roundedRect(1.52, 1.52, tech ? 0.06 : 0.14), 16),
    new THREE.MeshStandardMaterial({ color: BEZEL, roughness: 0.6 }),
  )
  bezel.position.set(0, SCREEN_Y, pz + 0.002)
  group.add(bezel)

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.34, 1.34),
    // バックライト付きのカラー液晶なのでライティングの影響を受けない
    // 少しだけ暗くして、ブルームで白飛びしないようにする
    new THREE.MeshBasicMaterial({ map: screenTexture, color: '#c4c4c4' }),
  )
  screen.position.set(0, SCREEN_Y, pz + 0.004)
  group.add(screen)

  // 液晶カバー（映り込み用のガラス）
  const glass = new THREE.Mesh(
    new THREE.ShapeGeometry(roundedRect(1.48, 1.48, tech ? 0.05 : 0.12), 16),
    new THREE.MeshPhysicalMaterial({
      color: '#ffffff', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.08, clearcoat: 1, envMapIntensity: 1.6,
      depthWrite: false,
    }),
  )
  glass.position.set(0, SCREEN_Y, pz + 0.03)
  group.add(glass)

  // ---- 印刷 ----
  const printMat = new THREE.MeshStandardMaterial({ map: printTexture('#3b3a36', shape), transparent: true, roughness: 0.6, depthWrite: false })
  const print = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.95), printMat)
  print.position.set(0, -0.86, pz + 0.003)
  group.add(print)

  // 輪の まんなかで ゆっくり 光る 星（main.ts が 明るさを かえる）
  const star = new THREE.Shape()
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? 0.026 : 0.08
    const [x, y] = [Math.sin((i * Math.PI) / 4) * r, Math.cos((i * Math.PI) / 4) * r]
    if (i) star.lineTo(x, y)
    else star.moveTo(x, y)
  }
  const lamp = new THREE.Mesh(new THREE.ShapeGeometry(star), new THREE.MeshStandardMaterial({ color: '#ffb347', emissive: '#ff9a2a', emissiveIntensity: 2.2 }))
  lamp.position.set(-0.742, -1.09, pz + 0.008)
  lamp.name = 'lamp'
  group.add(lamp)

  // ---- 操作：形の ちがう 3 つ ----
  const buttonMat = new THREE.MeshPhysicalMaterial({ color: '#f2b134', roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.15 })
  const metal = new THREE.MeshStandardMaterial({ color: '#d9d6cf', metalness: 1, roughness: 0.22 })
  const darkMetal = new THREE.MeshStandardMaterial({ color: '#4a4f57', metalness: 0.9, roughness: 0.35 })
  const inset = new THREE.MeshStandardMaterial({ color: '#23262b', roughness: 0.8 })
  const buttons = {} as Device['buttons']
  const keyGeo = (w: number, h: number, r: number) =>
    new THREE.ExtrudeGeometry(roundedRect(w, h, r), { depth: 0.06, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 3, curveSegments: 8 })
  for (const [k, x] of KEYS) {
    let b: THREE.Mesh
    if (k === 'A') {
      // まわす つまみ：ぎざぎざの ふちと、向きの しるし
      b = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.13, 32), buttonMat)
      for (let i = 0; i < 16; i++) {
        const t = (i / 16) * Math.PI * 2
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.03), buttonMat)
        rib.position.set(Math.sin(t) * 0.165, -0.01, Math.cos(t) * 0.165)
        rib.rotation.y = t
        b.add(rib)
      }
      const mark = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.01, 0.1), inset)
      mark.position.set(0.05, 0.067, -0.06)
      mark.rotation.y = -0.7
      b.add(mark)
      b.rotation.x = Math.PI / 2
      b.position.set(x, KEY_Y, pz + 0.05)
      b.userData.dial = true
    } else {
      const [w, h, r] = k === 'B' ? [0.7, 0.24, 0.05] : [0.26, 0.24, 0.05]
      const well = new THREE.Mesh(new THREE.ShapeGeometry(roundedRect(w + 0.08, h + 0.08, r + 0.03), 8), inset)
      well.position.set(x, KEY_Y, pz + 0.004)
      group.add(well)
      b = new THREE.Mesh(keyGeo(w - 0.04, h - 0.04, r), k === 'B' ? buttonMat : shellMat)
      b.position.set(x, KEY_Y, pz + 0.025)
    }
    b.castShadow = true
    Object.assign(b.userData, { key: k, restZ: b.position.z, press: 0 })
    group.add(b)
    buttons[k] = b
  }

  // ---- かたち別の飾り ----
  const glow = new THREE.MeshStandardMaterial({ color: '#ffd98a', emissive: '#ffb347', emissiveIntensity: 1.6, roughness: 0.4 })
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z = 0) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.castShadow = true
    group.add(m)
    return m
  }
  /** 4 すみを もつ 台形の やね（ランタンの かさ・台） */
  const frustum = (top: number, bottom: number, h: number) => {
    const g = new THREE.CylinderGeometry(top / Math.SQRT2, bottom / Math.SQRT2, h, 4, 1)
    g.rotateY(Math.PI / 4)
    const flat = g.toNonIndexed()
    flat.computeVertexNormals()
    return flat
  }
  const wide = DEPTH + BEV * 2
  if (shape === 'lantern') {
    // かさ・台・四すみの 柱・大きな 手さげ
    const zs = (wide + 0.36) / (BW + 0.5)
    put(frustum(1.0, BW + 0.5, 0.42), shellMat, 0, BH / 2 + 0.25).scale.z = zs
    put(frustum(BW + 0.5, BW + 0.5, 0.08), grooveMat, 0, BH / 2 + 0.03).scale.z = zs
    put(frustum(0.7, 0.8, 0.2), grooveMat, 0, BH / 2 + 0.55).scale.z = 0.8
    put(frustum(BW + 0.24, BW + 0.44, 0.2), grooveMat, 0, -BH / 2 - 0.12).scale.z = zs
    for (const sx of [-1, 1]) {
      put(new THREE.CylinderGeometry(0.06, 0.06, BH, 12), metal, sx * (BW / 2 + 0.1), 0, front - 0.12)
      put(new THREE.SphereGeometry(0.09, 16, 12), metal, sx * (BW / 2 + 0.1), BH / 2 - 0.08, front - 0.12)
      put(new THREE.SphereGeometry(0.09, 16, 12), metal, sx * (BW / 2 + 0.1), -BH / 2 + 0.06, front - 0.12)
    }
    const handle = put(new THREE.TorusGeometry(0.72, 0.045, 12, 48, Math.PI), metal, 0, BH / 2 + 0.42)
    handle.scale.y = 0.95
    const grip = put(new THREE.CapsuleGeometry(0.075, 0.42, 6, 16), buttonMat, 0, BH / 2 + 1.1)
    grip.rotation.z = Math.PI / 2
  } else if (shape === 'home') {
    // かわらの やね・えんとつ・屋根裏の あかり窓・げんかんの 段
    const ang = Math.atan2(0.95, BW / 2)
    const len = Math.hypot(0.95, BW / 2) + 0.34
    for (const sx of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const t = put(new THREE.BoxGeometry(len / 4 + 0.05, 0.09, wide + 0.3), i % 2 ? grooveMat : shellMat, 0, 0)
        const d = (i + 0.5) * (len / 4)
        t.position.set(sx * d * Math.cos(ang), BH / 2 + 1.22 - d * Math.sin(ang), 0)
        t.rotation.z = -sx * ang
      }
    put(new THREE.BoxGeometry(0.3, 0.62, 0.3), grooveMat, 0.74, BH / 2 + 0.88, -0.1)
    put(new THREE.BoxGeometry(0.38, 0.09, 0.38), metal, 0.74, BH / 2 + 1.2, -0.1)
    put(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 32), glow, 0, BH / 2 + 0.36, front + 0.005).rotation.x = Math.PI / 2
    put(new THREE.TorusGeometry(0.21, 0.03, 8, 32), metal, 0, BH / 2 + 0.36, front + 0.01)
    for (const r of [0, Math.PI / 2]) put(new THREE.BoxGeometry(0.4, 0.025, 0.02), metal, 0, BH / 2 + 0.36, front + 0.025).rotation.z = r
    put(new THREE.BoxGeometry(BW + 0.3, 0.14, wide + 0.3), grooveMat, 0, -BH / 2 - 0.09)
  } else if (shape === 'jar') {
    // びんの 口・コルクの ふた・めばえ
    const cork = new THREE.MeshStandardMaterial({ color: '#c89a63', roughness: 0.9 })
    const leaf = new THREE.MeshStandardMaterial({ color: '#7fb86a', roughness: 0.6 })
    const z = (wide / BW) * 1.05
    put(new THREE.CylinderGeometry(0.98, 1.06, 0.2, 40), shellMat, 0, BH / 2 + 0.18).scale.z = z
    const lip = put(new THREE.TorusGeometry(0.98, 0.07, 12, 48), grooveMat, 0, BH / 2 + 0.28)
    lip.rotation.x = Math.PI / 2
    lip.scale.y = z
    put(new THREE.CylinderGeometry(0.92, 0.84, 0.36, 40), cork, 0, BH / 2 + 0.46).scale.z = z
    put(new THREE.CylinderGeometry(0.025, 0.035, 0.34, 8), leaf, 0, BH / 2 + 0.78)
    for (const sx of [-1, 1]) {
      const l = put(new THREE.SphereGeometry(0.17, 16, 10), leaf, sx * 0.17, BH / 2 + 0.98)
      l.scale.set(1.25, 0.4, 0.75)
      l.rotation.z = sx * 0.5
    }
  } else if (shape === 'radio') {
    // ななめの アンテナ・横の つまみ・かたい 取っ手・足・音の すきま
    const stick = put(new THREE.CylinderGeometry(0.022, 0.032, 1.5, 8), metal, 1.42, BH / 2 + 0.66, -0.2)
    stick.rotation.z = -0.5
    put(new THREE.SphereGeometry(0.06, 12, 8), metal, 1.78, BH / 2 + 1.31, -0.2)
    put(new THREE.BoxGeometry(1.5, 0.11, 0.2), darkMetal, -0.2, BH / 2 + 0.42)
    for (const x of [-0.9, 0.5]) put(new THREE.BoxGeometry(0.11, 0.34, 0.2), darkMetal, x, BH / 2 + 0.24)
    for (const [y, r] of [[0.75, 0.2], [0.2, 0.14]]) put(new THREE.CylinderGeometry(r, r, 0.16, 20), darkMetal, BW / 2 + 0.15, y).rotation.z = Math.PI / 2
    for (const sx of [-1, 1]) put(new THREE.BoxGeometry(0.4, 0.12, wide * 0.9), darkMetal, sx * 0.85, -BH / 2 - 0.12)
    for (let i = 0; i < 5; i++) put(new THREE.BoxGeometry(0.42, 0.026, 0.02), inset, 0.76, -0.98 - i * 0.075, pz + 0.004)
  } else {
    // 肩の バンパー・わきの 装甲・発光ライン・上の レンズ
    for (const sx of [-1, 1]) {
      put(new THREE.BoxGeometry(0.8, 0.2, 0.46), darkMetal, sx * 0.86, BH / 2 + 0.06, 0.02).rotation.z = sx * -0.12
      put(new THREE.BoxGeometry(0.16, 1.7, 0.42), darkMetal, sx * (BW / 2 + 0.05), -0.1)
      for (let k = 0; k < 3; k++) put(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 8), metal, sx * (BW / 2 + 0.14), 0.45 - k * 0.55, 0.1).rotation.z = Math.PI / 2
      put(new THREE.BoxGeometry(0.03, 1.2, 0.012), new THREE.MeshStandardMaterial({ color: '#5ef2ff', emissive: '#2ad4ff', emissiveIntensity: 2.4 }), sx * 0.98, 0.42, pz + 0.004)
    }
    for (const [x, r] of [[-0.24, 0.2], [0.22, 0.14]]) {
      put(new THREE.CylinderGeometry(r, r * 1.1, 0.5, 24), darkMetal, x, BH / 2 + 0.22, 0.05).rotation.x = Math.PI / 2
      put(new THREE.CylinderGeometry(r * 0.75, r * 0.75, 0.02, 24), glow, x, BH / 2 + 0.22, 0.31).rotation.x = Math.PI / 2
    }
  }

  const setSkin = (id: SkinId) => {
    const sk = SKINS[id] ?? SKINS.teal
    shellMat.map?.dispose()
    shellMat.map = sk.pattern ? sk.pattern() : null
    shellMat.color.set(sk.shell)
    // 透明シェル：中が少し透けるプラスチック
    shellMat.transmission = sk.clear ? 0.75 : 0
    shellMat.thickness = sk.clear ? 0.6 : 0
    shellMat.roughness = sk.clear ? 0.12 : tech ? 0.5 : 0.42
    shellMat.sheenColor.set(sk.shell).lerp(new THREE.Color('#ffffff'), 0.5)
    shellMat.needsUpdate = true
    plateMat.color.set(sk.plate)
    buttonMat.color.set(sk.button)
    grooveMat.color.set(sk.groove)
    printMat.map?.dispose()
    printMat.map = printTexture(sk.ink, shape)
    printMat.needsUpdate = true
  }
  return { group, buttons, screen, setSkin }
}
