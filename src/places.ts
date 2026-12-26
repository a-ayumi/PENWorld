import * as THREE from 'three'

/**
 * 本体を 置いて いる「人間側」の場所：おくの 景色は 実写（Poly Haven・CC0。`tools/art/places.py` が 360° の 写真から 切りだす）、
 * 手前は 実写の 木目の 机。どちらも プレステの 画質（たて 176 ドット・15bit 色・網点）に 落として ある。本体は 机の 上に 立って、足もとに 影が おちる。
 */
export type PlaceId = 'desk' | 'train' | 'street' | 'school' | 'burger' | 'park'
export type MoodKey = 'morning' | 'day' | 'evening' | 'night'

// 番号は セーブに のこって いる ので かえない（train = 駅・burger = カフェ）
export const PLACES: Record<PlaceId, { name: string }> = {
  desk: { name: 'まどべの つくえ' },
  train: { name: '駅の ホーム' },
  street: { name: '通学路' },
  school: { name: '学校' },
  burger: { name: 'カフェ' },
  park: { name: '公園' },
}

export interface PlaceInst {
  group: THREE.Group
  /** 舞っている粒の色 */
  dust: string
  /** 写真が とどいたら、まわりの 光の 色（上 = 空や 天井・下 = 地面や ゆか） */
  onLight: ((up: THREE.Color, down: THREE.Color) => void) | null
  /** カメラと 机の 高さに 合わせて おく（画面の 大きさ・本体の かたちが かわる たび） */
  fit(camera: THREE.PerspectiveCamera, floor: number, size: THREE.Vector3): void
  dispose(): void
}

/** 写真 / その 時間の 色あい（写真に 掛ける） */
type Look = [photo: string, tint: string]
interface Spec {
  wood: string
  /** 木目の 大きさ */
  grain: number
  /** 机の 色あい（夜は 部屋の あかりの 色） */
  table: Partial<Record<MoodKey, string>>
  dust: string
  look: Record<MoodKey, Look>
}
const SPECS: Record<PlaceId, Spec> = {
  desk: {
    wood: 'wood_table_worn', grain: 7, table: { night: '#ffd9a0' }, dust: '#fff2d6',
    look: { morning: ['desk_day', '#fff1dc'], day: ['desk_day', '#ffffff'], evening: ['desk_day', '#e8a27c'], night: ['desk_night', '#a89ca4'] },
  },
  train: {
    wood: 'weathered_brown_planks', grain: 5, table: {}, dust: '#e8f0ff',
    look: { morning: ['train_day', '#fff0dc'], day: ['train_day', '#ffffff'], evening: ['train_night', '#ffd8c0'], night: ['train_night', '#c8c8d8'] },
  },
  street: {
    wood: 'weathered_brown_planks', grain: 5, table: { night: '#ffcf98' }, dust: '#fff2d6',
    look: { morning: ['street_day', '#fff0d8'], day: ['street_day', '#ffffff'], evening: ['street_evening', '#ffd6c8'], night: ['street_night', '#d8c8c0'] },
  },
  school: {
    wood: 'wood_table_001', grain: 8, table: {}, dust: '#fff2d6',
    look: { morning: ['school_day', '#fff6e8'], day: ['school_day', '#ffffff'], evening: ['school_day', '#e8b498'], night: ['school_day', '#6a6c88'] },
  },
  burger: {
    wood: 'wood_table_001', grain: 8, table: { night: '#ffc890' }, dust: '#ffe9c8',
    look: { morning: ['burger_day', '#fff4e4'], day: ['burger_day', '#ffffff'], evening: ['burger_day', '#ecbc9c'], night: ['burger_night', '#e8d8c8'] },
  },
  park: {
    wood: 'weathered_brown_planks', grain: 5, table: {}, dust: '#ffeccc',
    look: { morning: ['park_day', '#fff2d8'], day: ['park_day', '#ffffff'], evening: ['park_evening', '#ffd8b0'], night: ['park_night', '#ffffff'] },
  },
}
/** 写真が とどくまで・とどかない 時の 色 */
const WAIT: Record<MoodKey, string> = { morning: '#bfa58a', day: '#a8a498', evening: '#5a3a34', night: '#12141f' }
/** 写真の よこ / たて */
const PHOTO = 1440 / 960
/** 机の おくの はし（本体の まんなかから） */
const BACK = 2.1

function photo(name: string, mat: THREE.MeshBasicMaterial | THREE.MeshStandardMaterial, then: (t: THREE.Texture) => void) {
  new THREE.TextureLoader().load(`./places/${name}.webp`, (t) => {
    // とどく 前に 場所を かえた
    if (mat.userData.gone) return t.dispose()
    t.colorSpace = THREE.SRGBColorSpace
    // プレステの 画質：なめらかに のばさず、四角い ドットの まま 見せる
    t.magFilter = THREE.NearestFilter
    t.minFilter = THREE.NearestMipmapLinearFilter
    then(t)
    mat.map = t
    mat.needsUpdate = true
  })
}

/** 写真の 上半分と 下半分の 平均の 色（いちばん 強い 色を 1 に そろえる = 明るさは 時間帯で きめる） */
function air(img: CanvasImageSource) {
  const c = document.createElement('canvas')
  c.width = c.height = 8
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(img, 0, 0, 8, 8)
  return [0, 4].map((y) => {
    const p = g.getImageData(0, y, 8, 4).data
    const k = new THREE.Color(0)
    for (let i = 0; i < p.length; i += 4) k.add(new THREE.Color().setRGB(p[i] / 255, p[i + 1] / 255, p[i + 2] / 255, THREE.SRGBColorSpace))
    return k.multiplyScalar(1 / Math.max(k.r, k.g, k.b, 0.001))
  })
}

/** 足もとの 影：まんなかが こく、ふちは とける */
function shadow() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(64, 64, 20, 64, 64, 64)
  r.addColorStop(0, 'rgba(0,0,0,1)')
  r.addColorStop(0.45, 'rgba(0,0,0,0.62)')
  r.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.62 }),
  )
  m.rotation.x = -Math.PI / 2
  return m
}

export function buildPlace(id: PlaceId, mood: MoodKey, shadows: boolean): PlaceInst {
  const spec = SPECS[id] ?? SPECS.desk
  const [name, tint] = spec.look[mood]
  const group = new THREE.Group()
  const view = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: WAIT[mood], fog: false }))
  photo(name, view.material, (t) => {
    view.material.color.set(tint)
    const [up, down] = air(t.image as CanvasImageSource)
    inst.onLight?.(up.multiply(view.material.color), down.multiply(view.material.color))
  })
  const table = new THREE.Mesh(new THREE.PlaneGeometry(26, 14), new THREE.MeshStandardMaterial({ color: '#6a4a34', roughness: 0.85 }))
  photo(spec.wood, table.material, (t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(26 / spec.grain, 14 / spec.grain)
    table.material.color.set(spec.table[mood] ?? '#ffffff').multiplyScalar(1.5)
  })
  table.rotation.x = -Math.PI / 2
  table.receiveShadow = shadows
  // 机の おくの はしの うすい かげ：写真との さかいを なじませる
  const soft = shadow()
  const foot = shadow()
  group.add(view, table, soft, foot)
  const inst: PlaceInst = {
    group,
    dust: spec.dust,
    onLight: null,
    fit(camera, floor, size) {
      table.position.set(0, floor, 7 - BACK)
      foot.position.set(0, floor + 0.004, 0)
      foot.scale.set(size.x * 1.16, size.z * 1.9, 1)
      soft.position.set(size.x * 0.12, floor + 0.002, size.z * 0.25)
      soft.scale.set(size.x * 2, size.z * 3.6, 1)
      soft.material.opacity = 0.3
      // 写真は カメラの 正面に 立て、画面を すきまなく おおう
      const far = camera.position.length() + 9
      const h = 2 * far * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.06
      const w = Math.max(h * PHOTO, h * camera.aspect)
      view.scale.set(w, w / PHOTO, 1)
      view.quaternion.copy(camera.quaternion)
      view.position.copy(camera.position).add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(far))
    },
    dispose() {
      for (const m of [view, table, soft, foot]) {
        m.material.userData.gone = true
        m.geometry.dispose()
        m.material.map?.dispose()
        m.material.dispose()
      }
    },
  }
  return inst
}
