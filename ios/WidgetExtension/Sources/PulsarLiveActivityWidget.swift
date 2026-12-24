import ActivityKit
import AppIntents
import PENWorldCore
import SwiftUI
import UIKit
import WidgetKit

/// ロック画面と Dynamic Island。育てて いるのは ウィジェットと 同じ ペット
struct PulsarLiveActivityWidget: Widget {
    private static let mint = Color(red: 0.72, green: 0.84, blue: 0.62)

    var body: some WidgetConfiguration {
        ActivityConfiguration(for: PulsarLiveActivityAttributes.self) { context in
            let pet = current()
            HStack(spacing: 14) {
                walker(pet, context.state, size: 52, travel: 44)
                    .frame(width: 100)
                Spacer(minLength: 0)
                VStack(alignment: .trailing, spacing: 8) {
                    line(pet)
                    quickButtons(pet)
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
            .activityBackgroundTint(.black)
            .widgetURL(PulsarConstants.deepLinkURL)
        } dynamicIsland: { context in
            let pet = current()
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    heartLine("おなか", pet.hunger).padding(.leading, 4)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    heartLine("ごきげん", pet.mood).padding(.trailing, 4)
                }
                DynamicIslandExpandedRegion(.center) {
                    walker(pet, context.state, size: 50, travel: 90)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    HStack {
                        line(pet)
                        Spacer()
                        quickButtons(pet)
                    }
                    .padding(.top, 2)
                }
            } compactLeading: {
                islandTile(pet, rightSide: false, from: context.state.updatedAt)
            } compactTrailing: {
                islandTile(pet, rightSide: true, from: context.state.updatedAt)
            } minimal: {
                sprite(pet, size: 22, step: context.state.walkStep, facingRight: false)
            }
            .widgetURL(PulsarConstants.deepLinkURL)
        }
    }

    private func current() -> VPet {
        VPetStore().load().advanced(to: Date())
    }

    private func sprite(_ pet: VPet, size: CGFloat, step: Int, facingRight: Bool) -> some View {
        VPetSprite(
            stage: pet.phase == .alive ? pet.stage : .egg,
            colorMode: pet.colorMode,
            size: size,
            step: pet.asleep ? 0 : step,
            facingRight: facingRight,
            ink: Self.mint,
            paper: Self.mint
        )
    }

    private func walker(
        _ pet: VPet,
        _ state: PulsarLiveActivityAttributes.ContentState,
        size: CGFloat,
        travel: CGFloat
    ) -> some View {
        let pose = PulsarWalkPose.forStep(pet.asleep ? 0 : state.walkStep)
        return sprite(pet, size: size, step: state.walkStep, facingRight: pose.facingRight)
            .overlay(alignment: .topTrailing) {
                if pet.isCalling { PixelIcon(kind: .call, dot: 1.4, color: .yellow).offset(x: 8) }
            }
            .offset(x: CGFloat(pose.offsetX) * travel, y: CGFloat(pose.hopY))
    }

    private func text(_ value: String) -> some View {
        Text(value)
            .font(.system(size: 11, weight: .bold, design: .rounded))
            .foregroundStyle(.white)
            .lineLimit(1)
    }

    private func line(_ pet: VPet) -> some View {
        switch pet.phase {
        case .waiting: text("ウィジェットで たまごを もらおう")
        case .gone: text("おほしさまに なった")
        case .moved: text("はこにわへ ひっこした")
        case .alive:
            if let first = pet.needs.first {
                text("\(first.title)が いるよ")
            } else {
                text(pet.asleep ? "ぐっすり" : pet.stage.displayName)
            }
        }
    }

    private func heartLine(_ name: String, _ count: Int) -> some View {
        VStack(spacing: 2) {
            text(name)
            Text(String(repeating: "♥", count: count) + String(repeating: "♡", count: VPetLimit.hearts - count))
                .font(.system(size: 10, weight: .bold, design: .monospaced))
                .foregroundStyle(Self.mint)
        }
    }

    private func quickButtons(_ pet: VPet) -> some View {
        HStack(spacing: 6) {
            ForEach([VPetMenu.toilet, .medicine, .light], id: \.rawValue) { menu in
                Button(intent: VPetMenuIntent(menu)) {
                    PixelIcon(kind: PixelIconKind(menu), dot: 2, color: pet.needs.contains(menu) ? .black : .white)
                        .frame(width: 44, height: 32)
                        .background(
                            pet.needs.contains(menu) ? Self.mint : .white.opacity(0.16),
                            in: RoundedRectangle(cornerRadius: 9)
                        )
                }
                .buttonStyle(.plain)
                .accessibilityLabel(menu.title)
            }
        }
    }

    /// カメラの 左右を 通りぬける（1 秒ごとに 動く フォント）
    @ViewBuilder
    private func islandTile(_ pet: VPet, rightSide: Bool, from: Date) -> some View {
        let size: CGFloat = 24
        let font = pet.stage.islandFontName(rightSide: rightSide)
        if pet.phase == .alive, !pet.asleep, UIFont(name: font, size: size) != nil {
            Text(timerInterval: from ... from.addingTimeInterval(3600), pauseTime: nil, countsDown: false, showsHours: false)
                .font(.custom(font, size: size))
                .lineLimit(1)
                .multilineTextAlignment(.trailing)
                .frame(width: size * 4, height: size, alignment: .trailing)
                .frame(width: size, height: size, alignment: .trailing)
                .clipped()
        } else if rightSide {
            PixelIcon(kind: pet.asleep ? .sleep : .heart, dot: 1.6, color: Self.mint)
        } else {
            sprite(pet, size: size, step: 0, facingRight: false)
        }
    }
}
