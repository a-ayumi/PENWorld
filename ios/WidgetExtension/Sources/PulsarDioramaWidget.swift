import AppIntents
import PENWorldCore
import SwiftUI
import WidgetKit

/// ウィジェット長押し「ウィジェットを編集」から選べる着せ替えカラー
enum WidgetShellSkinOption: String, AppEnum {
    case appDefault
    case steelBlue
    case clearIce
    case retroIvory
    case crimson
    case stealthBlack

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

struct PendulumWidgetConfigIntent: WidgetConfigurationIntent {
    static var title: LocalizedStringResource { "ペンデュラム着せ替え" }
    static var description: IntentDescription { "ウィジェットの筐体カラーを選びます。" }

    @Parameter(title: "筐体カラー", default: .appDefault)
    var skin: WidgetShellSkinOption
}

struct PulsarDioramaEntry: TimelineEntry {
    let date: Date
    let snapshot: PulsarWidgetSnapshot?
    let scene: PulsarSimulatedScene?
    let care: PulsarPetCareState
    let walkStep: Int
    let skin: PendulumShellSkin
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
            skin: .steelBlue
        )
    }

    func snapshot(for configuration: PendulumWidgetConfigIntent, in context: Context) async -> PulsarDioramaEntry {
        let now = Date()
        let snapshot = store.loadSnapshot() ?? (context.isPreview ? PulsarWidgetSnapshot.sample() : nil)
        let scene = snapshot.map { simulator.simulate(snapshot: $0, at: now) }
        let care = store.loadCareState().aged(to: now)
        let resolvedSkin = configuration.skin.resolved(fallback: care.shellSkin)
        return PulsarDioramaEntry(
            date: now,
            snapshot: snapshot,
            scene: scene,
            care: care,
            walkStep: care.walkStep,
            skin: resolvedSkin
        )
    }

    func timeline(for configuration: PendulumWidgetConfigIntent, in context: Context) async -> Timeline<PulsarDioramaEntry> {
        let now = Date()
        let snapshot = store.loadSnapshot()
        let baseCare = store.loadCareState()
        let resolvedSkin = configuration.skin.resolved(fallback: baseCare.shellSkin)

        guard let snapshot else {
            let entry = PulsarDioramaEntry(
                date: now,
                snapshot: nil,
                scene: nil,
                care: baseCare.aged(to: now),
                walkStep: baseCare.walkStep,
                skin: resolvedSkin
            )
            let next = Calendar.current.date(byAdding: .minute, value: 15, to: now) ?? now.addingTimeInterval(900)
            return Timeline(entries: [entry], policy: .after(next))
        }

        var entries: [PulsarDioramaEntry] = []

        // トイレ掃除直後は 0.7 秒刻みで 4 コマの水流しアニメーションタイムラインを投入
        if let flushAt = baseCare.flushTriggeredAt, now.timeIntervalSince(flushAt) < 2.5 {
            for frame in 0 ..< 5 {
                let frameDate = flushAt.addingTimeInterval(Double(frame) * 0.7)
                if frameDate >= now.addingTimeInterval(-0.6) {
                    entries.append(PulsarDioramaEntry(
                        date: max(now, frameDate),
                        snapshot: snapshot,
                        scene: simulator.simulate(snapshot: snapshot, at: max(now, frameDate)),
                        care: baseCare.aged(to: max(now, frameDate)),
                        walkStep: baseCare.walkStep + frame,
                        skin: resolvedSkin
                    ))
                }
            }
        }

        let startOffset: TimeInterval = entries.isEmpty ? 0 : 4
        for step in 0 ..< 24 {
            let entryDate = now.addingTimeInterval(startOffset + Double(step) * 3 * 60)
            let scene = simulator.simulate(snapshot: snapshot, at: entryDate)
            entries.append(PulsarDioramaEntry(
                date: entryDate,
                snapshot: snapshot,
                scene: scene,
                care: baseCare.aged(to: entryDate),
                walkStep: baseCare.walkStep + step,
                skin: resolvedSkin
            ))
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

            if let snapshot = entry.snapshot, let scene = entry.scene {
                switch family {
                case .systemSmall:
                    smallBody(snapshot: snapshot, scene: scene, palette: palette)
                case .systemLarge:
                    largeBody(snapshot: snapshot, scene: scene, palette: palette)
                default:
                    mediumBody(snapshot: snapshot, scene: scene, palette: palette)
                }
            } else {
                emptyView
            }
        }
        .widgetURL(PulsarConstants.deepLinkURL)
        .containerBackground(palette.shellBottom, for: .widget)
    }

    private func smallBody(
        snapshot: PulsarWidgetSnapshot,
        scene: PulsarSimulatedScene,
        palette: PendulumShellPalette
    ) -> some View {
        VStack(spacing: 7) {
            PendulumLCDWindow(
                snapshot: snapshot,
                scene: scene,
                care: entry.care,
                walkStep: entry.walkStep,
                entryDate: entry.date,
                compact: true,
                palette: palette,
                store: store
            )

            HStack(spacing: 16) {
                PendulumPhysicalButton(intent: FeedPetIntent(), actionLabel: "ごはん", size: 22, palette: palette)
                PendulumPhysicalButton(intent: TrainPetIntent(), actionLabel: "スロット特訓", size: 22, palette: palette)
                PendulumPhysicalButton(intent: CleanPetIntent(), actionLabel: "おそうじ", size: 22, palette: palette)
            }
        }
        .padding(.horizontal, 11)
        .padding(.vertical, 10)
    }

    private func mediumBody(
        snapshot: PulsarWidgetSnapshot,
        scene: PulsarSimulatedScene,
        palette: PendulumShellPalette
    ) -> some View {
        HStack(spacing: 12) {
            PendulumLCDWindow(
                snapshot: snapshot,
                scene: scene,
                care: entry.care,
                walkStep: entry.walkStep,
                entryDate: entry.date,
                compact: false,
                palette: palette,
                store: store
            )
            .frame(maxWidth: .infinity)

            VStack(spacing: 11) {
                PendulumPhysicalButton(intent: FeedPetIntent(), actionLabel: "ごはん", size: 26, palette: palette)
                PendulumPhysicalButton(intent: TrainPetIntent(), actionLabel: "スロット特訓", size: 26, palette: palette)
                PendulumPhysicalButton(intent: CleanPetIntent(), actionLabel: "おそうじ", size: 26, palette: palette)
            }
            .frame(width: 40)
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 12)
    }

    private func largeBody(
        snapshot: PulsarWidgetSnapshot,
        scene: PulsarSimulatedScene,
        palette: PendulumShellPalette
    ) -> some View {
        VStack(spacing: 16) {
            PendulumLCDWindow(
                snapshot: snapshot,
                scene: scene,
                care: entry.care,
                walkStep: entry.walkStep,
                entryDate: entry.date,
                compact: false,
                palette: palette,
                store: store
            )
            .frame(maxWidth: .infinity)
            .frame(height: 244)

            HStack(spacing: 28) {
                PendulumPhysicalButton(intent: FeedPetIntent(), actionLabel: "ごはん", size: 36, palette: palette)
                PendulumPhysicalButton(intent: TrainPetIntent(), actionLabel: "スロット特訓", size: 36, palette: palette)
                PendulumPhysicalButton(intent: CleanPetIntent(), actionLabel: "おそうじ", size: 36, palette: palette)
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
        .description("1fps歩行・目押しスロット特訓・着せ替え対応の携帯液晶ウィジェット。")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
        .contentMarginsDisabled()
    }
}
