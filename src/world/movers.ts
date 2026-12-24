/**
 * iOS の ウィジェットで 育った 子の ひっこし。
 * ウィジェットの すがた（ios の `VPetForm`）は 箱庭の 種族と 同じ 番号なので、同じ 子として むかえる
 */
import { FAMILY_OF } from './families'
import { SPECIES, type SpeciesId } from './monsters'

/** ウィジェットから とどく 1 匹ぶん（アプリから 来る 値なので、かならず `parseMovers()` を 通す） */
export interface Mover { id: string; form: SpeciesId }

/** ひっこせるのは おとな（3 だんめ）と 主（4 だんめ）だけ。敵や ひみつの すがたは 受けとらない */
export const isMoverForm = (v: unknown): v is SpeciesId =>
  typeof v === 'string' && Object.hasOwn(FAMILY_OF, v) && FAMILY_OF[v] !== 'plain' && Object.hasOwn(SPECIES, v) && SPECIES[v as SpeciesId].tier >= 3
export const isMoverId = (v: unknown): v is string => typeof v === 'string' && /^[0-9A-Fa-f-]{8,40}$/.test(v)

export function parseMovers(raw: unknown): Mover[] {
  if (!Array.isArray(raw)) return []
  return raw.slice(0, 20).flatMap((m) => (m && typeof m === 'object' && isMoverId(m.id) && isMoverForm(m.form) ? [{ id: m.id, form: m.form }] : []))
}
