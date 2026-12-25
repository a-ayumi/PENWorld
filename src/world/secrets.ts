import { FAMILY_OF, FAMILY_SPEED, TIER_BASE, type Family, type Look } from './families'
import type { Species } from './monsters'

/**
 * 隠しの姿 12 種の 見た目・技・つよさ。
 * あたらしく この 姿に なる しくみ（ひみつ）は 外した（もとの 形は `archive/extras` ブランチ）。
 * 前の セーブで この 姿に なった 子が そのまま 暮らせる ように、姿の データだけ のこして ある。
 */
export type SecretId =
  | 'yozoragia' | 'tontenou' | 'fubukiryu' | 'garasuryu' | 'nijineko' | 'kobanneko' | 'minorufu' | 'nikobau'
  | 'yumemidori' | 'amayadori' | 'hyakki' | 'umibotaru'

export interface SecretForm {
  id: SecretId
  name: string
  kind: string
  family: Exclude<Family, 'plain'>
  look: Look
  skill: [string, 'shot' | 'burst' | 'dash' | 'rain' | 'heal' | 'wave', string, number]
  float?: boolean
}

const m = (c: string, s: string, h: string): [string, string, string] => [c, s, h]

export const SECRET_FORMS: SecretForm[] = [
  {
    id: 'yozoragia', name: 'ヨゾラギア', kind: 'よぞらロボ型', family: 'machine',
    look: { f: 'biped', s: 1.4, c: m('#2a3070', '#141a3e', '#7a88e0'), armor: '#0c1030', visor: '#ffe27a', wing: 'mech', gem: '#ffe27a', ear: 'ant', spot: '#ffe27a' },
    skill: ['ほしぞらスキャン', 'rain', '#ffe27a', 2.8],
  },
  {
    id: 'tontenou', name: 'トンテンオー', kind: 'だいくロボ型', family: 'machine',
    look: { f: 'biped', s: 1.4, c: m('#ff9a3a', '#b8561a', '#ffd09a'), gear: '#e8e2d0', armor: '#5a3a20', visor: '#fff27a', club: true, ear: 'ant', cannon: true },
    skill: ['トンテンカンカン', 'wave', '#ffd09a', 2.7],
  },
  {
    id: 'fubukiryu', name: 'フブキリュウ', kind: 'ふぶきりゅう型', family: 'dragon',
    look: { f: 'quad', s: 1.4, c: m('#f0f6ff', '#8fa4d8', '#ffffff'), spike: '#9a8cff', horn: '#ffffff', tail: 'dragon', wing: 'dragon', mane: '#bfd0ff', gem: '#7fe8ff', fang: true, b: '#ffffff' },
    skill: ['ふぶきのいき', 'wave', '#bfe9ff', 2.8],
  },
  {
    id: 'garasuryu', name: 'ガラスリュウ', kind: 'ガラスりゅう型', family: 'dragon',
    look: { f: 'quad', s: 1.4, c: m('#7af0e0', '#2a9a9a', '#e0fffb'), spike: '#ff9a5a', horn: '#ffb86b', tail: 'dragon', wing: 'dragon', gem: '#ff7a3a', b: '#e0fffb', fang: true },
    skill: ['ガラスのブレス', 'burst', '#8ae8ff', 2.8],
  },
  {
    id: 'nijineko', name: 'ニジネコ', kind: 'にじねこ型', family: 'cat',
    look: { f: 'quad', s: 1.4, c: m('#fff0f8', '#c8a8d8', '#ffffff'), ear: 'cat', tail: 'cat', tails: 3, gem: '#ff7ad9', mane: '#9ae8ff', spot: '#ffe27a', b: '#ffffff' },
    skill: ['にじのしずく', 'rain', '#ffd8ea', 2.6],
  },
  {
    id: 'kobanneko', name: 'コバンネコ', kind: 'こばんねこ型', family: 'cat',
    look: { f: 'quad', s: 1.3, c: m('#ffe27a', '#c89a1a', '#fff6c0'), ear: 'cat', tail: 'cat', gem: '#ffd23f', collar: '#ff5e4a', b: '#ffffff', spot: '#ff9a3a' },
    skill: ['こばんのあめ', 'rain', '#ffd23f', 2.4],
  },
  {
    id: 'minorufu', name: 'ミノルフ', kind: 'みのりいぬ型', family: 'dog',
    look: { f: 'quad', s: 1.4, c: m('#f0c060', '#a8742a', '#ffe8a0'), ear: 'dog', tail: 'dog', mane: '#9adf5a', collar: '#7cf29b', spike: '#7cf29b', spot: '#7a4a22', fang: true },
    skill: ['みのりのかぜ', 'heal', '#cfffa0', 0],
  },
  {
    id: 'nikobau', name: 'ニコバウ', kind: 'にこにこいぬ型', family: 'dog',
    look: { f: 'quad', s: 1.4, c: m('#ffd0e0', '#c8809a', '#fff0f6'), ear: 'dog', tail: 'dog', mane: '#ffffff', collar: '#ff7ad9', gem: '#ffe27a', spot: '#ff9ecb' },
    skill: ['にこにこはどう', 'heal', '#ffd0e0', 0],
  },
  {
    id: 'yumemidori', name: 'ユメミドリ', kind: 'ゆめみどり型', family: 'bird',
    look: { f: 'bird', s: 1.4, c: m('#c8b0ff', '#7a5ac8', '#f0e8ff'), beak: true, tail: 'bird', wing: 'bird', crest: '#ff9ecb', gem: '#ffe27a', ear: 'tuft', spot: '#ffffff' },
    skill: ['ゆめのはね', 'rain', '#e0d0ff', 2.6],
  },
  {
    id: 'amayadori', name: 'アマヤドリ', kind: 'あまやどり鳥型', family: 'bird',
    look: { f: 'bird', s: 1.4, c: m('#4a78a8', '#274560', '#a8d0f0'), beak: true, tail: 'bird', wing: 'bird', crest: '#fff27a', ear: 'tuft', spot: '#d8f0ff' },
    skill: ['あまおとのうた', 'heal', '#a8d0f0', 0],
  },
  {
    id: 'hyakki', name: 'ヒャッキ', kind: 'ひゃっきやこう型', family: 'monster',
    look: { f: 'biped', s: 1.45, c: m('#3a2a5a', '#1a1030', '#8a6ad8'), horn: '#ffd23f', fang: true, armor: '#2a1a3a', spike: '#7cff7a', gem: '#7cff7a', wing: 'bat', ear: 'horn' },
    skill: ['ひゃっきやこう', 'burst', '#7cff7a', 2.9],
  },
  {
    id: 'umibotaru', name: 'ウミボタル', kind: 'うみほたる型', family: 'water', float: true,
    look: { f: 'blob', s: 1.4, c: m('#1a4a8a', '#0a2050', '#5ad8ff'), gem: '#a8fff0', ear: 'fin', tail: 'fish', spot: '#a8fff0', stripe: '#5ad8ff' },
    skill: ['うみのひかり', 'wave', '#a8fff0', 2.7],
  },
]

export const SECRET_IDS = new Set<string>(SECRET_FORMS.map((s) => s.id))
export const isSecretId = (v: unknown): v is SecretId => typeof v === 'string' && SECRET_IDS.has(v)

/** 隠しの姿の ステータス（完成期ベース + 少し強い） */
export function secretSpecies(): Record<SecretId, Species> {
  const out = {} as Record<SecretId, Species>
  const b = TIER_BASE[4]
  for (const s of SECRET_FORMS) {
    FAMILY_OF[s.id] = s.family
    out[s.id] = {
      id: s.id, name: s.name, kind: s.kind, height: b.h, hp: Math.round(b.hp * 1.05), atk: Math.round(b.atk * 1.08),
      speed: FAMILY_SPEED[s.family], temper: 'calm', float: s.float, tier: 4,
    } as Species
  }
  return out
}
