import PENWorldCore
import SwiftUI

/// 「モノクロ液晶」：景色ごと 緑がかった 1 色に
struct MonoScreen: ViewModifier {
    let enabled: Bool

    func body(content: Content) -> some View {
        if enabled {
            content.grayscale(1).contrast(1.15).colorMultiply(Color(red: 0.80, green: 0.90, blue: 0.72))
        } else {
            content
        }
    }
}

/// ようす（3 ページ・絵と 数字だけ）
struct StatusCard: View {
    let pet: VPet
    let dot: CGFloat

    private static let grades: [VPetGrade] = [.seed, .baby, .child, .adult, .elder]
    private static let pink = Color(red: 1, green: 0.5, blue: 0.62)

    var body: some View {
        VStack(spacing: dot * 3.4) {
            switch pet.statusPage {
            case 0:
                // そだち / 日数 と なんだいめ / せいかく / すきな もの
                line(.star) {
                    ForEach(Self.grades, id: \.self) { grade in
                        Rectangle().fill(.white.opacity(grade <= pet.grade ? 1 : 0.25)).frame(width: dot * 6, height: dot * 5)
                    }
                }
                line(.sun) {
                    number("\(pet.ageDays)")
                    PixelIcon(kind: .seed, dot: dot).padding(.leading, dot * 6)
                    number("\(pet.generation)")
                }
                line(.face) { icon(pet.form == nil ? .hidden : PixelIconKind(pet.nature)) }
                line(.heart) { icon(pet.favoriteKnown ? PixelIconKind(pet.favorite) : .hidden) }
            case 1:
                // 力は、それが のびる 食べもので あらわす
                ForEach(VPetFood.allCases, id: \.self) { food in
                    let value = pet.value(food.axis)
                    bar(PixelIconKind(food), Double(value) / 30, food.axis == pet.topAxis && value > 0 ? .orange : .white)
                }
                bar(.heart, Double(pet.bond) / Double(VPetLimit.bond), Self.pink)
            default:
                line(PixelIconKind(pet.family)) { number("\(pet.found.count)/\(VPetForm.all.count)") }
                next
            }
        }
        .foregroundStyle(.white)
        .padding(.horizontal, dot * 9)
        .padding(.top, dot * 10)
        .frame(maxWidth: 260, maxHeight: .infinity)
        .frame(maxWidth: .infinity)
        .background(.black.opacity(0.66), in: RoundedRectangle(cornerRadius: 14))
    }

    /// つぎに おきる こと
    private var next: some View {
        HStack(spacing: dot * 5) {
            switch pet.grade {
            case .seed: icon(.hand); icon(.next); icon(.seed)
            case .baby: icon(.food); icon(.next); icon(.rise)
            case .child: icon(.train); icon(PixelIconKind(topFood)); icon(.next); icon(.rise)
            case .adult: icon(.heart); icon(.next); icon(.star)
            case .elder: icon(.star); icon(.next); icon(.home)
            }
        }
        .padding(.top, dot * 4)
    }

    private var topFood: VPetFood {
        VPetFood.allCases.first { $0.axis == pet.topAxis } ?? .meat
    }

    private func icon(_ kind: PixelIconKind) -> some View {
        PixelIcon(kind: kind, dot: dot * 1.1)
    }

    private func number(_ value: String) -> some View {
        Text(value).font(.system(size: dot * 9, weight: .heavy, design: .rounded)).lineLimit(1)
    }

    private func line(_ kind: PixelIconKind, @ViewBuilder _ value: () -> some View) -> some View {
        HStack(spacing: dot * 2) {
            icon(kind)
            Spacer(minLength: dot * 2)
            value()
        }
        .frame(height: dot * 10)
    }

    private func bar(_ kind: PixelIconKind, _ value: Double, _ color: Color) -> some View {
        HStack(spacing: dot * 4) {
            icon(kind).frame(width: dot * 11)
            GeometryReader { geo in
                Rectangle().fill(.white.opacity(0.2))
                Rectangle().fill(color).frame(width: geo.size.width * min(1, max(0, value)))
            }
            .frame(height: dot * 5)
        }
        .frame(height: dot * 10)
    }
}

/// 足もとに たまる ノイズ（こわれた 画面の かけら）。`sweep` が ある 時は 左から 消えていく
struct NoiseField: View {
    let amount: Int
    let sweep: Int?
    let dot: CGFloat

    var body: some View {
        Canvas { ctx, size in
            let unit = dot * 2
            let colors: [Color] = [
                .black,
                Color(red: 0.35, green: 0.95, blue: 0.95),
                Color(red: 0.98, green: 0.35, blue: 0.75),
                .white,
            ]
            var roll: UInt32 = 77
            func next(_ limit: Int) -> Int {
                roll = roll &* 1_664_525 &+ 1_013_904_223
                return Int(roll >> 16) % limit
            }
            for index in 0 ..< amount {
                // はしから たまる：右・左・右の おく・左の おく
                let side = size.width * [0.80, 0.02, 0.62, 0.20][index % 4]
                for _ in 0 ..< 16 {
                    let x = side + CGFloat(next(14)) * unit
                    let y = size.height - unit * CGFloat(1 + next(9))
                    let width = unit * CGFloat(1 + next(5))
                    let color = colors[next(4)]
                    if let sweep, x < size.width * CGFloat(sweep + 1) / 3 { continue }
                    ctx.fill(Path(CGRect(x: x, y: y, width: width, height: unit)), with: .color(color.opacity(0.9)))
                }
            }
        }
    }
}

/// もうふ（ドットの ふち・しま）
struct Blanket: View {
    let dot: CGFloat
    let color: Color

    var body: some View {
        Canvas { ctx, size in
            let unit = dot * 2
            let rows = Int(size.height / unit)
            for row in 0 ..< rows {
                let inset = unit * CGFloat(max(0, 2 - row))
                let rect = CGRect(x: inset, y: CGFloat(row) * unit, width: size.width - inset * 2, height: unit)
                ctx.fill(Path(rect), with: .color(color))
                if row == 1 || row == rows - 2 { ctx.fill(Path(rect), with: .color(.white.opacity(0.45))) }
            }
        }
        .frame(width: dot * 56, height: dot * 22)
    }
}

/// ロック画面：背景は すける。空の 無い 景色の 上に ペット、右に キー
struct LockScene<Walker: View, Side: View>: View {
    let pet: VPet
    @ViewBuilder let walker: Walker
    @ViewBuilder let side: Side

    var body: some View {
        HStack(spacing: 10) {
            CutScenery(entry: VPetEntry(date: Date(), pet: pet, skin: pet.skin, colorMode: pet.colorMode), wide: true)
                .frame(height: 124)
                .overlay(alignment: .bottom) { walker.padding(.bottom, 22) }
            VStack(spacing: 8) { side }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 10)
        .frame(maxWidth: .infinity)
    }
}
