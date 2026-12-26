import Foundation

/// 系統。はじめから 7 つ + 箱庭の コインで 2 つ（`VPetGoods`）+ 買った パック（`VPetPack`）。絵は `tools/widget/pets.py`（ウィジェットだけの オリジナルの 子）
public struct VPetFamily: RawRepresentable, Codable, Sendable, Hashable, CaseIterable {
    typealias Line = [(id: String, name: String)]

    struct Kind: Sendable {
        let id: String
        let title: String
        let line: Line
    }

    public let rawValue: String

    /// 知らない 名前なら nil（セーブは 信用しない）
    public init?(rawValue: String) {
        guard Self.table[rawValue] != nil else { return nil }
        self.rawValue = rawValue
    }

    private init(known: String) {
        rawValue = known
    }

    public static let forest = VPetFamily(known: "forest")
    public static let volcano = VPetFamily(known: "volcano")
    public static let cat = VPetFamily(known: "cat")
    public static let machine = VPetFamily(known: "machine")
    public static let bird = VPetFamily(known: "bird")
    public static let water = VPetFamily(known: "water")
    public static let monster = VPetFamily(known: "monster")
    public static let snow = VPetFamily(known: "snow")
    public static let desert = VPetFamily(known: "desert")

    /// はじめから いる 7 系統
    public static let allCases = builtin.map { VPetFamily(known: $0.id) }
    /// 箱庭の お店で コインと こうかんする 系統（もって いるかは `VPet.goods`）
    public static let coined = coin.map { VPetFamily(known: $0.id) }
    /// この ビルドに 入って いる パックの 系統（もって いるかは `VPet.packs`）
    public static let packed = VPetPack.all.filter { !$0.suitsOnly }.map { VPetFamily(known: $0.id) }
    /// この ビルドに 絵が ある ぜんぶ
    public static let known = allCases + coined + packed

    /// うまれたて → こども → おとな（ちから / まもり / こころ）→ ぬし
    static let builtin = [
        Kind(id: "forest", title: "もり", line: [
            ("konomi", "コノミ"), ("happara", "ハッパラ"), ("marutaguma", "マルタグマ"),
            ("tourojishi", "トウロジシ"), ("hinomijika", "ヒノミジカ"), ("morinushi", "モリヌシ"),
        ]),
        Kind(id: "volcano", title: "かざん", line: [
            ("hinokoro", "ヒノコロ"), ("moguma", "モグマ"), ("dokango", "ドカンゴ"),
            ("iwayoro", "イワヨロ"), ("hinohitsuji", "ヒノヒツジ"), ("yougan", "ヨウガンリュウ"),
        ]),
        Kind(id: "cat", title: "ねこ", line: [
            ("kedama", "ケダマ"), ("suzuko", "スズコ"), ("tsumemaru", "ツメマル"),
            ("kawaraneko", "カワラネコ"), ("yomineko", "ヨミネコ"), ("yanegami", "ヤネガミ"),
        ]),
        Kind(id: "machine", title: "きかい", line: [
            ("nejikko", "ネジッコ"), ("denkyu", "デンキュ"), ("hanmaro", "ハンマロ"),
            ("kinkoro", "キンコロ"), ("orugon", "オルゴン"), ("daikarakuri", "ダイカラクリ"),
        ]),
        Kind(id: "bird", title: "とり", line: [
            ("maruhina", "マルヒナ"), ("chunta", "チュンタ"), ("hayataka", "ハヤタカ"),
            ("fukuroo", "フクロオ"), ("onagahime", "オナガヒメ"), ("soraootori", "ソラオオトリ"),
        ]),
        Kind(id: "water", title: "みず", line: [
            ("awatama", "アワタマ"), ("fuguru", "フグル"), ("hasamiza", "ハサミザ"),
            ("makigai", "マキガイ"), ("tsukikurage", "ツキクラゲ"), ("toudaikujira", "トウダイクジラ"),
        ]),
        Kind(id: "monster", title: "おばけ", line: [
            ("powan", "ポワン"), ("kasabon", "カサボン"), ("onigoro", "オニゴロ"),
            ("dorokabe", "ドロカベ"), ("chouchinbi", "チョウチンビ"), ("yakou", "ヤコウ"),
        ]),
    ]

    static let coin = [
        Kind(id: "snow", title: "ゆき", line: [
            ("yukiporo", "ユキポロ"), ("okojon", "オコジョン"), ("goroshiro", "ゴロシロ"),
            ("kamakuro", "カマクロ"), ("fuburin", "フブリン"), ("yukimanmo", "ユキマンモ"),
        ]),
        Kind(id: "desert", title: "さばく", line: [
            ("tsubokko", "ツボッコ"), ("fenemo", "フェネモ"), ("sasogon", "サソゴン"),
            ("tsubomajiro", "ツボマジロ"), ("ranpurin", "ランプリン"), ("oarakuda", "オアラクダ"),
        ]),
    ]

    private static let table: [String: Kind] = {
        let more = VPetPack.all.compactMap { pack in
            pack.family.map { kin in Kind(id: pack.id, title: kin.title, line: kin.line.map { (id: $0[0], name: $0[1]) }) }
        }
        return Dictionary((builtin + coin + more).map { ($0.id, $0) }) { first, _ in first }
    }()

    public var title: String { Self.table[rawValue]?.title ?? "" }
    var line: Line { Self.table[rawValue]?.line ?? [] }
    /// パックの 系統なら その パック
    public var pack: VPetPack? { VPetPack.all.first { $0.id == rawValue } }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.singleValueContainer()
        try box.encode(rawValue)
    }

    public init(from decoder: Decoder) throws {
        let box = try decoder.singleValueContainer()
        guard let family = try VPetFamily(rawValue: box.decode(String.self)) else {
            throw DecodingError.dataCorruptedError(in: box, debugDescription: "知らない 系統")
        }
        self = family
    }

    public var seedImage: String { "seed_\(rawValue)" }
    public var seedFont: String { "PulsarSeed\(rawValue.capitalized)" }
}

/// 育ちの だんかい
public enum VPetGrade: Int, Codable, Sendable, Comparable {
    case seed
    case baby
    case child
    case adult
    case elder

    public static func < (lhs: VPetGrade, rhs: VPetGrade) -> Bool {
        lhs.rawValue < rhs.rawValue
    }

    public var title: String {
        switch self {
        case .seed: "たね"
        case .baby: "うまれたて"
        case .child: "こども"
        case .adult: "おとな"
        case .elder: "ぬし"
        }
    }
}

/// すがた（42 種 + コインの 12 種 + パックの 6 種ずつ）。箱庭の `movers.ts` も 同じ 番号なので、ひっこしても おなじ 姿の まま
public struct VPetForm: RawRepresentable, Codable, Sendable, Hashable {
    public let rawValue: String
    public let family: VPetFamily
    let index: Int

    /// 知らない 名前なら nil（セーブは 信用しない）
    public init?(rawValue: String) {
        for family in VPetFamily.known {
            if let index = family.line.firstIndex(where: { $0.id == rawValue }) {
                self.init(family, index)
                return
            }
        }
        return nil
    }

    init(_ family: VPetFamily, _ index: Int) {
        self.family = family
        self.index = min(index, family.line.count - 1)
        rawValue = family.line[self.index].id
    }

    /// はじめから いる 42 種
    public static let all = forms(VPetFamily.allCases)
    /// この ビルドに 絵が ある ぜんぶ
    public static let known = forms(VPetFamily.known)

    private static func forms(_ families: [VPetFamily]) -> [VPetForm] {
        families.flatMap { family in family.line.indices.map { VPetForm(family, $0) } }
    }

    public var name: String { family.line[index].name }
    public var grade: VPetGrade { index == 0 ? .baby : index == 1 ? .child : index <= 4 ? .adult : .elder }
    public var image: String { "pet_\(rawValue)" }
    public var walkFont: String { "PulsarWalk\(rawValue.capitalized)" }
    public var careFont: String { "PulsarCare\(rawValue.capitalized)" }

    /// いちばん のびた 力で つぎの すがたが きまる
    func next(_ axis: VPetAxis) -> VPetForm? {
        switch index {
        case 0: VPetForm(family, 1)
        case 1: VPetForm(family, axis == .power ? 2 : axis == .guarding ? 3 : 4)
        case 2 ... 4: VPetForm(family, 5)
        default: nil
        }
    }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.singleValueContainer()
        try box.encode(rawValue)
    }

    public init(from decoder: Decoder) throws {
        let box = try decoder.singleValueContainer()
        guard let form = try VPetForm(rawValue: box.decode(String.self)) else {
            throw DecodingError.dataCorruptedError(in: box, debugDescription: "知らない すがた")
        }
        self = form
    }
}

/// 3 つの 力
public enum VPetAxis: String, Codable, Sendable, CaseIterable {
    case power
    case guarding
    case spirit

    public var title: String {
        switch self {
        case .power: "ちから"
        case .guarding: "まもり"
        case .spirit: "こころ"
        }
    }
}

public enum VPetFood: String, Codable, Sendable, CaseIterable {
    case meat
    case bean
    case berry

    public var title: String {
        switch self {
        case .meat: "おにく"
        case .bean: "おまめ"
        case .berry: "きのみ"
        }
    }

    /// 食べた もので つぎの とっくんで のびる 力が かわる
    public var axis: VPetAxis {
        switch self {
        case .meat: .power
        case .bean: .guarding
        case .berry: .spirit
        }
    }
}

/// 生まれつきの せいかく。おなかや きげんの へり方と、なつき方が ちがう
public enum VPetNature: String, Codable, Sendable, CaseIterable {
    case hungry
    case playful
    case calm
    case lonely
    case tidy

    public var title: String {
        switch self {
        case .hungry: "くいしんぼう"
        case .playful: "やんちゃ"
        case .calm: "のんびりや"
        case .lonely: "さみしがり"
        case .tidy: "きれいずき"
        }
    }
}

/// ときどき ほしがる こと
public enum VPetWish: Codable, Sendable, Equatable {
    case food(VPetFood)
    case play
    case pat
}

/// とっくんの はどう
public enum VPetSignal: Int, Codable, Sendable, CaseIterable {
    case wave
    case spike
    case block
}
