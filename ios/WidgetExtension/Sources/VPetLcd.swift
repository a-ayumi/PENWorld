import AppIntents
import PENWorldCore
import SwiftUI

/// 液晶：上に 4 つ・下に 3 つの お世話アイコンと よびだし、まんなかに ペット
struct VPetLcd: View {
    let pet: VPet
    let date: Date
    let colorMode: LcdColorMode
    /// アイコンを じかに 押せる（小さい ウィジェットでは 3 つの ボタンだけ）
    let tappable: Bool
    /// 1 ドットの 大きさ
    let dot: CGFloat

    private var dark: Bool {
        pet.phase == .alive && pet.asleep && pet.lightOff
    }

    var body: some View {
        VStack(spacing: 0) {
            iconRow([.food, .light, .play, .medicine], call: false)
            VPetStage(pet: pet, date: date, colorMode: colorMode, dot: dot, dark: dark)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .clipped()
            iconRow([.toilet, .status, .scold], call: true)
        }
        .background(LinearGradient(colors: [LcdTheme.light, LcdTheme.dark], startPoint: .top, endPoint: .bottom))
        .clipShape(RoundedRectangle(cornerRadius: 7))
        .overlay(RoundedRectangle(cornerRadius: 7).strokeBorder(.black.opacity(0.45), lineWidth: 1.5))
        .environment(\.colorScheme, .light)
    }

    private func iconRow(_ menus: [VPetMenu], call: Bool) -> some View {
        HStack(spacing: 0) {
            ForEach(menus, id: \.rawValue) { menu in
                if tappable {
                    Button(intent: VPetMenuIntent(menu)) { icon(menu) }
                        .buttonStyle(.plain)
                        .accessibilityLabel(menu.title)
                } else {
                    icon(menu)
                }
            }
            if call {
                PixelIcon(kind: .call, dot: dot, color: LcdTheme.ink.opacity(pet.isCalling ? 1 : 0.13))
                    .frame(maxWidth: .infinity)
            }
        }
        .frame(height: dot * 13)
    }

    private func icon(_ menu: VPetMenu) -> some View {
        let picked = pet.cursor == menu
        return PixelIcon(
            kind: PixelIconKind(menu),
            dot: dot,
            color: picked ? LcdTheme.light : LcdTheme.ink.opacity(pet.needs.contains(menu) ? 0.95 : 0.3)
        )
        .padding(dot * 1.5)
        .background(picked ? LcdTheme.ink : .clear, in: RoundedRectangle(cornerRadius: dot))
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .contentShape(Rectangle())
    }
}

/// 液晶の まんなか
struct VPetStage: View {
    let pet: VPet
    let date: Date
    let colorMode: LcdColorMode
    let dot: CGFloat
    let dark: Bool

    var body: some View {
        GeometryReader { geo in
            ZStack {
                dark ? LcdTheme.ink : Color.clear
                content(geo.size)
                if let frame = pet.flushFrame(at: date) { FlushWave(frame: frame, dot: dot) }
                if let note = pet.activeNote(at: date) ?? (pet.justEvolved ? "すがたが かわった！" : nil) {
                    label(note)
                        .foregroundStyle(LcdTheme.light)
                        .padding(.horizontal, dot * 4)
                        .padding(.vertical, dot)
                        .background(LcdTheme.ink)
                        .position(x: geo.size.width / 2, y: dot * 5.5)
                }
            }
            .frame(width: geo.size.width, height: geo.size.height)
        }
        .foregroundStyle(LcdTheme.ink)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(summary)
    }

    @ViewBuilder
    private func content(_ size: CGSize) -> some View {
        switch pet.phase {
        case .waiting: waiting(size)
        case .gone: gone
        case .moved: moved
        case .alive:
            switch pet.screen {
            case .home: home(size)
            case .food: food
            case .status: status
            case .game: game(size)
            }
        }
    }

    private func label(_ text: String, scale: CGFloat = 1) -> some View {
        Text(text)
            .font(.system(size: dot * 6.4 * scale, weight: .black, design: .rounded))
            .lineLimit(1)
            .minimumScaleFactor(0.6)
    }

    private func waiting(_ size: CGSize) -> some View {
        VStack(spacing: dot * 2) {
            VPetSprite(stage: .egg, colorMode: colorMode, size: min(size.height * 0.62, dot * 34))
            label("Bで たまごを もらう")
        }
    }

    private var gone: some View {
        VStack(spacing: dot * 2.5) {
            PixelIcon(kind: .star, dot: dot * 1.7)
            label("おほしさまに なった")
            label("\(pet.ageDays)さい・Bで つぎの たまご", scale: 0.85)
        }
        .padding(.horizontal, dot * 3)
    }

    private var moved: some View {
        VStack(spacing: dot * 2.5) {
            PixelIcon(kind: .home, dot: dot * 1.7)
            label("はこにわへ ひっこした")
            label("Bで つぎの たまご", scale: 0.85)
        }
        .padding(.horizontal, dot * 3)
    }

    private func home(_ size: CGSize) -> some View {
        let height = min(size.height * 0.86, dot * 46)
        let ink = dark ? LcdTheme.light : LcdTheme.ink
        return ZStack(alignment: .bottom) {
            if dark {
                PixelIcon(kind: .sleep, dot: dot * 1.6, color: ink)
                    .frame(maxHeight: .infinity)
            } else {
                if pet.asleep || pet.sick || pet.stage == .egg {
                    VPetSprite(stage: pet.stage, colorMode: colorMode, size: height)
                } else {
                    VPetWalker(stage: pet.stage, colorMode: colorMode, height: height, from: date)
                }
                HStack(alignment: .bottom, spacing: dot * 1.5) {
                    Spacer()
                    ForEach(0 ..< pet.poop, id: \.self) { _ in
                        PixelIcon(kind: .poop, dot: dot)
                    }
                }
                .padding(dot * 2)
            }
        }
        .frame(width: size.width, height: size.height, alignment: .bottom)
        .overlay(alignment: .topTrailing) {
            VStack(spacing: dot * 2) {
                if pet.asleep, !dark { PixelIcon(kind: .sleep, dot: dot) }
                if pet.sick { PixelIcon(kind: .sick, dot: dot * 1.5, color: ink) }
            }
            .padding(dot * 3)
        }
    }

    private var food: some View {
        VStack(alignment: .leading, spacing: dot * 3) {
            choice("ごはん", hearts: pet.hunger, picked: !pet.snackSelected)
            choice("おやつ", hearts: pet.mood, picked: pet.snackSelected)
        }
        .padding(.top, dot * 3)
    }

    private func choice(_ text: String, hearts: Int, picked: Bool) -> some View {
        HStack(spacing: dot * 3) {
            label("▶").opacity(picked ? 1 : 0)
            label(text)
            HeartRow(count: hearts, dot: dot * 0.8)
        }
    }

    private func row(_ name: String, @ViewBuilder _ value: () -> some View) -> some View {
        HStack {
            label(name)
            Spacer(minLength: dot * 2)
            value()
        }
    }

    private var status: some View {
        VStack(spacing: dot * 3) {
            switch pet.statusPage {
            case 0:
                label(pet.stage.displayName, scale: 1.1)
                row("ねんれい") { label("\(pet.ageDays)さい") }
                row("おもさ") { label("\(pet.weight)g") }
            case 1:
                row("おなか") { HeartRow(count: pet.hunger, dot: dot) }
                row("ごきげん") { HeartRow(count: pet.mood, dot: dot) }
            case 3:
                PixelIcon(kind: .home, dot: dot * 1.4)
                label(pet.grade < .adult ? "おとなに なったら" : "アプリの メニューから")
                label("はこにわへ ひっこせる")
            default:
                row("しつけ") {
                    HStack(spacing: dot) {
                        ForEach(0 ..< 5, id: \.self) { index in
                            Rectangle()
                                .fill(LcdTheme.ink.opacity(pet.discipline >= (index + 1) * 20 ? 1 : 0.18))
                                .frame(width: dot * 4, height: dot * 6)
                        }
                    }
                }
                row("とっくん") { label("\(pet.training)かい") }
                row("だい") { label("\(pet.generation)だいめ") }
            }
        }
        .padding(.horizontal, dot * 6)
    }

    private func game(_ size: CGSize) -> some View {
        let play = pet.game ?? VPetGame()
        return VStack(spacing: dot * 1.5) {
            HStack(spacing: dot * 6) {
                label("A◀").opacity(play.isOver ? 0 : 1)
                VPetSprite(
                    stage: pet.stage,
                    colorMode: colorMode,
                    size: min(size.height * 0.62, dot * 34),
                    step: play.round,
                    facingRight: play.facedRight ?? false
                )
                label("▶B").opacity(play.isOver ? 0 : 1)
            }
            label(gameText(play), scale: 0.95)
        }
        .padding(.top, dot * 2)
    }

    private func gameText(_ play: VPetGame) -> String {
        let score = "\(play.wins)/\(play.round)"
        if play.isOver { return "\(play.wins >= 2 ? "かち" : "まけ") \(score)" }
        if play.round == 0 { return "どっちを むく？" }
        return "\(play.lastHit ? "あたり！" : "はずれ") \(score)"
    }

    private var summary: String {
        switch pet.phase {
        case .waiting: return "たまごを もらえます"
        case .gone: return "おほしさまに なりました。\(pet.ageDays)さい"
        case .moved: return "はこにわへ ひっこしました"
        case .alive:
            let needs = pet.needs.map(\.title).joined(separator: "、")
            return "\(pet.stage.displayName)。おなか \(pet.hunger)、ごきげん \(pet.mood)。"
                + (needs.isEmpty ? "" : "いる お世話：\(needs)")
        }
    }
}

/// 水で ながす（右から 左へ）
private struct FlushWave: View {
    let frame: Int
    let dot: CGFloat

    var body: some View {
        Canvas { ctx, size in
            let left = size.width * (1 - CGFloat(frame + 1) / 4)
            let unit = dot * 2
            for row in 0 ..< Int(size.height / unit) + 1 {
                let jitter = CGFloat([0, 1, 2, 1][row % 4]) * unit
                for (offset, alpha) in [(CGFloat(0), 0.9), (3, 0.5), (6, 0.25)] {
                    let rect = CGRect(x: left + jitter + offset * unit, y: CGFloat(row) * unit, width: unit * 2, height: unit)
                    ctx.fill(Path(rect), with: .color(LcdTheme.ink.opacity(alpha)))
                }
            }
        }
    }
}
