import Foundation

/// App Group の 中に ペットを 1 匹だけ 保存する
public struct VPetStore: Sendable {
    public let baseDirectory: URL

    public init(appGroupID: String = PulsarConstants.appGroupID) {
        #if os(Linux)
            baseDirectory = FileManager.default.temporaryDirectory.appendingPathComponent(appGroupID, isDirectory: true)
        #else
            baseDirectory = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroupID)
                ?? FileManager.default.temporaryDirectory.appendingPathComponent("PENWorldShared", isDirectory: true)
        #endif
    }

    public init(baseDirectory: URL) {
        self.baseDirectory = baseDirectory
    }

    public var petURL: URL {
        baseDirectory.appendingPathComponent("pulsar-vpet.json")
    }

    /// 前の 版（アプリと つながって いた ころ）の お世話の 記録。色の 設定だけ 引きつぐ
    var oldCareURL: URL {
        baseDirectory.appendingPathComponent("pulsar-pet-care.json")
    }

    /// 保存された ままの ペット。`advance(to:)` は よぶ 側で
    public func load() -> VPet {
        if let data = try? Data(contentsOf: petURL), let pet = Self.decode(data) { return pet }
        var fresh = VPet()
        if let data = try? Data(contentsOf: oldCareURL), let old = try? JSONDecoder().decode(OldCare.self, from: data) {
            fresh.skin = old.shellSkin.flatMap(LcdShellSkin.init(rawValue:)) ?? fresh.skin
            fresh.colorMode = old.colorMode.flatMap(LcdColorMode.init(rawValue:)) ?? fresh.colorMode
        }
        return fresh
    }

    public func save(_ pet: VPet) throws {
        try FileManager.default.createDirectory(at: baseDirectory, withIntermediateDirectories: true)
        try JSONEncoder().encode(pet).write(to: petURL, options: .atomic)
    }

    /// 時間を すすめて → さわって → 保存
    @discardableResult
    public func update(now: Date = Date(), _ change: (inout VPet) -> Void) throws -> VPet {
        var pet = load()
        pet.advance(to: now)
        change(&pet)
        try save(pet)
        return pet
    }

    /// 項目が ふえても 前の セーブが 読める ように、はじめの 値の 上に かさねてから 読む。数は かならず 範囲に おさめる
    static func decode(_ data: Data) -> VPet? {
        guard let saved = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let base = try? JSONSerialization.jsonObject(with: JSONEncoder().encode(VPet())) as? [String: Any],
              let merged = try? JSONSerialization.data(withJSONObject: base.merging(saved) { _, new in new }),
              var pet = try? JSONDecoder().decode(VPet.self, from: merged)
        else { return nil }
        pet.sanitize()
        return pet
    }

    private struct OldCare: Decodable {
        let shellSkin: String?
        let colorMode: String?
    }
}

extension VPet {
    mutating func sanitize() {
        func clamp(_ value: Int, _ low: Int, _ high: Int) -> Int {
            min(high, max(low, value))
        }
        let year = 60 * 24 * 365
        hunger = clamp(hunger, 0, VPetLimit.hearts)
        mood = clamp(mood, 0, VPetLimit.hearts)
        weight = clamp(weight, 5, 99)
        discipline = clamp(discipline, 0, 100)
        poop = clamp(poop, 0, VPetLimit.poop)
        generation = clamp(generation, 0, 9999)
        ageMinutes = clamp(ageMinutes, 0, year)
        stageMinutes = clamp(stageMinutes, 0, year)
        mistakes = clamp(mistakes, 0, 999)
        totalMistakes = clamp(totalMistakes, 0, 9999)
        training = clamp(training, 0, 999)
        statusPage = clamp(statusPage, 0, 3)
        medicineLeft = clamp(medicineLeft, 0, VPetLimit.medicine)
        records = Array(records.suffix(20))
        moves = Array(moves.suffix(VPetMove.limit))
        for key: WritableKeyPath<VPet, Int> in [
            \.hungerClock, \.moodClock, \.poopClock, \.hungerCall, \.moodCall, \.lightCall, \.sickCall,
            \.dirtyMinutes, \.starveMinutes, \.sickMinutes, \.snackRun, \.tantrumMinutes, \.idleMinutes,
        ] {
            self[keyPath: key] = clamp(self[keyPath: key], 0, year)
        }
        lastTrainAge = clamp(lastTrainAge, -VPetLimit.trainGap, ageMinutes)
        if grade == .final { lifespan = clamp(lifespan, 0, ageMinutes + 6 * 24 * 60) }
    }
}
