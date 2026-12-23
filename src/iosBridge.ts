/**
 * iOS アプリ（WKWebView）との つなぎ目。いまは ボタンの 触覚フィードバックだけ。
 * ホーム画面の ウィジェットの ペットは アプリの 箱庭とは べつに 育つ（ios/Packages/PENWorldCore の VPet）ので、
 * 箱庭の 絵や お世話の やりとりは しない
 */
interface WebKitWindow extends Window {
  webkit?: { messageHandlers?: { pulsarNative?: { postMessage: (message: unknown) => void } } }
}

const handler = () => (window as unknown as WebKitWindow).webkit?.messageHandlers?.pulsarNative ?? null

export const isNativeIOSApp = (): boolean => handler() !== null

export function setupIOSBridge() {
  if (!isNativeIOSApp()) return
  window.addEventListener(
    'pointerdown',
    (e) => {
      if ((e.target as HTMLElement | null)?.closest('button')) handler()?.postMessage({ type: 'haptic', style: 'light' })
    },
    { passive: true },
  )
}
