import AppIntents
import PENWorldCore
import SwiftUI
import WidgetKit

/// ウィジェット長押し「ウィジェットを編集」から えらぶ キーの 色
enum WidgetShellSkinOption: String, AppEnum {
    case appDefault, steelBlue, clearIce, retroIvory, crimson, stealthBlack

    static var typeDisplayRepresentation: TypeDisplayRepresentation { "キーの色" }

    static var caseDisplayRepresentations: [WidgetShellSkinOption: DisplayRepresentation] {
        [
            .appDefault: "アプリの設定に合わせる",
            .steelBlue: "スチールブルー",
            .clearIce: "クリアアイス",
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
    static var description: IntentDescription { "キーの色と、画面の色を えらびます。" }

    @Parameter(title: "キーの色", default: .appDefault)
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
        VPetBody(entry: entry, family: family)
            .widgetURL(PulsarConstants.deepLinkURL)
            .containerBackground(for: .widget) { HomeScenery(entry: entry) }
    }
}

/// 景色 いっぱい（本体の 形も 画面の わくも ない）。キーは 景色の 上に うかぶ
struct VPetBody: View {
    @Environment(\.showsWidgetContainerBackground) private var hasScenery
    @Environment(\.widgetRenderingMode) private var mode
    let entry: VPetEntry
    let family: WidgetFamily
    /// テスト用：背景が 無い 時の 絵に する
    var floating = false

    var body: some View {
        switch family {
        case .systemLarge: layout(dot: 2.5, key: 58, gap: 8, inset: 14)
        case .systemSmall: layout(dot: 1.3, key: 32, gap: 6, inset: 11)
        default: layout(dot: 1.45, key: 30, gap: 6, inset: 12)
        }
    }

    /// はしごの 場所（部屋の はば → 左からの きょり）。よこに 広い 大きさは 画面の まんなか = アイランドの 真下
    private func ladderX(_ room: CGFloat) -> CGFloat {
        switch family {
        case .systemSmall: room * 0.68
        case .systemMedium: (room + 64) / 2
        default: room / 2
        }
    }

    /// 横長は キーを 右に たてに ならべる（たねを えらぶ 時は 下に よこ）
    private func layout(dot: CGFloat, key: CGFloat, gap: CGFloat, inset: CGFloat) -> some View {
        let cut = floating || !hasScenery
        let column = family == .systemMedium && entry.pet.phase == .alive
        let keys = entry.pet.keys(wide: family != .systemSmall)
        let stack = column ? AnyLayout(HStackLayout(spacing: gap)) : AnyLayout(VStackLayout(spacing: gap))
        let bar = column ? AnyLayout(VStackLayout(spacing: gap)) : AnyLayout(HStackLayout(spacing: gap))
        return stack {
            VPetRoom(
                pet: entry.pet,
                date: entry.date,
                colorMode: entry.colorMode,
                dot: dot,
                lift: cut && family == .systemMedium ? 10 : 0,
                inset: inset,
                ladder: ladderX,
                still: mode != .fullColor
            )
            bar {
                ForEach(keys, id: \.rawValue) { item in
                    FloatingKey(
                        key: item,
                        pet: entry.pet,
                        palette: .forSkin(entry.skin),
                        dot: key / 16
                    )
                    .frame(maxHeight: key)
                }
            }
            .frame(width: column ? 58 : nil, height: column ? nil : key)
        }
        .padding(inset)
        .background(alignment: .bottom) { if cut { CutScenery(entry: entry, wide: family == .systemMedium) } }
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
