import Foundation

/// せかいパック（見た目だけの 着せかえ・買いきり）の 目録。中身は 公開リポジトリに 入れない：
/// 非公開の パック側の `packs.json` を `ios/scripts/build-packs.mjs` が アプリと ウィジェットに 入れる。無ければ からっぽ（お店も 出ない）
public struct VPetPack: Codable, Sendable, Equatable, Identifiable {
    /// 買う まえに 見せる 中身
    public struct Item: Codable, Sendable, Equatable {
        public let image: String
        public let title: String
        public let text: String
    }

    /// ウィジェットの 系統（うまれたて → こども → おとな 3 → ぬし）
    public struct Family: Codable, Sendable, Equatable {
        public let title: String
        /// ドット絵（# = ぬる）
        public let icon: [String]
        /// もうふの 色（RRGGBB）
        public let blanket: String
        /// [番号, 名前] が 6 つ
        public let line: [[String]]
    }

    public let id: String
    /// App Store の 商品の 番号
    public let product: String
    /// この パックも 入って いる まとめ買いの 商品の 番号（無ければ べつべつ だけ）
    public let set: String?
    public let name: String
    public let lead: String
    public let items: [Item]
    public let family: Family

    public init(id: String, product: String, set: String? = nil, name: String, lead: String, items: [Item], family: Family) {
        self.id = id
        self.product = product
        self.set = set
        self.name = name
        self.lead = lead
        self.items = items
        self.family = family
    }

    public static let all: [VPetPack] = {
        #if DEBUG
            if let path = ProcessInfo.processInfo.environment["PULSAR_PACKS_JSON"],
               let data = FileManager.default.contents(atPath: path)
            {
                return parse(data)
            }
        #endif
        return Bundle.main.url(forResource: "packs", withExtension: "json").flatMap { try? Data(contentsOf: $0) }.map(parse) ?? []
    }()

    /// 形の おかしい パックは 入れない（番号の かさなりも）
    static func parse(_ data: Data) -> [VPetPack] {
        var used = Set(VPetFamily.builtin.flatMap { [$0.id] + $0.line.map(\.id) })
        return ((try? JSONDecoder().decode([VPetPack].self, from: data)) ?? []).filter { pack in
            let ids = [pack.id] + pack.family.line.compactMap(\.first)
            guard pack.family.line.count == 6, pack.family.line.allSatisfy({ $0.count == 2 }), !pack.family.icon.isEmpty,
                  Set(ids).count == ids.count, used.isDisjoint(with: ids) else { return false }
            used.formUnion(ids)
            return true
        }
    }
}

public extension VPet {
    /// もって いる パックが かわった。生きて いる 子には さわらない（返金でも 消さない）
    mutating func setPacks(_ ids: [String]) {
        let next = VPetPack.all.map(\.id).filter(ids.contains)
        guard next != packs else { return }
        let bought = VPetFamily.packed.filter { next.contains($0.rawValue) && !packs.contains($0.rawValue) }
        packs = next
        repairOffers()
        // たねを えらぶ ところ なら、買った たねを すぐ ならべる
        for family in bought.prefix(1) where !offers.contains(family) {
            offers[offers.count - 1] = family
        }
    }

    /// 会える すがたの 数
    var collection: Int {
        max(found.count, VPetForm.all.count + packs.count * 6)
    }

    internal func owns(_ family: VPetFamily) -> Bool {
        family.pack == nil || packs.contains(family.rawValue)
    }

    /// もって いない 系統や かさなりを のぞいて、いつも 3 つ
    internal mutating func repairOffers() {
        var seen: [VPetFamily] = []
        for family in offers + VPet().offers + VPetFamily.allCases where owns(family) && !seen.contains(family) {
            seen.append(family)
        }
        offers = Array(seen.prefix(3))
    }

    /// つぎに えらべる たね：いまの 系統 + くじ 2 つ。買った パックの たねは かならず 1 つ 入る
    internal mutating func drawOffers() {
        let mine = VPetFamily.packed.filter { owns($0) && $0 != family }
        var rest = VPetFamily.allCases.filter { $0 != family }
        var next = owns(family) ? [family] : []
        if !mine.isEmpty { next.append(mine[random(mine.count)]) }
        while next.count < 3 {
            next.append(rest.remove(at: random(rest.count)))
        }
        offers = next
    }
}
