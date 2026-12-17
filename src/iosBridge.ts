import type * as THREE from 'three'
import { sheetFor } from './world/monsters'
import type { World } from './world/World'

interface NativeMessageHandler {
  postMessage: (message: unknown) => void
}

interface WebKitWindow extends Window {
  webkit?: {
    messageHandlers?: {
      pulsarNative?: NativeMessageHandler
    }
  }
  __pulsarRequestSnapshot?: () => boolean
  __pulsarApplyWidgetCare?: (actions: string[]) => number
}

function getHandler(): NativeMessageHandler | null {
  const w = window as unknown as WebKitWindow
  return w.webkit?.messageHandlers?.pulsarNative ?? null
}

export function isNativeIOSApp(): boolean {
  return getHandler() !== null
}

export interface IOSBridge {
  pushSnapshot: (reason: string) => boolean
}

export function setupIOSBridge(world: World, renderer: THREE.WebGLRenderer): IOSBridge {
  const pushSnapshot = (reason: string): boolean => {
    const handler = getHandler()
    if (!handler) return false
    try {
      const base = world.widgetData(renderer)
      // ペットの歩行 2 コマ目スプライトをアトラスから切り出して追加
      const petEntry = base.who.find((c) => c.team === 'pet')
      if (petEntry) {
        const sh = sheetFor(world.pet.sp.id, world.variant(world.pet))
        const atlas = sh.texture.image as HTMLCanvasElement | undefined
        if (atlas && sh.cols >= 2) {
          const walkCanvas = document.createElement('canvas')
          walkCanvas.width = sh.cellW
          walkCanvas.height = sh.cellH
          const ctx = walkCanvas.getContext('2d')
          if (ctx) {
            ctx.drawImage(atlas, sh.cellW, 0, sh.cellW, sh.cellH, 0, 0, sh.cellW, sh.cellH)
            base.sprites[`${petEntry.sprite}:walk`] = walkCanvas.toDataURL('image/png')
          }
        }
      }
      const payload = {
        ...base,
        coins: Math.max(0, Math.round(world.coins)),
        petState: String(world.pet.state ?? 'idle'),
        petSpecies: String(world.pet.sp.name ?? ''),
        petHp: Math.max(0, Math.round(world.pet.hp)),
      }
      handler.postMessage({
        type: 'widgetSnapshot',
        reason,
        payload,
      })
      return true
    } catch {
      return false
    }
  }

  const w = window as unknown as WebKitWindow
  w.__pulsarRequestSnapshot = () => pushSnapshot('nativeRequest')
  w.__pulsarApplyWidgetCare = (actions: string[]) => {
    if (!Array.isArray(actions) || actions.length === 0) return 0
    let applied = 0
    for (const kind of actions) {
      if (kind === 'feed') {
        world.addCare(world.pet, 'guard', 3)
        world.gainXp(world.pet, 12)
        world.pet.hunger = Math.min(100, world.pet.hunger + 25)
        world.coins += 10
        applied += 1
      } else if (kind === 'trainJackpot') {
        world.addCare(world.pet, 'power', 8)
        world.gainXp(world.pet, 32)
        world.pet.atk += 2
        world.coins += 30
        applied += 1
      } else if (kind === 'train') {
        world.addCare(world.pet, 'power', 4)
        world.gainXp(world.pet, 16)
        world.pet.atk += 1
        world.coins += 12
        applied += 1
      } else if (kind === 'clean') {
        world.addCare(world.pet, 'spirit', 3)
        world.gainXp(world.pet, 14)
        world.stats.mood = Math.min(100, world.stats.mood + 20)
        world.coins += 10
        applied += 1
      }
    }
    if (applied > 0) {
      world.coinPop = { t: 1.6, n: applied * 12 }
      world.onSfx?.('coin')
      world.save()
      window.setTimeout(() => pushSnapshot('careSynced'), 600)
    }
    return applied
  }

  if (isNativeIOSApp()) {
    // 初回起動直後のシーン描画が落ち着いたら自動同期
    window.setTimeout(() => pushSnapshot('initial'), 2500)
    // プレイ中も定期的に最新状態を同期
    window.setInterval(() => {
      if (!document.hidden) pushSnapshot('periodic')
    }, 45_000)
    // ホーム画面に戻る直前（バックグラウンド移行時）に必ず同期
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pushSnapshot('background')
    })
    window.addEventListener('pagehide', () => {
      pushSnapshot('pagehide')
    })
    // ボタンタップ時に iOS ネイティブの触覚フィードバック（Haptics）を鳴らす
    window.addEventListener(
      'pointerdown',
      (e) => {
        const target = e.target as HTMLElement | null
        if (target?.closest('button')) {
          getHandler()?.postMessage({ type: 'haptic', style: 'light' })
        }
      },
      { passive: true },
    )
  }

  return { pushSnapshot }
}
