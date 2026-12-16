import ActivityKit
import AppIntents
import PENWorldCore
import SwiftUI
import UIKit
import WidgetKit

struct PulsarLiveActivityWidget: Widget {
    private let store = PulsarSnapshotStore()

    var body: some WidgetConfiguration {
        ActivityConfiguration(for: PulsarLiveActivityAttributes.self) { context in
            // ロック画面：ペンデュラム液晶バー＋物理 A/B/C ボタン
            VStack(spacing: 8) {
                liveLCDStrip(state: context.state, height: 74)
                HStack(spacing: 24) {
                    PendulumPhysicalButton(intent: FeedPetIntent(), style: .buttonA(size: 30))
                    PendulumPhysicalButton(intent: TrainPetIntent(), style: .buttonB(size: 30))
                    PendulumPhysicalButton(intent: CleanPetIntent(), style: .buttonC(size: 30))
                }
            }
            .padding(12)
            .activityBackgroundTint(PendulumTheme.shellBottom)
            .activitySystemActionForegroundColor(PendulumTheme.accentGold)
            .widgetURL(PulsarConstants.deepLinkURL)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Text("PENDULUM")
                        .font(.system(size: 9, weight: .black, design: .monospaced))
                        .tracking(1.2)
                        .foregroundStyle(PendulumTheme.accentGold)
                        .padding(.leading, 6)
                }

                DynamicIslandExpandedRegion(.trailing) {
                    HStack(spacing: 4) {
                        Image(systemName: "bolt.fill")
                            .font(.system(size: 9, weight: .black))
                        Text("\(context.state.power)")
                            .font(.system(size: 10, weight: .black, design: .monospaced))
                    }
                    .foregroundStyle(PendulumTheme.accentGold)
                    .padding(.trailing, 6)
                }

                DynamicIslandExpandedRegion(.bottom) {
                    VStack(spacing: 8) {
                        liveLCDStrip(state: context.state, height: 66)
                        HStack(spacing: 26) {
                            PendulumPhysicalButton(intent: FeedPetIntent(), style: .buttonA(size: 28))
                            PendulumPhysicalButton(intent: TrainPetIntent(), style: .buttonB(size: 28))
                            PendulumPhysicalButton(intent: CleanPetIntent(), style: .buttonC(size: 28))
                        }
                    }
                }
            } compactLeading: {
                // カメラ左側：ミニ液晶タイル内に歩くドット絵モンスター
                compactLCDTile(state: context.state, size: 22)
            } compactTrailing: {
                // カメラ右側：ハート＋パワー記号のみ（文字化けゼロ）
                HStack(spacing: 4) {
                    Image(systemName: context.state.needsClean ? "exclamationmark.triangle.fill" : "bolt.fill")
                        .font(.system(size: 10, weight: .black))
                        .foregroundStyle(PendulumTheme.accentGold)
                    Text("\(context.state.power)")
                        .font(.system(size: 11, weight: .black, design: .monospaced))
                        .foregroundStyle(.white)
                }
            } minimal: {
                compactLCDTile(state: context.state, size: 20)
            }
            .widgetURL(PulsarConstants.deepLinkURL)
            .keylineTint(PendulumTheme.accentGold)
        }
    }

    private func compactLCDTile(state: PulsarLiveActivityAttributes.ContentState, size: CGFloat) -> some View {
        let pose = PulsarWalkPose.forStep(state.walkStep)
        return ZStack {
            RoundedRectangle(cornerRadius: 6)
                .fill(LinearGradient(
                    colors: [PendulumTheme.lcdLight, PendulumTheme.lcdDark],
                    startPoint: .top,
                    endPoint: .bottom
                ))
                .frame(width: size + 4, height: size + 2)
                .overlay(RoundedRectangle(cornerRadius: 6).stroke(PendulumTheme.cageSilver.opacity(0.6), lineWidth: 1))

            petSprite(state: state, size: size, pose: pose)
                .offset(y: CGFloat(pose.hopY) * 0.4)
        }
    }

    private func liveLCDStrip(state: PulsarLiveActivityAttributes.ContentState, height: CGFloat) -> some View {
        let pose = PulsarWalkPose.forStep(state.walkStep)
        return GeometryReader { geo in
            ZStack {
                LinearGradient(colors: [PendulumTheme.lcdLight, PendulumTheme.lcdDark], startPoint: .top, endPoint: .bottom)
                PendulumLCDBackgroundPattern(compact: true)

                VStack(spacing: 0) {
                    HStack {
                        Text(state.hungerHearts)
                            .font(.system(size: 9, weight: .black, design: .monospaced))
                            .foregroundStyle(PendulumTheme.lcdInk)
                        Spacer()
                        Image(systemName: state.weather.sfSymbol)
                            .font(.system(size: 9, weight: .black))
                            .foregroundStyle(PendulumTheme.lcdInk.opacity(0.75))
                    }
                    .padding(.horizontal, 8)
                    .padding(.top, 4)

                    Spacer()
                }

                let spriteSize = height * 0.62
                let groundY = height * 0.77
                ZStack(alignment: .topTrailing) {
                    petSprite(state: state, size: spriteSize, pose: pose)
                    Text(state.needsClean ? "!" : state.activityMark)
                        .font(.system(size: 10, weight: .black, design: .monospaced))
                        .foregroundStyle(PendulumTheme.lcdInk)
                        .offset(x: 8, y: -2)
                }
                .position(
                    x: geo.size.width / 2 + CGFloat(pose.offsetX) * (geo.size.width * 0.50),
                    y: groundY - spriteSize * 0.44 + CGFloat(pose.hopY)
                )
            }
        }
        .frame(height: height)
        .clipShape(RoundedRectangle(cornerRadius: 8))
        .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.black.opacity(0.65), lineWidth: 2.5))
    }

    @ViewBuilder
    private func petSprite(state: PulsarLiveActivityAttributes.ContentState, size: CGFloat, pose: PulsarWalkPose) -> some View {
        let chosenData: Data? = if pose.useWalkFrame, let walkPNG = state.petSpriteWalkPNG {
            walkPNG
        } else if let idlePNG = state.petSpritePNG {
            idlePNG
        } else if !state.spriteKey.isEmpty {
            store.loadSpriteData(for: state.spriteKey)
        } else {
            nil
        }

        if let data = chosenData, let uiImg = UIImage(data: data) {
            Image(uiImage: uiImg)
                .interpolation(.none)
                .resizable()
                .scaledToFit()
                .frame(width: size, height: size)
                .scaleEffect(x: pose.facingRight ? -1 : 1, y: 1)
        } else {
            Image(systemName: "pawprint.fill")
                .font(.system(size: size * 0.6, weight: .black))
                .foregroundStyle(PendulumTheme.lcdInk)
                .frame(width: size, height: size)
        }
    }
}
