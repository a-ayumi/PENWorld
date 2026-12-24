import AppIntents
import PENWorldCore
import SwiftUI
import WidgetKit

/// ウィジェット長押し「ウィジェットを編集」から えらぶ 本体の 色
enum WidgetShellSkinOption: String, AppEnum {
    case appDefault, steelBlue, clearIce, retroIvory, crimson, stealthBlack

    static var typeDisplayRepresentation: TypeDisplayRepresentation { "本体の色" }

    static var caseDisplayRepresentations: [WidgetShellSkinOption: DisplayRepresentation] {
        [
            .appDefault: "アプリの設定に合わせる",
            .steelBlue: "スチールブルー",
            .clearIce: "クリアスケルトン",
            .retroIvory: "レトロアイボリー",
            .crimson: "クリムゾン",
            .stealthBlack: "ステルスブラック",
        ]
    }

    func resolved(_ fallback: LcdShellSkin) -> LcdShellSkin {
        LcdShellSkin(rawValue: rawValue) ?? fallback
    }
}

enum WidgetColorModeOption: String, AppEnum {
    case appDefault, color, monochrome

    static var typeDisplayRepresentation: TypeDisplayRepresentation { "ペットの色" }

    static var caseDisplayRepresentations: [WidgetColorModeOption: DisplayRepresentation] {
        [
            .appDefault: "アプリの設定に合わせる",
            .color: "カラー",
            .monochrome: "モノクロ液晶",
        ]
    }

    func resolved(_ fallback: LcdColorMode) -> LcdColorMode {
        LcdColorMode(rawValue: rawValue) ?? fallback
    }
}

struct LcdWidgetConfigIntent: WidgetConfigurationIntent {
    static var title: LocalizedStringResource { "液晶ペットの設定" }
    static var description: IntentDescription { "本体の色と、ペットの色を えらびます。" }

    @Parameter(title: "本体の色", default: .appDefault)
    var skin: WidgetShellSkinOption

    @Parameter(title: "ペットの色", default: .appDefault)
    var colorMode: WidgetColorModeOption
}

struct VPetEntry: TimelineEntry {
    let date: Date
    let pet: VPet
    let skin: LcdShellSkin
    let colorMode: LcdColorMode
}

struct VPetProvider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> VPetEntry {
        VPetEntry(date: Date(), pet: .sample, skin: .steelBlue, colorMode: .color)
    }

    func snapshot(for config: LcdWidgetConfigIntent, in context: Context) async -> VPetEntry {
        let now = Date()
        let pet = context.isPreview ? VPet.sample : VPetStore().load().advanced(to: now)
        return entry(now, pet, config)
    }

    func timeline(for config: LcdWidgetConfigIntent, in context: Context) async -> Timeline<VPetEntry> {
        let entries = VPetStore().load().timeline(from: Date()).map { entry($0.date, $0.pet, config) }
        return Timeline(entries: entries, policy: .atEnd)
    }

    private func entry(_ date: Date, _ pet: VPet, _ config: LcdWidgetConfigIntent) -> VPetEntry {
        VPetEntry(date: date, pet: pet, skin: config.skin.resolved(pet.skin), colorMode: config.colorMode.resolved(pet.colorMode))
    }
}

struct VPetWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: VPetEntry

    var body: some View {
        let palette = ShellPalette.forSkin(entry.skin)
        VPetBody(entry: entry, family: family)
            .widgetURL(PulsarConstants.deepLinkURL)
            .containerBackground(for: .widget) { ShellBackground(palette: palette) }
    }
}

struct VPetBody: View {
    let entry: VPetEntry
    let family: WidgetFamily

    var body: some View {
        let palette = ShellPalette.forSkin(entry.skin)
        switch family {
        case .systemSmall:
            VStack(spacing: 7) {
                lcd(palette, dot: 1.25, tappable: false)
                HStack(spacing: 0) { buttons(palette, size: 23) }
                    .frame(height: 28)
            }
            .padding(EdgeInsets(top: 10, leading: 10, bottom: 11, trailing: 10))
        case .systemLarge:
            VStack(spacing: 14) {
                lcd(palette, dot: 2.5, tappable: true)
                HStack(spacing: 0) { buttons(palette, size: 42) }
                    .frame(height: 54)
                    .padding(.horizontal, 30)
            }
            .padding(EdgeInsets(top: 16, leading: 16, bottom: 14, trailing: 16))
        default:
            HStack(spacing: 6) {
                lcd(palette, dot: 1.65, tappable: true)
                VStack(spacing: 0) { buttons(palette, size: 30) }
                    .frame(width: 48)
            }
            .padding(EdgeInsets(top: 11, leading: 12, bottom: 12, trailing: 7))
        }
    }

    private func lcd(_ palette: ShellPalette, dot: CGFloat, tappable: Bool) -> some View {
        VPetLcd(pet: entry.pet, date: entry.date, colorMode: entry.colorMode, tappable: tappable, dot: dot)
            .padding(dot * 2)
            .background(palette.bezel, in: RoundedRectangle(cornerRadius: 7 + dot * 2))
    }

    @ViewBuilder
    private func buttons(_ palette: ShellPalette, size: CGFloat) -> some View {
        ShellButton(button: .select, label: "A", size: size, palette: palette)
        ShellButton(button: .confirm, label: "B", size: size, palette: palette)
        ShellButton(button: .cancel, label: "C", size: size, palette: palette)
    }
}

struct VPetWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(
            kind: PulsarConstants.widgetKind,
            intent: LcdWidgetConfigIntent.self,
            provider: VPetProvider()
        ) { entry in
            VPetWidgetView(entry: entry)
        }
        .configurationDisplayName("PULSAR 液晶ペット")
        .description("ウィジェットだけで たまごから 育てる 液晶ペット。A＝えらぶ・B＝けってい・C＝もどる")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
        .contentMarginsDisabled()
    }
}
