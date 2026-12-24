import SwiftUI
import WidgetKit

struct Entry: TimelineEntry { let date: Date; let kind: Int }

struct Provider: TimelineProvider {
    func placeholder(in _: Context) -> Entry { Entry(date: .now, kind: 0) }
    func getSnapshot(in _: Context, completion: @escaping (Entry) -> Void) { completion(Entry(date: .now, kind: 0)) }
    func getTimeline(in _: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        // 10 秒ごとに 透かし方を かえる
        let start = Date.now
        completion(Timeline(entries: (0 ..< 180).map { Entry(date: start + Double($0) * 10, kind: $0 % 7) }, policy: .atEnd))
    }
}

struct LabView: View {
    @Environment(\.widgetRenderingMode) var mode
    @Environment(\.showsWidgetContainerBackground) var shows
    let kind: Int
    static let names = ["0 Color.clear", "1 empty", "2 clear+glass.clear", "3 bg glass.clear", "4 ultraThin", "5 clear+glass.regular", "6 plain blue"]

    var card: some View {
        VStack(spacing: 4) {
            HStack { Color.orange; Color.green; Color.pink }.frame(height: 40)
            Text(Self.names[kind]).font(.caption.bold())
            Text("\(mode.description) bg=\(shows ? "y" : "n")").font(.caption2)
        }.padding(10).frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    var body: some View {
        switch kind {
        case 0: card.containerBackground(Color.clear, for: .widget)
        case 1: card.containerBackground(for: .widget) {}
        case 2: card.glassEffect(.clear, in: ContainerRelativeShape()).containerBackground(Color.clear, for: .widget)
        case 3: card.containerBackground(for: .widget) { Color.clear.glassEffect(.clear, in: ContainerRelativeShape()) }
        case 4: card.containerBackground(.ultraThinMaterial, for: .widget)
        case 5: card.glassEffect(.regular, in: ContainerRelativeShape()).containerBackground(Color.clear, for: .widget)
        default: card.containerBackground(Color.blue, for: .widget)
        }
    }
}

@main struct LabWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "lab", provider: Provider()) { LabView(kind: $0.kind) }
            .configurationDisplayName("Zlab").supportedFamilies([.systemSmall, .systemMedium]).contentMarginsDisabled()
    }
}
