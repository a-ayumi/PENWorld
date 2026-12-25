/**
 * PULSAR の 入り口（しくみの 図は public/learn.html）。
 *
 * 1. 本体の 3D 模型（device.ts）と 後ろの 景色（places.ts）を 置く
 * 2. 箱庭 World を 作り、その絵（480×480 → 960×960）を 液晶の テクスチャに する
 * 3. ボタン・タップ・キーを World に わたす
 * 4. 毎コマ：world.update(dt) → world.render() → 本体を 描く（タブが 裏の 間は 止める）
 * 5. 画質の 自動調整・せってい・セーブの 呼び出し
 */
import './style.css'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { EXTRAS, World, type Sfx } from './world/World'
import { buildDevice, shapeOf } from './device'
import { FinishShader, MOODS, dustParticles, moodForHour, type Mood } from './scene'
import { PLACES, buildPlace, type PlaceId, type PlaceInst } from './places'
import { SHAPES, SKINS, type ShapeId, type SkinId } from './device'
import { Beeper, VOLUME_NAMES, createChain } from './beep'
import { Music, describeSong } from './music'
import { exportCode, importCode, requestPersist, widgetCode } from './backup'
import { isNativeIOSApp, setupIOSBridge } from './iosBridge'
import { portraitFor, sheetFor, type SpeciesId } from './world/monsters'
import { hideSplash, initTips, NO_WEBGL, showFatal, showOfflineReady, showUpdateBar, tipsSeen, watchContextLoss } from './shell'
import { initLifePanel } from './lifePanel'
import { initJournal } from './journalui'
import { initLuckyUI } from './luckyPanel'

// ---------------- レンダラー ----------------
const canvas = document.getElementById('scene') as HTMLCanvasElement
// WebGL が使えない端末では、真っ黒にせず案内を出す
const renderer = (() => {
  try {
    return new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  } catch (e) {
    showFatal(NO_WEBGL.title, NO_WEBGL.body)
    throw e
  }
})()
watchContextLoss(canvas)
// 色が転びにくい Neutral トーンマッピング（プラスチックの色をそのまま見せる）
renderer.toneMapping = THREE.NeutralToneMapping
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60)
/** 液晶とボタンの中心あたりを見る（本体全体ではなく「遊ぶ部分」を大きく映す） */
const LOOK = new THREE.Vector3(0, 0.08, 0)
/**
 * 本体ビューの 液晶の 大きさ（せってい の「がめん」）。h / w = 画面に 入れる 本体の 高さ・はば、y = 見る 高さ。
 * ひろめ = 本体の ロゴまで 入る 昔の 見え方 / ふつう = 液晶と ボタンが 入る / おおきめ = 液晶を 大きく（ボタンの 下は はみ出す）
 */
const SCREEN_SIZES = {
  wide: { name: 'ひろめ', h: 3.6, w: 2.25, y: 0 },
  normal: { name: 'ふつう', h: 2.75, w: 1.85, y: 0.08 },
  large: { name: 'おおきめ', h: 2.3, w: 1.62, y: 0.2 },
}
type ScreenSize = keyof typeof SCREEN_SIZES
/** 1 秒に 描く 回数：なめらか 60 / せつでん 30（タッチの 端末は せつでん が 最初） */
const FPS_MODES = { smooth: { name: 'なめらか' }, save: { name: 'せつでん' } }
let fpsMode: keyof typeof FPS_MODES = matchMedia('(pointer: coarse)').matches ? 'save' : 'smooth'
try {
  const v = localStorage.getItem('pulsar-fps')
  if (v === 'smooth' || v === 'save') fpsMode = v
} catch {
  /* noop */
}
let lastFrameAt = 0
let screenSize: ScreenSize = 'normal'
try {
  const v = localStorage.getItem('pulsar-size')
  if (v === 'wide' || v === 'normal' || v === 'large') screenSize = v
} catch {
  /* noop */
}
const coarsePointer = matchMedia('(pointer: coarse)').matches
if (!coarsePointer) {
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.55
}

// ---------------- 背景（壁・机） ----------------
// 背景の「場所」（机・電車・通学路…）は places.ts。ここでは差し替え口だけ持つ
let place: PlaceInst | null = null

const desk = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 24),
  new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0 }),
)
desk.rotation.x = -Math.PI / 2
desk.position.y = -2.05
desk.receiveShadow = !coarsePointer
scene.add(desk)

// ---------------- ライト ----------------
const sun = new THREE.DirectionalLight('#fff', 3)
sun.position.set(-4, 6, 5)
sun.castShadow = !coarsePointer
if (!coarsePointer) {
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.camera.left = -4
  sun.shadow.camera.right = 4
  sun.shadow.camera.top = 4
  sun.shadow.camera.bottom = -4
  sun.shadow.radius = 6
  sun.shadow.bias = -0.0004
}
scene.add(sun)
const fill = new THREE.HemisphereLight('#cfe0ff', '#5a3a26', coarsePointer ? 0.9 : 0.5)
scene.add(fill)
// 後ろから縁を光らせるリムライト
const rim = new THREE.DirectionalLight('#ffe9d0', 1.4)
rim.position.set(3, 2, -4)
scene.add(rim)
// 夜に灯るデスクランプ
const lamp = new THREE.PointLight('#ffb86b', 0, 12, 1.6)
lamp.position.set(3.5, 2.5, 2.5)
scene.add(lamp)

const dust = dustParticles(coarsePointer ? 40 : 140)
scene.add(dust)

// ---------------- 本体 ----------------
// キャラの見た目（2.5D ドット / 3D ポリゴン）は保存しておく
const CHARA = { sprite: { name: 'ドット（2.5D）' }, model: { name: 'ポリゴン（3D）' } }
let charaStyle: 'sprite' | 'model' = 'sprite'
try {
  if (localStorage.getItem('pulsar-chara') === 'model') charaStyle = 'model'
} catch {
  /* noop */
}
const world = new World(charaStyle)
// にっき・おかえりレポート（journalui.ts）。留守の早送り中は world.update を止める
const journalUI = initJournal(world)
initLifePanel(world)
// 本体のかたち。保存してあるものがあれば それで始める
let shapeId: ShapeId = (() => {
  try {
    return shapeOf(localStorage.getItem('pulsar-shape'))
  } catch {
    return shapeOf(null)
  }
})()
let device = buildDevice(world.texture, shapeId)
scene.add(device.group)
const beeper = new Beeper()

// ---------------- ポストエフェクト（モバイルは起動高速化のため Bokeh / Bloom を生成しない） ----------------
const composer = new EffectComposer(renderer)
composer.addPass(new RenderPass(scene, camera))
const bokeh: BokehPass | null = coarsePointer ? null : new BokehPass(scene, camera, { focus: 9, aperture: 0.0025, maxblur: 0.006 })
if (bokeh) composer.addPass(bokeh)
const bloom: UnrealBloomPass | null = coarsePointer ? null : new UnrealBloomPass(new THREE.Vector2(256, 256), 0.1, 0.3, 2.4)
if (bloom) composer.addPass(bloom)
const finish = new ShaderPass(FinishShader)
composer.addPass(finish)
composer.addPass(new OutputPass())

// 画質（低 = ポストエフェクト無し・解像度控えめ）。「自動」は重い時だけ自分で下げる（手動で選んだ時は勝手に変えない）
type Quality = 'high' | 'low'
type QualityPref = Quality | 'auto'
const QUALITY_PREFS: Record<QualityPref, { name: string }> = { high: { name: '高' }, low: { name: '低' }, auto: { name: '自動' } }
let qualityPref: QualityPref = 'auto'
try {
  const saved = localStorage.getItem('pulsar-quality')
  if (saved === 'high' || saved === 'low' || saved === 'auto') qualityPref = saved
} catch {
  /* noop */
}
let quality: Quality = qualityPref === 'auto' ? (coarsePointer ? 'low' : 'high') : qualityPref
/** 自動で重い時に下げる、ピクセル比の係数（1 → 0.8 → 0.6） */
let autoScale = 1
const qualityBtn = document.getElementById('quality') as HTMLButtonElement
function applyQuality() {
  const dpr = Math.max(0.5, Math.min(window.devicePixelRatio, quality === 'high' ? 2 : 1.5) * (qualityPref === 'auto' ? autoScale : 1))
  renderer.setPixelRatio(dpr)
  composer.setPixelRatio(dpr)
  if (bokeh) bokeh.enabled = quality === 'high' && !coarsePointer
  if (bloom) bloom.enabled = quality === 'high' && !coarsePointer
  world.setQuality(quality)
  const q = quality === 'high' ? '高' : '低'
  qualityBtn.textContent = `画質: ${qualityPref === 'auto' ? `自動(${q})` : q}`
  syncQualityChips()
  resize()
}
function setQualityPref(p: QualityPref) {
  qualityPref = p
  try {
    localStorage.setItem('pulsar-quality', p)
  } catch {
    /* noop */
  }
  autoScale = 1
  quality = p === 'auto' ? (coarsePointer ? 'low' : 'high') : p
  fpsWatch.reset(6)
  applyQuality()
}
qualityBtn.addEventListener('click', () => {
  const order: QualityPref[] = ['high', 'low', 'auto']
  setQualityPref(order[(order.indexOf(qualityPref) + 1) % order.length])
})
/** 自動画質：2 秒ごとの平均 FPS が低い状態が続いたら 1 段下げる（高 → 低 → ピクセル比を小さく）。自動テスト中（webdriver）は ?autoq=1 を付けた時だけ */
const autoQualityOn = !navigator.webdriver || new URLSearchParams(location.search).has('autoq')
const fpsWatch = {
  warm: 6,
  acc: 0,
  n: 0,
  bad: 0,
  reset(warm = 3) {
    this.warm = warm
    this.acc = this.n = this.bad = 0
  },
  tick(raw: number) {
    if (qualityPref !== 'auto' || !autoQualityOn) return
    if (raw > 0.5) return this.reset(1) // 裏に回った直後などの長い間は数えない
    if (this.warm > 0) {
      this.warm -= raw
      return
    }
    this.acc += raw
    this.n++
    if (this.acc < 2) return
    const fps = this.n / this.acc
    this.acc = this.n = 0
    if (fps >= 24) {
      this.bad = Math.max(0, this.bad - 1)
      return
    }
    if (++this.bad < 2) return
    this.reset(3)
    if (quality === 'high') quality = 'low'
    else if (autoScale > 0.61) autoScale = Math.max(0.6, autoScale - 0.2)
    else return
    applyQuality()
  },
}

// ---------------- せってい（文字の大きさ・うごき・画質）----------------
type TextSize = 'normal' | 'large'
const TEXT_SIZES: Record<TextSize, { name: string }> = { normal: { name: 'ふつう' }, large: { name: '大きい' } }
const MOTIONS = { normal: { name: 'ふつう' }, reduce: { name: 'へらす' } }
let textSize: TextSize = 'normal'
let motion: 'normal' | 'reduce' = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduce' : 'normal'
let motionSaved = false
try {
  if (localStorage.getItem('pulsar-text') === 'large') textSize = 'large'
  const m = localStorage.getItem('pulsar-motion')
  if (m === 'normal' || m === 'reduce') {
    motion = m
    motionSaved = true
  }
} catch {
  /* noop */
}
let motionK = 1
function applyText() {
  document.documentElement.dataset.text = textSize
}
function applyMotion() {
  motionK = motion === 'reduce' ? 0.3 : 1
  document.documentElement.dataset.motion = motion
  world.reducedMotion = motion === 'reduce'
}
function syncChipGroup(el: HTMLElement, current: string) {
  el.querySelectorAll<HTMLElement>('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.id === current)))
}
function syncQualityChips() {
  const el = document.getElementById('set-quality')
  if (el) syncChipGroup(el, qualityPref)
}

// ---------------- 時間帯 ----------------
let currentMood = ''
// ---------------- きせかえ（本体の柄・場所）----------------
const load = <T extends string>(k: string, fallback: T, valid: object): T => {
  try {
    const v = localStorage.getItem(k)
    if (v && Object.prototype.hasOwnProperty.call(valid, v)) return v as T
  } catch {
    /* noop */
  }
  return fallback
}
const save = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* noop */
  }
}
let placeId: PlaceId = load('pulsar-place', 'desk', PLACES)
let skinId: SkinId = load('pulsar-skin', 'midnight', SKINS)
function rebuildPlace() {
  if (!currentMood) return
  if (place) {
    scene.remove(place.group)
    place.dispose()
  }
  place = buildPlace(placeId, currentMood as keyof typeof MOODS)
  scene.add(place.group)
  // 手に持って（すわって）遊ぶ場所：机や床の面は置かず、ひざ・つくえ・足もとの景色だけを見せる。机の上だけは立てかけ
  desk.visible = !place.held
  const dm = desk.material as THREE.MeshStandardMaterial
  dm.map = place.surface
  dm.needsUpdate = true
  ;(dust.material as THREE.ShaderMaterial).uniforms.color.value.set(place.dust)
}
function applyMood(name: keyof typeof MOODS) {
  if (name === currentMood) return
  currentMood = name
  world.setDayPart(name)
  const m: Mood = MOODS[name]
  sun.color.set(m.sun)
  sun.intensity = m.sunI
  fill.color.set(m.fill)
  fill.intensity = m.fillI
  lamp.intensity = m.lamp * 5
  scene.environmentIntensity = m.env
  rim.intensity = m.lamp > 1 ? 0.6 : 1.4
  renderer.toneMappingExposure = m.exposure
  ;(dust.material as THREE.ShaderMaterial).uniforms.strength.value = m.lamp > 1 ? 0.25 : 0.55
  rebuildPlace()
}
const moodOverride = new URLSearchParams(location.search).get('mood') as keyof typeof MOODS | null
applyMood(moodOverride && MOODS[moodOverride] ? moodOverride : moodForHour(new Date().getHours()))
device.setSkin(skinId)

// きせかえパネル
const dressBtn = document.getElementById('dress') as HTMLButtonElement
const dressPanel = document.getElementById('dress-panel') as HTMLElement
function chips(el: HTMLElement, items: Record<string, { name: string }>, current: () => string, pick: (id: string) => void) {
  el.innerHTML = ''
  for (const [id, it] of Object.entries(items)) {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'chip'
    b.dataset.id = id
    b.textContent = it.name
    b.setAttribute('aria-pressed', String(current() === id))
    b.addEventListener('click', () => {
      pick(id)
      el.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === b)))
    })
    el.appendChild(b)
  }
}
chips(document.getElementById('skin-list')!, SKINS, () => skinId, (id) => {
  skinId = id as SkinId
  save('pulsar-skin', id)
  device.setSkin(skinId)
})
/** 本体のかたちを作り直す（古いモデルは捨てて、いまの柄をつけ直す） */
function setShape(id: ShapeId) {
  scene.remove(device.group)
  device.group.traverse((o) => {
    const m = o as THREE.Mesh
    m.geometry?.dispose()
    const mat = m.material as THREE.Material | THREE.Material[] | undefined
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
    else mat?.dispose?.()
  })
  device = buildDevice(world.texture, id)
  device.setSkin(skinId)
  scene.add(device.group)
  buttonList = Object.values(device.buttons)
}
const SHAPE_CHIPS = Object.fromEntries(Object.entries(SHAPES).map(([k, v]) => [k, { name: `${v.name}（${v.kind}）` }]))
chips(document.getElementById('shape-list')!, SHAPE_CHIPS, () => shapeId, (id) => {
  shapeId = id as ShapeId
  save('pulsar-shape', id)
  setShape(shapeId)
})
chips(document.getElementById('place-list')!, PLACES, () => placeId, (id) => {
  placeId = id as PlaceId
  save('pulsar-place', id)
  rebuildPlace()
})
// ---------------- 視点・音量 ----------------
const VIEWS = { top: 'みおろし', walk: 'さんぽ', behind: 'うしろ', eye: 'めせん' } as const
type ViewId = keyof typeof VIEWS
const viewBtn = document.getElementById('view-btn') as HTMLButtonElement
const volBtn = document.getElementById('vol-btn') as HTMLButtonElement
let viewId: ViewId = load('pulsar-view', 'top', VIEWS)
const showView = () => (viewBtn.textContent = `視点: ${VIEWS[viewId]}`)
world.setView(viewId)
showView()
function changeView(v: ViewId) {
  viewId = v
  save('pulsar-view', viewId)
  world.setView(viewId)
  showView()
  syncCamBar()
}
viewBtn.addEventListener('click', () => {
  const order = Object.keys(VIEWS) as ViewId[]
  changeView(order[(order.indexOf(viewId) + 1) % order.length])
  beeper.unlock()
  beeper.beep(2200, 0.04)
})
try {
  const v = Number(localStorage.getItem('pulsar-vol'))
  if (localStorage.getItem('pulsar-vol') !== null && v >= 0 && v < VOLUME_NAMES.length) beeper.setLevel(v)
} catch {
  /* noop */
}
const showVol = () => {
  volBtn.textContent = `音: ${VOLUME_NAMES[beeper.level]}`
  volBtn.setAttribute('aria-label', `音量 ${VOLUME_NAMES[beeper.level]}（押すと切り替え）`)
}
showVol()
volBtn.addEventListener('click', () => {
  beeper.unlock()
  beeper.setLevel((beeper.level + 1) % VOLUME_NAMES.length)
  save('pulsar-vol', String(beeper.level))
  showVol()
  beeper.beep(2600, 0.06)
})
/** 入力欄に文字を打っている時は、ゲームのキー（A・B・C・V など）に反応しない */
const typing = (e: Event) => e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyV' && !e.repeat && !typing(e)) viewBtn.click()
})

// BGM / 効果音の入り切り（きせかえパネルの「おと」。保存は '0' / '1' だけを受けつける）
const loadFlag = (k: string) => {
  try {
    return localStorage.getItem(k) !== '0'
  } catch {
    return true
  }
}
beeper.bgmOn = loadFlag('pulsar-bgm')
beeper.sfxOn = loadFlag('pulsar-sfx')
function soundChip(id: string, label: string, key: string, get: () => boolean, set: (on: boolean) => void) {
  const b = document.getElementById(id) as HTMLButtonElement
  const show = () => {
    b.textContent = `${label} ${get() ? '入' : '切'}`
    b.setAttribute('aria-pressed', String(get()))
  }
  show()
  b.addEventListener('click', () => {
    beeper.unlock()
    set(!get())
    save(key, get() ? '1' : '0')
    show()
    beeper.beep(get() ? 2600 : 1500, 0.05)
  })
}
soundChip('snd-bgm', 'おんがく', 'pulsar-bgm', () => beeper.bgmOn, (on) => beeper.setBgm(on))
soundChip('snd-sfx', 'こうかおん', 'pulsar-sfx', () => beeper.sfxOn, (on) => beeper.setSfx(on))
// 最初の操作（タップ・キー）のあとに音を始める（ブラウザの自動再生の制限）
const wakeAudio = () => {
  beeper.unlock()
  if (beeper.running) for (const ev of WAKE_EVENTS) window.removeEventListener(ev, wakeAudio)
}
const WAKE_EVENTS = ['pointerup', 'touchend', 'click', 'keydown']
for (const ev of WAKE_EVENTS) window.addEventListener(ev, wakeAudio, { passive: true })

chips(document.getElementById('chara-list')!, CHARA, () => charaStyle, (id) => {
  charaStyle = id as 'sprite' | 'model'
  save('pulsar-chara', id)
  world.setStyle(charaStyle)
})
chips(document.getElementById('set-text')!, TEXT_SIZES, () => textSize, (id) => {
  textSize = id as TextSize
  save('pulsar-text', id)
  applyText()
})
chips(document.getElementById('set-motion')!, MOTIONS, () => motion, (id) => {
  motion = id as 'normal' | 'reduce'
  motionSaved = true
  save('pulsar-motion', id)
  applyMotion()
})
chips(document.getElementById('set-quality')!, QUALITY_PREFS, () => qualityPref, (id) => setQualityPref(id as QualityPref))
// あそびかた：のんびり（既定・敵軍が来ない・おそわれない）/ にぎやか（今までどおり）
const PLAY_MODES = { calm: { name: 'のんびり' }, lively: { name: 'にぎやか' } }
let playMode = load<'calm' | 'lively'>('pulsar-mode', 'calm', PLAY_MODES)
world.calm = playMode === 'calm'
chips(document.getElementById('set-mode')!, PLAY_MODES, () => playMode, (id) => {
  playMode = id === 'lively' ? 'lively' : 'calm'
  save('pulsar-mode', playMode)
  world.calm = playMode === 'calm'
})
chips(document.getElementById('set-fps')!, FPS_MODES, () => fpsMode, (id) => {
  fpsMode = id === 'smooth' ? 'smooth' : 'save'
  save('pulsar-fps', fpsMode)
})
chips(document.getElementById('set-size')!, SCREEN_SIZES, () => screenSize, (id) => {
  screenSize = id as ScreenSize
  save('pulsar-size', id)
  resize()
})
applyText()
applyMotion()
// OS の「視覚効果を減らす」を後から変えた時（自分で選んでいなければ）についていく
matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', (e) => {
  if (motionSaved) return
  motion = e.matches ? 'reduce' : 'normal'
  applyMotion()
  syncChipGroup(document.getElementById('set-motion')!, motion)
})
const tips = initTips()
document.getElementById('tips-open')?.addEventListener('click', () => {
  dressPanel.hidden = true
  dressBtn.setAttribute('aria-expanded', 'false')
  tips.show('device')
})
dressBtn.addEventListener('click', () => {
  dressPanel.hidden = !dressPanel.hidden
  dressBtn.setAttribute('aria-expanded', String(!dressPanel.hidden))
  if (!dressPanel.hidden) {
    dexPanel.hidden = true
    closeRoad()
  }
})
// ---------------- データ（書き出し・読み込み・やり直し）----------------
void requestPersist()
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const dataBox = $<HTMLDivElement>('data-box')
const dataCode = $<HTMLTextAreaElement>('data-code')
const dataMsg = $<HTMLParagraphElement>('data-msg')
const showData = (mode: 'export' | 'import') => {
  dataBox.hidden = false
  $('data-label').textContent = mode === 'export' ? 'データのコード（ほかの端末で「読み込む」に貼りつけます）' : 'コードを貼りつけるか、ファイルをえらんでください'
  $('data-copy').hidden = $('data-download').hidden = mode !== 'export'
  $('data-apply').hidden = $('data-file-label').hidden = mode !== 'import'
  dataCode.readOnly = mode === 'export'
}
$('data-export').addEventListener('click', () => {
  world.save()
  dataCode.value = exportCode()
  showData('export')
  dataMsg.textContent = 'いまのデータを書き出しました'
})
$('data-import').addEventListener('click', () => {
  dataCode.value = ''
  showData('import')
  dataMsg.textContent = ''
  dataCode.focus()
})
$('data-copy').addEventListener('click', () => {
  navigator.clipboard
    .writeText(dataCode.value)
    .then(() => (dataMsg.textContent = 'コピーしました'))
    .catch(() => {
      dataCode.select()
      dataMsg.textContent = 'コードを選択しました。長押しでコピーしてください'
    })
})
$('data-download').addEventListener('click', () => {
  const blob = new Blob([dataCode.value], { type: 'text/plain' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  const d = new Date()
  a.download = `pulsar-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.txt`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  dataMsg.textContent = 'ファイルに保存しました'
})
const applyImport = (text: string) => {
  const r = importCode(text)
  if (!r.ok) {
    dataMsg.textContent = `読み込めませんでした：${r.reason}`
    return
  }
  world.saveLocked = true
  dataMsg.textContent = '読み込みました。はじめから開きなおします…'
  setTimeout(() => location.reload(), 700)
}
$('data-apply').addEventListener('click', () => applyImport(dataCode.value))
$<HTMLInputElement>('data-file').addEventListener('change', async (e) => {
  const f = (e.target as HTMLInputElement).files?.[0]
  if (f) applyImport(await f.text())
})
// ---------------- iPhone のウィジェット（Scriptable）----------------
// いまの景色と仲間を「PULSARW1:」のコードにしてコピー → Scriptable のスクリプト PULSAR が読みこんでウィジェットに描く
const widgetMsg = $<HTMLParagraphElement>('widget-msg')
// iOS アプリの ウィジェットは 自分で 育つ ペット。箱庭の 絵は 送らないので、この 欄は 出さない
if (isNativeIOSApp()) $('widget-box').hidden = true
const copyText = (text: string) =>
  navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject(new Error('no clipboard'))
$('widget-send').addEventListener('click', () => {
  let code: string
  try {
    code = widgetCode(world.widgetData(renderer))
  } catch {
    widgetMsg.textContent = 'うまく写せませんでした。もういちど押してください'
    return
  }
  copyText(code)
    .then(() => {
      widgetMsg.textContent = 'コピーしました。Scriptable をひらくと、ウィジェットが新しくなります'
      $('widget-open').hidden = false
    })
    .catch(() => {
      dataCode.value = code
      showData('export')
      dataCode.select()
      widgetMsg.textContent = 'コピーできませんでした。上のコードを長押しでコピーしてください'
    })
})
$('widget-script').addEventListener('click', () => {
  const text = fetch(`${import.meta.env.BASE_URL}scriptable/PULSAR.js`).then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
  // Safari は「押した直後」にしかコピーできないので、読みこみ中の中身を ClipboardItem に約束として渡す
  const copy =
    typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write
      ? navigator.clipboard.write([new ClipboardItem({ 'text/plain': text.then((t) => new Blob([t], { type: 'text/plain' })) })])
      : text.then(copyText)
  copy
    .then(() => (widgetMsg.textContent = 'スクリプトをコピーしました。Scriptable の「＋」で新しいスクリプトを作って貼りつけ、名前を PULSAR にしてください'))
    .catch(() => (widgetMsg.textContent = 'コピーできませんでした。オンラインの時にもういちど押してください'))
})

// やり直しは 2 回押しで確定（うっかり防止）
let resetArmed = 0
const resetBtn = $<HTMLButtonElement>('data-reset')
resetBtn.addEventListener('click', () => {
  if (Date.now() - resetArmed < 4000) {
    world.saveLocked = true
    try {
      localStorage.removeItem('pulsar-save-v1')
      localStorage.removeItem('pulsar-journal-v1')
    } catch {
      /* noop */
    }
    dataMsg.textContent = 'データを消しました。はじめから開きなおします…'
    setTimeout(() => location.reload(), 700)
    return
  }
  resetArmed = Date.now()
  resetBtn.dataset.armed = 'true'
  resetBtn.textContent = 'もう一度押すと消えます'
  dataMsg.textContent = '先に「書き出す」でバックアップしておくと安心です'
  setTimeout(() => {
    resetBtn.dataset.armed = 'false'
    resetBtn.textContent = '最初からやり直す'
  }, 4000)
})

// ---------------- もくひょう（章立ての長い目標）----------------
const roadBtn = document.getElementById('road-btn') as HTMLButtonElement
const roadPanel = document.getElementById('road-panel') as HTMLElement
const roadOpen = new Set<number>()
let roadSig = ''
let roadTimer = 0
function renderRoad(force = false) {
  const info = world.roadInfo()
  const sig = JSON.stringify(info)
  if (!force && sig === roadSig) return
  roadSig = sig
  document.getElementById('road-title')!.replaceChildren('しょうごう「', el('b', '', info.title), `」　だい${Math.min(info.cleared + 1, info.total)}しょう（${info.cleared}/${info.total} クリア）`)
  const bar = document.getElementById('road-bar')!
  bar.setAttribute('aria-valuenow', String(info.cleared))
  ;(bar.firstElementChild as HTMLElement).style.width = `${(info.cleared / info.total) * 100}%`
  const boss = document.getElementById('road-boss')!
  boss.hidden = !info.boss
  if (info.boss) {
    const b = document.getElementById('road-boss-btn') as HTMLButtonElement
    b.textContent = info.boss.label
    b.disabled = !info.boss.can
    document.getElementById('road-boss-note')!.textContent = info.boss.note
  }
  const list = document.getElementById('road-list')!
  list.replaceChildren()
  for (const [i, c] of info.chapters.entries()) {
    const head = (): HTMLElement[] => [el('span', 'no', `だい${c.no}しょう`), el('span', 'nm', c.name), el('span', 'tag', c.state === 'done' ? 'クリア' : c.state === 'now' ? 'いま' : 'まだ')]
    if (c.state === 'next') {
      const box = el('div', 'road-ch next')
      const sum = el('div', 'road-sum')
      sum.append(...head())
      const body = el('div', 'road-body')
      body.append(el('p', 'road-reward', `ごほうび：${c.reward}`))
      box.append(sum, body)
      list.append(box)
      continue
    }
    const box = document.createElement('details')
    box.className = `road-ch ${c.state}`
    box.open = c.state === 'now' || roadOpen.has(i)
    box.addEventListener('toggle', () => (box.open ? roadOpen.add(i) : roadOpen.delete(i)))
    const sum = document.createElement('summary')
    sum.append(...head())
    const body = el('div', 'road-body')
    body.append(el('p', 'road-story', c.intro.join('\n')))
    const ul = el('ul', 'road-goals')
    for (const g of c.goals) {
      const li = el('li', g.done ? 'ok' : '')
      li.append(el('span', 'ck', g.done ? '✔' : ''), el('span', 'tx', g.text), el('span', 'ct', g.need > 1 || g.boss ? `${Math.floor(g.val)}/${g.need}` : g.done ? 'できた' : ''))
      if (!g.done && g.need > 1) {
        const pg = el('div', 'pg')
        const fill = el('i')
        fill.style.width = `${Math.round((g.val / g.need) * 100)}%`
        pg.append(fill)
        li.append(pg)
      }
      ul.append(li)
    }
    body.append(ul)
    if (c.state === 'done') body.append(el('p', 'road-story', c.outro.join('\n')))
    body.append(el('p', 'road-reward', `ごほうび：${c.reward}`))
    box.append(sum, body)
    list.append(box)
  }
}
function closeRoad() {
  roadPanel.hidden = true
  roadBtn.setAttribute('aria-expanded', 'false')
  window.clearInterval(roadTimer)
}
roadBtn.addEventListener('click', () => {
  if (!roadPanel.hidden) return closeRoad()
  roadPanel.hidden = false
  roadBtn.setAttribute('aria-expanded', 'true')
  dressPanel.hidden = dexPanel.hidden = true
  renderRoad(true)
  roadTimer = window.setInterval(() => renderRoad(), 1000)
})
document.getElementById('road-close')!.addEventListener('click', closeRoad)
document.getElementById('road-boss-btn')!.addEventListener('click', () => {
  if (world.challengeBoss()) renderRoad(true)
})

// ---------------- ずかん ----------------
const dexBtn = document.getElementById('dex-btn') as HTMLButtonElement
const dexPanel = document.getElementById('dex-panel') as HTMLElement
/** ずかんの「ひみつ」欄：隠しの姿（ヒントが 1 行ずつ増える）とできごと。文字は textContent だけで入れる */
function renderSecrets() {
  const info = world.secretInfo()
  document.getElementById('sec-form-n')!.textContent = `${info.formsFound}/${info.forms.length}`
  document.getElementById('sec-ev-n')!.textContent = `${info.eventsFound}/${info.events.length}`
  const forms = document.getElementById('sec-forms')!
  forms.replaceChildren()
  for (const f of info.forms) {
    const row = document.createElement('div')
    row.className = 'sec-row' + (f.found ? ' found' : '')
    const cv = document.createElement('canvas')
    cv.width = 56
    cv.height = 52
    const g = cv.getContext('2d')
    if (g && f.found) {
      const pic = portraitFor(f.id as SpeciesId)
      g.imageSmoothingEnabled = false
      g.drawImage(pic, 0, 0, pic.width, pic.height, 0, 0, 56, 52)
    } else if (g) {
      g.fillStyle = 'rgba(243,234,216,.35)'
      g.font = '28px sans-serif'
      g.textAlign = 'center'
      g.fillText('?', 28, 38)
    }
    const body = document.createElement('div')
    const name = document.createElement('b')
    name.textContent = f.found ? f.name : '？？？'
    const meta = document.createElement('small')
    meta.textContent = f.found ? f.kind : `${f.known}/${f.total} ヒント`
    body.append(name, meta)
    const ul = document.createElement('ul')
    const lines = f.found && f.story ? [f.story, ...f.lines] : f.lines
    for (const l of lines.length ? lines : ['まだ なにも わからない…']) {
      const li = document.createElement('li')
      li.textContent = l
      ul.appendChild(li)
    }
    body.appendChild(ul)
    row.append(cv, body)
    forms.appendChild(row)
  }
  const evs = document.getElementById('sec-events')!
  evs.replaceChildren()
  for (const e of info.events) {
    const row = document.createElement('div')
    row.className = 'sec-ev' + (e.found ? ' found' : '')
    const name = document.createElement('b')
    name.textContent = e.found ? `★ ${e.name}` : '？？？'
    const text = document.createElement('small')
    text.textContent = e.text
    row.append(name, text)
    evs.appendChild(row)
  }
}
function renderDex() {
  const info = world.dexInfo()
  document.getElementById('dex-summary')!.textContent = `なかま ${info.owned}/${info.total}　みつけた ${info.seen}/${info.all}　★いろちがい ${info.rareOwned}/${info.rareSeen}　いまは だい${info.gen}せだい（じゅみょう ${Math.round((1 - info.life) * 100)}%）`
  const grid = document.getElementById('dex-grid')!
  grid.replaceChildren()
  let fam = ''
  for (const e of world.dexList()) {
    if (e.family !== fam) {
      fam = e.family
      const h = document.createElement('h3')
      h.className = 'dex-fam'
      h.textContent = fam
      grid.appendChild(h)
    }
    const cell = document.createElement('div')
    cell.className = 'dex-cell' + (e.state === 2 ? ' own' : e.state === 1 ? ' seen' : '')
    const cv = document.createElement('canvas')
    cv.width = 56
    cv.height = 52
    const g = cv.getContext('2d')
    if (g && e.state > 0) {
      // 1 コマ目だけ焼いた小さな絵（シート全体は作らない）
      const pic = portraitFor(e.id as SpeciesId)
      g.imageSmoothingEnabled = false
      g.drawImage(pic, 0, 0, pic.width, pic.height, 0, 0, 56, 52)
    } else if (g) {
      g.fillStyle = 'rgba(243,234,216,.35)'
      g.font = '28px sans-serif'
      g.textAlign = 'center'
      g.fillText('?', 28, 38)
    }
    const name = document.createElement('span')
    name.textContent = e.state > 0 ? e.name : '？？？'
    const sub = document.createElement('small')
    sub.textContent = e.state === 2 ? `なかま ・ ${e.tier ? 'ランク' + e.tier : ''}` : e.state === 1 ? 'みつけた' : ''
    cell.append(cv, name, sub)
    if (e.rare > 0) {
      // 色ちがいを みつけた / なかまにした：小さな絵と ★ を右上に
      const rc = document.createElement('canvas')
      rc.className = 'rare'
      rc.width = 28
      rc.height = 26
      const rg = rc.getContext('2d')
      if (rg) {
        const pic = portraitFor(e.id as SpeciesId, 8)
        rg.imageSmoothingEnabled = false
        rg.drawImage(pic, 0, 0, pic.width, pic.height, 0, 0, 28, 26)
      }
      rc.title = e.rare === 2 ? '★ いろちがい：なかまにした' : '★ いろちがい：みつけた'
      cell.classList.add(e.rare === 2 ? 'rare-own' : 'rare-seen')
      cell.appendChild(rc)
    }
    grid.appendChild(cell)
  }
  renderSecrets()
  document.getElementById('dex-lineage')!.textContent = info.lineage.length ? `${info.lineage.join(' → ')} → ${info.pet}（いま）` : `${info.pet}（はじめの だい）`
}
dexBtn.addEventListener('click', () => {
  dexPanel.hidden = !dexPanel.hidden
  dexBtn.setAttribute('aria-expanded', String(!dexPanel.hidden))
  if (!dexPanel.hidden) {
    dressPanel.hidden = true
    closeRoad()
    renderDex()
  }
})
document.getElementById('dex-close')!.addEventListener('click', () => {
  dexPanel.hidden = true
  dexBtn.setAttribute('aria-expanded', 'false')
})

// ---------------- おねがい（日替わりミッション・季節・バッジ）----------------
const missionBtn = document.getElementById('mission-btn') as HTMLButtonElement
// 「あそび ▸」：おねがい・もくひょう・うんだめし の 3 つを出す / しまう
const playBtn = document.getElementById('play-btn') as HTMLButtonElement
// 使わなくなった あそびは 画面から 外す（`EXTRAS`。うんだめしの ボタン・ずかんの ひみつ欄も）
if (!EXTRAS) {
  document.body.classList.add('no-extras')
  playBtn.hidden = roadBtn.hidden = missionBtn.hidden = true
}
playBtn.addEventListener('click', () => {
  const open = !document.body.classList.contains('play-open')
  document.body.classList.toggle('play-open', open)
  playBtn.setAttribute('aria-expanded', String(open))
  playBtn.textContent = open ? 'あそび ▾' : 'あそび ▸'
})
const missionPanel = document.getElementById('mission-panel') as HTMLElement
function el(tag: string, cls?: string, text?: string) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}
function renderMissions() {
  const m = world.missionInfo()
  const nDone = m.missions.filter((x) => x.done).length
  missionBtn.textContent = `おねがい ${nDone}/${m.missions.length}`
  missionBtn.classList.toggle('ready', nDone < m.missions.length)
  if (missionPanel.hidden) return
  document.getElementById('mission-summary')!.textContent = `${m.day}　れんぞく ${m.streak}にち　いまは ${m.seasonName}（${m.seasonEvent}）`
  document.getElementById('mission-list')!.replaceChildren(
    ...m.missions.map((x) => {
      const li = el('li', 'mission' + (x.done ? ' done' : ''))
      li.append(el('span', 'check', '✓'), el('span', 'mtext', x.text), el('span', `mtag d${x.diffIndex}`, `${x.diff} +${x.reward}`))
      const bar = el('div', 'mbar')
      const fill = el('i')
      fill.style.width = `${Math.round((x.value / x.target) * 100)}%`
      bar.append(fill)
      li.append(bar, el('span', 'mnum', x.done ? 'たっせい！' : `${Math.floor(x.value)}/${x.target}`))
      return li
    }),
  )
  document.getElementById('mission-note')!.textContent = m.allDone
    ? `ぜんぶ たっせい！ ボーナス +${m.allClearBonus} をもらったよ。あしたも あたらしい おねがいが でるよ`
    : `ぜんぶ たっせいすると ボーナス +${m.allClearBonus}。まいにち つづけると れんぞくボーナス`
  document.getElementById('season-row')!.replaceChildren(
    ...m.seasons.map((x) => {
      const c = el('span', 'chip' + (x.seen ? '' : ' unseen'), x.name)
      c.setAttribute('aria-pressed', String(x.id === m.season))
      c.append(el('small', undefined, x.event))
      return c
    }),
  )
  const got = m.badges.filter((b) => b.got).length
  document.getElementById('badge-head')!.textContent = `バッジ　${got}/${m.badges.length}`
  document.getElementById('badge-grid')!.replaceChildren(
    ...m.badges.map((b) => {
      const d = el('div', 'badge' + (b.got ? ' got' : ''))
      d.append(el('span', 'bmark', b.got ? '★' : '？'), el('span', 'bname', b.name), el('span', 'bdesc', b.got ? b.desc : `${b.desc}（+${b.coins}）`))
      return d
    }),
  )
}
function closeMissions() {
  missionPanel.hidden = true
  missionBtn.setAttribute('aria-expanded', 'false')
}
missionBtn.addEventListener('click', () => {
  missionPanel.hidden = !missionPanel.hidden
  missionBtn.setAttribute('aria-expanded', String(!missionPanel.hidden))
  if (!missionPanel.hidden) {
    dressPanel.hidden = dexPanel.hidden = true
    dressBtn.setAttribute('aria-expanded', 'false')
    dexBtn.setAttribute('aria-expanded', 'false')
  }
  renderMissions()
})
document.getElementById('mission-close')!.addEventListener('click', closeMissions)
// きせかえ・ずかんを開いたら、おねがいは閉じる
dressBtn.addEventListener('click', () => !dressPanel.hidden && closeMissions())
dexBtn.addEventListener('click', () => !dexPanel.hidden && closeMissions())
setInterval(renderMissions, 1500)

document.getElementById('dress-close')!.addEventListener('click', () => {
  dressPanel.hidden = true
  dressBtn.setAttribute('aria-expanded', 'false')
})

// ---------------- 箱庭の効果音 ----------------
const SFX: Record<Sfx, () => void> = {
  select: () => beeper.beep(2200, 0.04),
  ok: () => beeper.beep(2600, 0.05),
  cancel: () => beeper.beep(1500, 0.05),
  hit: () => beeper.beep(900, 0.04),
  crit: () => (beeper.beep(1800, 0.04), beeper.beep(700, 0.08, 0.05)),
  win: () => [1568, 1976, 2349, 3136].forEach((f, i) => beeper.beep(f, 0.08, i * 0.09)),
  lose: () => [1200, 900, 700].forEach((f, i) => beeper.beep(f, 0.12, i * 0.14)),
  eat: () => (beeper.beep(2000, 0.04), beeper.beep(2400, 0.04, 0.12)),
  warp: () => [800, 1200, 1800, 2700, 4000].forEach((f, i) => beeper.beep(f, 0.05, i * 0.06)),
  evolve: () => [1047, 1319, 1568, 2093, 2637, 3136].forEach((f, i) => beeper.beep(f, 0.09, i * 0.1)),
  train: () => beeper.beep(1700, 0.03),
  coin: () => (beeper.beep(2637, 0.03), beeper.beep(3520, 0.05, 0.04)),
  friend: () => [1319, 1568, 2093].forEach((f, i) => beeper.beep(f, 0.07, i * 0.08)),
  egg: () => [1568, 1319, 1568, 2093].forEach((f, i) => beeper.beep(f, 0.08, i * 0.1)),
  skill: () => [1200, 1800, 2400, 3200].forEach((f, i) => beeper.beep(f, 0.04, i * 0.035)),
  boom: () => (beeper.beep(400, 0.06), beeper.beep(260, 0.1, 0.05), beeper.beep(1900, 0.04, 0.1)),
  // 建築のトントン（かなづち）
  build: () => (beeper.tone(300, 0.07, 0, { type: 'triangle', slideTo: 140, vol: 0.9 }), beeper.noise(0.03, 0, 2200, 7000, 0.35)),
  // 建物の完成
  built: () => ([1047, 1319, 1568].forEach((f, i) => beeper.beep(f, 0.06, i * 0.07)), beeper.tone(2093, 0.28, 0.22), beeper.tone(1568, 0.28, 0.22, { type: 'triangle', vol: 0.5 })),
  // 卵がかえる（ひびわれ + のぼる音）
  hatch: () => (beeper.noise(0.025, 0, 1500, 6000, 0.5), beeper.noise(0.025, 0.09, 1500, 6000, 0.5), [1319, 1568, 1976, 2637].forEach((f, i) => beeper.beep(f, 0.06, 0.2 + i * 0.07))),
  // ずかん登録（ちいさな鈴）
  dex: () => [1976, 2637].forEach((f, i) => beeper.tone(f, 0.18, i * 0.1, { type: 'sine', vol: 0.7 })),
  // 役割がつく（ぽん、と判を押す）
  role: () => (beeper.tone(1568, 0.05, 0, { type: 'triangle' }), beeper.tone(1175, 0.09, 0.06, { type: 'triangle' })),
  // 世代交代（BGM が切れている時は、鈴がゆっくりのぼる。入っている時は短い曲を流す）
  generation: () => {
    if (!beeper.music?.jingle('rebirth')) [1047, 1319, 1568, 2093, 2637, 3136].forEach((f, i) => beeper.tone(f, 0.3, i * 0.16, { type: 'sine', vol: 0.6 }))
  },
  // 敵軍の予告（サイレン）
  alarm: () => ([880, 660, 880, 660].forEach((f, i) => beeper.tone(f, 0.13, i * 0.15, { vol: 0.55 })), beeper.noise(0.4, 0, 200, 1200, 0.25)),
  // ボス登場（低いうなり + 爆発）
  boss: () => (beeper.tone(140, 0.55, 0, { type: 'sawtooth', slideTo: 50, vol: 0.8 }), beeper.noise(0.35, 0, 100, 900, 0.5), SFX.boom()),
  // みはりとうの発射
  tower: () => beeper.tone(2600, 0.07, 0, { slideTo: 900, vol: 0.45 }),
  // かいたい（くずれる）
  demolish: () => (beeper.noise(0.22, 0, 150, 1800, 0.55), beeper.tone(320, 0.2, 0, { type: 'triangle', slideTo: 70, vol: 0.8 })),
  // ショップで買う
  buy: () => ([1319, 1760, 2349].forEach((f, i) => beeper.beep(f, 0.045, i * 0.05)), beeper.tone(3136, 0.12, 0.16, { type: 'sine', vol: 0.6 })),
  // 箱庭がひろがる
  expand: () => (beeper.tone(260, 0.45, 0, { type: 'triangle', slideTo: 1500, vol: 0.8 }), [1568, 2093, 2637, 3136].forEach((f, i) => beeper.beep(f, 0.05, 0.35 + i * 0.05))),
  // 敵軍をたおした（勝利のファンファーレ。BGM が切れている時は短い効果音）
  victory: () => {
    if (!beeper.music?.jingle('fanfare')) SFX.win()
  },
}
// 同じ音の最短のあき（ミリ秒）。うるさくならないようにする
const SFX_GAP: Partial<Record<Sfx, number>> = {
  hit: 55, crit: 70, train: 90, eat: 120, skill: 90, coin: 60, build: 300, built: 500, hatch: 400, dex: 700, role: 900, generation: 2000, alarm: 4000, boss: 1500,
  tower: 140, demolish: 180, buy: 150, expand: 1500, victory: 3000, win: 250, lose: 300, evolve: 300, egg: 300, friend: 200, boom: 200, warp: 300,
}
/** 大事な音（数が多くても落とさない） */
const SFX_KEEP = new Set<Sfx>(['victory', 'generation', 'alarm', 'boss', 'expand', 'hatch', 'evolve', 'built'])
const sfxLast = new Map<Sfx, number>()
const sfxRecent: number[] = []
function playSfx(k: Sfx) {
  // BGM の曲（勝利・世代交代）は、効果音が切れていても鳴らす
  if (!beeper.sfxOn && k !== 'victory' && k !== 'generation') return
  const now = performance.now()
  if (now - (sfxLast.get(k) ?? -1e9) < (SFX_GAP[k] ?? 40)) return
  // 全体でも 0.5 秒に 8 回まで
  while (sfxRecent.length && now - sfxRecent[0] > 500) sfxRecent.shift()
  if (sfxRecent.length >= 8 && !SFX_KEEP.has(k)) return
  sfxLast.set(k, now)
  sfxRecent.push(now)
  SFX[k]()
}
world.onSfx = playSfx
const luckyUI = initLuckyUI({ world, beeper, lite: () => quality === 'low' })

// ---------------- 画面に入る（全画面モード） ----------------
type Mode = 'device' | 'entering' | 'inside' | 'leaving'
let mode: Mode = 'device'
let modeT = 0
const diveScene = new THREE.Scene()
const diveCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
const diveQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: world.texture, toneMapped: false }))
diveScene.add(diveQuad)
diveScene.background = new THREE.Color('#05060f')
const pad = document.getElementById('pad')!
const enterBtn = document.getElementById('enter-btn') as HTMLButtonElement

// ---------------- 画面の まわり（ようす・できごとの ログ・こうどう） ----------------
const sideLog = document.getElementById('side-log') as HTMLOListElement
const sideStat = document.getElementById('side-stat') as HTMLDivElement
const orderQueueEl = document.getElementById('order-queue') as HTMLDivElement
let orderQueueSig = ''
function updateOrderQueue() {
  const names = world.orderNames()
  const sig = mode === 'inside' ? names.join('|') : ''
  if (sig === orderQueueSig) return
  orderQueueSig = sig
  orderQueueEl.hidden = mode !== 'inside' || names.length === 0
  if (orderQueueEl.hidden) return
  const nodes = names.map((name, idx) => {
    const wrap = document.createElement('span')
    wrap.className = 'oq-item'
    const label = document.createElement('span')
    label.textContent = `${idx + 1}.${name}`
    wrap.append(label)
    if (idx > 0) {
      const up = document.createElement('button')
      up.type = 'button'
      up.textContent = '▲'
      up.title = '先頭へ'
      up.addEventListener('click', () => {
        world.promoteOrder(idx)
        updateOrderQueue()
      })
      wrap.append(up)
    }
    const del = document.createElement('button')
    del.type = 'button'
    del.className = 'oq-del'
    del.textContent = '×'
    del.title = 'とりけし（返金）'
    del.addEventListener('click', () => {
      world.cancelOrder(idx)
      updateOrderQueue()
    })
    wrap.append(del)
    return wrap
  })
  orderQueueEl.replaceChildren(...nodes)
}
const LOG_TAG = { self: 'じぶん', friend: 'なかま', foe: 'てき', town: 'まち' } as const
world.onLog = (text, kind) => {
  const li = document.createElement('li')
  li.className = kind
  const tag = document.createElement('span')
  tag.className = 'tag'
  tag.textContent = LOG_TAG[kind]
  li.append(tag, document.createTextNode(text))
  sideLog.append(li)
  while (sideLog.children.length > 8) sideLog.firstElementChild?.remove()
  Array.from(sideLog.children).forEach((el, i, all) => el.classList.toggle('old', i < all.length - 3))
}
const WEATHER_JP = { sun: 'はれ', cloud: 'くもり', rain: 'あめ', snow: 'ゆき', ember: 'ひのこ' } as const
let sideStatText = ''
function nextGoalLine(): string {
  const light = world.lifeLine()
  if (light) return light
  const tier = world.pet.sp.tier
  const needMap: Record<number, number> = { 1: 60, 2: 180, 3: 420 }
  const need = needMap[tier]
  if (need && world.xp < need) {
    return `▶ 進化まで XP ${Math.floor(world.xp)}/${need}`
  }
  if (world.coins < 80) {
    return `▶ まちづくりまで あと ${Math.max(1, 80 - Math.floor(world.coins))} コイン`
  }
  const wl = world.warLine()
  if (wl) return `▶ ${wl.replace('きょてん ', 'きょてん制圧：')}`
  return `▶ ${world.villageName()} を大きくしよう！`
}
function updateSideStat() {
  if (mode !== 'inside') return
  const parts = [WEATHER_JP[world.weather], `コイン ${world.coins}`]
  if (world.regionName) parts.unshift(world.regionName)
  if (world.vLv > 0) parts.push(`${world.villageName()} ★${Math.floor(world.vScore)}`)
  const goal = nextGoalLine()
  const t = `${parts.join('|')}#${goal}`
  if (t === sideStatText) return
  sideStatText = t
  const nodes = parts.map((p) => Object.assign(document.createElement('span'), { textContent: p }))
  const goalEl = Object.assign(document.createElement('span'), { className: 'goal-chip', textContent: goal })
  sideStat.replaceChildren(...nodes, goalEl)
}
setInterval(() => {
  updateSideStat()
  updateOrderQueue()
}, 500)
document.getElementById('act-shop')!.addEventListener('click', () => world.run(5))
document.getElementById('act-status')!.addEventListener('click', () => world.run(3))
document.getElementById('act-call')!.addEventListener('click', () => world.run(7))

// 9 地方ファストトラベルパネル
const mapPanel = document.getElementById('map-panel') as HTMLElement
const mapGrid = document.getElementById('map-grid') as HTMLElement
const actMapBtn = document.getElementById('act-map') as HTMLButtonElement
const mapOwnerLabel = { home: 'じこく', ally: 'みかた', foe: 'てき', none: 'みかい' } as const
function renderMapPanel() {
  const cells = world.regionMap()
  mapGrid.replaceChildren(
    ...cells.map((c) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = `map-cell ${c.owner}${c.here ? ' here' : ''}`
      const name = document.createElement('b')
      name.textContent = c.name
      const tag = document.createElement('small')
      tag.textContent = `${c.here ? '● ' : ''}${mapOwnerLabel[c.owner]}${c.linked && c.owner !== 'home' ? '・道' : ''}`
      b.append(name, tag)
      b.addEventListener('click', () => {
        world.fastTravel(c.tile)
        mapPanel.hidden = true
        actMapBtn.setAttribute('aria-expanded', 'false')
        updateSideStat()
      })
      return b
    }),
  )
}
actMapBtn.addEventListener('click', () => {
  const open = mapPanel.hidden
  mapPanel.hidden = !open
  actMapBtn.setAttribute('aria-expanded', String(open))
  if (open) renderMapPanel()
})
document.getElementById('map-close')!.addEventListener('click', () => {
  mapPanel.hidden = true
  actMapBtn.setAttribute('aria-expanded', 'false')
})

// 主人公（旅人）バーチャルジョイスティック ＆「なでる / しらべる」ボタン
const heroStick = document.getElementById('hero-stick') as HTMLElement
const heroKnob = document.getElementById('hero-knob') as HTMLElement
const heroAct = document.getElementById('hero-act') as HTMLButtonElement
let stickPid: number | null = null
const updateStick = (clientX: number, clientY: number) => {
  const rect = heroStick.getBoundingClientRect()
  const cx = rect.left + rect.width / 2
  const cy = rect.top + rect.height / 2
  const maxR = rect.width * 0.36
  let dx = clientX - cx
  let dy = clientY - cy
  const dist = Math.hypot(dx, dy)
  if (dist > maxR) {
    dx = (dx / dist) * maxR
    dy = (dy / dist) * maxR
  }
  heroKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`
  world.hero.setInput(dx / maxR, -dy / maxR)
}
const resetStick = () => {
  stickPid = null
  heroKnob.style.transform = 'translate(-50%, -50%)'
  world.hero.setInput(0, 0)
}
heroStick.addEventListener('pointerdown', (e) => {
  e.stopPropagation()
  stickPid = e.pointerId
  heroStick.setPointerCapture(e.pointerId)
  updateStick(e.clientX, e.clientY)
})
heroStick.addEventListener('pointermove', (e) => {
  if (e.pointerId !== stickPid) return
  e.stopPropagation()
  updateStick(e.clientX, e.clientY)
})
heroStick.addEventListener('pointerup', (e) => {
  if (e.pointerId !== stickPid) return
  e.stopPropagation()
  resetStick()
})
heroStick.addEventListener('pointercancel', resetStick)
heroAct.addEventListener('click', (e) => {
  e.stopPropagation()
  world.hero.interact(world)
})
// ボタンの 文字：いま 押したら 何を するか
setInterval(() => {
  if (mode !== 'inside') return
  const l = world.hero.target(world).label
  if (heroAct.textContent !== l) {
    heroAct.textContent = l
    heroAct.setAttribute('aria-label', l)
  }
}, 200)
document.getElementById('cam-follow')?.addEventListener('click', () => {
  world.heroFollow = false
})
document.getElementById('cam-auto')?.addEventListener('click', () => {
  world.heroFollow = false
})

function setMode(m: Mode) {
  mode = m
  modeT = 0
  pad.hidden = m !== 'inside'
  // 画面に 入っている 間は 液晶の 中の アイコン・メッセージを 外して、まわりの 黒い 所に 出す
  world.hudLite = m === 'inside'
  world.hudNow = true
  const toolbarEl = document.getElementById('toolbar')
  if (toolbarEl) toolbarEl.hidden = m !== 'inside'
  qualityBtn.hidden = m === 'inside'
  dressBtn.hidden = m === 'inside'
  dexBtn.hidden = m === 'inside'
  luckyUI.setInside(false)
  roadBtn.hidden = missionBtn.hidden = playBtn.hidden = !EXTRAS || m === 'inside'
  syncCamBar()
  enterBtn.hidden = m !== 'device'
  if (m === 'inside') {
    dressPanel.hidden = dexPanel.hidden = missionPanel.hidden = true
    closeRoad()
    if (!world.hero.userMoved) {
      const sx = world.pet.x + 1.8
      const sz = world.pet.z + 1.8
      world.hero.placeNear(sx, sz, world.stage.heightAt(sx, sz))
    }
  }
  document.getElementById('hint')!.hidden = m === 'inside'
  // あそびかたは その 場所の 物だけ：本体の 説明は 入る 時に かたづけ、中の 操作は はじめて 入った 時に 出す
  tips.hide()
  if (m === 'inside' && !tipsSeen('inside')) tips.show('inside')
}

/** Esc：開いているパネルやヒントを閉じて、押したボタンにフォーカスを戻す */
function closePanels() {
  const returnTo = !dressPanel.hidden ? dressBtn : !dexPanel.hidden ? dexBtn : null
  if (!dressPanel.hidden || !dexPanel.hidden) {
    dressPanel.hidden = dexPanel.hidden = true
    dressBtn.setAttribute('aria-expanded', 'false')
    dexBtn.setAttribute('aria-expanded', 'false')
    returnTo?.focus()
  }
  tips.hide()
}
let lastInput = performance.now()
for (const ev of ['pointerdown', 'wheel', 'touchstart'] as const) window.addEventListener(ev, () => (lastInput = performance.now()), { passive: true })

// ---------------- ボタン ----------------
const tilt = { x: 0, y: 0, vx: 0, vy: 0 }

function press(key: 'A' | 'B' | 'C') {
  beeper.unlock()
  if (mode === 'device') {
    const b = device.buttons[key]
    b.userData.press = 1
    // 押した側にわずかに傾く
    tilt.vy += (key === 'A' ? -1 : key === 'C' ? 1 : 0) * 0.6
    tilt.vx += 0.8
  }
  // C は「もどる」専用（画面に入る・出るは、外の「画面に入る」ボタン / Enter / Esc / 「本体にもどる」）
  world.press(key)
}
document.querySelectorAll<HTMLButtonElement>('#pad [data-key]').forEach((b) =>
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault()
    press(b.dataset.key as 'A' | 'B' | 'C')
  }),
)
document.getElementById('pad-exit')!.addEventListener('click', () => mode === 'inside' && setMode('leaving'))
enterBtn.addEventListener('click', () => {
  beeper.unlock()
  beeper.beep(1200, 0.05)
  if (mode === 'device') setMode('entering')
})

window.addEventListener('keydown', (e) => {
  lastInput = performance.now()
  if (e.repeat || typing(e)) return
  const map: Record<string, 'A' | 'B' | 'C'> = { KeyA: 'A', KeyB: 'B', KeyC: 'C', KeyZ: 'A', KeyX: 'B', Digit1: 'A', Digit2: 'B', Digit3: 'C' }
  const k = map[e.code]
  if (k) press(k)
  if (e.code === 'Escape' && mode === 'inside') setMode('leaving')
  if (e.code === 'Escape' && mode === 'device') closePanels()
  if ((e.code === 'Enter' || e.code === 'NumpadEnter') && mode === 'device' && !e.repeat && !(e.target instanceof HTMLTextAreaElement) && !(e.target instanceof HTMLButtonElement)) {
    beeper.beep(1200, 0.05)
    setMode('entering')
  }
})

// クリック / タップでボタン、ドラッグで本体を傾ける
const ray = new THREE.Raycaster()
const ndc = new THREE.Vector2()
let buttonList = Object.values(device.buttons)
function hitButton(e: PointerEvent): 'A' | 'B' | 'C' | null {
  const r = canvas.getBoundingClientRect()
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
  ray.setFromCamera(ndc, camera)
  const hit = ray.intersectObjects(buttonList, true)[0]
  if (!hit) return null
  let o: THREE.Object3D | null = hit.object
  while (o && !o.userData.key) o = o.parent
  return (o?.userData.key as 'A' | 'B' | 'C') ?? null
}
let drag: { id: number; x: number; y: number } | null = null
/** 液晶（本体の画面 / 全画面）へのタップを箱庭の HUD に伝える */
function tapScreen(e: PointerEvent): boolean {
  const r = canvas.getBoundingClientRect()
  const nx = ((e.clientX - r.left) / r.width) * 2 - 1
  const ny = -((e.clientY - r.top) / r.height) * 2 + 1
  let uv: { x: number; y: number } | null = null
  if (mode === 'inside') {
    const u = (nx / diveQuad.scale.x + 1) / 2
    const v = (ny / diveQuad.scale.y + 1) / 2
    if (u >= 0 && u <= 1 && v >= 0 && v <= 1) uv = { x: u, y: v }
  } else if (mode === 'device') {
    ndc.set(nx, ny)
    ray.setFromCamera(ndc, camera)
    const hit = ray.intersectObject(device.screen)[0]
    if (hit?.uv) uv = hit.uv
  }
  if (!uv) return false
  beeper.unlock()
  return world.tap(uv.x, uv.y)
}

/** 何もない所をタップ：文字・アイコン・設定ボタンをまとめて隠す / 出す（眺めるモード） */
function toggleChrome() {
  world.cleanView = !world.cleanView
  document.body.classList.toggle('clean', world.cleanView)
  if (world.cleanView) {
    dressPanel.hidden = dexPanel.hidden = missionPanel.hidden = true
    closeRoad()
  }
}

// ---------------- カメラ（画面の中：ついていく / おまかせ / 回す） ----------------
const camFollow = document.getElementById('cam-follow') as HTMLButtonElement
const camAuto = document.getElementById('cam-auto') as HTMLButtonElement
const camWalk = document.getElementById('cam-walk') as HTMLButtonElement
camWalk.addEventListener('click', () => changeView(viewId === 'walk' ? 'top' : 'walk'))
const camReset = document.getElementById('cam-reset') as HTMLButtonElement
function syncCamBar() {
  // さんぽの 間は 主人公に ついていく だけ（ペットに ついていく・おまかせは みおろしの もの）
  const walking = world.view === 'walk'
  camWalk.setAttribute('aria-pressed', String(walking))
  camFollow.hidden = camAuto.hidden = walking
  const st = world.camState()
  camFollow.setAttribute('aria-pressed', String(st.follow))
  camAuto.setAttribute('aria-pressed', String(st.auto))
  for (const id of ['cam-left', 'cam-right']) (document.getElementById(id) as HTMLButtonElement).hidden = !st.free
  camReset.hidden = !st.moved
}
camFollow.addEventListener('click', () => {
  world.setFollow(true)
  syncCamBar()
})
camAuto.addEventListener('click', () => {
  world.setAuto(!world.auto)
  if (!world.auto) world.setFollow(true)
  syncCamBar()
})
const spin = (d: number) => {
  world.rotateView(d)
  syncCamBar()
}
document.getElementById('cam-left')!.addEventListener('click', () => spin(-1))
document.getElementById('cam-right')!.addEventListener('click', () => spin(1))
camReset.addEventListener('click', () => {
  world.resetCam()
  syncCamBar()
})
window.addEventListener('keydown', (e) => {
  if (typing(e) || e.repeat || mode !== 'inside') return
  if (e.code === 'KeyW') camWalk.click()
  if (e.code === 'KeyF' && !camFollow.hidden) camFollow.click()
  if (e.code === 'KeyO' && !camAuto.hidden) camAuto.click()
  if (e.code === 'KeyQ') spin(-1)
  if (e.code === 'KeyE') spin(1)
  if (e.code === 'KeyR') camReset.click()
})
// 画面の中で しばらく何もさわらなければ、おまかせカメラに
setInterval(() => {
  if (mode !== 'inside' || world.auto || world.view !== 'top') return
  if (performance.now() - lastInput > 45000) {
    world.setAuto(true)
    syncCamBar()
  }
}, 2000)

// ---------------- 指の操作 ----------------
// 1 本指：タップ = 液晶のアイコン / ドラッグ = 本体を傾ける（本体ビュー）
// 2 本指（画面の中）：ピンチ = 寄る・引く、ひねる・よこへ = 回す、たてへ = かたむける。本体ビューでは ドラッグ = 前後左右に動かす
const touches = new Map<number, { x: number; y: number; sx: number; sy: number; t: number; px?: number; py?: number }>()
let gesture: ReturnType<typeof pinchInfo> | null = null
/** 2 本指の 動きは、はっきり 動かした 物だけ 効かせる（つまむ だけの つもりで 回ったり かたむいたり しない） */
const intent = { zoom: 0, twist: 0, x: 0, y: 0 }
const passes = (k: keyof typeof intent, d: number, need: number) => Math.abs(intent[k]) >= need || Math.abs((intent[k] += d)) >= need
let gestured = false
const pinchInfo = () => {
  const [a, b] = [...touches.values()]
  return { dist: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, ang: Math.atan2(b.y - a.y, b.x - a.x) }
}
canvas.addEventListener('pointerdown', (e) => {
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() })
  canvas.setPointerCapture(e.pointerId)
  if (touches.size === 2) {
    // 2 本目の指：本体の傾けをやめて、カメラ操作にする
    gesture = pinchInfo()
    intent.zoom = intent.twist = intent.x = intent.y = 0
    gestured = true
    drag = null
    return
  }
  if (touches.size > 2) return
  gestured = false
  if (mode === 'device') {
    const k = hitButton(e)
    if (k) {
      press(k)
      touches.delete(e.pointerId)
      return
    }
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
  }
})
canvas.addEventListener('pointermove', (e) => {
  const tp = touches.get(e.pointerId)
  if (tp) {
    tp.x = e.clientX
    tp.y = e.clientY
  }
  if (gesture && touches.size === 2) {
    const g = pinchInfo()
    const h = window.innerHeight
    const f = g.dist > 0 && gesture.dist > 0 ? gesture.dist / g.dist : 1
    if (mode === 'inside') {
      const da = Math.atan2(Math.sin(g.ang - gesture.ang), Math.cos(g.ang - gesture.ang))
      const dx = g.mx - gesture.mx
      const dy = g.my - gesture.my
      if (passes('zoom', Math.log(f), 0.05)) world.zoomBy(f)
      const yaw = (passes('twist', da, 0.12) ? da : 0) - (passes('x', dx, 14) ? (dx / h) * 4.5 : 0)
      const tilt = passes('y', dy, 14) ? (dy / h) * 110 : 0
      if (yaw || tilt) world.orbitBy(yaw, tilt)
    } else {
      world.zoomBy(f)
      world.panBy((g.mx - gesture.mx) / h, (g.my - gesture.my) / h)
    }
    gesture = g
    syncCamBar()
    return
  }
  // 画面の中：1 本指（マウス）でドラッグ = 景色を自由に動かす
  if (mode === 'inside' && tp && touches.size === 1 && (e.pointerType !== 'mouse' || e.buttons & 1)) {
    const total = Math.hypot(tp.x - tp.sx, tp.y - tp.sy)
    if (total > 10) {
      if (!gestured) {
        gestured = true
        tp.px = tp.x - (e.movementX || 0)
        tp.py = tp.y - (e.movementY || 0)
      }
      const h = window.innerHeight
      const mx = (tp.x - (tp.px ?? tp.x)) / h
      const my = (tp.y - (tp.py ?? tp.y)) / h
      // 旅人を 歩かせながら（左手 スティック）の みおろしは、もう 1 本の 指で まわす（歩くと 見る所は 旅人に もどるので）
      if (stickPid !== null && world.view === 'top') world.orbitBy(-mx * 4.5, my * 110)
      else world.panBy(mx, my)
      tp.px = tp.x
      tp.py = tp.y
      syncCamBar()
    }
    return
  }
  if (drag && e.pointerId === drag.id) {
    tilt.vy += (e.clientX - drag.x) * 0.012
    tilt.vx += (e.clientY - drag.y) * 0.012
    drag.x = e.clientX
    drag.y = e.clientY
  } else if (e.pointerType === 'mouse' && !touches.size) canvas.classList.toggle('pointer', !!hitButton(e))
})
const endPointer = (e: PointerEvent) => {
  const tp = touches.get(e.pointerId)
  touches.delete(e.pointerId)
  if (touches.size < 2) gesture = null
  if (drag && e.pointerId === drag.id) drag = null
  // 指をほとんど動かさずに離した = タップ（ピンチの直後は無視）
  if (e.type === 'pointerup' && tp && !gestured && touches.size === 0) {
    const moved = Math.hypot(e.clientX - tp.sx, e.clientY - tp.sy)
    if (moved < 12 && performance.now() - tp.t < 500 && !tapScreen(e)) toggleChrome()
  }
  if (touches.size === 0) gestured = false
}
canvas.addEventListener('pointerup', endPointer)
canvas.addEventListener('pointercancel', endPointer)
// パソコン：ホイールで寄る・引く、矢印キーで前後左右
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    world.zoomBy(Math.exp(e.deltaY * 0.0012))
  },
  { passive: false },
)
const panKeys: Record<string, [number, number]> = { ArrowLeft: [0.04, 0], ArrowRight: [-0.04, 0], ArrowUp: [0, 0.04], ArrowDown: [0, -0.04] }
window.addEventListener('keydown', (e) => {
  if (typing(e)) return
  const k = panKeys[e.code]
  if (k) {
    e.preventDefault()
    world.panBy(k[0], k[1])
  }
  if (e.code === 'Equal' || e.code === 'NumpadAdd') world.zoomBy(0.88)
  if (e.code === 'Minus' || e.code === 'NumpadSubtract') world.zoomBy(1.14)
})

// ---------------- サイズ ----------------
const baseCam = new THREE.Vector3()
/** 本体ビューで 見ている 点（がめんの 大きさで 少し 上下する） */
const lookAt = new THREE.Vector3()
function resize() {
  const w = window.innerWidth
  const h = window.innerHeight
  renderer.setSize(w, h, false)
  composer.setSize(w, h)
  camera.aspect = w / h
  // 液晶（幅 1.48）+ ボタンが画面いっぱいに収まる距離に。本体の縁や背景ははみ出してよい
  const halfV = THREE.MathUtils.degToRad(camera.fov / 2)
  // 液晶が大きく見えるよう、本体の縁は少しはみ出してよい（液晶とボタンは入る）
  const sz = SCREEN_SIZES[screenSize]
  const needH = sz.h / 2 / Math.tan(halfV)
  const needW = sz.w / 2 / (Math.tan(halfV) * camera.aspect)
  const iosMargin = isNativeIOSApp() && camera.aspect < 0.7 ? 1.18 : 1
  const dist = Math.max(needH, needW) * iosMargin
  camera.position.set(0, LOOK.y + sz.y + 0.12 + dist * 0.03, dist + 0.5)
  lookAt.set(LOOK.x, LOOK.y + sz.y, LOOK.z)
  camera.lookAt(lookAt)
  camera.updateProjectionMatrix()
  // ピントは本体の位置に合わせる（カメラ距離 = dist + 0.5）
  if (bokeh) (bokeh.uniforms as Record<string, THREE.IUniform>).focus.value = dist + 0.5
  baseCam.copy(camera.position)
  // 全画面モード：4:3 を画面に収める（ドットは整数倍に近いサイズで）
  const a = w / h
  // 全画面：正方形を画面に収める
  diveQuad.scale.set(a > 1 ? 1 / a : 1, a > 1 ? 1 : a, 1)
}
window.addEventListener('resize', resize)
applyQuality()
// 操作ヒントは最初だけ表示
setTimeout(() => document.getElementById('hint')?.classList.add('fade'), 7000)

// ---------------- ループ ----------------
const timer = new THREE.Timer()
let elapsed = 0
let moodCheck = 0
let musicT = 1
let frames = 0
let catchUp = 0
let hiddenAt = 0
// 裏に回ったら描画もシミュレーションも止める。戻ったら、止まっていた分のうち 1 秒ぶんまでを進める
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenAt = performance.now()
    world.save()
    return
  }
  catchUp = hiddenAt ? Math.min(1, (performance.now() - hiddenAt) / 1000) : 0
  hiddenAt = 0
  fpsWatch.reset(2)
})
/** ひとつづきの世界の 見本（`?world=1`）：左上に 速さ（FPS）と 描く回数を 出す。スマホで はかるため */
const worldFps = new URLSearchParams(location.search).has('fps')
  ? (() => {
      const el = document.createElement('div')
      el.style.cssText = 'position:fixed;left:6px;top:6px;z-index:99;padding:3px 7px;border-radius:6px;background:rgba(0,0,0,.6);color:#fff;font:12px monospace;pointer-events:none'
      el.textContent = 'ONE WORLD …'
      document.body.appendChild(el)
      let acc = 0
      let n = 0
      return (raw: number) => {
        acc += raw
        n++
        if (acc < 1) return
        el.textContent = `${Math.round(n / acc)} fps  draw ${renderer.info.render.calls}  quality ${quality}`
        acc = n = 0
      }
    })()
  : null
renderer.setAnimationLoop((t) => {
  if (document.hidden) return
  // 1 秒に 描く 回数の 上限（時間で 決める：120Hz の 画面でも 60 / 30 まで）。
  // 長いあいだ 操作が 無い 時は さらに 半分（触ると すぐ もどる）。スマホが あつく ならないように
  const idle = performance.now() - lastInput > 60000
  const cap = (fpsMode === 'save' ? 30 : 60) / (idle ? 2 : 1)
  if (t - lastFrameAt < 1000 / cap - 3) return
  lastFrameAt = t
  timer.update(t)
  const rawDt = timer.getDelta()
  if (!idle) fpsWatch.tick(rawDt)
  worldFps?.(rawDt)
  // 初回フレームは時刻の差がマイナスになることがあるので 0〜1/20 秒に収める
  const dt = THREE.MathUtils.clamp(rawDt, 0, 1 / 20)
  elapsed += dt
  while (catchUp > 0.001) {
    const step = Math.min(1 / 15, catchUp)
    world.update(step)
    catchUp -= step
  }
  catchUp = 0

  // 本体のふわふわ + ばねで戻る傾き
  const k = 26
  const damp = 7
  tilt.vx += (-tilt.x * k - tilt.vx * damp) * dt
  tilt.vy += (-tilt.y * k - tilt.vy * damp) * dt
  tilt.x += tilt.vx * dt
  tilt.y += tilt.vy * dt
  tilt.x = THREE.MathUtils.clamp(tilt.x, -0.6, 0.6)
  tilt.y = THREE.MathUtils.clamp(tilt.y, -0.8, 0.8)
  // 場所ごとの揺れ（電車・歩き）+ ふわふわ
  place?.update(elapsed, dt)
  const sw0 = place ? place.sway(elapsed) : { y: 0, rx: 0, rz: 0 }
  // 「動きをへらす」では、電車や歩きの揺れ・ふわふわを弱める
  const sw = { y: sw0.y * motionK, rx: sw0.rx * motionK, rz: sw0.rz * motionK }
  // 手に持っている時は、少し手前に傾けて、手のふるえのような小さな揺れを足す
  const heldNow = !!place?.held
  device.group.position.y = Math.sin(elapsed * 1.1) * 0.05 * motionK + sw.y + (heldNow ? 0.22 + Math.sin(elapsed * 2.3) * 0.012 : 0)
  device.group.rotation.set(
    (heldNow ? -0.2 : -0.08) + tilt.x + Math.sin(elapsed * 0.7) * 0.015 * motionK + sw.rx,
    tilt.y + Math.sin(elapsed * 0.5) * 0.06,
    Math.sin(elapsed * 0.6) * 0.01 + sw.rz,
  )

  // ボタンの押し込み
  for (const b of buttonList) {
    const p = b.userData.press as number
    b.position.z = (b.userData.restZ as number) - p * 0.045
    if (b.userData.dial) b.rotation.y = -p * 0.7
    b.userData.press = Math.max(0, p - dt * 7)
  }

  // ランプの点滅（呼び出し中のイメージ）
  const lampMesh = device.group.getObjectByName('lamp') as THREE.Mesh
  ;(lampMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.2 + Math.max(0, Math.sin(elapsed * 3)) * 2

  // ゲーム本体の自動進行スピードをゆったりに（操作感・描画FPSは維持）
  const SIM_SPEED = 0.45
  if (!journalUI.busy) world.update(dt * SIM_SPEED)
  // BGM：場面を伝えて、少し先の音までスケジュールする
  musicT += dt
  if (musicT > 0.2) {
    musicT = 0
    beeper.setMusicState({ ...world.musicState(), evening: currentMood === 'evening' })
  }
  beeper.update()
  world.render(renderer)
  ;(dust.material as THREE.ShaderMaterial).uniforms.time.value = elapsed
  finish.uniforms.time.value = elapsed

  moodCheck += dt
  if (moodCheck > 30 && !moodOverride) {
    moodCheck = 0
    applyMood(moodForHour(new Date().getHours()))
  }

  // 画面に入る / 出る：カメラを液晶へ寄せてから全画面に切り替える
  modeT += dt
  const screenPos = device.screen.getWorldPosition(new THREE.Vector3())
  const near = screenPos.clone().add(new THREE.Vector3(0, 0, 1.55))
  const ease = (t: number) => t * t * (3 - 2 * t)
  if (mode === 'entering' || mode === 'leaving') {
    const k = Math.min(1, modeT / 0.9)
    const e = ease(mode === 'entering' ? k : 1 - k)
    camera.position.lerpVectors(baseCam, near, e)
    camera.lookAt(lookAt.clone().lerp(screenPos, e))
    if (bokeh) (bokeh.uniforms as Record<string, THREE.IUniform>).focus.value = camera.position.distanceTo(screenPos)
    if (k >= 1) {
      if (mode === 'entering') setMode('inside')
      else {
        setMode('device')
        resize()
      }
    }
  }
  if (mode === 'inside') renderer.render(diveScene, diveCam)
  // 低画質ではボケ/ブルームが無効になり、色調整とビネットだけ残る
  else if (coarsePointer || quality === 'low') renderer.render(scene, camera)
  else composer.render()

  // 最初の数フレームを描いたら、スプラッシュをどける。初めての人にはあそびかたを出す
  if (++frames === 3) {
    hideSplash()
    if (!tipsSeen('device')) setTimeout(() => mode === 'device' && !document.hidden && tips.show('device'), 1500)
  }
})

setupIOSBridge(world, () => journalUI.busy || document.hidden)

// テスト用
;(window as unknown as { __pulsar: object }).__pulsar = {
  press,
  /** 確認用：種族のドット絵（1 コマ目） */
  portrait: portraitFor,
  /** 確認用：全コマの ならんだ絵 */
  sheetOf: (id: SpeciesId) => sheetFor(id).texture.image as HTMLCanvasElement,
  state: () => ({ mode, quality, mood: currentMood, world: world.debug() }),
  world,
  get device() {
    return device
  },
  renderer,
  composer,
  setShape: (id: ShapeId) => ((shapeId = id), setShape(id)),
  /** テスト用：操作 3 つの 画面の 上の 場所 */
  keySpots: () =>
    buttonList.map((b) => {
      const v = b.getWorldPosition(new THREE.Vector3()).project(camera)
      return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight }
    }),
  beeper,
  musicInfo: () => beeper.music?.info() ?? null,
  describeSong,
  /** 曲を書き出して音の大きさを確かめる（確認用） */
  renderMusic: (st: Parameters<typeof describeSong>[0], seconds: number, jingle?: 'fanfare' | 'rebirth') => Music.renderOffline(st, seconds, (c) => createChain(c, 1).bgm, jingle),
  setMood: (m: keyof typeof MOODS) => applyMood(m),
  setPlace: (id: PlaceId) => ((placeId = id), rebuildPlace()),
  setSkin: (id: SkinId) => device.setSkin(id),
  setQualityPref,
  fpsWatch,
  hideTips: () => tips.hide(),
}

// ---------------- PWA ----------------
if ('serviceWorker' in navigator && !import.meta.env.VITE_NO_SW) {
  void import('virtual:pwa-register').then(({ registerSW }) => {
    const updateSW = registerSW({
      // 新しいバージョンが用意できた：押してもらってから入れ替える（あそんでいる最中に勝手に再読み込みしない）
      onNeedRefresh: () => showUpdateBar(applyUpdate),
      onOfflineReady: () => showOfflineReady(),
      // 開きっぱなしでも、30 分ごと・戻ってきた時に新しいバージョンを探す
      onRegisteredSW(_url, reg) {
        if (!reg) return
        const check = () => navigator.onLine && void reg.update().catch(() => {})
        setInterval(check, 30 * 60 * 1000)
        document.addEventListener('visibilitychange', () => !document.hidden && check())
      },
      onRegisterError() {},
    })
    function applyUpdate() {
      world.save()
      void updateSW(true)
    }
    ;(window as unknown as { __pulsar: Record<string, unknown> }).__pulsar.showUpdateBar = () => showUpdateBar(applyUpdate)
  })
}
