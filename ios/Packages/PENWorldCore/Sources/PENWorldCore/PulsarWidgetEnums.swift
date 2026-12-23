import Foundation

public enum PulsarConstants {
    public static let appGroupID = "group.com.daso.penworld"
    /// 置いてある ウィジェットが 消えない ように、kind は 変えない
    public static let widgetKind = "PulsarDioramaWidget"
    public static let deepLinkURL = URL(string: "penworld://open")!
}

/// モンスター液晶表示モード（カラー / モノクロ黒インク）
public enum LcdColorMode: String, Codable, Sendable, CaseIterable {
    case color
    case monochrome

    public var displayName: String {
        switch self {
        case .color: "カラー表示"
        case .monochrome: "モノクロ液晶"
        }
    }
}

/// ウィジェットの ペットの すがた（全 9 種）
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
        case .egg: "ドットたまご"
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

    public func walkFontName(colorMode: LcdColorMode) -> String {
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

public enum LcdShellSkin: String, Codable, Sendable, CaseIterable {
    case steelBlue
    case clearIce
    case retroIvory
    case crimson
    case stealthBlack

    public var displayName: String {
        switch self {
        case .steelBlue: "スチールブルー"
        case .clearIce: "クリアスケルトン"
        case .retroIvory: "レトロアイボリー"
        case .crimson: "クリムゾン"
        case .stealthBlack: "ステルスブラック"
        }
    }
}
