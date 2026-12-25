import AppIntents
import PENWorldCore
import SwiftUI

/// ドット絵の アイコン（オリジナル。1 文字 = 1 ドット）
enum PixelIconKind {
    case food, train, broom, heal, blanket, status, hand, back, meat, bean, berry
    case wave, spike, block, heart, sleep, star, home, miss, hidden, seed
    case rise, next, good, eye, sun, face, alert
    case ladder
    case leaf, flame, cat, gear, wing, drop, ghost, flake, cactus
    /// せかいパックの しるし
    case pack([String])

    init(_ key: VPetKey, pet: VPet) {
        switch key {
        case .food: self = .food
        case .play: self = .train
        case .care:
            self = pet.needs.contains(.heal) ? .heal : pet.asleep ? .blanket : .broom
        case .status: self = .status
        case .pat: self = .hand
        case .ladder: self = .ladder
        case .back: self = .back
        case .meat: self = .meat
        case .bean: self = .bean
        case .berry: self = .berry
        case .wave: self = .wave
        case .spike: self = .spike
        case .block: self = .block
        case .seed0, .seed1, .seed2: self = pet.offer(key).map(PixelIconKind.init) ?? .seed
        }
    }

    init(_ food: VPetFood) {
        switch food {
        case .meat: self = .meat
        case .bean: self = .bean
        case .berry: self = .berry
        }
    }

    init(_ family: VPetFamily) {
        switch family {
        case .forest: self = .leaf
        case .volcano: self = .flame
        case .cat: self = .cat
        case .machine: self = .gear
        case .bird: self = .wing
        case .water: self = .drop
        case .monster: self = .ghost
        case .snow: self = .flake
        case .desert: self = .cactus
        default: self = family.pack.map { .pack($0.family.icon) } ?? .seed
        }
    }

    init(_ mark: VPetMark) {
        switch mark {
        case .heart: self = .heart
        case .star: self = .star
        case .food: self = .food
        case .meat: self = .meat
        case .bean: self = .bean
        case .berry: self = .berry
        case .rise: self = .rise
        case .good: self = .good
        case .miss: self = .miss
        }
    }

    init(_ need: VPetNeed) {
        switch need {
        case .heal: self = .heal
        case .clean: self = .broom
        case .food: self = .food
        case .play: self = .train
        }
    }

    init(_ nature: VPetNature) {
        switch nature {
        case .hungry: self = .food
        case .playful: self = .train
        case .calm: self = .sleep
        case .lonely: self = .hand
        case .tidy: self = .broom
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
        case .rise: ["...#...", "..###..", ".#####.", "#######", "..###..", "..###..", "..###.."]
        case .next: ["...#...", "...##..", "######.", "#######", "######.", "...##..", "...#..."]
        case .good: ["........#", ".......##", "......##.", "#....##..", "##..##...", ".####....", "..##....."]
        case .eye: ["..#####..", ".#.....#.", "#..###..#", "#..###..#", "#..###..#", ".#.....#.", "..#####.."]
        case .sun: [
                "....#....",
                ".#.....#.",
                "...###...",
                "..#####..",
                "#.#####.#",
                "..#####..",
                "...###...",
                ".#.....#.",
                "....#....",
            ]
        case .face: [".#######.", "#.......#", "#.#...#.#", "#.#...#.#", "#.......#", "#.#...#.#", "#..###..#", ".#######."]
        case .ladder: ["##...##", "#######", "##...##", "##...##", "#######", "##...##", "##...##", "#######", "##...##"]
        case .alert: ["##", "##", "##", "##", "..", "##"]
        case .leaf: [".....####", "...######", "..####.##", ".####.###", ".###.####", ".##.####.", ".#.####..", "#........"]
        case .flame: ["...#.....", "...##....", "..####.#.", ".####.##.", ".########", "###..####", "###...###", ".##...##."]
        case .cat: ["##.....##", "###...###", "#########", "##.###.##", "##.###.##", "#########", "####.####", ".#######."]
        case .gear: [
                "...###...",
                ".#.###.#.",
                ".#######.",
                "###...###",
                "###...###",
                "###...###",
                ".#######.",
                ".#.###.#.",
                "...###...",
            ]
        case .wing: ["#######..", ".#######.", "..#######", "#.#######", ".########", "..######.", "...####..", "....#...."]
        case .drop: ["....#....", "...###...", "...###...", "..#####..", ".#######.", ".##.####.", ".##.####.", "..#####.."]
        case .ghost: ["..#####..", ".#######.", ".#.###.#.", ".#.###.#.", ".#######.", ".#######.", ".#######.", ".#.#.#.#."]
        case .flake: [
                "....#....",
                ".#..#..#.",
                "..#.#.#..",
                "...###...",
                "#########",
                "...###...",
                "..#.#.#..",
                ".#..#..#.",
                "....#....",
            ]
        case .cactus: [
                "...##....",
                "...##..#.",
                "#..##..#.",
                "#..##..#.",
                "#..#####.",
                "#####....",
                "...##....",
                "...##....",
                "..####...",
            ]
        case let .pack(rows): rows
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

/// キーの 色（地・いる お世話の 時）
struct KeyPalette {
    let base: Color
    let mark: Color

    static func forSkin(_ skin: LcdShellSkin) -> KeyPalette {
        switch skin {
        case .steelBlue: KeyPalette(base: rgb(0x16283C), mark: rgb(0xFFB454))
        case .clearIce: KeyPalette(base: rgb(0x2C5C74), mark: rgb(0xFFC46A))
        case .retroIvory: KeyPalette(base: rgb(0x4A3828), mark: rgb(0xF0A060))
        case .crimson: KeyPalette(base: rgb(0x5E181C), mark: rgb(0xFFC04A))
        case .stealthBlack: KeyPalette(base: rgb(0x0C0D11), mark: rgb(0x5CC8B4))
        }
    }

    static func rgb(_ value: Int) -> Color {
        Color(
            red: Double((value >> 16) & 0xFF) / 255,
            green: Double((value >> 8) & 0xFF) / 255,
            blue: Double(value & 0xFF) / 255
        )
    }
}

/// 景色の 上に うかぶ キー（絵だけ）。押すと すぐ そのことが おきる。いま いる お世話は 色が つく
struct FloatingKey: View {
    let key: VPetKey
    let pet: VPet
    let palette: KeyPalette
    let dot: CGFloat

    var body: some View {
        let wanted = pet.isWanted(key)
        // する ことが ない「おせわ」は うすく
        let idle = key == .care && !wanted
        Button(intent: VPetKeyIntent(key)) {
            PixelIcon(
                kind: PixelIconKind(key, pet: pet),
                dot: dot,
                color: wanted ? Color(red: 0.16, green: 0.10, blue: 0.08) : .white
            )
            .opacity(idle ? 0.5 : 1)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(wanted ? palette.mark : palette.base.opacity(0.62), in: RoundedRectangle(cornerRadius: 16))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(pet.title(of: key))
    }
}
