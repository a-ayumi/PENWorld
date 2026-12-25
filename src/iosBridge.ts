/**
 * iOS アプリ（WKWebView）との つなぎ目：ボタンの 触覚フィードバック・せかいパック（買った 着せかえ）・コインで ふやした ウィジェットの たねと すみか・ウィジェットで 育った 子の ひっこし。
 * ウィジェットの ペットは 箱庭とは べつに 育つ（ios/Packages/PENWorldCore の VPet）。やりとりは ひっこしの 時だけ。
 *
 * ひっこしの やりとり（とちゅうで アプリが おちても 子が 消えず・2 匹に ならない）：
 * 1. ページが 読めたら、セーブに **すでに 入っている** 番号を アプリへ 知らせる（`ready`）→ アプリは その 記録を けす
 * 2. アプリは のこりを `__pulsarMoves()` で わたす → 箱庭が むかえて すぐ セーブ
 * いま むかえた ぶんは この場では 知らせず、つぎに 読んだ 時の 1. で たしかめてから けす
 */
import { parseMovers, type Mover } from './world/movers'
import type { World } from './world/World'

interface NativeWindow extends Window {
  webkit?: { messageHandlers?: { pulsarNative?: { postMessage: (message: unknown) => void } } }
  __pulsarMoves?: (raw: unknown) => void
  __pulsarPacks?: (raw: unknown) => void
  __pulsarGoods?: (raw: unknown) => void
}

const win = window as unknown as NativeWindow
const handler = () => win.webkit?.messageHandlers?.pulsarNative ?? null

export const isNativeIOSApp = (): boolean => handler() !== null

export function setupIOSBridge(world: World, busy: () => boolean) {
  if (!isNativeIOSApp()) return
  window.addEventListener(
    'pointerdown',
    (e) => {
      if ((e.target as HTMLElement | null)?.closest('button')) handler()?.postMessage({ type: 'haptic', style: 'light' })
    },
    { passive: true },
  )

  let waiting: Mover[] = []
  let told = false
  win.__pulsarMoves = (raw) => {
    waiting = parseMovers(raw)
  }
  setInterval(() => {
    if (!waiting.length || busy()) return
    const m = waiting[0]
    if (world.welcomeMover(m) === 'full') {
      if (!told) world.say('ウィジェットの こが まっている… まちに あきが できたら ひっこしてくる')
      told = true
      return
    }
    waiting.shift()
    told = false
  }, 1500)
  // せかいパック：もって いる 番号（StoreKit で たしかめた 物）・お店が あるか・いま 着せかえるか・ためすか
  win.__pulsarPacks = (raw) => {
    const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
    world.setPacks(r.own)
    world.onShop = r.shop === true ? () => handler()?.postMessage({ type: 'shop' }) : null
    if (r.wear) world.wearPack(r.wear)
    if (r.try) world.tryPack(r.try)
  }
  // コインで ふやした ウィジェットの 品：箱庭と アプリで たがいに 足しあわせる（アプリが 返事を する 版だけ 店に ならぶ）
  win.__pulsarGoods = (raw) => world.openGoods(raw)
  world.onGoods = () => handler()?.postMessage({ type: 'goods', goods: world.goods })
  handler()?.postMessage({ type: 'ready', arrived: world.moverIds, goods: world.goods })
}
