import AppIntents
import PENWorldCore
import SwiftUI
import WidgetKit

/// ウィジェット長押し「ウィジェットを編集」から選べる着せ替えカラー
enum WidgetShellSkinOption: String, AppEnum {
    case appDefault, steelBlue, clearIce, retroIvory, crimson, stealthBlack

    static var typeDisplayRepresentation: TypeDisplayRepresentation { "筐体カラー" }

    static var caseDisplayRepresentations: [WidgetShellSkinOption: DisplayRepresentation] {
        [
            .appDefault: "アプリ設定に合わせる",
            .steelBlue: "初代スチール",
            .clearIce: "クリアスケルトン",
            .retroIvory: "レトロアイボリー",
            .crimson: "クリムゾン",
            .stealthBlack: "ステルスブラック",
        ]
    }

    func resolved(fallback: PendulumShellSkin) -> PendulumShellSkin {
        switch self {
        case .appDefault: fallback
        case .steelBlue: .steelBlue
        case .clearIce: .clearIce
        case .retroIvory: .retroIvory
        case .crimson: .crimson
        case .stealthBlack: .stealthBlack
        }
    }
}

/// ウィジェット編集から選べる表示モンスター（進化連動＋全9種）
enum WidgetMonsterOption: String, AppEnum {
    case auto, egg, baby, rookie, championPower, championGuard, cyberWolf, mechaKnight, pixelDragon, phantomGhost

    static var typeDisplayRepresentation: TypeDisplayRepresentation { "モンスター" }

    static var caseDisplayRepresentations: [WidgetMonsterOption: DisplayRepresentation] {
        [
            .auto: "進化・アプリ設定に合わせる",
            .egg: "デジたまご",
            .baby: "ベビディノ",
            .rookie: "サイバーディノ",
            .championPower: "メカティラノ",
            .championGuard: "サイバートリケラ",
            .cyberWolf: "サイバーウルフ",
            .mechaKnight: "メカナイト",
            .pixelDragon: "ピクセルドラゴン",
            .phantomGhost: "ファントムゴースト",
        ]
    }

    func resolved(fallback: PulsarEvolutionStage) -> PulsarEvolutionStage {
        switch self {
        case .auto: fallback
        case .egg: .egg
        case .baby: .baby
        case .rookie: .rookie
        case .championPower: .championPower
        case .championGuard: .championGuard
        case .cyberWolf: .cyberWolf
        case .mechaKnight: .mechaKnight
        case .pixelDragon: .pixelDragon
        case .phantomGhost: .phantomGhost
        }
    }
}

/// ウィジェット編集から選べる液晶カラー表現（カラー / モノクロ黒インク）
enum WidgetColorModeOption: String, AppEnum {
    case appDefault, color, monochrome

    static var typeDisplayRepresentation: TypeDisplayRepresentation { "モンスター色表現" }

    static var caseDisplayRepresentations: [WidgetColorModeOption: DisplayRepresentation] {
        [
            .appDefault: "アプリ設定に合わせる",
            .color: "カラー表示",
            .monochrome: "モノクロ液晶（初代黒）",
        ]
    }

    func resolved(fallback: PendulumLCDColorMode) -> PendulumLCDColorMode {
        switch self {
        case .appDefault: fallback
        case .color: .color
        case .monochrome: .monochrome
        }
    }
}

struct PendulumWidgetConfigIntent: WidgetConfigurationIntent {
    static var title: LocalizedStringResource { "ペンデュラム設定" }
    static var description: IntentDescription { "筐体カラー・モンスター種族・モノクロ液晶表示をカスタマイズします。" }

    @Parameter(title: "筐体カラー", default: .appDefault)
    var skin: WidgetShellSkinOption

    @Parameter(title: "モンスター", default: .auto)
    var monster: WidgetMonsterOption

    @Parameter(title: "モンスター色表現", default: .appDefault)
    var colorMode: WidgetColorModeOption
}

struct PulsarDioramaEntry: TimelineEntry {
    let date: Date
    let snapshot: PulsarWidgetSnapshot?
    let scene: PulsarSimulatedScene?
    let care: PulsarPetCareState
    let walkStep: Int
    let skin: PendulumShellSkin
    let monster: PulsarEvolutionStage
    let colorMode: PendulumLCDColorMode
}

struct PulsarDioramaProvider: AppIntentTimelineProvider {
    private let store = PulsarSnapshotStore()
    private let simulator = PulsarWidgetSimulator()

    func placeholder(in context: Context) -> PulsarDioramaEntry {
        let sample = PulsarWidgetSnapshot.sample()
        let now = Date()
        return PulsarDioramaEntry(
            date: now,
            snapshot: sample,
            scene: simulator.simulate(snapshot: sample, at: now),
            care: PulsarPetCareState(),
            walkStep: 0,
            skin: .steelBlue,
            monster: .rookie,
            colorMode: .color
        )
    }

    func snapshot(for configuration: PendulumWidgetConfigIntent, in context: Context) async -> PulsarDioramaEntry {
        let now = Date()
        let snapshot = store.loadSnapshot() ?? (context.isPreview ? PulsarWidgetSnapshot.sample() : nil)
        let scene = snapshot.map { simulator.simulate(snapshot: $0, at: now) }
        let care = store.loadCareState().aged(to: now)
        return PulsarDioramaEntry(
            date: now,
            snapshot: snapshot,
            scene: scene,
            care: care,
            walkStep: care.walkStep,
            skin: configuration.skin.resolved(fallback: care.shellSkin),
            monster: configuration.monster.resolved(fallback: care.evolutionStage),
            colorMode: configuration.colorMode.resolved(fallback: care.colorMode)
        )
    }

    func timeline(for configuration: PendulumWidgetConfigIntent, in context: Context) async -> Timeline<PulsarDioramaEntry> {
        let now = Date()
        let snapshot = store.loadSnapshot()
        let baseCare = store.loadCareState()
        let skin = configuration.skin.resolved(fallback: baseCare.shellSkin)
        let monster = configuration.monster.resolved(fallback: baseCare.evolutionStage)
        let colorMode = configuration.colorMode.resolved(fallback: baseCare.colorMode)

        guard let snapshot else {
            return standaloneTimeline(now: now, baseCare: baseCare, skin: skin, monster: monster, colorMode: colorMode)
        }

        var entries: [PulsarDioramaEntry] = []

        if let flushAt = baseCare.flushTriggeredAt, now.timeIntervalSince(flushAt) < 2.5 {
            for frame in 0 ..< 5 {
                let frameDate = max(now, flushAt.addingTimeInterval(Double(frame) * 0.7))
                entries.append(PulsarDioramaEntry(
                    date: frameDate,
                    snapshot: snapshot,
                    scene: simulator.simulate(snapshot: snapshot, at: frameDate),
                    care: baseCare.aged(to: frameDate),
                    walkStep: baseCare.walkStep + frame,
                    skin: skin,
                    monster: monster,
                    colorMode: colorMode
                ))
            }
        }

        let startOffset: TimeInterval = entries.isEmpty ? 0 : 4
        for step in 0 ..< 24 {
            let entryDate = now.addingTimeInterval(startOffset + Double(step) * 3 * 60)
            entries.append(PulsarDioramaEntry(
                date: entryDate,
                snapshot: snapshot,
                scene: simulator.simulate(snapshot: snapshot, at: entryDate),
                care: baseCare.aged(to: entryDate),
                walkStep: baseCare.walkStep + step,
                skin: skin,
                monster: monster,
                colorMode: colorMode
            ))
        }

        return Timeline(entries: entries, policy: .atEnd)
    }

    private func standaloneTimeline(
        now: Date,
        baseCare: PulsarPetCareState,
        skin: PendulumShellSkin,
        monster: PulsarEvolutionStage,
        colorMode: PendulumLCDColorMode
    ) -> Timeline<PulsarDioramaEntry> {
        let entries = (0 ..< 12).map { step -> PulsarDioramaEntry in
            let entryDate = now.addingTimeInterval(Double(step) * 5 * 60)
            return PulsarDioramaEntry(
                date: entryDate,
                snapshot: nil,
                scene: nil,
                care: baseCare.aged(to: entryDate),
                walkStep: baseCare.walkStep + step,
                skin: skin,
                monster: monster,
                colorMode: colorMode
            )
        }
        return Timeline(entries: entries, policy: .atEnd)
    }
}

struct PulsarDioramaWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: PulsarDioramaEntry

    private let store = PulsarSnapshotStore()

    var body: some View {
        let palette = PendulumShellPalette.forSkin(entry.skin)
        ZStack {
            PendulumShellBackground(palette: palette)

            switch family {
            case .systemSmall:
                smallBody(snapshot: entry.snapshot, scene: entry.scene, palette: palette)
            case .systemLarge:
                largeBody(snapshot: entry.snapshot, scene: entry.scene, palette: palette)
            default:
                mediumBody(snapshot: entry.snapshot, scene: entry.scene, palette: palette)
            }
        }
        .widgetURL(PulsarConstants.deepLinkURL)
        .containerBackground(palette.shellBottom, for: .widget)
    }

    private func lcdWindow(
        snapshot: PulsarWidgetSnapshot?,
        scene: PulsarSimulatedScene?,
        compact: Bool,
        palette: PendulumShellPalette
    ) -> some View {
        PendulumLCDWindow(
            snapshot: snapshot,
            scene: scene,
            care: entry.care,
            walkStep: entry.walkStep,
            entryDate: entry.date,
            compact: compact,
            palette: palette,
            monster: entry.monster,
            colorMode: entry.colorMode,
            store: store
        )
    }

    private func smallBody(
        snapshot: PulsarWidgetSnapshot?,
        scene: PulsarSimulatedScene?,
        palette: PendulumShellPalette
    ) -> some View {
        let thirdIcon: PixelIconKind = entry.care.needsClean ? .flush : .heart
        return VStack(spacing: 4) {
            lcdWindow(snapshot: snapshot, scene: scene, compact: true, palette: palette)

            HStack(spacing: 4) {
                PendulumPhysicalButton(
                    intent: FeedPetIntent(),
                    actionLabel: "ごはん",
                    icon: .meat,
                    size: 26,
                    palette: palette,
                    highlight: entry.care.hunger <= 2
                )
                PendulumPhysicalButton(
                    intent: TrainPetIntent(),
                    actionLabel: "とっくん",
                    icon: .dumbbell,
                    size: 26,
                    palette: palette,
                    highlight: entry.care.slotPhase > 0
                )
                PendulumPhysicalButton(
                    intent: CleanPetIntent(),
                    actionLabel: "そうじ・ステータス",
                    icon: thirdIcon,
                    size: 26,
                    palette: palette,
                    highlight: entry.care.needsClean
                )
            }
        }
        .padding(.horizontal, 8)
        .padding(.vertical, 8)
    }

    /// 1タップ即実行の3連ボタン（上=ごはん / 中=スロット特訓 / 下=そうじ・ステータス）＋44pt当たり判定
    private func mediumBody(
        snapshot: PulsarWidgetSnapshot?,
        scene: PulsarSimulatedScene?,
        palette: PendulumShellPalette
    ) -> some View {
        let thirdIcon: PixelIconKind = entry.care.needsClean ? .flush : .heart
        return HStack(spacing: 8) {
            lcdWindow(snapshot: snapshot, scene: scene, compact: false, palette: palette)
                .frame(maxWidth: .infinity)

            VStack(spacing: 2) {
                PendulumPhysicalButton(
                    intent: FeedPetIntent(),
                    actionLabel: "ごはん",
                    icon: .meat,
                    size: 30,
                    palette: palette,
                    highlight: entry.care.hunger <= 2
                )
                PendulumPhysicalButton(
                    intent: TrainPetIntent(),
                    actionLabel: "とっくん",
                    icon: .dumbbell,
                    size: 30,
                    palette: palette,
                    highlight: entry.care.slotPhase > 0
                )
                PendulumPhysicalButton(
                    intent: CleanPetIntent(),
                    actionLabel: "そうじ・ステータス",
                    icon: thirdIcon,
                    size: 30,
                    palette: palette,
                    highlight: entry.care.needsClean
                )
            }
            .frame(width: 48)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 10)
    }

    private func largeBody(
        snapshot: PulsarWidgetSnapshot?,
        scene: PulsarSimulatedScene?,
        palette: PendulumShellPalette
    ) -> some View {
        let thirdIcon: PixelIconKind = entry.care.needsClean ? .flush : .heart
        return VStack(spacing: 14) {
            lcdWindow(snapshot: snapshot, scene: scene, compact: false, palette: palette)
                .frame(maxWidth: .infinity)
                .frame(height: 244)

            HStack(spacing: 24) {
                PendulumPhysicalButton(
                    intent: FeedPetIntent(),
                    actionLabel: "ごはん",
                    icon: .meat,
                    size: 38,
                    palette: palette,
                    highlight: entry.care.hunger <= 2
                )
                PendulumPhysicalButton(
                    intent: TrainPetIntent(),
                    actionLabel: "とっくん",
                    icon: .dumbbell,
                    size: 38,
                    palette: palette,
                    highlight: entry.care.slotPhase > 0
                )
                PendulumPhysicalButton(
                    intent: CleanPetIntent(),
                    actionLabel: "そうじ・ステータス",
                    icon: thirdIcon,
                    size: 38,
                    palette: palette,
                    highlight: entry.care.needsClean
                )
            }
            .padding(.bottom, 4)
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 14)
    }

    private var emptyView: some View {
        PixelBitmapIcon(kind: .heart, pixelSize: 4, active: true)
    }
}

struct PulsarDioramaWidget: Widget {
    let kind: String = PulsarConstants.widgetKind

    var body: some WidgetConfiguration {
        AppIntentConfiguration(
            kind: kind,
            intent: PendulumWidgetConfigIntent.self,
            provider: PulsarDioramaProvider()
        ) { entry in
            PulsarDioramaWidgetView(entry: entry)
        }
        .configurationDisplayName("PULSAR ペンデュラム")
        .description("上=選択・中=決定・下=戻る。全9種モンスター・モノクロ液晶・着せ替え対応。")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
        .contentMarginsDisabled()
    }
}
