/**
 * iOS の ウィジェットで 育った 子の ひっこし。
 * 絵は ウィジェットと 同じ 16 コマ（public/pets/・`tools/widget/build.py` が つくる）、つよさ・技・系統は にた 種族（`base`）の ものを つかう。
 * 絵が 読めるまでは `base` の 絵で くらす
 */
import { SPECIES, type Species, type SpeciesId } from './monsters'

/** art = 絵の 場所（パックの 子だけ。無ければ public/pets/） */
export interface MoverSpec { name: string; base: SpeciesId; float: boolean; bias: 'power' | 'guard' | 'spirit'; art?: string }
/** 番号は ios の `VPetForm`（おとな 3 + ぬし 1 が 9 系統） */
const SPEC: Record<string, MoverSpec> = {
  marutaguma: { name: 'マルタグマ', base: 'garufu', float: false, bias: 'power' },
  tourojishi: { name: 'トウロジシ', base: 'mamoru', float: false, bias: 'guard' },
  hinomijika: { name: 'ヒノミジカ', base: 'garufu', float: false, bias: 'spirit' },
  morinushi: { name: 'モリヌシ', base: 'rouga', float: false, bias: 'power' },
  dokango: { name: 'ドカンゴ', base: 'bakuryu', float: false, bias: 'power' },
  iwayoro: { name: 'イワヨロ', base: 'bakuryu', float: false, bias: 'guard' },
  hinohitsuji: { name: 'ヒノヒツジ', base: 'raigaru', float: false, bias: 'spirit' },
  yougan: { name: 'ヨウガンリュウ', base: 'tenryuu', float: false, bias: 'power' },
  tsumemaru: { name: 'ツメマル', base: 'torahime', float: false, bias: 'power' },
  kawaraneko: { name: 'カワラネコ', base: 'torahime', float: false, bias: 'guard' },
  yomineko: { name: 'ヨミネコ', base: 'tsukineko', float: false, bias: 'spirit' },
  yanegami: { name: 'ヤネガミ', base: 'nekomata', float: false, bias: 'power' },
  hanmaro: { name: 'ハンマロ', base: 'tankuru', float: false, bias: 'power' },
  kinkoro: { name: 'キンコロ', base: 'tankuru', float: false, bias: 'guard' },
  orugon: { name: 'オルゴン', base: 'kurokko', float: true, bias: 'spirit' },
  daikarakuri: { name: 'ダイカラクリ', base: 'metarion', float: false, bias: 'power' },
  hayataka: { name: 'ハヤタカ', base: 'hayate', float: false, bias: 'power' },
  fukuroo: { name: 'フクロオ', base: 'hoshiro', float: false, bias: 'guard' },
  onagahime: { name: 'オナガヒメ', base: 'hoshiro', float: false, bias: 'spirit' },
  soraootori: { name: 'ソラオオトリ', base: 'hikaritori', float: false, bias: 'power' },
  hasamiza: { name: 'ハサミザ', base: 'hireru', float: false, bias: 'power' },
  makigai: { name: 'マキガイ', base: 'hireru', float: false, bias: 'guard' },
  tsukikurage: { name: 'ツキクラゲ', base: 'fuwari', float: true, bias: 'spirit' },
  toudaikujira: { name: 'トウダイクジラ', base: 'hoshikujira', float: true, bias: 'power' },
  onigoro: { name: 'オニゴロ', base: 'ogaran', float: false, bias: 'power' },
  dorokabe: { name: 'ドロカベ', base: 'ogaran', float: false, bias: 'guard' },
  chouchinbi: { name: 'チョウチンビ', base: 'bakeran', float: true, bias: 'spirit' },
  yakou: { name: 'ヤコウ', base: 'yamatan', float: true, bias: 'power' },
  goroshiro: { name: 'ゴロシロ', base: 'ogaran', float: false, bias: 'power' },
  kamakuro: { name: 'カマクロ', base: 'mamoru', float: false, bias: 'guard' },
  fuburin: { name: 'フブリン', base: 'fuwari', float: true, bias: 'spirit' },
  yukimanmo: { name: 'ユキマンモ', base: 'rouga', float: false, bias: 'power' },
  sasogon: { name: 'サソゴン', base: 'bakuryu', float: false, bias: 'power' },
  tsubomajiro: { name: 'ツボマジロ', base: 'bakuryu', float: false, bias: 'guard' },
  ranpurin: { name: 'ランプリン', base: 'bakeran', float: true, bias: 'spirit' },
  oarakuda: { name: 'オアラクダ', base: 'rouga', float: false, bias: 'power' },
}
export type MoverLook = string
export const MOVER_LOOKS: MoverLook[] = Object.keys(SPEC)
/** せかいパックの 子（`packs.ts` から）。もう ある 番号は うわがき しない */
export function addMovers(more: Record<string, MoverSpec>) {
  for (const [id, s] of Object.entries(more)) if (!Object.hasOwn(SPEC, id)) {
    SPEC[id] = s
    MOVER_LOOKS.push(id)
  }
}

/** ウィジェットから とどく 1 匹ぶん（アプリから 来る 値なので、かならず `parseMovers()` を 通す） */
export interface Mover { id: string; look: MoverLook }

export const isMoverLook = (v: unknown): v is MoverLook => typeof v === 'string' && Object.hasOwn(SPEC, v)
export const isMoverId = (v: unknown): v is string => typeof v === 'string' && /^[0-9A-Fa-f-]{8,40}$/.test(v)

export function parseMovers(raw: unknown): Mover[] {
  if (!Array.isArray(raw)) return []
  return raw.slice(0, 20).flatMap((m) => (m && typeof m === 'object' && isMoverId(m.id) && isMoverLook(m.form) ? [{ id: m.id, look: m.form }] : []))
}

export const moverBase = (look: MoverLook): SpeciesId => SPEC[look].base
export const moverBias = (look: MoverLook): MoverSpec['bias'] => SPEC[look].bias
/** `base` の つよさの まま、名前と うかびかただけ かえた 種族 */
export const moverSpecies = (look: MoverLook): Species => ({ ...SPECIES[SPEC[look].base], name: SPEC[look].name, kind: 'ウィジェットそだち', float: SPEC[look].float })

const art = new Map<MoverLook, HTMLImageElement>()
const loading = new Map<MoverLook, Promise<boolean>>()
export const moverArt = (look: MoverLook) => art.get(look)

/** 絵を 読む。読めたら true（1 回だけ 読む・読めなければ つぎの 時に もういちど） */
export function loadMoverArt(look: MoverLook): Promise<boolean> {
  let p = loading.get(look)
  if (!p) {
    const im = new Image()
    im.src = SPEC[look].art ?? `${import.meta.env.BASE_URL}pets/${look}.png`
    p = im.decode().then(
      () => (art.set(look, im), true),
      () => (loading.delete(look), false),
    )
    loading.set(look, p)
  }
  return p
}

/** 箱庭の 22 コマ（`POSES`）→ ウィジェットの 16 コマ */
const CELL = [0, 1, 2, 0, 3, 0, 4, 5, 6, 7, 8, 9, 10, 11, 1, 7, 12, 13, 14, 14, 15, 10]
export function moverFrame(sheet: HTMLImageElement, i: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 72
  c.height = 68
  const k = CELL[i]
  c.getContext('2d')!.drawImage(sheet, (k % 8) * 72, (k >> 3) * 68, 72, 68, 0, 0, 72, 68)
  return c
}
