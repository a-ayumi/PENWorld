import AppIntents
import PENWorldCore
import SwiftUI

enum LcdTheme {
    static let light = Color(red: 0.74, green: 0.80, blue: 0.68)
    static let dark = Color(red: 0.66, green: 0.73, blue: 0.60)
    static let ink = Color(red: 0.12, green: 0.17, blue: 0.16)
}

/// ドット絵の アイコン（オリジナル。1 文字 = 1 ドット）
enum PixelIconKind {
    case food, light, play, medicine, toilet, status, scold, call
    case heart, heartEmpty, poop, sleep, sick, star, home

    init(_ menu: VPetMenu) {
        switch menu {
        case .food: self = .food
        case .light: self = .light
        case .play: self = .play
        case .medicine: self = .medicine
        case .toilet: self = .toilet
        case .status: self = .status
        case .scold: self = .scold
        }
    }

    var rows: [String] {
        switch self {
        case .food: ["...###...", "..#####..", ".#######.", "#########", ".........", "#########", ".#######.", "..#####.."]
        case .light: ["...###...", "..#...#..", ".#..#..#.", ".#.#.#.#.", "..#.#.#..", "...###...", "...###...", "....#...."]
        case .play: ["...###...", ".##.#.##.", ".#..#..#.", "#...#...#", "#########", ".#..#..#.", ".##.#.##.", "...###..."]
        case .medicine: ["..#####..", "...###...", ".#######.", ".##.#.##.", ".#.....#.", ".##.#.##.", ".#######.", ".#######."]
        case .toilet: [".......##", "......##.", ".....##..", "..####...", ".######..", "########.", "#.#.#.##.", "#.#.#.#.."]
        case .status: ["#########", "#.......#", "#.###...#", "#.......#", "#.#####.#", "#.......#", "#########", "....#...."]
        case .scold: ["#....#...", ".#..##..#", "...###.#.", "######...", "######.##", "...###...", ".#..##.#.", "#....#..#"]
        case .call: ["....#....", "...###...", "..#####..", "..#####..", "..#####..", ".#######.", "#########", "....#...."]
        case .heart: [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."]
        case .heartEmpty: [".##.##.", "#..#..#", "#.....#", ".#...#.", "..#.#..", "...#..."]
        case .poop: ["...#...", "..##...", "..###..", ".#####.", ".#####.", "#######"]
        case .sleep: ["#####....", "...#.....", "..#......", ".#...###.", "#####..#.", "......#..", ".....###."]
        case .sick: ["#.#.#", ".###.", "#####", ".###.", "#.#.#"]
        case .home: ["....#....", "...###...", "..#####..", ".#######.", "#########", ".##...##.", ".##.#.##.", ".##.#.##."]
        case .star: ["....#....", "....#....", "...###...", "#########", ".#######.", "..#####..", ".###.###.", ".#.....#."]
        }
    }
}

struct PixelIcon: View {
    let kind: PixelIconKind
    let dot: CGFloat
    var color: Color = LcdTheme.ink

    var body: some View {
        let rows = kind.rows
        Canvas { ctx, _ in
            for (row, line) in rows.enumerated() {
                for (col, char) in line.enumerated() where char == "#" {
                    let rect = CGRect(x: CGFloat(col) * dot, y: CGFloat(row) * dot, width: dot, height: dot)
                    ctx.fill(Path(rect), with: .color(color))
                }
            }
        }
        .frame(width: CGFloat(rows[0].count) * dot, height: CGFloat(rows.count) * dot)
        .accessibilityHidden(true)
    }
}

struct HeartRow: View {
    let count: Int
    let dot: CGFloat

    var body: some View {
        HStack(spacing: dot * 1.5) {
            ForEach(0 ..< VPetLimit.hearts, id: \.self) { index in
                PixelIcon(kind: index < count ? .heart : .heartEmpty, dot: dot)
            }
        }
    }
}

/// 着せかえの 色（本体・ふち・ボタン・さし色）
struct ShellPalette {
    let top: Color
    let bottom: Color
    let bezel: Color
    let button: Color
    let mark: Color

    static func forSkin(_ skin: LcdShellSkin) -> ShellPalette {
        switch skin {
        case .steelBlue: make(0x5B84A8, 0x33567A, 0x1C2C3E, 0xF2E6C8, 0x9FD8D0)
        case .clearIce: make(0xCFE6EE, 0x9CC4D4, 0x4A7286, 0xFFFFFF, 0x3F7F98)
        case .retroIvory: make(0xF1E8D4, 0xD8CAAC, 0x6B5B45, 0xB8694A, 0x9A8562)
        case .crimson: make(0xB8433F, 0x7E2628, 0x3A1216, 0xF3D9B0, 0xF0A08A)
        case .stealthBlack: make(0x3A3E48, 0x1E2128, 0x0C0D11, 0x8D93A3, 0x6FC3B4)
        }
    }

    private static func make(_ top: Int, _ bottom: Int, _ bezel: Int, _ button: Int, _ mark: Int) -> ShellPalette {
        ShellPalette(top: hex(top), bottom: hex(bottom), bezel: hex(bezel), button: hex(button), mark: hex(mark))
    }

    private static func hex(_ value: Int) -> Color {
        Color(
            red: Double((value >> 16) & 0xFF) / 255,
            green: Double((value >> 8) & 0xFF) / 255,
            blue: Double(value & 0xFF) / 255
        )
    }
}

/// 本体：なめらかな 面に、PULSAR の しるし（波が 1 つ はねる 線）を 1 本
struct ShellBackground: View {
    let palette: ShellPalette

    var body: some View {
        ZStack {
            LinearGradient(colors: [palette.top, palette.bottom], startPoint: .top, endPoint: .bottom)
            Canvas { ctx, size in
                let base = size.height - 5
                let mid = size.width * 0.5
                var path = Path()
                path.move(to: CGPoint(x: 18, y: base))
                for (right, down) in [(-16.0, 0.0), (-10, -2.5), (-4, 2), (2, -4), (8, 1.5), (13, 0)] {
                    path.addLine(to: CGPoint(x: mid + right, y: base + down))
                }
                path.addLine(to: CGPoint(x: size.width - 18, y: base))
                ctx.stroke(path, with: .color(palette.mark.opacity(0.7)), style: StrokeStyle(lineWidth: 1.2, lineJoin: .round))
            }
        }
    }
}

/// 本体の ボタン（当たりは 見た目より 大きい）
struct ShellButton: View {
    let button: VPetButton
    let label: String
    let size: CGFloat
    let palette: ShellPalette

    var body: some View {
        Button(intent: VPetButtonIntent(button)) {
            Circle()
                .fill(palette.button)
                .overlay(Circle().strokeBorder(.black.opacity(0.35), lineWidth: 1))
                .overlay(Circle().inset(by: 2.5).trim(from: 0.55, to: 0.8).stroke(.white.opacity(0.7), lineWidth: 1.5))
                .overlay(
                    Text(label)
                        .font(.system(size: size * 0.42, weight: .black, design: .rounded))
                        .foregroundStyle(.black.opacity(0.55))
                )
                .frame(width: size, height: size)
                .background(Circle().fill(palette.bezel).padding(-2.5))
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(accessibility)
    }

    private var accessibility: String {
        switch button {
        case .select: "A えらぶ"
        case .confirm: "B けってい"
        case .cancel: "C もどる"
        }
    }
}
