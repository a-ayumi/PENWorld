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
    /// すける 時の うしろの 絵
    var wall: URL?
    /// 場所を はかる 間は ピンク 1 色
    var marking = false
}

struct VPetProvider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> VPetEntry {
        VPetEntry(date: Date(), pet: .sample, skin: .steelBlue, colorMode: .color)
    }

    func snapshot(for config: LcdWidgetConfigIntent, in context: Context) async -> VPetEntry {
        let now = Date()
        let pet = context.isPreview ? VPet.sample : VPetStore().load().advanced(to: now)
        return entry(now, pet, config, VPetStore().wallURL(context.family.wallName))
    }

    func timeline(for config: LcdWidgetConfigIntent, in context: Context) async -> Timeline<VPetEntry> {
        let now = Date()
        let store = VPetStore()
        let glass = store.loadGlass()
        let wall = store.wallURL(context.family.wallName)
        // 描く まいすうが 多いほど キーの 返事が おそい。先は 4 時間ぶんだけに する
        var entries = store.load().timeline(from: now, hours: 4, limit: 16).map { entry($0.date, $0.pet, config, wall) }
        if let until = glass.markUntil, glass.isMarking(at: now), let first = entries.first {
            var pink = first
            pink.marking = true
            entries = [pink, entry(until, first.pet.advanced(to: until), config, wall)]
        }
        return Timeline(entries: entries, policy: .atEnd)
    }

    private func entry(_ date: Date, _ pet: VPet, _ config: LcdWidgetConfigIntent, _ wall: URL?) -> VPetEntry {
        VPetEntry(
            date: date,
            pet: pet,
            skin: config.skin.resolved(pet.skin),
            colorMode: config.colorMode.resolved(pet.colorMode),
            wall: wall
        )
    }
}

private extension WidgetFamily {
    /// `VPetGlass.Spot.size` と 同じ 名前
    var wallName: String {
        switch self {
        case .systemSmall: "small"
        case .systemLarge: "large"
        default: "medium"
        }
    }
}

struct VPetWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: VPetEntry

    var body: some View {
        Group {
            if entry.marking { Color.clear } else { VPetBody(entry: entry, family: family) }
        }
        // ドット絵は ぱっと かわる ほうが 速く 感じる（iPhone の ふわっと かわる 動きを 切る）
        .transaction { $0.animation = nil }
        .widgetURL(PulsarConstants.deepLinkURL)
        .containerBackground(for: .widget) { VPetBackground(entry: entry) }
    }
}

/// いちばん うしろ：ピンク（場所を はかる 間）/ 切りとった 壁紙 / すみかの 景色
struct VPetBackground: View {
    let entry: VPetEntry

    var body: some View {
        if entry.marking {
            Color(red: 1, green: 0, blue: 1)
        } else if let wall = entry.wall.flatMap(PetArt.wall) {
            GeometryReader { geo in
                Image(uiImage: wall).resizable().frame(width: geo.size.width, height: geo.size.height)
            }
        } else {
            HomeScenery(entry: entry)
        }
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
        let cut = floating || !hasScenery || entry.wall != nil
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
