import Foundation
import PENWorldCore
import Testing

@Suite("PENWorldCore シミュレータとストアのテスト")
struct PulsarWidgetSimulatorTests {
    @Test("時間帯判定が PULSAR.js の仕様と一致する")
    func dayPartBoundaries() {
        #expect(PulsarDayPart.from(hour: 5) == .morning)
        #expect(PulsarDayPart.from(hour: 8) == .morning)
        #expect(PulsarDayPart.from(hour: 9) == .day)
        #expect(PulsarDayPart.from(hour: 15) == .day)
        #expect(PulsarDayPart.from(hour: 16) == .evening)
        #expect(PulsarDayPart.from(hour: 18) == .evening)
        #expect(PulsarDayPart.from(hour: 19) == .night)
        #expect(PulsarDayPart.from(hour: 2) == .night)
    }

    @Test("同じ時刻スロットでは決定論的に同じシーンになる")
    func deterministicSimulation() {
        let simulator = PulsarWidgetSimulator()
        let snapshot = PulsarWidgetSnapshot.sample()
        let date = Date(timeIntervalSince1970: 1_765_000_000)

        let first = simulator.simulate(snapshot: snapshot, at: date)
        let second = simulator.simulate(snapshot: snapshot, at: date)

        #expect(first == second)
        #expect(first.primaryPetName == "パル")
        #expect(!first.statusLine.isEmpty)
    }

    @Test("夜間はホタルが生成され、昼間は生成されない")
    func firefliesAppearOnlyAtEveningAndNight() {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(secondsFromGMT: 0) ?? .current
        let simulator = PulsarWidgetSimulator()
        let snapshot = PulsarWidgetSnapshot.sample()

        let noon = calendar.date(from: DateComponents(year: 2026, month: 12, day: 16, hour: 12)) ?? Date()
        let midnight = calendar.date(from: DateComponents(year: 2026, month: 12, day: 16, hour: 23)) ?? Date()

        let dayScene = simulator.simulate(snapshot: snapshot, at: noon, calendar: calendar)
        let nightScene = simulator.simulate(snapshot: snapshot, at: midnight, calendar: calendar)

        #expect(dayScene.fireflies.isEmpty)
        #expect(nightScene.fireflies.count == 12)
    }

    @Test("SnapshotStore が JSON と画像を保存・復元できる")
    func snapshotStoreRoundTrip() throws {
        let tempDir = FileManager.default.temporaryDirectory
            .appendingPathComponent("penworld-test-\(UUID().uuidString)", isDirectory: true)
        defer { try? FileManager.default.removeItem(at: tempDir) }

        let store = PulsarSnapshotStore(baseDirectory: tempDir)
        let tinyPNG = "data:image/png;base64,"
            + "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
        let snapshot = PulsarWidgetSnapshot(
            at: 1_765_000_000_000,
            stage: "さんごの入り江",
            village: "パルサーまち",
            weather: .rain,
            night: 0.2,
            gen: 3,
            houses: 4,
            image: tinyPNG,
            spots: [PulsarSpot(u: 0.5, v: 0.7, k: 0.1)],
            who: [
                PulsarCreature(
                    name: "モコ",
                    sprite: "pet:1",
                    team: .pet,
                    foe: false,
                    night: false,
                    float: false,
                    h: 1.1
                ),
            ],
            sprites: ["pet:1": tinyPNG],
            coins: 250
        )

        try store.save(snapshot: snapshot)

        let loaded = try #require(store.loadSnapshot())
        #expect(loaded.stage == "さんごの入り江")
        #expect(loaded.village == "パルサーまち")
        #expect(loaded.weather == .rain)
        #expect(loaded.gen == 3)
        #expect(store.loadBackdropData() != nil)
        #expect(store.loadSpriteData(for: "pet:1") != nil)
    }

    @Test("たまごっち・ペンデュラム風の育成アクションが正しく反映される")
    func careActionsUpdateState() throws {
        let tempDir = FileManager.default.temporaryDirectory
            .appendingPathComponent("penworld-care-\(UUID().uuidString)", isDirectory: true)
        defer { try? FileManager.default.removeItem(at: tempDir) }

        let store = PulsarSnapshotStore(baseDirectory: tempDir)
        let now = Date()

        let afterFeed = try store.performCareAction(.feed, now: now)
        #expect(afterFeed.hunger == 5)
        #expect(afterFeed.careCount == 1)

        // 押すたびに左→中→右と止まる3連スロット（計4タップで結果確定）
        var afterTrain = afterFeed
        for step in 0 ..< 4 {
            afterTrain = try store.performCareAction(.train, now: now.addingTimeInterval(60 + Double(step)))
        }
        #expect(afterTrain.slotPhase == 4)
        #expect(afterTrain.power > 10)
        #expect(afterTrain.hunger == 4)

        let afterClean = try store.performCareAction(.clean, now: now.addingTimeInterval(120))
        #expect(afterClean.needsClean == false)
        #expect(afterClean.careCount == 6)

        let pending = store.drainPendingAppActions()
        #expect(pending.count == 3)
        #expect(store.drainPendingAppActions().isEmpty)
    }
}
