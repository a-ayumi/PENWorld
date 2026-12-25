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
        for _ in 0 ..< 50 where !store.has(Self.pack) {
            try await Task.sleep(for: .milliseconds(100))
        }
        #expect(store.has(Self.pack))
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
            let view = PackShopView(store: store, hasPet: true) { _ in }.section(pack)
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
}
