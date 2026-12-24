import Foundation
@testable import PENWorldCore
import Testing

@Suite("ウィジェットの ペット：予告と セーブ")
struct VPetStoreTests {
    @Test("タイムラインの 予告は 本番と 同じ")
    func timelineMatches() {
        let pet = planted().advanced(to: after(200), timeZone: tokyo)
        let entries = pet.timeline(from: after(200), timeZone: tokyo)
        #expect(entries.count > 8 && entries.count <= 41)
        for entry in entries {
            #expect(entry.pet == pet.advanced(to: entry.date, timeZone: tokyo) || entry.date < after(201))
        }
        #expect(zip(entries, entries.dropFirst()).allSatisfy { $0.date < $1.date })
    }

    @Test("お知らせは これから おきる ことだけ・時間の 順")
    func alerts() {
        var pet = planted().advanced(to: after(120), timeZone: tokyo)
        pet.hunger = 2
        pet.mood = 3
        let list = pet.alerts(from: after(120), timeZone: tokyo)
        #expect(list.contains { $0.kind == .hungry } && list.count <= 5)
        #expect(list.allSatisfy { $0.at > after(120) })
        #expect(zip(list, list.dropFirst()).allSatisfy { $0.at <= $1.at })
        #expect(VPet().alerts(from: morning).isEmpty)
    }

    @Test("書いて 読むと 同じ。項目が たりない・こわれた セーブも 読める")
    func saves() throws {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: dir) }
        let store = VPetStore(baseDirectory: dir)
        #expect(store.load() == VPet())
        var pet = grown(.water, 3)
        pet.wish = .food(.bean)
        pet.press(.play, now: morning)
        try store.save(pet)
        #expect(store.load() == pet)
        try Data(#"{"phase":"alive","form":"moguma","hunger":99,"noise":-3,"offers":[],"screen":"game"}"#.utf8)
            .write(to: store.petURL)
        let old = store.load()
        #expect(old.phase == .alive && old.family == .volcano && old.hunger == 5 && old.noise == 0)
        #expect(old.offers.count == 3 && old.screen == .home)
        for broken in ["こわれた", #"{"phase":"alive","form":"__proto__"}"#] {
            try Data(broken.utf8).write(to: store.petURL)
            #expect(store.load().phase == .waiting)
        }
    }

    @Test("前の 版からは 色の 設定だけ 引きつぐ")
    func migration() throws {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: dir) }
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let store = VPetStore(baseDirectory: dir)
        try Data(#"{"shellSkin":"crimson","colorMode":"monochrome","power":80}"#.utf8).write(to: store.oldCareURL)
        let pet = store.load()
        #expect(pet.skin == .crimson && pet.colorMode == .monochrome && pet.phase == .waiting)
    }
}

@Suite("ウィジェットの ペット：ひっこし")
struct VPetMoveTests {
    @Test("おとなで 元気な 時だけ ひっこせる")
    func onlyGrown() {
        #expect(VPet().moveBlock != nil && planted().moveBlock != nil && grown().moveBlock != nil)
        #expect(grown(.cat, 3).moveBlock == nil)
        let changes: [(inout VPet) -> Void] = [{ $0.sick = true }, { $0.asleep = true }, { $0.phase = .gone }]
        for change in changes {
            var pet = grown(.cat, 3)
            change(&pet)
            let before = pet
            let moved = pet.moveOut()
            #expect(!moved)
            #expect(pet == before)
        }
    }

    @Test("ひっこすと 時間が とまり、つぎの たねに しても 記録は のこる")
    func keepsRecordUntilConfirmed() throws {
        var pet = grown(.cat, 3)
        let first = pet.moveOut(id: "a")
        #expect(first)
        #expect(pet.phase == .moved && pet.records.last?.cause == .moved)
        let second = pet.moveOut(id: "b")
        #expect(!second)
        #expect(pet.alerts(from: morning, timeZone: tokyo).isEmpty)
        let still = pet.advanced(to: after(3 * 1440), timeZone: tokyo)
        #expect(still.phase == .moved && still.moves == pet.moves)
        pet.press(.seed0, now: after(5))
        #expect(pet.phase == .alive && pet.form == nil)
        let read = try #require(VPetStore.decode(JSONEncoder().encode(pet)))
        #expect(read.moves.first?.payload == ["id": "a", "form": "kawaraneko"])
        pet.confirmMoves(["x"])
        #expect(pet.moves.count == 1)
        pet.confirmMoves(["a"])
        #expect(pet.moves.isEmpty)
    }
}

@Suite("ウィジェットの ペット：バランス")
struct VPetBalanceTests {
    private func lives(every: Int, care: Care) -> (masters: Int, days: Double) {
        let lives = (100 ..< 124).map { raise(seed: UInt64($0), days: 16, every: every, care: care) }
        return (lives.count { $0.pet.grade == .elder }, Double(lives.map(\.pet.ageDays).reduce(0, +)) / Double(lives.count))
    }

    @Test("こまめに かかわるほど ぬしに なりやすく 長生き")
    func careMatters() {
        let best = lives(every: 60, care: Care())
        let normal = lives(every: 240, care: Care())
        let rough = lives(every: 480, care: Care(train: false, pat: false))
        print("ぬし \(best.masters)/\(normal.masters)/\(rough.masters) 日 \(best.days)/\(normal.days)/\(rough.days)")
        #expect(best.masters == 24 && normal.masters >= 18 && rough.masters <= 4)
        #expect(best.days > normal.days && normal.days > rough.days)
    }
}
