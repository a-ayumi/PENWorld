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
            // ロック画面：枠なしで黒い背景の上にドット絵モンスター＋A/B/C
            HStack(spacing: 16) {
                walkingMonster(state: context.state, size: 52, travelWidth: 56)
                Spacer()
                HStack(spacing: 14) {
                    PendulumPhysicalButton(intent: FeedPetIntent(), actionLabel: "ごはん", size: 26)
                    PendulumPhysicalButton(intent: TrainPetIntent(), actionLabel: "とっくん", size: 26)
                    PendulumPhysicalButton(intent: CleanPetIntent(), actionLabel: "おそうじ", size: 26)
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
            .activityBackgroundTint(.black)
            .widgetURL(PulsarConstants.deepLinkURL)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.center) {
                    walkingMonster(state: context.state, size: 54, travelWidth: 160)
                }

                DynamicIslandExpandedRegion(.bottom) {
                    HStack(spacing: 24) {
                        PendulumPhysicalButton(intent: FeedPetIntent(), actionLabel: "ごはん", size: 26)
                        PendulumPhysicalButton(intent: TrainPetIntent(), actionLabel: "とっくん", size: 26)
                        PendulumPhysicalButton(intent: CleanPetIntent(), actionLabel: "おそうじ", size: 26)
                    }
                    .padding(.top, 4)
                }
            } compactLeading: {
                // 枠なし：黒い Dynamic Island 上にドット絵モンスターだけ
                compactMonster(state: context.state, size: 24)
            } compactTrailing: {
                // 状態マークのみ（最小限）
                Text(context.state.needsClean ? "!" : context.state.activityMark)
                    .font(.system(size: 11, weight: .black, design: .monospaced))
                    .foregroundStyle(.white.opacity(0.85))
            } minimal: {
                compactMonster(state: context.state, size: 22)
            }
            .widgetURL(PulsarConstants.deepLinkURL)
        }
    }

    private func compactMonster(state: PulsarLiveActivityAttributes.ContentState, size: CGFloat) -> some View {
        let pose = PulsarWalkPose.forStep(state.walkStep)
        return petSprite(state: state, size: size, pose: pose)
            .offset(y: CGFloat(pose.hopY) * 0.4)
    }

    private func walkingMonster(
        state: PulsarLiveActivityAttributes.ContentState,
        size: CGFloat,
        travelWidth: CGFloat
    ) -> some View {
        let pose = PulsarWalkPose.forStep(state.walkStep)
        return ZStack(alignment: .topTrailing) {
            petSprite(state: state, size: size, pose: pose)
            Text(state.needsClean ? "!" : state.activityMark)
                .font(.system(size: 10, weight: .black, design: .monospaced))
                .foregroundStyle(.white.opacity(0.85))
                .offset(x: 8, y: -2)
        }
        .offset(x: CGFloat(pose.offsetX) * travelWidth, y: CGFloat(pose.hopY))
    }

    @ViewBuilder
    private func petSprite(state: PulsarLiveActivityAttributes.ContentState, size: CGFloat, pose: PulsarWalkPose) -> some View {
        let care = store.loadCareState()
        let stage = care.evolutionStage
        let isMono = (care.colorMode == .monochrome)
        let bundledName = pose.useWalkFrame ? stage.walkResourceName : stage.idleResourceName
        let uiImage: UIImage? = if let url = Bundle.main.url(forResource: bundledName, withExtension: "png"),
                                   let bundled = UIImage(contentsOfFile: url.path)
        {
            bundled
        } else if pose.useWalkFrame, let walkPNG = state.petSpriteWalkPNG, let img = UIImage(data: walkPNG) {
            img
        } else if let idlePNG = state.petSpritePNG, let img = UIImage(data: idlePNG) {
            img
        } else if !state.spriteKey.isEmpty, let data = store.loadSpriteData(for: state.spriteKey), let img = UIImage(data: data) {
            img
        } else {
            nil
        }

        if let uiImg = uiImage {
            if isMono {
                Image(uiImage: uiImg)
                    .renderingMode(.template)
                    .interpolation(.none)
                    .resizable()
                    .scaledToFit()
                    .foregroundStyle(Color(red: 0.72, green: 0.84, blue: 0.62))
                    .frame(width: size, height: size)
                    .scaleEffect(x: pose.facingRight ? -1 : 1, y: 1)
            } else {
                Image(uiImage: uiImg)
                    .interpolation(.none)
                    .resizable()
                    .scaledToFit()
                    .frame(width: size, height: size)
                    .scaleEffect(x: pose.facingRight ? -1 : 1, y: 1)
            }
        } else {
            Image(systemName: "pawprint.fill")
                .font(.system(size: size * 0.6))
                .foregroundStyle(.white)
                .frame(width: size, height: size)
        }
    }
}
