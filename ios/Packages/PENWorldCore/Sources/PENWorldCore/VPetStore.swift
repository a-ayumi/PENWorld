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
        if let form { family = form.family }
        hunger = clamp(hunger, 0, VPetLimit.gauge)
        mood = clamp(mood, 0, VPetLimit.gauge)
        noise = clamp(noise, 0, VPetLimit.noise)
        bond = clamp(bond, 0, VPetLimit.bond)
        generation = clamp(generation, 0, 9999)
        ageMinutes = clamp(ageMinutes, 0, year)
        stageMinutes = clamp(stageMinutes, 0, year)
        neglect = clamp(neglect, 0, 999)
        statusPage = clamp(statusPage, 0, 2)
        warmth = clamp(warmth, 0, 3)
        for key: WritableKeyPath<VPet, Int> in [\.power, \.guarding, \.spirit] {
            self[keyPath: key] = clamp(self[keyPath: key], 0, VPetLimit.growth)
        }
        packs = VPetPack.all.map(\.id).filter(packs.contains)
        goods = VPetGoods.all.filter(goods.contains)
        repairOffers()
        found = VPetForm.known.filter(Set(found).contains)
        records = Array(records.suffix(20))
        moves = Array(moves.suffix(VPetMove.limit))
        if let play = game, !(1 ... 5).contains(play.pattern.count) || play.input.count > play.pattern.count { goHome() }
        if screen == .game, game == nil { goHome() }
        for key: WritableKeyPath<VPet, Int> in [
            \.hungerClock, \.moodClock, \.noiseClock, \.hungerCall, \.moodCall, \.sickCall,
            \.dirtyMinutes, \.starveMinutes, \.sickMinutes, \.wishMinutes, \.idleMinutes,
        ] {
            self[keyPath: key] = clamp(self[keyPath: key], 0, year)
        }
        lastTrainAge = clamp(lastTrainAge, -VPetLimit.trainGap, ageMinutes)
        lastPatAge = clamp(lastPatAge, -VPetLimit.patGap, ageMinutes)
        lastTreatAge = clamp(lastTreatAge, -VPetLimit.patGap, ageMinutes)
    }
}
