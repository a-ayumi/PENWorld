/**
 * iOS の ウィジェットで 育った 子の ひっこし。
 * 絵は ウィジェットと 同じ 2 コマ（public/pets/）、つよさ・技・系統は にた 種族（`base`）の ものを つかう。
 * 絵が 読めるまでは `base` の 絵で くらす
 */
import { SPECIES, type Species, type SpeciesId } from './monsters'

export const MOVER_LOOKS = ['championPower', 'championGuard', 'cyberWolf', 'mechaKnight', 'pixelDragon', 'phantomGhost'] as const
export type MoverLook = (typeof MOVER_LOOKS)[number]
interface MoverSpec { name: string; base: SpeciesId; art: string; float: boolean; bias: 'power' | 'guard' | 'spirit' }

const SPEC: Record<MoverLook, MoverSpec> = {
  championPower: { name: 'メカティラノ', base: 'tankuru' as SpeciesId, art: 'power', float: false, bias: 'power' },
  championGuard: { name: 'サイバートリケラ', base: 'mamoru' as SpeciesId, art: 'guard', float: false, bias: 'guard' },
  cyberWolf: { name: 'サイバーウルフ', base: 'garufu' as SpeciesId, art: 'wolf', float: false, bias: 'spirit' },
  mechaKnight: { name: 'メカナイト', base: 'metarion' as SpeciesId, art: 'knight', float: false, bias: 'guard' },
  pixelDragon: { name: 'ピクセルドラゴン', base: 'tenryuu' as SpeciesId, art: 'dragon', float: false, bias: 'power' },
  phantomGhost: { name: 'ファントムゴースト', base: 'nekomata' as SpeciesId, art: 'ghost', float: true, bias: 'spirit' },
}

/** ウィジェットから とどく 1 匹ぶん（アプリから 来る 値なので、かならず `parseMovers()` を 通す） */
export interface Mover { id: string; look: MoverLook }

export const isMoverLook = (v: unknown): v is MoverLook => typeof v === 'string' && (MOVER_LOOKS as readonly string[]).includes(v)
export const isMoverId = (v: unknown): v is string => typeof v === 'string' && /^[0-9A-Fa-f-]{8,40}$/.test(v)

export function parseMovers(raw: unknown): Mover[] {
  if (!Array.isArray(raw)) return []
  return raw.slice(0, 20).flatMap((m) => {
    if (!m || typeof m !== 'object' || !isMoverId(m.id) || !isMoverLook(m.stage)) return []
    return [{ id: m.id, look: m.stage }]
  })
}

export const moverBase = (look: MoverLook) => SPEC[look].base
export const moverBias = (look: MoverLook) => SPEC[look].bias
/** `base` の つよさの まま、名前と うかびかただけ かえた 種族 */
export const moverSpecies = (look: MoverLook): Species => ({ ...SPECIES[SPEC[look].base], name: SPEC[look].name, kind: 'ウィジェットそだち', float: SPEC[look].float })

const art = new Map<MoverLook, [HTMLImageElement, HTMLImageElement]>()
const loading = new Map<MoverLook, Promise<boolean>>()
export const moverArt = (look: MoverLook) => art.get(look)

/** 絵を 読む。読めたら true（1 回だけ 読む・読めなければ つぎの 時に もういちど） */
export function loadMoverArt(look: MoverLook): Promise<boolean> {
  let p = loading.get(look)
  if (!p) {
    const one = async (kind: string) => {
      const im = new Image()
      im.src = `${import.meta.env.BASE_URL}pets/${SPEC[look].art}_${kind}.png`
      await im.decode()
      return im
    }
    p = Promise.all([one('idle'), one('walk')]).then(
      (pair) => (art.set(look, pair), true),
      () => (loading.delete(look), false),
    )
    loading.set(look, p)
  }
  return p
}
