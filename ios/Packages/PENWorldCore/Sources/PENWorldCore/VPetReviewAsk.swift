import Foundation

/// App Store の 評価を いつ おねがい するか。
/// はじめたばかりの 人・ペットが こまって いる 時・いなく なった 時には おねがい しない
public struct VPetReviewAsk: Codable, Sendable, Equatable {
    /// ひらいた 日が これだけ たまったら
    public static let days = 3
    /// ウィジェットの ペットが いない 人は、箱庭を これだけ ひらいたら
    public static let gardenDays = 7
    /// つぎの おねがいまで（日）。iOS の「1 年に 3 回まで」に おさまる 長さ
    public static let gap = 122

    /// ひらいた 日の 数（おなじ 日は 1 回だけ かぞえる）
    public private(set) var openedDays = 0
    private var lastDay: String?
    private var askedAt: Date?

    public init() {}

    /// アプリを ひらいた。いまが おねがいに よい 時なら true
    public mutating func opened(with pet: VPet, now: Date = Date(), timeZone: TimeZone = .current) -> Bool {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = timeZone
        let parts = calendar.dateComponents([.year, .month, .day], from: now)
        let today = "\(parts.year ?? 0)-\(parts.month ?? 0)-\(parts.day ?? 0)"
        if today != lastDay {
            lastDay = today
            openedDays += 1
        }
        guard canAsk(now: now) else { return false }
        switch pet.phase {
        case .alive: return pet.grade >= .adult && !pet.isCalling
        case .waiting, .moved: return openedDays >= Self.gardenDays
        case .gone: return false
        }
    }

    /// おねがい する 直前に よぶ。true なら 1 回ぶん つかった ことに なる
    public mutating func takeTurn(now: Date = Date()) -> Bool {
        guard canAsk(now: now) else { return false }
        askedAt = now
        return true
    }

    private func canAsk(now: Date) -> Bool {
        guard openedDays >= Self.days else { return false }
        guard let askedAt else { return true }
        return now.timeIntervalSince(askedAt) >= Double(Self.gap) * 86400
    }
}
