import AppIntents
import PENWorldCore
import SwiftUI

/// 屋根裏の 道具：Dynamic Island を、ウィジェットの はしごの 上に ある 部屋に 見たてる
enum Attic {
    static let lamp = Color(red: 1, green: 0.80, blue: 0.42)
    static let dark = Color(red: 0.17, green: 0.17, blue: 0.27)
    static let wood = Color(red: 0.47, green: 0.31, blue: 0.20)
    static let beam = Color(red: 0.30, green: 0.19, blue: 0.13)
}

/// ウィジェットの 上の はしから 下りて くる はしご（上は 切れて 見える）
struct Ladder: View {
    static let columns: CGFloat = 11
    let dot: CGFloat

    var body: some View {
        Canvas { ctx, size in
            func fill(_ x: CGFloat, _ y: CGFloat, _ width: CGFloat, _ height: CGFloat, _ color: Color) {
                ctx.fill(Path(CGRect(x: x * dot, y: y, width: width * dot, height: height)), with: .color(color))
            }
            // こい ふち → 木の 色（ドット絵と 同じ 太い ふち）
            var y = size.height - dot * 6
            while y > -dot * 4 {
                fill(2, y, 7, dot * 3, Self.edge)
                y -= dot * 8
            }
            for x in [0, Self.columns - 3] as [CGFloat] {
                fill(x, 0, 3, size.height, Self.edge)
                fill(x + 1, 0, 1, size.height - dot, Self.wood)
            }
            y = size.height - dot * 5
            while y > -dot * 4 {
                fill(1, y, 9, dot, Self.wood)
                y -= dot * 8
            }
        }
        .frame(width: Self.columns * dot)
        .accessibilityHidden(true)
    }

    private static let edge = Color(red: 0.20, green: 0.12, blue: 0.09)
    private static let wood = Color(red: 0.86, green: 0.62, blue: 0.36)
}

/// 十字の さんの まど。ペットが 起きて いる 間は あかりが つく
struct AtticWindow: View {
    let lit: Bool
    let size: CGFloat

    var body: some View {
        let gap = size / 9
        VStack(spacing: gap) {
            ForEach(0 ..< 2, id: \.self) { _ in
                HStack(spacing: gap) {
                    ForEach(0 ..< 2, id: \.self) { _ in Rectangle().fill(lit ? Attic.lamp : Attic.dark) }
                }
            }
        }
        .frame(width: size, height: size)
        .clipShape(RoundedRectangle(cornerRadius: size / 8))
        .accessibilityHidden(true)
    }
}

/// カメラの 左右の 小さな わく。左 = まどの 前を 歩く ペット・右 = まど か、いる お世話の 絵
/// （ペットは 左だけ：両方に 出すと 2 匹に 見える）
struct AtticTile: View {
    static let height: CGFloat = 25
    let pet: VPet
    let rightSide: Bool
    let from: Date

    var body: some View {
        Group {
            if rightSide { sign } else { resident }
        }
        .frame(height: Self.height)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(pet.isUp ? "\(pet.name)は 屋根裏に います" : "屋根裏は からっぽ")
    }

    @ViewBuilder
    private var sign: some View {
        if pet.isUp, pet.asleep {
            PixelIcon(kind: .sleep, dot: 1.7)
        } else if pet.isUp, let need = pet.needs.first {
            PixelIcon(kind: PixelIconKind(need), dot: 1.9, color: Attic.lamp)
        } else {
            AtticWindow(lit: pet.isUp, size: 19)
        }
    }

    @ViewBuilder
    private var resident: some View {
        let font = pet.form?.walkFont ?? pet.family.seedFont
        ZStack {
            AtticWindow(lit: pet.isUp && !pet.asleep, size: 19)
            if !pet.isUp {
                EmptyView()
            } else if pet.asleep || !pet.needs.isEmpty {
                VPetSprite(sheet: pet.sheet, frame: pet.asleep ? .sleep : .hungry, height: Self.height)
            } else if VPetTicker.exists(font) {
                VPetTicker(font: font, height: Self.height, from: from)
            } else {
                VPetSprite(sheet: pet.sheet, height: Self.height)
            }
        }
    }
}

/// 長押しで ひらいた 時の 部屋：まど・はり・ゆか・下へ つづく はしご
struct AtticRoom<Walker: View>: View {
    let pet: VPet
    @ViewBuilder let walker: Walker

    var body: some View {
        ZStack(alignment: .bottom) {
            HStack(spacing: 0) {
                AtticWindow(lit: pet.isUp && !pet.asleep, size: 26)
                Spacer()
                AtticWindow(lit: pet.isUp && !pet.asleep, size: 26)
            }
            .padding(.horizontal, 26)
            .padding(.bottom, 22)
            Ladder(dot: 1.4)
                .frame(height: 22)
                .frame(maxWidth: .infinity, alignment: .trailing)
                .padding(.trailing, 66)
            VStack(spacing: 0) {
                Attic.wood.frame(height: 5)
                Attic.beam.frame(height: 3)
            }
            if pet.isUp { walker.padding(.bottom, 6) }
        }
        .frame(maxWidth: .infinity)
        .frame(height: 60)
    }
}
