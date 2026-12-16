import AppIntents
import PENWorldCore
import SwiftUI
import WidgetKit

struct PulsarDioramaEntry: TimelineEntry {
    let date: Date
    let snapshot: PulsarWidgetSnapshot?
    let scene: PulsarSimulatedScene?
    let care: PulsarPetCareState
    let walkStep: Int
}

struct PulsarDioramaProvider: TimelineProvider {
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
            walkStep: 0
        )
    }

    func getSnapshot(in context: Context, completion: @escaping (PulsarDioramaEntry) -> Void) {
        let now = Date()
        let snapshot = store.loadSnapshot() ?? (context.isPreview ? PulsarWidgetSnapshot.sample() : nil)
        let scene = snapshot.map { simulator.simulate(snapshot: $0, at: now) }
        let care = store.loadCareState().aged(to: now)
        completion(PulsarDioramaEntry(date: now, snapshot: snapshot, scene: scene, care: care, walkStep: care.walkStep))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<PulsarDioramaEntry>) -> Void) {
        let now = Date()
        let snapshot = store.loadSnapshot()
        let baseCare = store.loadCareState()

        guard let snapshot else {
            let entry = PulsarDioramaEntry(
                date: now,
                snapshot: nil,
                scene: nil,
                care: baseCare.aged(to: now),
                walkStep: baseCare.walkStep
            )
            let next = Calendar.current.date(byAdding: .minute, value: 15, to: now) ?? now.addingTimeInterval(900)
            completion(Timeline(entries: [entry], policy: .after(next)))
            return
        }

        let entries = (0 ..< 30).map { step in
            let entryDate = now.addingTimeInterval(Double(step) * 2 * 60)
            let scene = simulator.simulate(snapshot: snapshot, at: entryDate)
            return PulsarDioramaEntry(
                date: entryDate,
                snapshot: snapshot,
                scene: scene,
                care: baseCare.aged(to: entryDate),
                walkStep: baseCare.walkStep + step
            )
        }
        completion(Timeline(entries: entries, policy: .atEnd))
    }
}

struct PulsarDioramaWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: PulsarDioramaEntry

    private let store = PulsarSnapshotStore()

    var body: some View {
        ZStack {
            PendulumShellBackground()

            if let snapshot = entry.snapshot, let scene = entry.scene {
                switch family {
                case .systemSmall:
                    smallBody(snapshot: snapshot, scene: scene)
                case .systemLarge:
                    largeBody(snapshot: snapshot, scene: scene)
                default:
                    mediumBody(snapshot: snapshot, scene: scene)
                }
            } else {
                emptyView
            }
        }
        .widgetURL(PulsarConstants.deepLinkURL)
        .containerBackground(PendulumTheme.shellBottom, for: .widget)
    }

    private func smallBody(snapshot: PulsarWidgetSnapshot, scene: PulsarSimulatedScene) -> some View {
        VStack(spacing: 6) {
            Text("PENDULUM")
                .font(.system(size: 8, weight: .black, design: .monospaced))
                .tracking(1.6)
                .foregroundStyle(PendulumTheme.cageMetal)

            PendulumLCDWindow(
                snapshot: snapshot,
                scene: scene,
                care: entry.care,
                walkStep: entry.walkStep,
                compact: true,
                store: store
            )

            HStack(spacing: 14) {
                PendulumPhysicalButton(intent: FeedPetIntent(), letter: "A", size: 22)
                PendulumPhysicalButton(intent: TrainPetIntent(), letter: "B", size: 22)
            }
        }
        .padding(.horizontal, 11)
        .padding(.vertical, 10)
    }

    /// 実機ペンデュラム比率：左に液晶、右に単色マットラバーの縦 3 連 A / B / C ボタン
    private func mediumBody(snapshot: PulsarWidgetSnapshot, scene: PulsarSimulatedScene) -> some View {
        HStack(spacing: 10) {
            VStack(spacing: 4) {
                Text("PULSAR PENDULUM")
                    .font(.system(size: 8.5, weight: .black, design: .monospaced))
                    .tracking(1.4)
                    .foregroundStyle(PendulumTheme.cageMetal)

                PendulumLCDWindow(
                    snapshot: snapshot,
                    scene: scene,
                    care: entry.care,
                    walkStep: entry.walkStep,
                    compact: false,
                    store: store
                )
            }
            .frame(maxWidth: .infinity)

            VStack(spacing: 10) {
                PendulumPhysicalButton(intent: FeedPetIntent(), letter: "A", size: 26)
                PendulumPhysicalButton(intent: TrainPetIntent(), letter: "B", size: 26)
                PendulumPhysicalButton(intent: CleanPetIntent(), letter: "C", size: 26)
            }
            .frame(width: 56)
            .padding(.top, 10)
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 11)
    }

    private func largeBody(snapshot: PulsarWidgetSnapshot, scene: PulsarSimulatedScene) -> some View {
        VStack(spacing: 14) {
            Text("PULSAR PENDULUM")
                .font(.system(size: 11, weight: .black, design: .monospaced))
                .tracking(2.0)
                .foregroundStyle(PendulumTheme.cageMetal)
                .padding(.top, 6)

            PendulumLCDWindow(
                snapshot: snapshot,
                scene: scene,
                care: entry.care,
                walkStep: entry.walkStep,
                compact: false,
                store: store
            )
            .frame(maxWidth: .infinity)
            .frame(height: 228)

            HStack(spacing: 24) {
                PendulumPhysicalButton(intent: FeedPetIntent(), letter: "A", size: 36)
                PendulumPhysicalButton(intent: TrainPetIntent(), letter: "B", size: 36)
                PendulumPhysicalButton(intent: CleanPetIntent(), letter: "C", size: 36)
            }
            .padding(.bottom, 4)
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 12)
    }

    private var emptyView: some View {
        VStack(spacing: 8) {
            PixelBitmapIcon(kind: .heart, pixelSize: 4, active: true)
            Text("PULSAR PENDULUM")
                .font(.system(size: 9.5, weight: .black, design: .monospaced))
                .tracking(1.4)
                .foregroundStyle(PendulumTheme.cageMetal)
        }
    }
}

struct PulsarDioramaWidget: Widget {
    let kind: String = PulsarConstants.widgetKind

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: PulsarDioramaProvider()) { entry in
            PulsarDioramaWidgetView(entry: entry)
        }
        .configurationDisplayName("PULSAR ペンデュラム")
        .description("ペンデュラム風の携帯液晶ウィジェット。")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
        .contentMarginsDisabled()
    }
}
