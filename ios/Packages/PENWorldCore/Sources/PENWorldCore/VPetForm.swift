import Foundation

/// 系統。箱庭（Web 版）の `families.ts` と 同じ 仲間
public enum VPetFamily: String, Codable, Sendable, CaseIterable {
    case dog
    case dragon
    case cat
    case machine
    case bird
    case water
    case monster

    public var title: String {
        switch self {
        case .dog: "いぬ"
        case .dragon: "りゅう"
        case .cat: "ねこ"
        case .machine: "きかい"
        case .bird: "とり"
        case .water: "みず"
        case .monster: "おばけ"
        }
    }

    /// 赤ちゃん → こども 2 → おとな 2 → 主（みずだけ 2）
    var line: [(id: String, name: String)] {
        switch self {
        case .dog: [
                ("wanko", "ワンコ"), ("kibaru", "キバル"), ("fuwan", "フワン"),
                ("garufu", "ガルフ"), ("mamoru", "マモール"), ("rouga", "ロウガ"),
            ]
        case .dragon: [
                ("ryuuko", "リュウコ"), ("honora", "ホノラ"), ("kazeru", "カゼル"),
                ("bakuryu", "バクリュウ"), ("raigaru", "ライガル"), ("tenryuu", "テンリュウ"),
            ]
        case .cat: [
                ("mimiko", "ミミコ"), ("tsumeru", "ツメル"), ("yoruna", "ヨルナ"),
                ("torahime", "トラヒメ"), ("tsukineko", "ツキネコ"), ("nekomata", "ネコマタ"),
            ]
        case .machine: [
                ("nejiru", "ネジル"), ("boruta", "ボルタ"), ("kacha", "カチャ"),
                ("tankuru", "タンクル"), ("kurokko", "クロッコ"), ("metarion", "メタリオン"),
            ]
        case .bird: [
                ("piyo", "ピヨ"), ("habataki", "ハバタキ"), ("utaru", "ウタル"),
                ("hayate", "ハヤテ"), ("hoshiro", "ホシロー"), ("hikaritori", "ヒカリドリ"),
            ]
        case .water: [
                ("shizuku", "シズク"), ("awako", "アワコ"), ("kaimaru", "カイマル"),
                ("hireru", "ヒレル"), ("fuwari", "フワリ"), ("shioryu", "シオリュウ"), ("hoshikujira", "ホシクジラ"),
            ]
        case .monster: [
                ("gabuko", "ガブコ"), ("oniko", "オニコ"), ("nurari", "ヌラリ"),
                ("ogaran", "オガラン"), ("bakeran", "バケラン"), ("yamatan", "ヤマタン"),
            ]
        }
    }

    public var seedImage: String { "seed_\(rawValue)" }
    public var homeImage: String { "home_\(rawValue)" }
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

/// すがた（43 種）。番号は 箱庭の 種族と 同じ なので、ひっこしても おなじ 子に なる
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
    public var grade: VPetGrade { index == 0 ? .baby : index <= 2 ? .child : index <= 4 ? .adult : .elder }
    public var image: String { "pet_\(rawValue)" }
    public var walkFont: String { "PulsarWalk\(rawValue.capitalized)" }
    public var careFont: String { "PulsarCare\(rawValue.capitalized)" }

    /// いちばん のびた 力で つぎの すがたが きまる
    func next(_ axis: VPetAxis) -> VPetForm? {
        switch index {
        case 0: VPetForm(family, axis == .power ? 1 : 2)
        case 1: VPetForm(family, axis == .power ? 3 : 4)
        case 2: VPetForm(family, axis == .spirit ? 4 : 3)
        case 3, 4: VPetForm(family, axis == .spirit ? 6 : 5)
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
