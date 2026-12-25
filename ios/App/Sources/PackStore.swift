import Foundation
import Observation
import PENWorldCore
import StoreKit

/// せかいパックの 購入。もって いるかは App Store の 署名つきの 記録（`Transaction.currentEntitlements`）だけで きめる。
/// 自前の サーバーも 会員登録も ない。オフラインでも iPhone の 中の 記録から わかる
@MainActor
@Observable
final class PackStore {
    enum Shelf: Equatable {
        case loading
        case ready
        /// 値段が とれない（オフライン・まだ 売って いない）
        case closed
    }

    let catalog: [VPetPack]
    /// もって いる パックの 番号。App Store の 返事を まだ きいて いない 間は nil
    private(set) var owned: [String]?
    private(set) var shelf = Shelf.loading
    /// 手つづき中の 商品（復元は "restore"）
    private(set) var busy: String?
    var message: String?

    private var products: [String: Product] = [:]
    /// いま 買った（署名を たしかめた）けれど、`currentEntitlements` に まだ 出て こない 商品。はらった 人を 待たせない
    @ObservationIgnored private var justBought: Set<String> = []
    @ObservationIgnored private var updates: Task<Void, Never>?

    init(catalog: [VPetPack] = VPetPack.all) {
        self.catalog = catalog
    }

    func price(of pack: VPetPack) -> String? {
        products[pack.product]?.displayPrice
    }

    /// まとめ買い。中の パックを 1 つでも もって いる 人には 出さない（同じ 物に 2 回 はらわせない）
    struct Bundle: Equatable {
        let product: String
        let packs: [VPetPack]
        let price: String
        /// べつべつに 買うより やすい ぶん（値段が そろって いる 時だけ）
        let saving: String?
    }

    var bundle: Bundle? {
        guard owned != nil, let id = catalog.compactMap(\.set).first, let product = products[id] else { return nil }
        let packs = catalog.filter { $0.set == id }
        guard !packs.contains(where: { has($0) }) else { return nil }
        let singles = packs.compactMap { products[$0.product]?.price }
        let gap = singles.reduce(Decimal(0), +) - product.price
        return Bundle(
            product: id, packs: packs, price: product.displayPrice,
            saving: singles.count == packs.count && gap > 0 ? gap.formatted(product.priceFormatStyle) : nil
        )
    }

    func has(_ pack: VPetPack) -> Bool {
        owned?.contains(pack.id) == true
    }

    /// アプリを ひらいた 時に 1 回。承認まちの 購入・ほかの 端末での 購入・返金も ここへ とどく
    func start() async {
        guard !catalog.isEmpty else { return }
        if updates == nil {
            updates = Task { [weak self] in
                for await update in Transaction.updates {
                    if case let .verified(transaction) = update {
                        // 承認された 購入も、`currentEntitlements` に 出る まで 待たせない
                        if transaction.revocationDate == nil {
                            self?.justBought.insert(transaction.productID)
                        } else {
                            self?.justBought.remove(transaction.productID)
                        }
                        await transaction.finish()
                    }
                    await self?.refresh()
                }
            }
        }
        await refresh()
    }

    /// もって いる 物を たしかめなおす
    func refresh() async {
        var bought: Set<String> = []
        for await entitlement in Transaction.currentEntitlements {
            guard case let .verified(transaction) = entitlement, transaction.revocationDate == nil else { continue }
            bought.insert(transaction.productID)
        }
        justBought.subtract(bought)
        bought.formUnion(justBought)
        owned = catalog.filter { bought.contains($0.product) || $0.set.map(bought.contains) == true }.map(\.id)
    }

    func loadProducts() async {
        if products.isEmpty { shelf = .loading }
        if let found = try? await Product.products(for: Set(catalog.map(\.product) + catalog.compactMap(\.set))), !found.isEmpty {
            products = Dictionary(found.map { ($0.id, $0) }) { first, _ in first }
        }
        shelf = products.isEmpty ? .closed : .ready
    }

    func buy(_ pack: VPetPack) async {
        await buy(product: pack.product)
    }

    /// `busy` は 手つづき中の 商品の 番号
    func buy(product id: String) async {
        guard busy == nil, let product = products[id] else { return }
        busy = id
        message = nil
        defer { busy = nil }
        do {
            switch try await product.purchase() {
            case let .success(.verified(transaction)):
                justBought.insert(transaction.productID)
                await transaction.finish()
                await refresh()
            case .success(.unverified):
                message = "購入を たしかめられませんでした。「購入を 復元」を ためして ください"
            case .pending:
                message = "承認を まって います。承認されると 自動で つかえるように なります"
            case .userCancelled:
                break
            @unknown default:
                break
            }
        } catch {
            message = "購入できませんでした。通信の ようすを たしかめて、もういちど ためして ください"
        }
    }

    /// 機種を かえた・入れなおした 時
    func restore() async {
        guard busy == nil else { return }
        busy = "restore"
        message = nil
        defer { busy = nil }
        do {
            try await AppStore.sync()
            await refresh()
            message = owned?.isEmpty == false ? "購入を 復元しました" : "この Apple Account で 買った パックは ありません"
        } catch StoreKitError.userCancelled {
            return
        } catch {
            message = "復元できませんでした。通信の ようすを たしかめて ください"
        }
    }
}
