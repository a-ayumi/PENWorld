import PENWorldCore
import SwiftUI

/// 着せ替え対応：5種の初代ペンデュラム風シェルカラーパレット
struct PendulumShellPalette {
    let shellTop: Color
    let shellBottom: Color
    let brickLight: Color
    let brickShadow: Color
    let frameAccent: Color
    let frameAccentDark: Color
    let cageMetal: Color
    let rubberTop: Color
    let rubberBottom: Color

    static func forSkin(_ skin: PendulumShellSkin) -> PendulumShellPalette {
        switch skin {
        case .steelBlue: steelBluePalette
        case .clearIce: clearIcePalette
        case .retroIvory: retroIvoryPalette
        case .crimson: crimsonPalette
        case .stealthBlack: stealthBlackPalette
        }
    }

    private static let steelBluePalette = PendulumShellPalette(
        shellTop: Color(red: 0.25, green: 0.31, blue: 0.40),
        shellBottom: Color(red: 0.17, green: 0.22, blue: 0.30),
        brickLight: Color(red: 0.35, green: 0.42, blue: 0.52),
        brickShadow: Color(red: 0.08, green: 0.11, blue: 0.16),
        frameAccent: Color(red: 0.78, green: 0.27, blue: 0.16),
        frameAccentDark: Color(red: 0.56, green: 0.17, blue: 0.09),
        cageMetal: Color(red: 0.72, green: 0.76, blue: 0.80),
        rubberTop: Color(red: 0.27, green: 0.29, blue: 0.33),
        rubberBottom: Color(red: 0.14, green: 0.16, blue: 0.19)
    )

    private static let clearIcePalette = PendulumShellPalette(
        shellTop: Color(red: 0.68, green: 0.82, blue: 0.90),
        shellBottom: Color(red: 0.48, green: 0.66, blue: 0.78),
        brickLight: Color(red: 0.86, green: 0.94, blue: 0.98),
        brickShadow: Color(red: 0.24, green: 0.38, blue: 0.48),
        frameAccent: Color(red: 0.16, green: 0.44, blue: 0.68),
        frameAccentDark: Color(red: 0.09, green: 0.28, blue: 0.46),
        cageMetal: Color(red: 0.88, green: 0.92, blue: 0.95),
        rubberTop: Color(red: 0.92, green: 0.74, blue: 0.18),
        rubberBottom: Color(red: 0.72, green: 0.54, blue: 0.10)
    )

    private static let retroIvoryPalette = PendulumShellPalette(
        shellTop: Color(red: 0.83, green: 0.81, blue: 0.75),
        shellBottom: Color(red: 0.71, green: 0.69, blue: 0.63),
        brickLight: Color(red: 0.92, green: 0.90, blue: 0.85),
        brickShadow: Color(red: 0.45, green: 0.43, blue: 0.38),
        frameAccent: Color(red: 0.54, green: 0.14, blue: 0.20),
        frameAccentDark: Color(red: 0.36, green: 0.08, blue: 0.12),
        cageMetal: Color(red: 0.56, green: 0.58, blue: 0.60),
        rubberTop: Color(red: 0.56, green: 0.14, blue: 0.20),
        rubberBottom: Color(red: 0.36, green: 0.08, blue: 0.12)
    )

    private static let crimsonPalette = PendulumShellPalette(
        shellTop: Color(red: 0.66, green: 0.16, blue: 0.16),
        shellBottom: Color(red: 0.46, green: 0.10, blue: 0.10),
        brickLight: Color(red: 0.80, green: 0.28, blue: 0.26),
        brickShadow: Color(red: 0.24, green: 0.04, blue: 0.04),
        frameAccent: Color(red: 0.22, green: 0.24, blue: 0.28),
        frameAccentDark: Color(red: 0.12, green: 0.14, blue: 0.17),
        cageMetal: Color(red: 0.78, green: 0.76, blue: 0.70),
        rubberTop: Color(red: 0.24, green: 0.25, blue: 0.28),
        rubberBottom: Color(red: 0.12, green: 0.13, blue: 0.15)
    )

    private static let stealthBlackPalette = PendulumShellPalette(
        shellTop: Color(red: 0.18, green: 0.19, blue: 0.22),
        shellBottom: Color(red: 0.10, green: 0.11, blue: 0.13),
        brickLight: Color(red: 0.28, green: 0.30, blue: 0.34),
        brickShadow: Color(red: 0.03, green: 0.03, blue: 0.04),
        frameAccent: Color(red: 0.84, green: 0.58, blue: 0.12),
        frameAccentDark: Color(red: 0.60, green: 0.38, blue: 0.06),
        cageMetal: Color(red: 0.50, green: 0.53, blue: 0.58),
        rubberTop: Color(red: 0.84, green: 0.58, blue: 0.12),
        rubberBottom: Color(red: 0.58, green: 0.38, blue: 0.06)
    )
}
