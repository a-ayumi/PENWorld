import Foundation

/// 系統。絵は `tools/widget/pets.py`（ウィジェットだけの オリジナルの 子）
public enum VPetFamily: String, Codable, Sendable, CaseIterable {
    case forest
    case volcano
    case cat
    case machine
    case bird
    case water
    case monster

    public var title: String {
        switch self {
        case .forest: "もり"
        case .volcano: "かざん"
        case .cat: "ねこ"
        case .machine: "きかい"
        case .bird: "とり"
        case .water: "みず"
        case .monster: "おばけ"
        }
    }

    /// うまれたて → こども → おとな（ちから / まもり / こころ）→ ぬし
    var line: [(id: String, name: String)] {
        switch self {
        case .forest: [
                ("konomi", "コノミ"), ("happara", "ハッパラ"), ("marutaguma", "マルタグマ"),
                ("tourojishi", "トウロジシ"), ("hinomijika", "ヒノミジカ"), ("morinushi", "モリヌシ"),
            ]
        case .volcano: [
                ("hinokoro", "ヒノコロ"), ("moguma", "モグマ"), ("dokango", "ドカンゴ"),
                ("iwayoro", "イワヨロ"), ("hinohitsuji", "ヒノヒツジ"), ("yougan", "ヨウガンリュウ"),
            ]
        case .cat: [
                ("kedama", "ケダマ"), ("suzuko", "スズコ"), ("tsumemaru", "ツメマル"),
                ("kawaraneko", "カワラネコ"), ("yomineko", "ヨミネコ"), ("yanegami", "ヤネガミ"),
            ]
        case .machine: [
                ("nejikko", "ネジッコ"), ("denkyu", "デンキュ"), ("hanmaro", "ハンマロ"),
                ("kinkoro", "キンコロ"), ("orugon", "オルゴン"), ("daikarakuri", "ダイカラクリ"),
            ]
        case .bird: [
                ("maruhina", "マルヒナ"), ("chunta", "チュンタ"), ("hayataka", "ハヤタカ"),
                ("fukuroo", "フクロオ"), ("onagahime", "オナガヒメ"), ("soraootori", "ソラオオトリ"),
            ]
        case .water: [
                ("awatama", "アワタマ"), ("fuguru", "フグル"), ("hasamiza", "ハサミザ"),
                ("makigai", "マキガイ"), ("tsukikurage", "ツキクラゲ"), ("toudaikujira", "トウダイクジラ"),
            ]
        case .monster: [
                ("powan", "ポワン"), ("kasabon", "カサボン"), ("onigoro", "オニゴロ"),
                ("dorokabe", "ドロカベ"), ("chouchinbi", "チョウチンビ"), ("yakou", "ヤコウ"),
            ]
        }
    }

    public var seedImage: String { "seed_\(rawValue)" }
    public var homeImage: String { "home_\(rawValue)" }
    /// 背景が すける 時の 景色（空が 無い）
    public func cutImage(wide: Bool, night: Bool) -> String {
        "cut_\(rawValue)_\(wide ? "wide" : "square")\(night ? "_night" : "")"
    }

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

/// すがた（42 種）。箱庭の `movers.ts` も 同じ 番号なので、ひっこしても おなじ 姿の まま
public struct VPetForm: RawRepresentable, Codable, Sendable, Hashable {
    public let rawValue: String
    public let family: VPetFamily
    let index: Int

    /// 知らない 名前なら nil（セーブは 信用しない）
    public init?(rawValue: String) {
        for family in VPetFamily.allCases {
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

    public static let all = VPetFamily.allCases.flatMap { family in family.line.indices.map { VPetForm(family, $0) } }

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
