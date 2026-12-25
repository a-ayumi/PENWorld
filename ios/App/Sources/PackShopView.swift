import PENWorldCore
import SwiftUI

/// せかいパックの お店。中身を ぜんぶ 見てから 買える
struct PackShopView: View {
    let store: PackStore
    /// ウィジェットに いま 生きて いる 子が いる（買った たねは つぎから）
    let hasPet: Bool
    /// いま 箱庭を この パックに 着せかえる
    let wear: (VPetPack) -> Void

    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 28) {
                    ForEach(store.catalog) { pack in
                        section(pack)
                    }
                    footer
                }
                .padding(16)
            }
            .background(Self.ground)
            .navigationTitle("せかいパック")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("とじる") { dismiss() }
                        .accessibilityIdentifier("shop.close")
                }
            }
        }
        .tint(Self.gold)
        .task { await store.loadProducts() }
    }

    func section(_ pack: VPetPack) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            Text(pack.name).font(.title2.bold()).foregroundStyle(.white)
            Text(pack.lead).font(.subheadline).foregroundStyle(.white.opacity(0.8))
            ForEach(pack.items, id: \.image) { item in
                VStack(alignment: .leading, spacing: 6) {
                    if let image = Self.picture(item.image) {
                        Image(uiImage: image)
                            .interpolation(.none)
                            .resizable()
                            .scaledToFit()
                            .accessibilityHidden(true)
                    }
                    Text(item.title).font(.headline).foregroundStyle(.white)
                    Text(item.text).font(.footnote).foregroundStyle(.white.opacity(0.75))
                }
                .accessibilityElement(children: .combine)
            }
            VStack(alignment: .leading, spacing: 4) {
                note("1回 買うと ずっと つかえます（月ごとの 料金は ありません）")
                note("かわるのは 見た目だけです。つよさや 育つ はやさは おなじです")
                note("町・敵・城は べつべつに 着せかえられて、いつでも もとに もどせます")
                note("ウィジェットの 子は、つぎに たねを えらぶ 時から 育てられます" + (hasPet ? "（いまの 子は そのまま です）" : ""))
            }
            buyButton(pack)
        }
    }

    @ViewBuilder
    private func buyButton(_ pack: VPetPack) -> some View {
        if store.has(pack) {
            Label("もって います", systemImage: "checkmark.seal.fill")
                .font(.subheadline.bold())
                .foregroundStyle(Self.gold)
            wide("いま 箱庭を 着せかえる", id: "shop.wear.\(pack.id)") {
                wear(pack)
                dismiss()
            }
        } else if let price = store.price(of: pack) {
            wide(store.busy == pack.id ? "手つづき中…" : "\(price) で 買う", id: "shop.buy.\(pack.id)") {
                Task { await store.buy(pack) }
            }
            .disabled(store.busy != nil)
        } else if store.shelf == .loading {
            ProgressView().tint(.white).frame(maxWidth: .infinity, minHeight: 50)
        } else {
            Text("いまは お店に つながりません").font(.footnote).foregroundStyle(.white.opacity(0.75))
            wide("もういちど つなぐ", id: "shop.retry") {
                Task { await store.loadProducts() }
            }
        }
    }

    private var footer: some View {
        VStack(alignment: .leading, spacing: 10) {
            if let message = store.message {
                Text(message)
                    .font(.footnote.bold())
                    .foregroundStyle(Self.gold)
                    .accessibilityIdentifier("shop.message")
            }
            Button(store.busy == "restore" ? "たしかめて います…" : "購入を 復元") {
                Task { await store.restore() }
            }
            .disabled(store.busy != nil)
            .frame(minHeight: 44)
            .accessibilityIdentifier("shop.restore")
            Text("前に 買った パックが 出ない 時や、iPhone を かえた 時に つかいます。")
                .font(.caption)
                .foregroundStyle(.white.opacity(0.65))
        }
    }

    private func note(_ text: String) -> some View {
        Text("・" + text).font(.footnote).foregroundStyle(.white.opacity(0.85))
    }

    private func wide(_ title: String, id: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .font(.headline)
                .foregroundStyle(Color(red: 0.11, green: 0.07, blue: 0.02))
                .frame(maxWidth: .infinity, minHeight: 50)
                .background(Self.gold)
        }
        .accessibilityIdentifier(id)
    }

    private static func picture(_ name: String) -> UIImage? {
        Bundle.main.url(forResource: name, withExtension: "png").flatMap { UIImage(contentsOfFile: $0.path) }
    }

    private static let gold = Color(red: 0.95, green: 0.71, blue: 0.24)
    static let ground = Color(red: 0.09, green: 0.08, blue: 0.07)
}
