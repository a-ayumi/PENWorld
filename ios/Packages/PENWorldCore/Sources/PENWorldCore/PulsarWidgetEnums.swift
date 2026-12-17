import Foundation

public enum PulsarCareActionKind: String, Codable, Sendable {
    case feed
    case train
    case trainJackpot
    case clean

    public var sfSymbol: String {
        switch self {
        case .feed: "fork.knife"
        case .train, .trainJackpot: "bolt.fill"
        case .clean: "sparkles"
        }
    }
}

/// 本家ペンデュラムと同じ 3 ボタン操作（上=選択 / 中=確定 / 下=戻る）
public enum PendulumButtonInput: String, Codable, Sendable {
    case menuSelect
    case confirm
    case cancel
}

/// 液晶上部アイコンバーの選択カーソル
public enum PendulumMenuItem: Int, Codable, Sendable, CaseIterable {
    case status = 0
    case feed = 1
    case train = 2
    case clean = 3

    public var next: PendulumMenuItem {
        let all = Self.allCases
        return all[(rawValue + 1) % all.count]
    }
}

/// モンスター液晶表示モード（カラー / 初代モノクロ黒インク）
public enum PendulumLCDColorMode: String, Codable, Sendable, CaseIterable {
    case color
    case monochrome

    public var displayName: String {
        switch self {
        case .color: "カラー表示"
        case .monochrome: "モノクロ液晶"
        }
    }
}

/// ウィジェットに表示するモンスター種族（進化5段階＋追加4種＝計9種）
public enum PulsarEvolutionStage: String, Codable, Sendable, CaseIterable {
    case egg
    case baby
    case rookie
    case championPower
    case championGuard
    case cyberWolf
    case mechaKnight
    case pixelDragon
    case phantomGhost

    public var displayName: String {
        switch self {
        case .egg: "デジたまご"
        case .baby: "ベビディノ"
        case .rookie: "サイバーディノ"
        case .championPower: "メカティラノ"
        case .championGuard: "サイバートリケラ"
        case .cyberWolf: "サイバーウルフ"
        case .mechaKnight: "メカナイト"
        case .pixelDragon: "ピクセルドラゴン"
        case .phantomGhost: "ファントムゴースト"
        }
    }

    public var idleResourceName: String {
        switch self {
        case .egg: "evo_egg_idle"
        case .baby: "evo_baby_idle"
        case .rookie: "monster_idle"
        case .championPower: "evo_power_idle"
        case .championGuard: "evo_guard_idle"
        case .cyberWolf: "sp_wolf_idle"
        case .mechaKnight: "sp_knight_idle"
        case .pixelDragon: "sp_dragon_idle"
        case .phantomGhost: "sp_ghost_idle"
        }
    }

    public var walkResourceName: String {
        switch self {
        case .egg: "evo_egg_walk"
        case .baby: "evo_baby_walk"
        case .rookie: "monster_walk"
        case .championPower: "evo_power_walk"
        case .championGuard: "evo_guard_walk"
        case .cyberWolf: "sp_wolf_walk"
        case .mechaKnight: "sp_knight_walk"
        case .pixelDragon: "sp_dragon_walk"
        case .phantomGhost: "sp_ghost_walk"
        }
    }

    public func walkFontName(colorMode: PendulumLCDColorMode) -> String {
        let prefix = (colorMode == .monochrome) ? "PulsarMono" : "PulsarWalk"
        return "\(prefix)\(fontStageSuffix)"
    }

    public func islandFontName(rightSide: Bool) -> String {
        let prefix = rightSide ? "PulsarIslandR" : "PulsarIslandL"
        return "\(prefix)\(fontStageSuffix)"
    }

    private var fontStageSuffix: String {
        switch self {
        case .egg: "Egg"
        case .baby: "Baby"
        case .rookie: "Rookie"
        case .championPower: "Power"
        case .championGuard: "Guard"
        case .cyberWolf: "Wolf"
        case .mechaKnight: "Knight"
        case .pixelDragon: "Dragon"
        case .phantomGhost: "Ghost"
        }
    }
}

public enum PendulumShellSkin: String, Codable, Sendable, CaseIterable {
    case steelBlue
    case clearIce
    case retroIvory
    case crimson
    case stealthBlack

    public var displayName: String {
        switch self {
        case .steelBlue: "初代スチール"
        case .clearIce: "クリアスケルトン"
        case .retroIvory: "レトロアイボリー"
        case .crimson: "クリムゾン"
        case .stealthBlack: "ステルスブラック"
        }
    }
}

public enum PulsarSlotSymbol: Int, Codable, Sendable, CaseIterable {
    case seven = 0
    case star = 1
    case heart = 2
    case meat = 3
    case shield = 4

    public var glyph: String {
        switch self {
        case .seven: "7"
        case .star: "★"
        case .heart: "♥"
        case .meat: "M"
        case .shield: "D"
        }
    }
}

public struct PulsarPendingAction: Codable, Sendable, Equatable {
    public let kind: PulsarCareActionKind
    public let at: Date

    public init(kind: PulsarCareActionKind, at: Date = Date()) {
        self.kind = kind
        self.at = at
    }
}
