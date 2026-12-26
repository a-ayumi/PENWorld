import PENWorldCore
import SwiftUI

/// せかいパックの お店。中身を ぜんぶ 見てから 買える
struct PackShopView: View {
    let store: PackStore
    /// ウィジェットに いま 生きて いる 子が いる（買った たねは つぎから）
    let hasPet: Bool
    /// まだ もって いない パックを 3 分だけ 箱庭に 着せる
    let tryOn: (VPetPack) -> Void
    /// いま 箱庭を この パックに 着せかえる
    let wear: (VPetPack) -> Void
    /// ウィジェットの「なかまと すみか」を ひらく
    let openAlbum: () -> Void

    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 28) {
                    if let bundle = store.bundle {
                        bundleSection(bundle)
                    }
                    // 箱庭も かわる 大きな パック → ウィジェットだけの 小さな パック
                    ForEach(store.catalog.filter { !$0.widgetOnly } + store.catalog.filter(\.widgetOnly)) { pack in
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
            if pack.widgetOnly || pack.suitsOnly {
                Text(pack.suitsOnly ? "旅人の ふくの パック" : "ウィジェットだけの パック")
                    .font(.caption.bold())
                    .foregroundStyle(Self.gold)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 3)
                    .overlay(Rectangle().stroke(Self.gold, lineWidth: 1))
            }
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
                note(Self.scope(pack))
                if !pack.suitsOnly {
                    note("ウィジェットの 子は、つぎに たねを えらぶ 時から 育てられます" + (hasPet ? "（いまの 子は そのまま です）" : ""))
                }
            }
            if store.owned != nil, !store.has(pack), !pack.widgetOnly {
                outlined("箱庭で ためす（3分・無料）", id: "shop.try.\(pack.id)") {
                    tryOn(pack)
                    dismiss()
                }
            }
            buyButton(pack)
        }
    }

    func bundleSection(_ bundle: PackStore.Bundle) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("\(bundle.packs.count)つ まとめて").font(.title2.bold()).foregroundStyle(.white)
            Text(bundle.packs.map(\.name).joined(separator: "・")).font(.subheadline).foregroundStyle(.white.opacity(0.8))
            if let saving = bundle.saving {
                note("べつべつに 買うより \(saving) やすく なります")
            }
            note("1回 買うと ずっと つかえます。中身は 下で ぜんぶ 見られます")
            note("あとから 1つずつ 買い足す 時は、この 値段には なりません")
            wide(store.busy == bundle.product ? "手つづき中…" : "\(bundle.price) で まとめて 買う", id: "shop.buy.bundle") {
                Task { await store.buy(product: bundle.product) }
            }
            .disabled(store.busy != nil)
        }
        .padding(14)
        .overlay(Rectangle().stroke(Self.gold, lineWidth: 1))
    }

    @ViewBuilder
    private func buyButton(_ pack: VPetPack) -> some View {
        if store.has(pack) {
            Label("もって います", systemImage: "checkmark.seal.fill")
                .font(.subheadline.bold())
                .foregroundStyle(Self.gold)
            if pack.widgetOnly {
                wide("なかまと すみかを えらぶ", id: "shop.album.\(pack.id)") {
                    dismiss()
                    openAlbum()
                }
            } else {
                wide(pack.suitsOnly ? "いま 旅人が きがえる" : "いま 箱庭を 着せかえる", id: "shop.wear.\(pack.id)") {
                    wear(pack)
                    dismiss()
                }
            }
        } else if let price = store.price(of: pack) {
            wide(store.busy == pack.product ? "手つづき中…" : "\(price) で 買う", id: "shop.buy.\(pack.id)") {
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

    private static func scope(_ pack: VPetPack) -> String {
        if pack.suitsOnly { return "ふくは「きせかえ」で いつでも えらべます。町や 敵は かわりません" }
        return pack.widgetOnly
            ? "箱庭の 町や 敵は かわりません。すみかは「なかまと すみか」で いつでも えらべます"
            : "町・敵・城は べつべつに 着せかえられて、いつでも もとに もどせます"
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

    private func outlined(_ title: String, id: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .font(.headline)
                .foregroundStyle(Self.gold)
                .frame(maxWidth: .infinity, minHeight: 50)
                .overlay(Rectangle().stroke(Self.gold, lineWidth: 1.5))
                .contentShape(Rectangle())
        }
        .accessibilityIdentifier(id)
    }

    private static func picture(_ name: String) -> UIImage? {
        Bundle.main.url(forResource: name, withExtension: "png").flatMap { UIImage(contentsOfFile: $0.path) }
    }

    static let gold = Color(red: 0.95, green: 0.71, blue: 0.24)
    static let ground = Color(red: 0.09, green: 0.08, blue: 0.07)
}
