import AppIntents
import PENWorldCore
import SwiftUI

/// ドット絵の アイコン（オリジナル。1 文字 = 1 ドット）
enum PixelIconKind {
    case food, train, broom, heal, blanket, status, hand, back, meat, bean, berry
    case wave, spike, block, heart, sleep, star, home, miss, hidden, seed

    init(_ key: VPetKey, pet: VPet) {
        switch key {
        case .food: self = .food
        case .play: self = .train
        case .care:
            self = pet.needs.contains(.heal) ? .heal : pet.asleep ? .blanket : .broom
        case .status: self = .status
        case .pat: self = .hand
        case .back: self = .back
        case .meat: self = .meat
        case .bean: self = .bean
        case .berry: self = .berry
        case .wave: self = .wave
        case .spike: self = .spike
        case .block: self = .block
        case .seed0, .seed1, .seed2: self = .seed
        }
    }

    init(_ food: VPetFood) {
        switch food {
        case .meat: self = .meat
        case .bean: self = .bean
        case .berry: self = .berry
        }
    }

    init(_ signal: VPetSignal) {
        switch signal {
        case .wave: self = .wave
        case .spike: self = .spike
        case .block: self = .block
        }
    }

    var rows: [String] {
        switch self {
        case .food: ["..#...#..", "...#...#.", "..#...#..", ".........", "#########", "#########", ".#######.", "..#####.."]
        case .train: ["......##.", ".....##..", "....##...", "...#####.", "..#####..", "....##...", "...##....", "..##....."]
        case .broom: ["#...#...#", ".#..#..#.", "...###...", "##.###.##", "...###...", ".#..#..#.", "#...#...#", "........."]
        case .heal: ["...###...", "...###...", "...###...", "#########", "#########", "...###...", "...###...", "...###..."]
        case .blanket: ["........", "##......", "###.....", "########", "########", "########", "##....##", "##....##"]
        case .status: [".......##", ".......##", "....##.##", "....##.##", ".##.##.##", ".##.##.##", ".##.##.##", ".##.##.##"]
        case .hand: ["...#.#...", ".#.#.#.#.", ".#.#.#.#.", ".#.#.#.#.", ".#######.", ".#######.", "..#####..", "..#####.."]
        case .back: ["...#.....", "..##.....", ".######..", "#######..", ".######..", "..##..##.", "...#..##.", "...####.."]
        case .meat: ["....####.", "...######", "...######", "...######", "...#####.", "..####...", "###......", ".##......"]
        case .bean: ["......##.", ".....#...", "..####...", ".######..", "###.####.", "######.##", ".#######.", "...####.."]
        case .berry: ["....#.##.", "....###..", "....#....", ".##.#.##.", "####.####", "####.####", ".##...##.", "........."]
        case .wave: [".........", "..##.....", ".#..#....", "#....#..#", "......##.", ".........", "........."]
        case .spike: ["....#....", "....#....", "...#.#...", "...#.#...", "..#...#..", "..#...#..", "##.....##"]
        case .block: ["..#####..", "..#...#..", "..#...#..", "..#...#..", "..#...#..", "..#...#..", "###...###"]
        case .heart: [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."]
        case .sleep: ["#####....", "...#.....", "..#......", ".#...###.", "#####..#.", "......#..", ".....###."]
        case .star: ["....#....", "....#....", "...###...", "#########", ".#######.", "..#####..", ".###.###.", ".#.....#."]
        case .home: ["....#....", "...###...", "..#####..", ".#######.", "#########", ".##...##.", ".##.#.##.", ".##.#.##."]
        case .miss: ["#.....#", ".#...#.", "..#.#..", "...#...", "..#.#..", ".#...#.", "#.....#"]
        case .hidden: [".......", ".......", "..###..", "..###..", "..###..", ".......", "......."]
        case .seed: ["...###..#", "..#####.#", ".######.#", ".######.#", ".#####.#.", "#.##..#..", "#....##..", ".####...."]
        }
    }
}

struct PixelIcon: View {
    let kind: PixelIconKind
    let dot: CGFloat
    var color: Color = .white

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

/// 電波の 強さの ような 目もり（PULSAR の しるし）。空に ちかいと 赤い
struct SignalBars: View {
    let count: Int
    var total = VPetLimit.gauge
    let unit: CGFloat
    var color = Color(red: 0.62, green: 0.95, blue: 0.78)

    var body: some View {
        HStack(alignment: .bottom, spacing: unit * 0.7) {
            ForEach(0 ..< total, id: \.self) { index in
                Rectangle()
                    .fill(index < count ? (count <= 1 ? Color(red: 1, green: 0.42, blue: 0.36) : color) : .white.opacity(0.22))
                    .frame(width: unit * 1.7, height: unit * (2.4 + CGFloat(index) * 1.15))
            }
        }
    }
}

/// 着せかえの 色（本体・ふち・キー・さし色）
struct ShellPalette {
    let top: Color
    let bottom: Color
    let bezel: Color
    let key: Color
    let ink: Color
    let mark: Color

    static func forSkin(_ skin: LcdShellSkin) -> ShellPalette {
        switch skin {
        case .steelBlue: make([0x5B84A8, 0x33567A, 0x1C2C3E, 0xF2E6C8, 0x24384C, 0xFFB454])
        case .clearIce: make([0xCFE6EE, 0x9CC4D4, 0x4A7286, 0xFFFFFF, 0x2C5468, 0xFFC46A])
        case .retroIvory: make([0xF1E8D4, 0xD8CAAC, 0x6B5B45, 0xFFFBF0, 0x5A4632, 0xF0A060])
        case .crimson: make([0xB8433F, 0x7E2628, 0x3A1216, 0xF9E6CC, 0x5A1C1E, 0xFFC04A])
        case .stealthBlack: make([0x3A3E48, 0x1E2128, 0x0C0D11, 0x555B6A, 0xF0F2F8, 0x3FA08E])
        }
    }

    private static func make(_ colors: [Int]) -> ShellPalette {
        let list = colors.map(hex)
        return ShellPalette(top: list[0], bottom: list[1], bezel: list[2], key: list[3], ink: list[4], mark: list[5])
    }

    private static func hex(_ value: Int) -> Color {
        Color(
            red: Double((value >> 16) & 0xFF) / 255,
            green: Double((value >> 8) & 0xFF) / 255,
            blue: Double(value & 0xFF) / 255
        )
    }
}

struct ShellBackground: View {
    let palette: ShellPalette

    var body: some View {
        LinearGradient(colors: [palette.top, palette.bottom], startPoint: .top, endPoint: .bottom)
    }
}

/// 横長の キー。押すと すぐ そのことが おきる。いま いる お世話は 色が つく
struct ShellKey: View {
    let key: VPetKey
    let pet: VPet
    let palette: ShellPalette
    /// 絵を 上・字を 下に（大きい ウィジェット）
    let stacked: Bool
    let dot: CGFloat

    var body: some View {
        let wanted = pet.isWanted(key)
        // する ことが ない「おせわ」は うすく
        let idle = key == .care && !wanted
        Button(intent: VPetKeyIntent(key)) {
            layout {
                PixelIcon(kind: PixelIconKind(key, pet: pet), dot: dot, color: palette.ink)
                Text(pet.title(of: key))
                    .font(.system(size: dot * 7, weight: .heavy, design: .rounded))
                    .foregroundStyle(palette.ink)
                    .lineLimit(1)
                    .minimumScaleFactor(0.55)
            }
            .opacity(idle ? 0.4 : 1)
            .padding(.horizontal, dot * 2)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(wanted ? palette.mark : palette.key, in: RoundedRectangle(cornerRadius: 9))
            .overlay(alignment: .bottom) {
                // キーの 厚み
                UnevenRoundedRectangle(bottomLeadingRadius: 9, bottomTrailingRadius: 9)
                    .fill(.black.opacity(0.18))
                    .frame(height: 3)
            }
            .clipShape(RoundedRectangle(cornerRadius: 9))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(pet.title(of: key))
    }

    private var layout: AnyLayout {
        stacked ? AnyLayout(VStackLayout(spacing: dot * 1.6)) : AnyLayout(HStackLayout(spacing: dot * 2.2))
    }
}
