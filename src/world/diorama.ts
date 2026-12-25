import * as THREE from 'three'
import { SCENE, toonU } from './psx'

/**
 * 「ピクセル・ジオラマ」の見た目（計画 A）。すべての視点で使う（みおろしは平行投影の cam、うしろ・めせんは渡された遠近カメラ）。
 *
 * 描き方：
 * 1. 斜め 30°・45° の平行投影カメラで、箱庭を浮島として見る。カメラは 1 ピクセルの格子に合わせて動かす（止まった絵がちらつかない）
 * 2. 材質は psx() のトゥーン（光を 3 段に。toonU）＋ 太陽と月の影（影の型）
 * 3. 仕上げ（下の DIORAMA_POST）：奥行きの差で輪郭とふちの光 → 空のグラデーション → 遠くのかすみ →
 *    色の調整（陰は紫、光は黄色へ）→ 色数をしぼって 4×4 ディザ → HUD を重ねる
 */
const AZIMUTH = Math.PI / 4
/** 水平寄りの仰角（いつもの 角度）：建物やお城の高さ・街の奥行き・冒険感をしっかり感じる角度 */
export const ELEV_MIN = 13
/** 手前の 山や 世界の ふちで 見えない 時に、ここまで 持ち上げる */
const ELEV_MAX = 37
/** 人が 自分で かたむけられる いちばん 高い 角度（ほぼ 真上） */
export const TILT_MAX = 74
const DIST = 60
/** 太陽の高さ（低いほど影が長い） */
const SUN_ELEV = THREE.MathUtils.degToRad(58)
/** 太陽とまわりの光の強さ（いまの見た目に対する倍率） */
const SUN_GAIN = 1.9
const HEMI_GAIN = 0.85

const ZERO2 = new THREE.Vector2()
export class DioramaLook {
  /** 格子に 吸わせた カメラの ずれ（ドット 単位） */
  readonly sub = new THREE.Vector2()
  readonly cam: THREE.OrthographicCamera
  private readonly rt: THREE.WebGLRenderTarget
  readonly post: THREE.ShaderMaterial
  private readonly postScene = new THREE.Scene()
  private readonly postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private readonly dir = new THREE.Vector3()
  private readonly right = new THREE.Vector3()
  private readonly up = new THREE.Vector3()
  private readonly tmpT = new THREE.Vector3()
  private readonly tmpSunPos = new THREE.Vector3()
  private readonly tmpSunTarget = new THREE.Vector3()
  private readonly tmpFlat = new THREE.Vector3()
  private readonly tmpSd = new THREE.Vector3()
  private readonly tmpClear = new THREE.Color()
  private backdrops: THREE.Object3D[] = []
  private readonly hidden: THREE.Object3D[] = []
  private lastChildren = -1
  private shadowT = 0
  /** 画面の半分の高さ（ワールドの長さ）。ピンチの camZoom を掛ける */
  half = 8

  constructor(hudTex: THREE.Texture) {
    const h = this.half
    this.cam = new THREE.OrthographicCamera(-h, h, h, -h, 1, DIST * 2.4)
    this.rt = new THREE.WebGLRenderTarget(SCENE.w, SCENE.h, {
      magFilter: THREE.NearestFilter,
      minFilter: THREE.NearestFilter,
      type: THREE.HalfFloatType,
      depthTexture: new THREE.DepthTexture(SCENE.w, SCENE.h),
    })
    this.post = makeDioramaPost(this.rt.texture, this.rt.depthTexture!, hudTex)
    this.postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post))
    this.setYaw(0)
  }

  /** 見る向き（1 = 90°。とちゅうの 向きも とる）と、めざす 向き */
  yaw = 0
  yawTo = 0
  /** 人が えらんだ 仰角（度）。手前の 山を よける 時は ここから 持ち上げる */
  tilt = ELEV_MIN
  /** いまの 仰角（度）と、めざす 仰角 */
  elev = ELEV_MIN
  private elevTo = ELEV_MIN
  private elevT = 0
  setYaw(k: number) {
    this.yaw = this.yawTo = k
    this.elevT = 0
    this.face()
  }
  /** 回す（1 = 90°。すきな 角度で 止まる） */
  turn(d: number) {
    this.yawTo += d
  }
  /** かたむける（度） */
  setTilt(deg: number) {
    this.tilt = THREE.MathUtils.clamp(deg, ELEV_MIN, TILT_MAX)
    this.elevTo = Math.max(this.elevTo, this.tilt)
    this.elevT = 0
  }
  /** いつもの 向きと 角度へ（近い 方へ 回る） */
  home() {
    this.yawTo = Math.round(this.yawTo / 4) * 4
    this.setTilt(ELEV_MIN)
  }
  get moved() {
    return Math.abs(this.yawTo - Math.round(this.yawTo / 4) * 4) > 0.01 || this.tilt > ELEV_MIN + 0.5
  }
  /** 毎フレーム：回す 途中と かたむきを なめらかに すすめる */
  tick(dt: number) {
    const dy = this.yawTo - this.yaw
    const de = this.elevTo - this.elev
    if (!dy && !de) return
    this.yaw = Math.abs(dy) < 0.0005 ? this.yawTo : this.yaw + dy * (1 - Math.exp(-dt * 12))
    this.elev = Math.abs(de) < 0.05 ? this.elevTo : this.elev + de * (1 - Math.exp(-dt * (this.tilt > ELEV_MIN ? 9 : 2.2)))
    this.face()
  }

  private face() {
    const ELEVATION = THREE.MathUtils.degToRad(this.elev)
    const az = AZIMUTH + this.yaw * (Math.PI / 2)
    this.dir.set(Math.sin(az) * Math.cos(ELEVATION), Math.sin(ELEVATION), Math.cos(az) * Math.cos(ELEVATION))
    // カメラの向き（右・上）を先に求めておく（ピクセル合わせに使う）
    this.cam.position.copy(this.dir).multiplyScalar(DIST)
    this.cam.lookAt(0, 0, 0)
    this.cam.updateMatrixWorld()
    this.right.setFromMatrixColumn(this.cam.matrixWorld, 0)
    this.up.setFromMatrixColumn(this.cam.matrixWorld, 1)
  }

  /**
   * 手前の 山や 世界の ふちが じゃまで 見えない 時だけ、カメラを ゆっくり 持ち上げる（ふだんは ELEV_MIN）。
   * 視線を カメラの がわから たどり、「地面の 下から 世界に 入る」か「見る所の 手前で 山に 当たる」点が
   * いちばん 少ない 低い 角度を えらぶ。0.3 秒ごと。height は 世界の 外なら null
   */
  lift(target: THREE.Vector3, zoom: number, dt: number, height: (x: number, z: number) => number | null) {
    if ((this.elevT -= dt) <= 0) {
      this.elevT = 0.3
      const bad = (e: number) => this.blocked(target, zoom, e, height)
      let best = this.tilt
      let low = bad(best)
      for (let e = this.tilt + 3; e <= ELEV_MAX && low > 0; e += 3) {
        const n = bad(e)
        if (n < low) {
          low = n
          best = e
        }
      }
      // 下げる 時は、いまの 角度でも よく 見えて いるなら 1 だん（3°）の ちがいでは うごかさない（行ったり 来たりしない）
      if (best > this.elevTo || this.elevTo - best > 3 || best === this.tilt) this.elevTo = best
    }
  }

  private blocked(t: THREE.Vector3, zoom: number, deg: number, height: (x: number, z: number) => number | null) {
    const e = THREE.MathUtils.degToRad(deg)
    const az = AZIMUTH + this.yaw * (Math.PI / 2)
    const dx = Math.sin(az)
    const dz = Math.cos(az)
    const tan = Math.tan(e)
    const h = this.half * zoom
    let n = 0
    for (const ny of [0, -0.3, -0.6])
      for (const nx of [-0.7, 0, 0.7]) {
        // 画面の その 点が うつす 地面（見る所と 同じ 高さの 平らな 地面と 考える）
        const near = (-ny * h) / Math.sin(e)
        const px = t.x + dz * nx * h + dx * near
        const pz = t.z - dx * nx * h + dz * near
        const g = height(px, pz)
        // 世界の 外を うつす 点：近くで 見て いる 時だけ 数える（引くと どの 角度でも ふちが 入る。持ち上げすぎない）
        if (g === null) {
          if (zoom < 1.5) n += 1
          continue
        }
        const y0 = Math.max(g, t.y - 0.4) + 0.5
        for (let d = 1; d < 70; d += 1) {
          const q = height(px + dx * d, pz + dz * d)
          if (q === null) break
          if (q > y0 + d * tan) {
            n += nx === 0 && ny === 0 ? 6 : 2
            break
          }
        }
      }
    return n
  }

  /** 画面の右・奥（地面の上の向き）。指でずらす時に使う */
  screenAxes() {
    const r = new THREE.Vector3(this.right.x, 0, this.right.z).normalize()
    const f = new THREE.Vector3(-this.dir.x, 0, -this.dir.z).normalize()
    return { r, f }
  }

  /** 見る所（ペットのまわり）へカメラを置く。1 ピクセルの格子に吸わせる */
  aim(target: THREE.Vector3, zoom: number) {
    const h = this.half * zoom
    if (this.cam.top !== h) {
      this.cam.left = -h
      this.cam.right = h
      this.cam.top = h
      this.cam.bottom = -h
      this.cam.updateProjectionMatrix()
    }
    const px = (2 * h) / SCENE.h
    const tr = target.dot(this.right) / px
    const tu = target.dot(this.up) / px
    const r = Math.round(tr) * px
    const u = Math.round(tu) * px
    // 格子に 吸わせた 分の ずれ（ドット 1 つ 未満）。仕上げで 絵を その 分 ずらして、ゆっくり 動く 時も なめらかに 見せる
    this.sub.set(tr - Math.round(tr), tu - Math.round(tu))
    const f = target.dot(this.dir)
    const t = this.tmpT.set(0, 0, 0).addScaledVector(this.right, r).addScaledVector(this.up, u).addScaledVector(this.dir, f)
    this.cam.position.copy(t).addScaledVector(this.dir, DIST)
    this.cam.lookAt(t)
  }

  /**
   * 1 フレーム描く。影・霧・背景（空のドーム・デジタル空間）は、ここでだけ切りかえて元に戻す
   * （いまの PS1 風の描き方には何も残さない）。
   */
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, sun: THREE.DirectionalLight, hemi: THREE.HemisphereLight, opt: DioramaFrame, out: THREE.WebGLRenderTarget, camera?: THREE.PerspectiveCamera) {
    const cam: THREE.Camera = camera ?? this.cam
    // シーン直下の数が変わった時（または 3 秒おき）だけ backdrop と影設定を更新（毎 0.5 秒の走査スパイクを排除）
    if ((this.shadowT -= opt.dt) <= 0 || scene.children.length !== this.lastChildren) {
      this.shadowT = 3.0
      this.lastChildren = scene.children.length
      this.backdrops.length = 0
      scene.traverse((o) => {
        if (o.userData.backdrop) this.backdrops.push(o)
        const m = o as THREE.Mesh
        if (!m.isMesh) return
        if (!opt.shadows) {
          m.castShadow = false
          m.receiveShadow = false
          return
        }
        const mat = m.material as THREE.Material
        const solid = !Array.isArray(mat) && !mat.transparent && !(mat as THREE.MeshBasicMaterial).isMeshBasicMaterial
        m.castShadow = solid && !m.userData.noShadow
        m.receiveShadow = solid || Array.isArray(mat)
      })
    }
    const hidden = this.hidden
    hidden.length = 0
    for (let i = 0; i < this.backdrops.length; i++) {
      const o = this.backdrops[i]
      if (o.visible) {
        o.visible = false
        hidden.push(o)
      }
    }
    const fog = scene.fog
    scene.fog = null
    this.tmpSunPos.copy(sun.position)
    this.tmpSunTarget.copy(sun.target.position)
    const cast = sun.castShadow
    // 太陽は画面の左上・少し奥から：影が長く、画面の右下（手前）へ落ちる（物のうしろに隠れない）
    const flat = this.tmpFlat.set(this.dir.x, 0, this.dir.z).normalize()
    const sd = this.tmpSd.copy(this.right).multiplyScalar(-1).addScaledVector(flat, -0.35).setY(0)
    sd.normalize().multiplyScalar(Math.cos(SUN_ELEV)).setY(Math.sin(SUN_ELEV))
    sun.target.position.copy(opt.focus)
    sun.position.copy(opt.focus).addScaledVector(sd, 40)
    sun.target.updateMatrixWorld()
    sun.castShadow = opt.shadows
    const s = sun.shadow
    const span = opt.span
    s.camera.left = -span
    s.camera.right = span
    s.camera.top = span
    s.camera.bottom = -span
    s.camera.near = 1
    s.camera.far = 90
    s.camera.updateProjectionMatrix()
    s.bias = -0.0008
    s.normalBias = 0.03
    if (s.mapSize.x !== opt.shadowRes) {
      s.mapSize.set(opt.shadowRes, opt.shadowRes)
      s.map?.dispose()
      s.map = null
    }
    // 影がはっきり見えるよう、まわりの明るさ（空の光）をおさえて 太陽を強く
    const sunI = sun.intensity
    const hemiI = hemi.intensity
    sun.intensity = sunI * SUN_GAIN
    hemi.intensity = hemiI * HEMI_GAIN
    toonU.uToon.value = 1
    // 2026-11-17：絵の 質感を 平らな 塗りに（細かい つぶは 出さない）。画質「低」では細密パターンも省いて軽量化
    toonU.uGrain.value = 0
    toonU.uPat.value = opt.lowQuality ? 0 : 1
    toonU.uSunLum.value = Math.max(0.05, sun.intensity * (sun.color.r * 0.3 + sun.color.g * 0.59 + sun.color.b * 0.11))

    const prev = renderer.getRenderTarget()
    const clear = renderer.getClearColor(this.tmpClear)
    const alpha = renderer.getClearAlpha()
    renderer.setClearColor('#000000', 1)
    renderer.setRenderTarget(this.rt)
    renderer.clear()
    renderer.render(scene, cam)

    const u = this.post.uniforms
    u.skyTop.value.set(opt.sky[0])
    u.skyBot.value.set(opt.sky[1])
    u.night.value = opt.night
    u.haze.value.set(opt.haze)
    u.flash.value = opt.flash
    u.time.value = opt.time
    u.lowQ.value = opt.lowQuality ? 1 : 0
    // 遠近のカメラ（うしろ・めせん）：深度を距離に直して使う
    u.persp.value = camera ? 1 : 0
    u.sub.value.copy(camera ? ZERO2 : this.sub)
    if (camera) {
      u.near.value = camera.near
      u.far.value = camera.far
      u.reach.value = opt.reach
    }
    renderer.setRenderTarget(out)
    renderer.render(this.postScene, this.postCam)
    renderer.setRenderTarget(prev)
    renderer.setClearColor(clear, alpha)

    toonU.uToon.value = 0
    toonU.uGrain.value = 0
    toonU.uPat.value = 0
    sun.intensity = sunI
    hemi.intensity = hemiI
    sun.position.copy(this.tmpSunPos)
    sun.target.position.copy(this.tmpSunTarget)
    sun.target.updateMatrixWorld()
    sun.castShadow = cast
    scene.fog = fog
    for (let i = 0; i < hidden.length; i++) hidden[i].visible = true
  }

  dispose() {
    this.rt.dispose()
    this.post.dispose()
  }
}

export interface DioramaFrame {
  dt: number
  time: number
  /** 影を落とす中心と広さ */
  focus: THREE.Vector3
  span: number
  shadows: boolean
  shadowRes: number
  /** 空の上と下の色 / 夜の度合い / かすみの色 */
  sky: [string, string]
  night: number
  haze: string
  /** 遠近の カメラで いちばん 遠いと みなす 距離（引いた 時は のばす = 見ている 所を かすませない） */
  reach: number
  flash: number
  lowQuality?: boolean
}

/** 仕上げのシェーダー。いまの PS1 風（psx.ts の makePostMaterial）と同じく、HUD はぼかさず最後に重ねる */
function makeDioramaPost(scene: THREE.Texture, depth: THREE.DepthTexture, hud: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: scene }, tDepth: { value: depth }, tHud: { value: hud },
      res: { value: new THREE.Vector2(SCENE.w, SCENE.h) },
      skyTop: { value: new THREE.Color() }, skyBot: { value: new THREE.Color() }, haze: { value: new THREE.Color() },
      night: { value: 0 }, flash: { value: 0 }, time: { value: 0 }, glitch: { value: 0 }, heat: { value: 0 },
      persp: { value: 0 }, near: { value: 0.1 }, far: { value: 160 }, reach: { value: 40 }, sub: { value: new THREE.Vector2() }, lowQ: { value: 0 },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tScene; uniform sampler2D tDepth; uniform sampler2D tHud;
      uniform vec2 res; uniform vec2 sub; uniform vec3 skyTop; uniform vec3 skyBot; uniform vec3 haze;
      uniform float night; uniform float flash; uniform float time; uniform float glitch; uniform float heat;
      uniform float persp; uniform float near; uniform float far; uniform float reach; uniform float lowQ;
      varying vec2 vUv;
      float bayer4(vec2 p) {
        int x = int(mod(p.x, 4.0)); int y = int(mod(p.y, 4.0));
        float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
        return m[x + y * 4] / 16.0;
      }
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec3 toSRGB(vec3 c) { return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
      vec3 toLin(vec3 c) { return pow(max(c, 0.0), vec3(2.2)); }
      vec2 uv;
      // 深度を 0〜1 の距離に（平行投影はそのまま、遠近は 1/z を直す。遠近は reach マス先を 1 に）
      float lin(float z) {
        if (persp < 0.5) return z;
        if (z >= 0.9999) return 1.0;
        float vz = near * far / (far - z * (far - near));
        return clamp(vz / reach, 0.0, 0.9998);
      }
      float D(vec2 o) { return lin(texture2D(tDepth, uv + o / res).x); }
      void main() {
        uv = vUv + sub / res;
        float tq = floor(time * 24.0);
        // ワープのグリッチ（行ごとに横ずれ）
        if (glitch > 0.0) {
          float row = floor(uv.y * res.y / 3.0);
          float gn = hash(vec2(row, tq));
          uv.x += (gn - 0.5) * 0.3 * glitch * step(1.0 - glitch * 0.8, gn);
        }
        // ひのこ：熱でゆらぐ空気（2px の行ごと・下ほど強い）
        if (heat > 0.0) {
          float row = floor(vUv.y * res.y * 0.5);
          float wob = sin(row * 0.9 + time * 3.1) * 0.6 + sin(row * 0.37 - time * 1.9) * 0.4;
          uv.x += wob * 0.0042 * heat * mix(0.35, 1.0, 1.0 - vUv.y);
        }
        vec2 px = floor(vUv * res + sub);
        float d = D(vec2(0.0));
        vec3 c;
        if (d >= 0.9999) {
          // 空：上から下へのグラデーション + 夜は暗く・星
          vec3 top = mix(skyTop, vec3(0.05, 0.06, 0.16), night * 0.85);
          vec3 bot = mix(skyBot, vec3(0.16, 0.12, 0.28), night * 0.8);
          c = mix(bot, top, smoothstep(0.0, 1.0, vUv.y));
          float st = step(0.996, hash(px)) * night * (0.6 + 0.4 * sin(time * 2.0 + hash(px * 1.7) * 30.0));
          c += vec3(st);
        } else {
          c = toSRGB(texture2D(tScene, uv).rgb);
          // HD-2D チルトシフト被写界深度（手前と奥を軽くぼかし、中央の箱庭をくっきり際立たせる）
          if (lowQ < 0.5) {
            float dofBand = smoothstep(0.18, 0.48, abs(vUv.y - 0.5));
            if (dofBand > 0.01) {
              vec2 bo = (1.15 * dofBand) / res;
              vec3 blur = (
                toSRGB(texture2D(tScene, uv + vec2(bo.x, 0.0)).rgb) +
                toSRGB(texture2D(tScene, uv - vec2(bo.x, 0.0)).rgb) +
                toSRGB(texture2D(tScene, uv + vec2(0.0, bo.y)).rgb) +
                toSRGB(texture2D(tScene, uv - vec2(0.0, bo.y)).rgb)
              ) * 0.25;
              c = mix(c, blur, dofBand * 0.58);
            }
          }
          // 輪郭：まわりにずっと手前の物があれば（＝自分は奥側のふち）暗く
          float e = persp > 0.5 ? 0.012 + d * 0.06 : 0.0035;
          float n = min(min(D(vec2(1.0, 0.0)), D(vec2(-1.0, 0.0))), min(D(vec2(0.0, 1.0)), D(vec2(0.0, -1.0))));
          // 2026-11-17：手で 描いた ような こげ茶の 線（物の まわり）と、面の 折れ目の うすい 線（屋根の 棟・かべと 屋根の さかい）
          float crease = persp > 0.5 ? 1.0 : abs(D(vec2(1.0, 0.0)) + D(vec2(-1.0, 0.0)) - 2.0 * d) + abs(D(vec2(0.0, 1.0)) + D(vec2(0.0, -1.0)) - 2.0 * d);
          if (n < d - e) c = mix(c * 0.35, vec3(0.17, 0.11, 0.08), 0.55);
          else if (persp < 0.5 && crease > e * 0.22) c = mix(c, c * vec3(0.55, 0.47, 0.42), 0.75);
          // ふちの光：左上の隣が ずっと奥なら（＝自分は手前の物の左上のふち）、暖かく明るく
          else if (D(vec2(-1.0, 1.0)) > d + e) c = c * 1.1 + vec3(0.04, 0.03, 0.01);
          // 遠くは空の色へ少しかすむ（空気遠近の薄いもや）
          float fz = persp > 0.5 ? smoothstep(0.32, 0.88, d) : smoothstep(0.46, 0.68, d);
          c = mix(c, mix(haze, skyBot, 0.45), fz * 0.38);
          // 夜の光だまり＋微弱ブルーム（窓・街灯・たき火・ランタンの暖色光をにじませる）
          if (lowQ < 0.5) {
            vec2 go = 2.0 / res;
            vec3 g1 = toSRGB(texture2D(tScene, uv + vec2(go.x, go.y)).rgb);
            vec3 g2 = toSRGB(texture2D(tScene, uv + vec2(-go.x, go.y)).rgb);
            vec3 g3 = toSRGB(texture2D(tScene, uv + vec2(go.x, -go.y)).rgb);
            vec3 g4 = toSRGB(texture2D(tScene, uv + vec2(-go.x, -go.y)).rgb);
            vec3 gAvg = (g1 + g2 + g3 + g4) * 0.25;
            float gLum = dot(gAvg, vec3(0.299, 0.587, 0.114));
            float warmMask = smoothstep(0.64, 0.96, gLum) * smoothstep(-0.05, 0.18, gAvg.r - gAvg.b);
            c += gAvg * warmMask * mix(0.16, 0.55, night);
          }
        }
        // HD-2D 暖色ハイライト ＆ 寒色シャドウのカラーグレーディング（彩度と深みを両立）
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(vec3(l), c, 0.86);
        // 緑は自然な深みのあるオリーブ寄りへ
        float gr = clamp((c.g - max(c.r, c.b)) * 3.0, 0.0, 1.0);
        c = mix(c, c * vec3(1.06, 0.94, 0.80), gr * 0.42);
        // 陰にほのかな寒色（紫紺）、光にあたたかい黄金色
        c = mix(c, c * vec3(0.86, 0.87, 1.03) + vec3(0.01, 0.01, 0.02), smoothstep(0.40, 0.06, l) * 0.55);
        c = mix(c, c * vec3(1.08, 1.02, 0.90), smoothstep(0.55, 0.95, l) * 0.65);
        // コントラストを整えつつ白飛び・黒潰れを防ぐ
        c = mix(vec3(0.24, 0.23, 0.22), c, 0.92);
        // 夜は全体を深い青へ（光だまりの暖色が映える）
        c = mix(c, c * vec3(0.52, 0.60, 0.96), night * 0.52);
        // 柔らかい周辺減光（中央の箱庭へ視線を集中）
        float vig = smoothstep(0.38, 0.92, length(vUv - 0.5) * 1.414);
        c *= 1.0 - vig * 0.16;
        // 色数をしぼる（1 チャンネル 20 段でドット絵のまとまりと階調を両立）
        float L = 20.0;
        c *= 1.04;
        c = floor(clamp(c, 0.0, 1.0) * L + 0.5 + 0.0 * bayer4(px)) / L;
        if (glitch > 0.0) c = mix(c, vec3(0.05, 0.1, 0.2), smoothstep(0.85, 1.0, glitch));
        c = mix(c, vec3(1.0), flash);
        vec4 h = texture2D(tHud, vUv);
        c = mix(c, h.rgb, h.a);
        gl_FragColor = vec4(toLin(c), 1.0);
      }`,
  })
}
