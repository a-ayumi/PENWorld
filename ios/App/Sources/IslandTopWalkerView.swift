import SwiftUI
import UIKit

/// アプリを ひらいて いる 間だけ：Dynamic Island の ふちの 上を ペットが 歩く
struct IslandTopWalkerView: View {
    /// ウィジェットと 同じ 絵（`WidgetExtension/Resources/Art`、1 コマ 72×68・8×2）
    let sheet: String
    let mono: Bool

    var body: some View {
        TimelineView(.periodic(from: .now, by: 0.45)) { context in
            let tick = Int(context.date.timeIntervalSince1970 / 0.45)
            let cycle = tick % 20
            // 0..9: 左→右へ移動 / 10..19: 右→左へ移動
            let goingRight = cycle < 10
            let progress = goingRight ? Double(cycle) / 9.0 : Double(19 - cycle) / 9.0
            VStack {
                if let image = Self.frame(sheet, step: tick % 2 == 1) {
                    Image(uiImage: image)
                        .interpolation(.none)
                        .resizable()
                        .frame(width: 27.5, height: 26)
                        .grayscale(mono ? 1 : 0)
                        .scaleEffect(x: goingRight ? 1 : -1, y: 1)
                        .offset(x: (progress - 0.5) * 96.0, y: tick % 5 == 0 ? -4 : 0)
                        .animation(.linear(duration: 0.42), value: tick)
                }
                Spacer()
            }
            .frame(maxWidth: .infinity)
            .ignoresSafeArea(edges: .top)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
    }

    private static func frame(_ sheet: String, step: Bool) -> UIImage? {
        guard let url = Bundle.main.url(forResource: sheet, withExtension: "png"),
              let part = UIImage(contentsOfFile: url.path)?.cgImage?
                  .cropping(to: CGRect(x: step ? 144 : 0, y: 0, width: 72, height: 68))
        else { return nil }
        return UIImage(cgImage: part)
    }
}
