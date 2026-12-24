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

    static var typeDisplayRepresentation: TypeDisplayRepresentation { "画面の色" }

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
    static var title: LocalizedStringResource { "PULSAR の設定" }
    static var description: IntentDescription { "本体の色と、画面の色を えらびます。" }

    @Parameter(title: "本体の色", default: .appDefault)
    var skin: WidgetShellSkinOption

    @Parameter(title: "画面の色", default: .appDefault)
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
        case .systemLarge: layout(palette, dot: 2.1, keyHeight: 62, gap: 10, inset: 13)
        case .systemSmall: layout(palette, dot: 1.15, keyHeight: 36, gap: 6, inset: 9)
        default: layout(palette, dot: 1.25, keyHeight: 36, gap: 7, inset: 10)
        }
    }

    private func layout(_ palette: ShellPalette, dot: CGFloat, keyHeight: CGFloat, gap: CGFloat, inset: CGFloat) -> some View {
        VStack(spacing: gap) {
            VPetRoom(pet: entry.pet, date: entry.date, colorMode: entry.colorMode, dot: dot)
                .padding(2)
                .background(palette.bezel, in: RoundedRectangle(cornerRadius: 12))
            HStack(spacing: gap) {
                ForEach(entry.pet.keys(wide: family != .systemSmall), id: \.rawValue) { key in
                    ShellKey(
                        key: key,
                        pet: entry.pet,
                        palette: palette,
                        stacked: family == .systemLarge,
                        dot: family == .systemLarge ? 2 : 1.6
                    )
                }
            }
            .frame(height: keyHeight)
        }
        .padding(inset)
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
        .configurationDisplayName("PULSAR")
        .description("ほしのたねから 育てる ドットの いきもの。さわると なでて、キーで すぐ お世話")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
        .contentMarginsDisabled()
    }
}
