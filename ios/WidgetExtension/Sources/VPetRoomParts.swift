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

/// ようす（3 ページ）
struct StatusCard: View {
    let pet: VPet
    let dot: CGFloat

    var body: some View {
        VStack(spacing: dot * 2.6) {
            switch pet.statusPage {
            case 0:
                line(pet.name, "\(pet.grade.title)・\(pet.ageDays)さい", scale: 1.1)
                line("せいかく", pet.form == nil ? "？" : pet.nature.title)
                line("すきなもの", pet.favoriteKnown ? pet.favorite.title : "？")
                line("\(pet.family.title)の なかま", "\(pet.generation)だいめ")
            case 1:
                ForEach(VPetAxis.allCases, id: \.self) { axis in
                    bar(axis.title, Double(pet.value(axis)) / 30, axis == pet.topAxis && pet.value(axis) > 0 ? .orange : .white)
                }
                bar("きずな", Double(pet.bond) / Double(VPetLimit.bond), Color(red: 1, green: 0.5, blue: 0.62))
            default:
                line("であった なかま", "\(pet.found.count)/\(VPetForm.all.count)")
                Text(hint)
                    .font(font(0.9))
                    .multilineTextAlignment(.center)
                    .minimumScaleFactor(0.6)
            }
        }
        .foregroundStyle(.white)
        .padding(.horizontal, dot * 8)
        .padding(.top, dot * 10)
        .frame(maxWidth: 260, maxHeight: .infinity)
        .frame(maxWidth: .infinity)
        .background(.black.opacity(0.66), in: RoundedRectangle(cornerRadius: 14))
    }

    private var hint: String {
        switch pet.grade {
        case .seed: "あたためると\nはやく うまれるよ"
        case .baby: "たべたもので\nとくいな ちからが かわるよ"
        case .child: "ごはんの あとの とっくんで\n\(pet.topAxis.title)が のびているよ"
        case .adult:
            pet.bond >= VPetLimit.elderBond ? "もうすぐ ぬしに なれそう" : "きずなが もっと つよければ\nぬしに なれるよ"
        case .elder: "アプリの メニューから\nはこにわへ ひっこせるよ"
        }
    }

    private func font(_ scale: CGFloat) -> Font {
        .system(size: dot * 7 * scale, weight: .heavy, design: .rounded)
    }

    private func line(_ name: String, _ value: String, scale: CGFloat = 1) -> some View {
        HStack {
            Text(name)
            Spacer(minLength: dot * 2)
            Text(value)
        }
        .font(font(scale))
        .lineLimit(1)
        .minimumScaleFactor(0.6)
    }

    private func bar(_ name: String, _ value: Double, _ color: Color) -> some View {
        HStack(spacing: dot * 3) {
            Text(name).font(font(0.95)).frame(width: dot * 25, alignment: .leading)
            GeometryReader { geo in
                Rectangle().fill(.white.opacity(0.2))
                Rectangle().fill(color).frame(width: geo.size.width * min(1, max(0, value)))
            }
            .frame(height: dot * 5)
        }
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
