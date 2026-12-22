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
            let care = store.loadCareState()
            // ロック画面：黒背景にドット絵モンスター（またはスロット）＋3ボタン操作
            HStack(spacing: 14) {
                if care.slotPhase > 0 {
                    PendulumSlotOverlay(care: care, compact: true)
                } else {
                    walkingMonster(state: context.state, care: care, size: 52, travelWidth: 44)
                }
                Spacer()
                HStack(spacing: 8) {
                    PendulumPhysicalButton(
                        intent: FeedPetIntent(),
                        actionLabel: "ごはん",
                        icon: .meat,
                        size: 28,
                        highlight: care.hunger <= 2
                    )
                    PendulumPhysicalButton(
                        intent: TrainPetIntent(),
                        actionLabel: "とっくん",
                        icon: .dumbbell,
                        size: 28,
                        highlight: care.slotPhase > 0
                    )
                    PendulumPhysicalButton(
                        intent: CleanPetIntent(),
                        actionLabel: "そうじ・ステータス",
                        icon: care.needsClean ? .flush : .heart,
                        size: 28,
                        highlight: care.needsClean
                    )
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
            .activityBackgroundTint(.black)
            .widgetURL(PulsarConstants.deepLinkURL)
        } dynamicIsland: { context in
            let care = store.loadCareState()
            let stage = care.evolutionStage

            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(stage.displayName)
                            .font(.system(size: 11, weight: .black, design: .monospaced))
                            .foregroundStyle(.white)
                        Text(care.hungerHearts)
                            .font(.system(size: 10, weight: .bold, design: .monospaced))
                            .foregroundStyle(Color(red: 0.72, green: 0.84, blue: 0.62))
                    }
                    .padding(.leading, 4)
                }

                DynamicIslandExpandedRegion(.trailing) {
                    VStack(alignment: .trailing, spacing: 2) {
                        Text("P:\(care.power)")
                            .font(.system(size: 11, weight: .black, design: .monospaced))
                            .foregroundStyle(Color(red: 0.92, green: 0.74, blue: 0.25))
                        Text(expandedMenuHint(care: care))
                            .font(.system(size: 9, weight: .bold, design: .monospaced))
                            .foregroundStyle(.white.opacity(0.75))
                    }
                    .padding(.trailing, 4)
                }

                DynamicIslandExpandedRegion(.center) {
                    if care.slotPhase > 0 {
                        PendulumSlotOverlay(care: care, compact: true)
                    } else if care.showingStatus {
                        PendulumStatusOverlay(care: care, stage: stage, compact: true)
                    } else {
                        walkingMonster(state: context.state, care: care, size: 54, travelWidth: 110)
                    }
                }

                DynamicIslandExpandedRegion(.bottom) {
                    HStack(spacing: 18) {
                        PendulumPhysicalButton(
                            intent: FeedPetIntent(),
                            actionLabel: "ごはん",
                            icon: .meat,
                            size: 28,
                            highlight: care.hunger <= 2
                        )
                        PendulumPhysicalButton(
                            intent: TrainPetIntent(),
                            actionLabel: "とっくん",
                            icon: .dumbbell,
                            size: 28,
                            highlight: care.slotPhase > 0
                        )
                        PendulumPhysicalButton(
                            intent: CleanPetIntent(),
                            actionLabel: "そうじ・ステータス",
                            icon: care.needsClean ? .flush : .heart,
                            size: 28,
                            highlight: care.needsClean
                        )
                    }
                    .padding(.top, 2)
                }
            } compactLeading: {
                // 左から顔出し→カメラ裏へ通り抜ける 1fps 同期アニメ
                islandPassThroughTile(
                    stage: stage,
                    rightSide: false,
                    anchorDate: context.state.updatedAt,
                    state: context.state,
                    care: care
                )
            } compactTrailing: {
                // カメラ裏から右側へひょこっと顔出し→ジャンプ→戻る 1fps 同期アニメ
                islandPassThroughTile(
                    stage: stage,
                    rightSide: true,
                    anchorDate: context.state.updatedAt,
                    state: context.state,
                    care: care
                )
            } minimal: {
                compactMonster(state: context.state, care: care, size: 22)
            }
            .widgetURL(PulsarConstants.deepLinkURL)
        }
    }

    private func expandedMenuHint(care: PulsarPetCareState) -> String {
        switch care.selectedMenu {
        case .status: "[STATUS]"
        case .feed: "[FEED]"
        case .train: "[SLOT]"
        case .clean: "[CLEAN]"
        case nil: care.needsClean ? "CLEAN!" : "OK"
        }
    }

    @ViewBuilder
    private func islandPassThroughTile(
        stage: PulsarEvolutionStage,
        rightSide: Bool,
        anchorDate: Date,
        state: PulsarLiveActivityAttributes.ContentState,
        care: PulsarPetCareState
    ) -> some View {
        let fontName = stage.islandFontName(rightSide: rightSide)
        let tileSize: CGFloat = 24
        if UIFont(name: fontName, size: tileSize) != nil {
            Text(
                timerInterval: anchorDate ... anchorDate.addingTimeInterval(3600),
                pauseTime: nil,
                countsDown: false,
                showsHours: false
            )
            .font(.custom(fontName, size: tileSize))
            .lineLimit(1)
            .multilineTextAlignment(.trailing)
            .frame(width: tileSize * 4, height: tileSize, alignment: .trailing)
            .frame(width: tileSize, height: tileSize, alignment: .trailing)
            .clipped()
        } else if !rightSide {
            compactMonster(state: state, care: care, size: tileSize)
        } else {
            Text(state.needsClean ? "!" : state.activityMark)
                .font(.system(size: 11, weight: .black, design: .monospaced))
                .foregroundStyle(.white.opacity(0.85))
        }
    }

    private func compactMonster(
        state: PulsarLiveActivityAttributes.ContentState,
        care: PulsarPetCareState,
        size: CGFloat
    ) -> some View {
        let pose = PulsarWalkPose.forStep(state.walkStep)
        return petSprite(state: state, care: care, size: size, pose: pose)
            .offset(y: CGFloat(pose.hopY) * 0.4)
    }

    private func walkingMonster(
        state: PulsarLiveActivityAttributes.ContentState,
        care: PulsarPetCareState,
        size: CGFloat,
        travelWidth: CGFloat
    ) -> some View {
        let pose = PulsarWalkPose.forStep(state.walkStep)
        return ZStack(alignment: .topTrailing) {
            petSprite(state: state, care: care, size: size, pose: pose)
            Text(state.needsClean ? "!" : state.activityMark)
                .font(.system(size: 10, weight: .black, design: .monospaced))
                .foregroundStyle(.white.opacity(0.85))
                .offset(x: 8, y: -2)
        }
        .offset(x: CGFloat(pose.offsetX) * travelWidth, y: CGFloat(pose.hopY))
    }

    @ViewBuilder
    private func petSprite(
        state: PulsarLiveActivityAttributes.ContentState,
        care: PulsarPetCareState,
        size: CGFloat,
        pose: PulsarWalkPose
    ) -> some View {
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
