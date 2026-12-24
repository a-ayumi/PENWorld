import ActivityKit
import AppIntents
import PENWorldCore
import SwiftUI
import WidgetKit

/// 屋根裏：ロック画面と Dynamic Island。ペットが はしごを のぼって いる 間だけ 出る（ウィジェットと 同じ ペット）
struct PulsarLiveActivityWidget: Widget {
    private static let mint = Color(red: 0.72, green: 0.84, blue: 0.62)

    var body: some WidgetConfiguration {
        ActivityConfiguration(for: PulsarLiveActivityAttributes.self) { context in
            let pet = current()
            LockScene(pet: pet) {
                if pet.isUp { walker(pet, context.state, size: 62, travel: 56) }
            } side: {
                line(pet)
                    .padding(6)
                    .background(.black.opacity(0.5), in: RoundedRectangle(cornerRadius: 9))
                quickButtons(pet, vertical: true)
            }
            .activityBackgroundTint(.clear)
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
                    AtticRoom(pet: pet) { walker(pet, context.state, size: 44, travel: 80) }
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
                AtticTile(pet: pet, rightSide: false, from: context.state.updatedAt)
            } compactTrailing: {
                AtticTile(pet: pet, rightSide: true, from: context.state.updatedAt)
            } minimal: {
                if pet.isUp {
                    sprite(pet, size: 22, step: context.state.walkStep, facingRight: false)
                } else {
                    AtticWindow(lit: false, size: 18)
                }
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
                if pet.isCalling { PixelIcon(kind: .alert, dot: 2, color: .yellow).offset(x: 8) }
            }
            .offset(x: CGFloat(pose.offsetX) * travel, y: CGFloat(pose.hopY))
    }

    /// いまの ようすを 1 つの 絵で
    private func line(_ pet: VPet) -> some View {
        let kind: PixelIconKind = switch pet.phase {
        case .waiting: .seed
        case .gone: .star
        case .moved: .home
        case .alive: pet.needs.first.map(PixelIconKind.init) ?? (pet.asleep ? .sleep : .heart)
        }
        return PixelIcon(kind: kind, dot: 1.8, color: pet.needs.isEmpty ? .white : .yellow)
    }

    private func gauge(_ icon: PixelIconKind, _ count: Int) -> some View {
        HStack(spacing: 4) {
            PixelIcon(kind: icon, dot: 1.4)
            SignalBars(count: count, unit: 1.6)
        }
        .padding(.top, 6)
    }

    private func quickButtons(_ pet: VPet, vertical: Bool = false) -> some View {
        let layout = vertical ? AnyLayout(VStackLayout(spacing: 6)) : AnyLayout(HStackLayout(spacing: 6))
        return layout {
            ForEach([VPetKey.care, .pat, .ladder], id: \.rawValue) { key in
                Button(intent: VPetKeyIntent(key)) {
                    PixelIcon(kind: PixelIconKind(key, pet: pet), dot: 2, color: pet.isWanted(key) ? .black : .white)
                        .frame(width: vertical ? 72 : 60, height: vertical ? 28 : 34)
                        .background(
                            pet.isWanted(key) ? Self.mint : vertical ? .black.opacity(0.5) : .white.opacity(0.16),
                            in: RoundedRectangle(cornerRadius: 9)
                        )
                }
                .buttonStyle(.plain)
                .accessibilityLabel(pet.title(of: key))
            }
        }
    }
}
