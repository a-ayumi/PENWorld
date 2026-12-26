import PENWorldCore
import PhotosUI
import SwiftUI
import WidgetKit

/// すける ウィジェット：写真 2 まいで、壁紙の その 場所だけを ウィジェットの うしろに しく。
/// 写真は 端末の 中だけで つかい、切りとった 所の ほかは のこさない
struct GlassSetupView: View {
    @Environment(\.dismiss) private var dismiss
    @State private var marking = false
    @State private var pinkItem: PhotosPickerItem?
    @State private var emptyItem: PhotosPickerItem?
    @State private var message: String?
    @State private var done = VPetStore().loadGlass().walls.isEmpty == false

    private let store = VPetStore()

    var body: some View {
        NavigationStack {
            ScrollView { content.padding(16) }
                .background(PackShopView.ground)
                .navigationTitle("すける ウィジェット")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button("とじる") { dismiss() }.accessibilityIdentifier("glass.close")
                    }
                }
        }
        .tint(PackShopView.gold)
        .onChange(of: emptyItem) { make() }
        .onChange(of: pinkItem) { make() }
        .onDisappear { if marking { mark(false) } }
    }

    var content: some View {
        VStack(alignment: .leading, spacing: 18) {
            Text("壁紙の 上に、山や 木と ペットだけが うかんで 見えます。スクリーンショットを 2 まい つかいます。")
                .foregroundStyle(.white)
            step(1, "ウィジェットを ピンクに する", "場所を はかる ための 色です。10 分で もとに もどります") {
                Button(marking ? "ピンクに しました" : "ピンクに する") { mark(true) }
                    .buttonStyle(.borderedProminent)
                    .foregroundStyle(.black)
                    .accessibilityIdentifier("glass.mark")
            }
            step(2, "ホーム画面で 2 まい とる", "① ピンクの ウィジェットが 見える ページ\n② 何も ない ページ（アイコンを 長押し → いちばん 右まで めくる）") {
                EmptyView()
            }
            step(3, "写真を えらぶ", "写真は この iPhone の 中だけで つかいます") {
                HStack(spacing: 10) {
                    picker("① ピンクの ページ", $pinkItem)
                    picker("② 何も ない ページ", $emptyItem)
                }
            }
            if let message {
                Text(message)
                    .font(.footnote.bold())
                    .foregroundStyle(Color(red: 0.11, green: 0.07, blue: 0.02))
                    .frame(maxWidth: .infinity)
                    .padding(12)
                    .background(PackShopView.gold)
                    .accessibilityIdentifier("glass.message")
            }
            if done {
                Button("もとの 景色に もどす") { clear() }.accessibilityIdentifier("glass.clear")
            }
            Text("""
            ・壁紙や ウィジェットの 場所を かえたら、もういちど つくって ください
            ・同じ 大きさは 1 つだけ 合います
            ・ホーム画面を 長押し →「編集」→「カスタマイズ」で「クリア」に している 時は、つくらなくても すけます
            """)
            .font(.footnote)
            .foregroundStyle(.white.opacity(0.75))
        }
    }

    private func step(_ number: Int, _ title: String, _ note: String, @ViewBuilder _ action: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("\(number). \(title)").font(.headline).foregroundStyle(.white)
            Text(note)
                .font(.footnote)
                .foregroundStyle(.white.opacity(0.75))
                .fixedSize(horizontal: false, vertical: true)
            action()
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .overlay(Rectangle().stroke(.white.opacity(0.2), lineWidth: 1))
    }

    private func picker(_ title: String, _ item: Binding<PhotosPickerItem?>) -> some View {
        PhotosPicker(selection: item, matching: .screenshots) {
            HStack(spacing: 4) {
                if item.wrappedValue != nil { Image(systemName: "checkmark.circle.fill") }
                Text(title).font(.footnote.bold())
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 12)
            .overlay(Rectangle().stroke(PackShopView.gold, lineWidth: 1))
        }
    }

    private func mark(_ pink: Bool) {
        marking = pink
        try? store.setMarking(pink ? Date().addingTimeInterval(VPetGlass.markTime) : nil)
        WidgetCenter.shared.reloadTimelines(ofKind: PulsarConstants.widgetKind)
    }

    private func clear() {
        try? store.setWalls([:])
        done = false
        marking = false
        message = "もとの 景色に もどしました"
        WidgetCenter.shared.reloadTimelines(ofKind: PulsarConstants.widgetKind)
    }

    private func make() {
        guard let pinkItem, let emptyItem else { return }
        message = "つくって います…"
        Task {
            guard let pink = await photo(pinkItem), let empty = await photo(emptyItem) else {
                message = "写真を 読めませんでした"
                return
            }
            switch GlassMaker.cut(pink: pink, empty: empty) {
            case let .success(walls):
                do {
                    try store.setWalls(walls)
                    marking = false
                    done = true
                    message = "できました！ ホーム画面を 見て ください"
                    WidgetCenter.shared.reloadTimelines(ofKind: PulsarConstants.widgetKind)
                } catch {
                    message = "保存 できませんでした"
                }
            case let .failure(problem):
                message = problem.text
            }
        }
    }

    private func photo(_ item: PhotosPickerItem) async -> CGImage? {
        guard let data = try? await item.loadTransferable(type: Data.self) else { return nil }
        return UIImage(data: data)?.cgImage
    }
}

/// ピンクの 四角を さがして、同じ 場所を 何も ない 写真から 切りとる
enum GlassMaker {
    enum Problem: Error {
        case differentSize
        case noPink
        case pinkInEmpty

        var text: String {
            switch self {
            case .differentSize: "2 まいの 大きさが ちがいます。同じ iPhone の たて向きの 写真を えらんで ください"
            case .noPink: "①に ピンクの ウィジェットが 見つかりません。1 から やりなおして ください"
            case .pinkInEmpty: "②にも ピンクの ウィジェットが うつって います。何も ない ページを えらんで ください"
            }
        }
    }

    static func cut(pink: CGImage, empty: CGImage) -> Result<[String: Data], Problem> {
        guard pink.width == empty.width, pink.height == empty.height else { return .failure(.differentSize) }
        guard spots(empty).isEmpty else { return .failure(.pinkInEmpty) }
        var walls: [String: Data] = [:]
        for spot in spots(pink) {
            let size = spot.size(in: pink.width)
            let rect = CGRect(x: spot.x, y: spot.y, width: spot.width, height: spot.height)
            // 同じ 大きさが 2 つ あれば 上の ほう
            guard walls[size] == nil, let part = empty.cropping(to: rect) else { continue }
            walls[size] = UIImage(cgImage: part).pngData()
        }
        return walls.isEmpty ? .failure(.noPink) : .success(walls)
    }

    private static func spots(_ image: CGImage) -> [VPetGlass.Spot] {
        let (width, height) = (image.width, image.height)
        var pixels = [UInt8](repeating: 0, count: width * height * 4)
        let drawn = pixels.withUnsafeMutableBytes { buffer -> Bool in
            guard let space = CGColorSpace(name: CGColorSpace.sRGB), let context = CGContext(
                data: buffer.baseAddress, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
                space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ) else { return false }
            context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
            return true
        }
        return drawn ? VPetGlass.spots(in: pixels, width: width, height: height) : []
    }
}
