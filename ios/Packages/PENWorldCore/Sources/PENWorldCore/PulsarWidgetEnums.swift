import Foundation

public enum PulsarConstants {
    public static let appGroupID = "group.com.daso.penworld"
    /// 置いてある ウィジェットが 消えない ように、kind は 変えない
    public static let widgetKind = "PulsarDioramaWidget"
    public static let deepLinkURL = URL(string: "penworld://open")!
}

/// 画面の 色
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
