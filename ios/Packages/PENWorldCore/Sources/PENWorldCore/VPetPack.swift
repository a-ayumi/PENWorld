import Foundation

/// せかいパック（見た目だけの 着せかえ・買いきり）と、ウィジェットだけの なかまパック（`widgetOnly`）の 目録。中身は 公開リポジトリに 入れない：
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

    /// 景色だけの すみか（系統の すみかの ほかに）
    public struct Scene: Codable, Sendable, Equatable {
        public let id: String
        public let title: String
    }

    public let id: String
    /// App Store の 商品の 番号
    public let product: String
    /// この パックも 入って いる まとめ買いの 商品の 番号（無ければ べつべつ だけ）
    public let set: String?
    public let name: String
    public let lead: String
    public let items: [Item]
    /// 無い 時は 旅人の ふく だけの パック
    public let family: Family?
    /// ウィジェットだけの パック（箱庭の 着せかえが 無い）
    public let widget: Bool?
    public let homes: [Scene]?

    public var widgetOnly: Bool { widget == true }
    public var suitsOnly: Bool { family == nil }
    public var scenes: [Scene] { homes ?? [] }

    public init(
        id: String, product: String, set: String? = nil, name: String, lead: String, items: [Item], family: Family?,
        widget: Bool? = nil, homes: [Scene]? = nil
    ) {
        self.id = id
        self.product = product
        self.set = set
        self.name = name
        self.lead = lead
        self.items = items
        self.family = family
        self.widget = widget
        self.homes = homes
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
        var used = Set((VPetFamily.builtin + VPetFamily.coin).flatMap { [$0.id] + $0.line.map(\.id) } + VPetHome.coined.map(\.id))
        return ((try? JSONDecoder().decode([VPetPack].self, from: data)) ?? []).filter { pack in
            let line = pack.family?.line ?? []
            let ids = [pack.id] + line.compactMap(\.first) + pack.scenes.map(\.id)
            let whole = pack.family.map { $0.line.count == 6 && !$0.icon.isEmpty } ?? (!pack.widgetOnly && pack.scenes.isEmpty)
            guard whole, line.allSatisfy({ $0.count == 2 }),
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
        for family in bought.prefix(1) {
            showOffer(family)
        }
    }

    /// 会える すがたの 数
    var collection: Int {
        max(found.count, VPetFamily.known.filter(owns).count * 6)
    }

    func owns(_ family: VPetFamily) -> Bool {
        VPetFamily.allCases.contains(family) || goods.contains(family.rawValue) || packs.contains(family.rawValue)
    }

    /// もって いない 系統や かさなりを のぞいて、いつも 3 つ
    internal mutating func repairOffers() {
        var seen: [VPetFamily] = []
        for family in offers + VPet().offers + VPetFamily.allCases where owns(family) && !seen.contains(family) {
            seen.append(family)
        }
        offers = Array(seen.prefix(3))
    }

    /// つぎに えらべる たね：いまの 系統 + くじ 2 つ。
    /// えらんで おいた 系統（`nextFamily`）と、ふやした たね（コイン・パック）の 1 つは かならず 入る
    internal mutating func drawOffers() {
        var next = owns(family) ? [family] : []
        if let nextFamily, !next.contains(nextFamily) { next.append(nextFamily) }
        let mine = (VPetFamily.coined + VPetFamily.packed).filter { owns($0) && !next.contains($0) }
        var rest = VPetFamily.allCases.filter { $0 != family && !next.contains($0) }
        if !mine.isEmpty, next.count < 3 { next.append(mine[random(mine.count)]) }
        while next.count < 3 {
            next.append(rest.remove(at: random(rest.count)))
        }
        offers = next
    }
}
