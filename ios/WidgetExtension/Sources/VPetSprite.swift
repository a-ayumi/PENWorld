import PENWorldCore
import SwiftUI
import UIKit

/// ペットの 絵。`walking` の 時は 1 秒ごとに 動く フォント（タイマーの 数字が 絵に なって いる）で 歩かせる
struct VPetSprite: View {
    let stage: PulsarEvolutionStage
    let colorMode: LcdColorMode
    let size: CGFloat
    var step = 0
    var facingRight = false
    var ink = LcdTheme.ink
    var paper = LcdTheme.light

    var body: some View {
        let name = step % 2 == 1 ? stage.walkResourceName : stage.idleResourceName
        if let url = Bundle.main.url(forResource: name, withExtension: "png"), let image = UIImage(contentsOfFile: url.path) {
            let mono = colorMode == .monochrome
            // モノクロは 液晶の 色の こい・うすいで（顔が 見えるように ぬりつぶさない）
            Image(uiImage: image)
                .interpolation(.none)
                .resizable()
                .scaledToFit()
                .grayscale(mono ? 1 : 0)
                .contrast(mono ? 1.5 : 1)
                .colorMultiply(mono ? paper : .white)
                .frame(width: size, height: size)
                .scaleEffect(x: facingRight ? -1 : 1, y: 1)
        } else {
            PixelIcon(kind: .star, dot: size / 9, color: ink)
        }
    }
}

struct VPetWalker: View {
    let stage: PulsarEvolutionStage
    let colorMode: LcdColorMode
    let height: CGFloat
    let from: Date

    var body: some View {
        let font = stage.walkFontName(colorMode: colorMode)
        let width = height * (160.0 / 72.0)
        if UIFont(name: font, size: height) != nil {
            Text(
                timerInterval: from ... from.addingTimeInterval(3600),
                pauseTime: nil,
                countsDown: false,
                showsHours: false
            )
            .font(.custom(font, size: height))
            .lineLimit(1)
            .multilineTextAlignment(.trailing)
            .frame(width: width * 4, height: height, alignment: .trailing)
            .frame(width: width, height: height, alignment: .trailing)
            .clipped()
        } else {
            VPetSprite(stage: stage, colorMode: colorMode, size: height)
        }
    }
}
