@testable import PENWorld
@testable import PENWorldCore
import StoreKit
import StoreKitTest
import SwiftUI
import Testing

/// 購入の ながれ。にせの App Store（Sample.storekit）なので お金は うごかない
@MainActor
@Suite("せかいパックの お店", .serialized)
struct PackStoreTests {
    private static let pack = VPetPack(
        id: "sample", product: "com.daso.penworld.pack.sample", name: "見本パック", lead: "テストだけの パック",
        items: [.init(image: "none", title: "まち", text: "見本")],
        family: .init(title: "みほん", icon: ["#"], blanket: "AA5544", line: (0 ..< 6).map { ["s\($0)", "ミ\($0)"] })
    )

    private func session() throws -> SKTestSession {
        final class Marker {}
        let url = try #require(Bundle(for: Marker.self).url(forResource: "Sample", withExtension: "storekit"))
        let session = try SKTestSession(contentsOf: url)
        session.resetToDefaultState()
        session.disableDialogs = true
        session.clearTransactions()
        return session
    }

    @Test("買う → もって いる → 入れなおしても のこる → 返金で なくなる")
    func buyAndRefund() async throws {
        let session = try session()
        let store = PackStore(catalog: [Self.pack])
        await store.start()
        #expect(store.owned == [])
        await store.loadProducts()
        #expect(store.shelf == .ready && store.price(of: Self.pack)?.contains("480") == true)
        await store.buy(Self.pack)
        #expect(store.message == nil)
        #expect(store.has(Self.pack) && store.busy == nil)

        let again = PackStore(catalog: [Self.pack])
        #expect(!again.has(Self.pack))
        for _ in 0 ..< 50 where !again.has(Self.pack) {
            await again.refresh()
            try await Task.sleep(for: .milliseconds(100))
        }
        #expect(again.has(Self.pack))
        await store.refresh()
        #expect(store.has(Self.pack))

        let bought = try #require(session.allTransactions().first)
        try session.refundTransaction(identifier: bought.identifier)
        for _ in 0 ..< 50 where store.has(Self.pack) {
            try await Task.sleep(for: .milliseconds(100))
            await store.refresh()
        }
        #expect(!store.has(Self.pack))
    }

    @Test("おうちの 人の 承認まち：承認されるまで つかえない")
    func askToBuy() async throws {
        let session = try session()
        session.askToBuyEnabled = true
        let store = PackStore(catalog: [Self.pack])
        await store.start()
        await store.loadProducts()
        await store.buy(Self.pack)
        #expect(!store.has(Self.pack) && store.message != nil)
        let waiting = try #require(session.allTransactions().first)
        try session.approveAskToBuyTransaction(identifier: waiting.identifier)
        // 知らせは App Store から とどく（混んだ シミュレーターでは 数秒 かかる）
        for _ in 0 ..< 200 where !store.has(Self.pack) {
            try await Task.sleep(for: .milliseconds(100))
        }
        #expect(store.has(Self.pack))
    }

    @Test("まとめ買い：ぜんぶ もって いる ことに なる・1つでも あれば 出さない")
    func bundle() async throws {
        let session = try session()
        let pair = ["sample", "sample2"].map { id in
            VPetPack(
                id: id, product: "com.daso.penworld.pack.\(id)", set: "com.daso.penworld.pack.samples", name: id, lead: "",
                items: [], family: Self.pack.family
            )
        }
        let store = PackStore(catalog: pair)
        await store.start()
        await store.loadProducts()
        let bundle = try #require(store.bundle)
        #expect(bundle.packs.count == 2 && bundle.price.contains("800") && bundle.saving?.contains("160") == true)
        await store.buy(product: bundle.product)
        #expect(store.owned == ["sample", "sample2"] && store.bundle == nil)

        session.clearTransactions()
        let single = PackStore(catalog: pair)
        await single.start()
        await single.loadProducts()
        await single.buy(pair[0])
        #expect(single.owned == ["sample"] && single.bundle == nil)
    }

    @Test("目録が 無ければ 何も しない")
    func empty() async {
        let store = PackStore(catalog: [])
        await store.start()
        #expect(store.owned == nil)
    }

    @Test("お店の 絵")
    func gallery() async throws {
        let session = try session()
        let store = PackStore(catalog: VPetPack.all.isEmpty ? [Self.pack] : VPetPack.all)
        await store.loadProducts()
        // パックごとに 1 枚（ぜんぶ つなぐと 長すぎて 絵に できない）
        for pack in store.catalog {
            let view = PackShopView(store: store, hasPet: true, tryOn: { _ in }, wear: { _ in }, openAlbum: {}).section(pack)
                .padding(16).frame(width: 393).background(PackShopView.ground)
            let renderer = ImageRenderer(content: view)
            renderer.scale = 2
            let data = try #require(renderer.uiImage?.pngData())
            #expect(data.count > 5000)
            if let folder = ProcessInfo.processInfo.environment["GALLERY_DIR"] {
                try data.write(to: URL(fileURLWithPath: folder).appendingPathComponent("30-shop-\(pack.id).png"))
            }
        }
        session.clearTransactions()
    }

    @Test("すける ウィジェット：ピンクの 場所の 壁紙だけ 切りとる")
    func glass() throws {
        let screen = CGSize(width: 430, height: 932)
        func photo(_ widget: Color?) throws -> CGImage {
            let wall = LinearGradient(colors: [.orange, .teal], startPoint: .top, endPoint: .bottom)
            let view = ZStack(alignment: .topLeading) {
                wall
                if let widget {
                    RoundedRectangle(cornerRadius: 26).fill(widget).frame(width: 376, height: 178).offset(x: 27, y: 88)
                }
            }
            let renderer = ImageRenderer(content: view.frame(width: screen.width, height: screen.height))
            renderer.scale = 3
            return try #require(renderer.cgImage)
        }
        let empty = try photo(nil)
        let pink = try photo(Color(red: 1, green: 0, blue: 1))
        let walls = try GlassMaker.cut(pink: pink, empty: empty).get()
        let part = try #require(walls["medium"].flatMap { UIImage(data: $0)?.cgImage })
        #expect(walls.count == 1 && part.width == 1128 && part.height == 534)
        for (first, second) in [(empty, empty), (pink, pink)] {
            #expect(throws: GlassMaker.Problem.self) { try GlassMaker.cut(pink: first, empty: second).get() }
        }
        let view = GlassSetupView().content.padding(16).frame(width: 393).background(PackShopView.ground)
        let data = try #require(ImageRenderer(content: view).uiImage?.pngData())
        #expect(data.count > 20000)
        // 切りとった 壁紙の 上に ウィジェットを のせた ところ
        let folder = FileManager.default.temporaryDirectory
        let file = folder.appendingPathComponent("glass-test.png")
        try walls["medium"]?.write(to: file)
        let entry = VPetEntry(date: Date(), pet: .sample, skin: .steelBlue, colorMode: .color, wall: file)
        let home = Image(decorative: empty, scale: 3).overlay(alignment: .topLeading) {
            VPetBody(entry: entry, family: .systemMedium).frame(width: 376, height: 178)
                .background { VPetBackground(entry: entry) }
                .clipShape(RoundedRectangle(cornerRadius: 26))
                .offset(x: 27, y: 88)
        }
        let shown = try #require(ImageRenderer(content: home).uiImage?.pngData())
        if let folder = ProcessInfo.processInfo.environment["GALLERY_DIR"].map({ URL(fileURLWithPath: $0) }) {
            try data.write(to: folder.appendingPathComponent("38-glass-setup.png"))
            try shown.write(to: folder.appendingPathComponent("39-glass-home.png"))
        }
    }

    @Test("なかまと すみかの 絵")
    func album() throws {
        var pet = VPet.sample
        pet.addGoods(["snow", "hoshioka"])
        pet.chooseHome(VPetHome(rawValue: "hoshioka"))
        pet.chooseNext(.snow)
        let view = WidgetAlbumView(pet: pet, chooseNext: { _ in }, chooseHome: { _ in }, openShop: {}).content
            .padding(16).frame(width: 393).background(PackShopView.ground)
        #expect(VPetFamily.known.allSatisfy { AlbumArt.trio($0) != nil })
        let data = try #require(ImageRenderer(content: view).uiImage?.pngData())
        #expect(data.count > 20000)
        if let folder = ProcessInfo.processInfo.environment["GALLERY_DIR"] {
            try data.write(to: URL(fileURLWithPath: folder).appendingPathComponent("37-album.png"))
        }
    }
}
