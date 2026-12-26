import Foundation
import PENWorldCore

/// 評価の おねがいの 記録。この iPhone の 中だけに のこす（外へは 送らない）
enum ReviewStore {
    private static let key = "pulsar.reviewAsk"

    static func update(in defaults: UserDefaults = .standard, _ change: (inout VPetReviewAsk) -> Bool) -> Bool {
        var ask = defaults.data(forKey: key)
            .flatMap { try? JSONDecoder().decode(VPetReviewAsk.self, from: $0) } ?? VPetReviewAsk()
        let result = change(&ask)
        defaults.set(try? JSONEncoder().encode(ask), forKey: key)
        return result
    }
}
