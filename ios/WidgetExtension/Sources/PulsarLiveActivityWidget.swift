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
            VStack(spacing: 8) {
                liveLCDStrip(state: context.state, height: 74)
                HStack(spacing: 20) {
                    PendulumPhysicalButton(intent: FeedPetIntent(), letter: "A", size: 26)
                    PendulumPhysicalButton(intent: TrainPetIntent(), letter: "B", size: 26)
                    PendulumPhysicalButton(intent: CleanPetIntent(), letter: "C", size: 26)
                }
            }
            .padding(12)
            .activityBackgroundTint(PendulumTheme.shellBottom)
            .activitySystemActionForegroundColor(PendulumTheme.frameOrange)
            .widgetURL(PulsarConstants.deepLinkURL)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Text("PENDULUM")
                        .font(.system(size: 9, weight: .black, design: .monospaced))
                        .tracking(1.4)
                        .foregroundStyle(PendulumTheme.cageMetal)
                        .padding(.leading, 6)
                }

                DynamicIslandExpandedRegion(.trailing) {
                    Text("P:\(context.state.power)")
                        .font(.system(size: 10, weight: .black, design: .monospaced))
                        .foregroundStyle(PendulumTheme.frameOrange)
                        .padding(.trailing, 6)
                }

                DynamicIslandExpandedRegion(.bottom) {
                    VStack(spacing: 8) {
                        liveLCDStrip(state: context.state, height: 66)
                        HStack(spacing: 22) {
                            PendulumPhysicalButton(intent: FeedPetIntent(), letter: "A", size: 24)
                            PendulumPhysicalButton(intent: TrainPetIntent(), letter: "B", size: 24)
                            PendulumPhysicalButton(intent: CleanPetIntent(), letter: "C", size: 24)
                        }
                    }
                }
            } compactLeading: {
                compactLCDTile(state: context.state, size: 22)
            } compactTrailing: {
                Text("P:\(context.state.power)")
                    .font(.system(size: 10.5, weight: .black, design: .monospaced))
                    .foregroundStyle(PendulumTheme.cageMetal)
            } minimal: {
                compactLCDTile(state: context.state, size: 20)
            }
            .widgetURL(PulsarConstants.deepLinkURL)
            .keylineTint(PendulumTheme.frameOrange)
        }
    }

    private func compactLCDTile(state: PulsarLiveActivityAttributes.ContentState, size: CGFloat) -> some View {
        let pose = PulsarWalkPose.forStep(state.walkStep)
        return ZStack {
            RoundedRectangle(cornerRadius: 5)
                .fill(LinearGradient(
                    colors: [PendulumTheme.lcdLight, PendulumTheme.lcdDark],
                    startPoint: .top,
                    endPoint: .bottom
                ))
                .frame(width: size + 4, height: size + 2)
                .overlay(RoundedRectangle(cornerRadius: 5).stroke(PendulumTheme.frameOrange, lineWidth: 1.2))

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
                        PixelBitmapIcon(kind: .call, pixelSize: 1.3, active: state.needsClean || state.hunger <= 1)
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
        .clipShape(RoundedRectangle(cornerRadius: 5))
        .overlay(RoundedRectangle(cornerRadius: 5).stroke(PendulumTheme.frameOrange, lineWidth: 2))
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
            PixelBitmapIcon(kind: .heart, pixelSize: 2, active: true)
        }
    }
}
