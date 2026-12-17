import PENWorldCore
import SwiftUI
import UIKit

/// アプリ起動中限定：Dynamic Island のフチの上をドットモンスターがトコトコ歩いて覗き込む演出
struct IslandTopWalkerView: View {
    let stage: PulsarEvolutionStage
    let colorMode: PendulumLCDColorMode

    var body: some View {
        TimelineView(.periodic(from: .now, by: 0.45)) { context in
            let tick = Int(context.date.timeIntervalSince1970 / 0.45)
            let cycle = tick % 20
            // 0..9: 左→右へ移動 / 10..19: 右→左へ移動
            let goingRight = cycle < 10
            let progress = goingRight ? Double(cycle) / 9.0 : Double(19 - cycle) / 9.0
            let offsetX = (progress - 0.5) * 96.0
            let useWalk = (tick % 2 == 1)
            let hopY: CGFloat = (tick % 5 == 0) ? -4.0 : 0.0
            let resName = useWalk ? stage.walkResourceName : stage.idleResourceName

            VStack {
                ZStack {
                    if let url = Bundle.main.url(forResource: resName, withExtension: "png"),
                       let uiImg = UIImage(contentsOfFile: url.path)
                    {
                        if colorMode == .monochrome {
                            Image(uiImage: uiImg)
                                .renderingMode(.template)
                                .interpolation(.none)
                                .resizable()
                                .scaledToFit()
                                .foregroundStyle(Color(red: 0.72, green: 0.84, blue: 0.62))
                                .frame(width: 24, height: 24)
                                .scaleEffect(x: goingRight ? -1 : 1, y: 1)
                        } else {
                            Image(uiImage: uiImg)
                                .interpolation(.none)
                                .resizable()
                                .scaledToFit()
                                .frame(width: 24, height: 24)
                                .scaleEffect(x: goingRight ? -1 : 1, y: 1)
                        }
                    }
                }
                .offset(x: offsetX, y: hopY)
                .animation(.linear(duration: 0.42), value: tick)
                .padding(.top, 2)

                Spacer()
            }
            .frame(maxWidth: .infinity)
            .ignoresSafeArea(edges: .top)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
    }
}
