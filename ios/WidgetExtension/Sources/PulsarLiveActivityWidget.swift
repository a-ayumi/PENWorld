import ActivityKit
import AppIntents
import PENWorldCore
import SwiftUI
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
            .foregroundStyle(.white)
            .activityBackgroundTint(.black)
            .widgetURL(PulsarConstants.deepLinkURL)
        } dynamicIsland: { context in
            let pet = current()
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    gauge(.food, pet.hunger).padding(.leading, 4)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    gauge(.heart, pet.mood).padding(.trailing, 4)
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
            sheet: pet.sheet,
            frame: pet.asleep ? .sleep : step % 2 == 1 ? .step : .idle,
            height: size,
            flipped: !facingRight
        )
        .grayscale(pet.colorMode == .monochrome ? 1 : 0)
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
                if pet.isCalling { text("！").foregroundStyle(.yellow).offset(x: 8) }
            }
            .offset(x: CGFloat(pose.offsetX) * travel, y: CGFloat(pose.hopY))
    }

    private func text(_ value: String) -> some View {
        Text(value)
            .font(.system(size: 11, weight: .bold, design: .rounded))
            .lineLimit(1)
    }

    private func line(_ pet: VPet) -> some View {
        switch pet.phase {
        case .waiting: text("ウィジェットで たねを えらぼう")
        case .gone: text("おほしさまに なった")
        case .moved: text("はこにわへ ひっこした")
        case .alive:
            if let first = pet.needs.first {
                text("\(first.title)が いるよ")
            } else {
                text(pet.asleep ? "ぐっすり" : pet.name)
            }
        }
    }

    private func gauge(_ icon: PixelIconKind, _ count: Int) -> some View {
        HStack(spacing: 4) {
            PixelIcon(kind: icon, dot: 1.4)
            SignalBars(count: count, unit: 1.6)
        }
        .padding(.top, 6)
    }

    private func quickButtons(_ pet: VPet) -> some View {
        HStack(spacing: 6) {
            ForEach([VPetKey.care, .pat], id: \.rawValue) { key in
                Button(intent: VPetKeyIntent(key)) {
                    HStack(spacing: 5) {
                        PixelIcon(kind: PixelIconKind(key, pet: pet), dot: 1.6, color: pet.isWanted(key) ? .black : .white)
                        text(pet.title(of: key)).foregroundStyle(pet.isWanted(key) ? .black : .white)
                    }
                    .frame(width: 84, height: 34)
                    .background(pet.isWanted(key) ? Self.mint : .white.opacity(0.16), in: RoundedRectangle(cornerRadius: 9))
                }
                .buttonStyle(.plain)
                .accessibilityLabel(pet.title(of: key))
            }
        }
    }

    /// カメラの 左右を 通りぬける：1 コマの 左の はしを 左に、右の はしを 右に 出す
    @ViewBuilder
    private func islandTile(_ pet: VPet, rightSide: Bool, from: Date) -> some View {
        let size: CGFloat = 24
        let font = pet.form?.walkFont ?? pet.family.seedFont
        if pet.phase == .alive, !pet.asleep, VPetTicker.exists(font) {
            VPetTicker(font: font, height: size, from: from)
                .frame(width: size + 3, height: size, alignment: rightSide ? .trailing : .leading)
                .clipped()
        } else if rightSide {
            PixelIcon(kind: pet.asleep ? .sleep : .heart, dot: 1.6, color: Self.mint)
        } else {
            sprite(pet, size: size, step: 0, facingRight: true)
        }
    }
}
