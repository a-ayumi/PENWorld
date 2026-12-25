import Foundation

/// すみか（ウィジェットの 背景）。どの 系統の 子にも えらべる。
/// 系統ごとの すみか + 景色だけの すみか（箱庭の コイン・パック）
public struct VPetHome: RawRepresentable, Sendable, Hashable, Identifiable {
    /// 景色だけの すみか（箱庭の お店で コインと こうかん）
    static let coined = [(id: "hoshioka", title: "星ふる おか"), (id: "ameyado", title: "あめの まちかど")]

    public let rawValue: String
    public var id: String { rawValue }

    /// 知らない 名前なら nil（セーブは 信用しない）
    public init?(rawValue: String) {
        guard Self.titles[rawValue] != nil else { return nil }
        self.rawValue = rawValue
    }

    init(_ family: VPetFamily) {
        rawValue = family.rawValue
    }

    /// この ビルドに 絵が ある ぜんぶ
    public static let known = (VPetFamily.known.map(\.rawValue) + coined.map(\.id) + VPetPack.all.flatMap(\.scenes).map(\.id))
        .compactMap(VPetHome.init(rawValue:))

    private static let titles: [String: String] = {
        let families = VPetFamily.known.map { ($0.rawValue, $0.title) }
        let scenes = coined.map { ($0.id, $0.title) } + VPetPack.all.flatMap(\.scenes).map { ($0.id, $0.title) }
        return Dictionary(families + scenes) { first, _ in first }
    }()

    public var title: String { Self.titles[rawValue] ?? "" }
    /// パックの すみかなら その パック
    public var pack: VPetPack? {
        VPetPack.all.first { $0.id == rawValue || $0.scenes.contains { $0.id == rawValue } }
    }

    public var image: String { "home_\(rawValue)" }
    /// 背景が すける 時の 景色（空が 無い）
    public func cutImage(wide: Bool, night: Bool) -> String {
        "cut_\(rawValue)_\(wide ? "wide" : "square")\(night ? "_night" : "")"
    }
}

/// 箱庭の コインで ふやせる 物の 目録。番号は 箱庭の `src/world/goods.ts` と 同じ
public enum VPetGoods {
    public static let all = VPetFamily.coined.map(\.rawValue) + VPetHome.coined.map(\.id)
}

public extension VPet {
    /// 箱庭の お店で 手に 入れた 物を 足す（へらない・何回 とどいても 同じ）
    mutating func addGoods(_ ids: [String]) {
        let next = VPetGoods.all.filter { goods.contains($0) || ids.contains($0) }
        guard next != goods else { return }
        let bought = VPetFamily.coined.first { next.contains($0.rawValue) && !goods.contains($0.rawValue) }
        goods = next
        if let bought { showOffer(bought) }
    }

    func owns(_ home: VPetHome) -> Bool {
        if let family = VPetFamily(rawValue: home.rawValue) { return owns(family) }
        return home.pack.map { packs.contains($0.id) } ?? goods.contains(home.rawValue)
    }

    /// 自分で えらんだ すみか。もう もって いなければ nil（返金）
    var chosenHome: VPetHome? {
        homeID.flatMap(VPetHome.init(rawValue:)).flatMap { owns($0) ? $0 : nil }
    }

    /// いま 見せる すみか。えらんで いなければ その子の ふるさと
    var home: VPetHome {
        chosenHome ?? VPetHome(phase == .waiting ? .forest : family)
    }

    /// nil = おまかせ（その子の ふるさと）
    mutating func chooseHome(_ home: VPetHome?) {
        guard home.map(owns) ?? true else { return }
        homeID = home?.rawValue
    }

    /// つぎの たねに かならず ならべる 系統
    var nextFamily: VPetFamily? {
        nextID.flatMap(VPetFamily.init(rawValue:)).flatMap { owns($0) ? $0 : nil }
    }

    mutating func chooseNext(_ family: VPetFamily?) {
        guard family.map(owns) ?? true else { return }
        nextID = family?.rawValue
        if let family { showOffer(family) }
    }

    /// たねを えらぶ ところなら すぐ ならべる（生きて いる 間は つぎの くじ `drawOffers` で）
    internal mutating func showOffer(_ family: VPetFamily) {
        guard !offers.contains(family), !offers.isEmpty else { return }
        offers[offers.count - 1] = family
    }
}
