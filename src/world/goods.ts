/**
 * 箱庭の コインで ふやせる、iOS の ウィジェットの たね（系統）と すみか（景色）。
 * 番号は ios の `VPetGoods` と 同じ。もって いる 番号は セーブの `goods` と アプリの 両方に あり、
 * おたがいに 足しあわせる（へらない）ので、箱庭を やりなおしても なくならない（`iosBridge.ts`）
 */
export const GOODS = ['snow', 'desert', 'hoshioka', 'ameyado'] as const
export type Good = (typeof GOODS)[number]

/** セーブや アプリから 来る 値は 信用しない：知っている 番号だけ */
export const goodsOf = (raw: unknown): Good[] => (Array.isArray(raw) ? GOODS.filter((id) => raw.includes(id)) : [])
