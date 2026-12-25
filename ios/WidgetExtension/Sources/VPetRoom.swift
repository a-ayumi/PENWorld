import AppIntents
import PENWorldCore
import SwiftUI

/// すみかの 景色（ウィジェットの 背景 いっぱい）
struct HomeScenery: View {
    let entry: VPetEntry

    var body: some View {
        let pet = entry.pet
        GeometryReader { geo in
            ZStack {
                if let image = PetArt.image(pet.phase == .waiting ? VPetFamily.forest.homeImage : pet.family.homeImage) {
                    Image(uiImage: image)
                        .interpolation(.none)
                        .resizable()
                        .scaledToFill()
                        .frame(width: geo.size.width, height: geo.size.height, alignment: .bottom)
                }
                Color(red: 0.24, green: 0.25, blue: 0.52).opacity(shade)
            }
            .clipped()
        }
        .modifier(MonoScreen(enabled: entry.colorMode == .monochrome))
    }

    /// 夜は 暗く・夕がたは すこし
    private var shade: Double {
        if entry.pet.phase != .alive { return 0.45 }
        if entry.pet.asleep { return 0.5 }
        let hour = Calendar.current.component(.hour, from: entry.date)
        return hour >= 19 || hour < 6 ? 0.28 : 0
    }
}

/// 背景が すける 時の 景色：空は 無く、山・木・家の でこぼこが そのまま ふちに なる
struct CutScenery: View {
    let entry: VPetEntry
    let wide: Bool

    var body: some View {
        let pet = entry.pet
        let hour = Calendar.current.component(.hour, from: entry.date)
        let family = pet.phase == .waiting ? VPetFamily.forest : pet.family
        if let image = PetArt.image(family.cutImage(wide: wide, night: pet.asleep || hour >= 19 || hour < 6)) {
            Image(uiImage: image)
                .interpolation(.none)
                .resizable()
                .keepsColor()
                .scaledToFit()
                .modifier(MonoScreen(enabled: entry.colorMode == .monochrome))
                .accessibilityHidden(true)
        }
    }
}

/// 景色の 上の ペット。さわると なでる
struct VPetRoom: View {
    let pet: VPet
    let date: Date
    let colorMode: LcdColorMode
    /// 1 ドットの 大きさ
    let dot: CGFloat
    /// 足もとを 上げる（ドット）
    var lift: CGFloat = 0
    /// ウィジェットの ふちまでの すきま（はしごは ふちまで のびる）
    var inset: CGFloat = 0
    /// 部屋の はば → はしごの 場所
    var ladder: (CGFloat) -> CGFloat = { $0 / 2 }
    /// 色が ぬける 表示の 時：動く 絵（文字）を やめて 色の のこる 絵に する
    var still = false

    var body: some View {
        GeometryReader { geo in
            touchable(geo.size)
                .overlay(alignment: .topLeading) { if hasLadder { ladderKey(geo.size) } }
                .overlay(alignment: .topLeading) { if pet.phase == .alive, pet.form != nil, marks.isEmpty { gauges } }
                .overlay(alignment: .top) { noteView }
        }
        .modifier(MonoScreen(enabled: colorMode == .monochrome))
        .environment(\.colorScheme, .dark)
    }

    @ViewBuilder
    private func touchable(_ size: CGSize) -> some View {
        let picture = content(size)
            .frame(width: size.width, height: size.height, alignment: .bottom)
            .contentShape(Rectangle())
        if pet.phase == .alive {
            Button(intent: VPetKeyIntent(pet.isUp ? .ladder : .pat)) { picture }
                .buttonStyle(.plain)
                .accessibilityLabel(summary)
                .accessibilityHint(pet.isUp ? "さわると よびもどします" : "さわると なでます")
        } else {
            picture
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(summary)
        }
    }

    @ViewBuilder
    private func content(_ size: CGSize) -> some View {
        switch pet.phase {
        case .waiting: seeds(size, icon: nil)
        case .gone: seeds(size, icon: .star)
        case .moved: seeds(size, icon: .home)
        case .alive:
            switch pet.screen {
            case .status: StatusCard(pet: pet, dot: dot)
            case .game: game(size)
            case .home, .food: home(size)
            }
        }
    }

    private func seeds(_ size: CGSize, icon: PixelIconKind?) -> some View {
        VStack(spacing: dot * 2) {
            if let icon { chip([icon]) }
            HStack(spacing: 0) {
                ForEach(pet.offers, id: \.self) { family in
                    VPetSprite(sheet: family.seedImage, height: min(size.width / 3.1, size.height * 0.62))
                        .frame(maxWidth: .infinity)
                }
            }
        }
        .frame(maxHeight: .infinity)
    }

    // MARK: - ふだん

    private func petHeight(_ size: CGSize) -> CGFloat {
        min(size.height * 0.8, dot * 68)
    }

    /// はしごは ふだんの 画面だけ（たねの うちは まだ のぼれない）
    private var hasLadder: Bool {
        pet.phase == .alive && pet.form != nil && pet.screen == .home
    }

    private func home(_ size: CGSize) -> some View {
        let height = petHeight(size)
        let active = pet.activeAct(at: date)
        return ZStack(alignment: .bottom) {
            if hasLadder {
                // 小さい 大きさは キーの すぐ うしろまで（草の 線が 低いので、うかない ように）
                let foot = size.width < 150 ? -dot * 4 : dot * 5
                Ladder(dot: dot)
                    .frame(height: size.height + inset - dot * lift - foot)
                    .padding(.bottom, foot)
                    .offset(x: ladder(size.width) - size.width / 2)
            }
            if pet.noise > 0 { NoiseField(amount: pet.noise, sweep: nil, dot: dot) }
            if active?.act == .clean { NoiseField(amount: 3, sweep: active?.beat, dot: dot) }
            resident(size, height, active)
                .overlay(alignment: .top) { if let active { effect(active.act, active.beat) } }
                .overlay(alignment: .bottom) { if pet.tucked,
                                                  !pet.isUp { Blanket(dot: dot, color: blanketColor).offset(y: dot * 2) }
                }
        }
        .padding(.bottom, dot * lift)
        .frame(width: size.width, height: size.height, alignment: .bottom)
        .overlay(alignment: .topTrailing) { if !pet.isUp { bubble } }
    }

    /// いまの すがた（屋根裏に いる 間は いない）
    @ViewBuilder
    private func resident(_ size: CGSize, _ height: CGFloat, _ active: VPetMotion?) -> some View {
        if let active, active.act == .climb || active.act == .descend {
            let rise = climbHeight(active)
            VPetSprite(sheet: pet.sheet, frame: active.frame, height: height)
                .offset(x: rise > 0 ? ladder(size.width) - size.width / 2 : 0, y: -rise * size.height)
        } else if pet.isUp {
            EmptyView()
        } else if let active {
            VPetSprite(
                sheet: pet.sheet,
                frame: active.frame,
                height: height,
                flipped: active.act == .refuse && active.beat == 1
            )
            .offset(y: active.frame == .jump ? -dot * 5 : 0)
        } else if pet.asleep {
            VPetSprite(sheet: pet.sheet, frame: .sleep, height: height)
        } else if pet.sick {
            VPetSprite(sheet: pet.sheet, frame: .worry, height: height)
        } else {
            walker(height)
        }
    }

    /// はしごの どこに いるか（0 = 地面・1 = 見えなく なる）
    private func climbHeight(_ motion: VPetMotion) -> CGFloat {
        let steps: [CGFloat] = motion.act == .climb ? [0.12, 0.42, 0.78] : [0.7, 0.35, 0.08, 0]
        return steps[min(motion.beat, steps.count - 1)]
    }

    private func ladderKey(_ size: CGSize) -> some View {
        let width = max(28, dot * (Ladder.columns + 4))
        // 下の ほうは ペットが 前に いるので、上の 半分だけ 押せる
        return Button(intent: VPetKeyIntent(.ladder)) { Color.white.opacity(0.001).contentShape(Rectangle()) }
            .buttonStyle(.plain)
            .frame(width: width, height: size.height * 0.5 + inset)
            .offset(x: ladder(size.width) - width / 2, y: -inset)
            .accessibilityLabel(pet.title(of: .ladder))
    }

    @ViewBuilder
    private func walker(_ height: CGFloat) -> some View {
        let font = pet.form.map { pet.needs.isEmpty ? $0.walkFont : $0.careFont } ?? pet.family.seedFont
        if VPetTicker.exists(font), !still {
            VPetTicker(font: font, height: height * 72 / PetArt.cell.height, from: date)
        } else {
            VPetSprite(sheet: pet.sheet, frame: pet.needs.isEmpty || pet.form == nil ? .idle : .hungry, height: height)
        }
    }

    /// 食べもの・ハート・きらきら
    @ViewBuilder
    private func effect(_ act: VPetAct, _ beat: Int) -> some View {
        switch act {
        case .eat:
            if beat < 4 {
                PixelIcon(kind: foodIcon, dot: dot * (beat < 2 ? 1.6 : 1.1), color: Color(red: 1, green: 0.86, blue: 0.6))
                    .offset(x: dot * 26, y: dot * (22 + CGFloat(beat) * 4))
            }
        case .glad, .heal:
            ForEach(0 ..< 3, id: \.self) { index in
                PixelIcon(kind: act == .heal ? .heal : .heart, dot: dot, color: Color(red: 1, green: 0.5, blue: 0.62))
                    .opacity(beat >= index ? 1 : 0)
                    .offset(x: dot * CGFloat([-24, 20, 2][index]), y: dot * CGFloat([18, 12, 4][index] - beat * 3))
            }
        case .refuse, .sad, .clean, .climb, .descend: EmptyView()
        }
    }

    private var foodIcon: PixelIconKind {
        VPetFood.allCases.first { $0.axis == pet.fuel }.map(PixelIconKind.init) ?? .meat
    }

    private var blanketColor: Color {
        switch pet.family {
        case .forest: Color(red: 0.72, green: 0.33, blue: 0.26)
        case .volcano: Color(red: 0.86, green: 0.52, blue: 0.22)
        case .cat: Color(red: 0.55, green: 0.42, blue: 0.75)
        case .machine: Color(red: 0.36, green: 0.52, blue: 0.62)
        case .bird: Color(red: 0.36, green: 0.60, blue: 0.80)
        case .water: Color(red: 0.22, green: 0.56, blue: 0.66)
        case .monster: Color(red: 0.42, green: 0.62, blue: 0.42)
        default: KeyPalette.rgb(pet.family.pack.flatMap { Int($0.family.blanket, radix: 16) } ?? 0x8A4A5C)
        }
    }

    /// 右上：ほしがって いる もの・ねむり・ぐあい
    @ViewBuilder
    private var bubble: some View {
        if pet.asleep {
            PixelIcon(kind: .sleep, dot: dot * 1.2)
        } else if pet.sick {
            PixelIcon(kind: .heal, dot: dot * 1.2, color: Color(red: 1, green: 0.42, blue: 0.36))
        } else if let wish = pet.wish {
            PixelIcon(kind: wish.food.map(PixelIconKind.init) ?? (wish == .play ? .train : .hand), dot: dot * 1.2, color: .black)
                .padding(dot * 3)
                .background(.white, in: RoundedRectangle(cornerRadius: dot * 5))
        }
    }

    private var gauges: some View {
        HStack(spacing: dot * 3) {
            PixelIcon(kind: .food, dot: dot * 0.8)
            SignalBars(count: pet.hunger, unit: dot)
            PixelIcon(kind: .heart, dot: dot * 0.9).padding(.leading, dot)
            SignalBars(count: pet.mood, unit: dot)
        }
        .padding(.horizontal, dot * 3.5)
        .padding(.vertical, dot * 2.5)
        .background(.black.opacity(0.45), in: RoundedRectangle(cornerRadius: dot * 4))
        .contentShape(Rectangle())
        .overlay {
            Button(intent: VPetKeyIntent(.status)) { Color.white.opacity(0.001) }.buttonStyle(.plain).accessibilityLabel("ようす")
        }
    }

    /// お知らせの 絵（出て いる 間は 目もりの かわり）
    private var marks: [VPetMark] {
        pet.phase == .alive ? pet.activeMarks(at: date) : []
    }

    @ViewBuilder
    private var noteView: some View {
        if !marks.isEmpty { chip(marks.map(PixelIconKind.init)).allowsHitTesting(false) }
    }

    private func chip(_ icons: [PixelIconKind]) -> some View {
        HStack(spacing: dot * 3) {
            ForEach(icons.indices, id: \.self) { PixelIcon(kind: icons[$0], dot: dot) }
        }
        .padding(.horizontal, dot * 4)
        .frame(height: dot * 13)
        .background(.black.opacity(0.6), in: RoundedRectangle(cornerRadius: dot * 4))
    }

    // MARK: - とっくん

    private func game(_ size: CGSize) -> some View {
        // しるしの 下に おさまる 大きさ
        let height = min(petHeight(size) * 0.86, size.height - dot * (28 + lift))
        let active = pet.activeAct(at: date)
        let play = pet.game
        let showing = play?.isShowing(at: date) ?? false
        return ZStack(alignment: .bottom) {
            VPetSprite(
                sheet: pet.sheet,
                frame: active?.frame ?? (showing ? .attack : (play?.input.count ?? 0) % 2 == 0 ? .idle : .jump),
                height: height
            )
        }
        .padding(.bottom, dot * lift)
        .frame(width: size.width, height: size.height, alignment: .bottom)
        .overlay(alignment: .top) {
            HStack(spacing: dot * 2) {
                ForEach(play?.pattern.indices ?? 0 ..< 0, id: \.self) { index in
                    slot(play, index, showing: showing)
                }
            }
            .padding(.top, dot * 14)
        }
        .overlay(alignment: .topTrailing) {
            // 目 = おぼえる / 手 = 同じ 順に おす
            if play?.isOver == false, marks.isEmpty { chip([showing ? .eye : .hand]) }
        }
    }

    private func slot(_ play: VPetGame?, _ index: Int, showing: Bool) -> some View {
        var kind = PixelIconKind.hidden
        var color = Color(red: 0.10, green: 0.16, blue: 0.22)
        if let play {
            if showing {
                kind = PixelIconKind(play.pattern[index])
            } else if index < play.input.count {
                let hit = play.input[index] == play.pattern[index]
                kind = hit ? PixelIconKind(play.pattern[index]) : .miss
                color = hit ? Color(red: 0.10, green: 0.42, blue: 0.32) : Color(red: 0.62, green: 0.16, blue: 0.16)
            }
        }
        return PixelIcon(kind: kind, dot: dot * 1.5)
            .frame(width: dot * 19, height: dot * 17)
            .background(color, in: RoundedRectangle(cornerRadius: dot * 3))
    }

    private var summary: String {
        switch pet.phase {
        case .waiting: return "ほしのたねを えらべます"
        case .gone: return "\(pet.name)は おほしさまに なりました。\(pet.ageDays)さい"
        case .moved: return "はこにわへ ひっこしました"
        case .alive:
            let needs = pet.needs.map(\.title).joined(separator: "、")
            return "\(pet.name)。" + (pet.isUp ? "屋根裏に います。" : "") + "おなか \(pet.hunger)、きげん \(pet.mood)。" +
                (needs.isEmpty ? "" : "いる お世話：\(needs)")
        }
    }
}
