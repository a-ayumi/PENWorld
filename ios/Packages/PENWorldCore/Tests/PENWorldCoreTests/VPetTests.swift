import Foundation
@testable import PENWorldCore
import Testing

private let tokyo = TimeZone(secondsFromGMT: 9 * 3600)!
/// 2026-01-05 の 朝 8:00（日本）
private let morning = Date(timeIntervalSince1970: 1_767_567_600)

private func after(_ minutes: Int, _ from: Date = morning) -> Date {
    from.addingTimeInterval(Double(minutes) * 60)
}

private func hatched(seed: UInt64 = 7) -> VPet {
    var pet = VPet()
    pet.startEgg(now: morning, seed: seed)
    return pet
}

/// 1 回 見に いって、いる お世話を ぜんぶ する
private func visit(_ pet: inout VPet, now: Date, play: Bool, scold: Bool, extraPlay: Bool = false) {
    if pet.sick {
        pet.choose(.medicine, now: now)
        pet.choose(.medicine, now: now)
    }
    if pet.asleep {
        if !pet.lightOff { pet.choose(.light, now: now) }
        return
    }
    if pet.tantrum, scold { pet.choose(.scold, now: now) }
    if pet.poop > 0 { pet.choose(.toilet, now: now) }
    guard !pet.sick, !pet.tantrum else { return }
    while pet.hunger < 4 {
        pet.choose(.food, now: now)
        pet.press(.confirm, now: now)
    }
    if play {
        for _ in 0 ..< 6 where pet.mood < 4 || extraPlay {
            pet.choose(.play, now: now)
            (0 ..< 3).forEach { _ in pet.press(.select, now: now) }
        }
    } else {
        while pet.mood < 3 {
            pet.choose(.food, now: now)
            pet.press(.select, now: now)
            pet.press(.confirm, now: now)
        }
    }
}

/// `every` 分ごとに 見に いく（赤ちゃんの 間は 5 分ごと）
private func raise(
    seed: UInt64,
    days: Int,
    every: Int,
    play: Bool = true,
    scold: Bool = true
) -> (pet: VPet, seen: [PulsarEvolutionStage]) {
    var pet = hatched(seed: seed)
    var seen: [PulsarEvolutionStage] = []
    for minute in 1 ... (days * 1440) {
        let now = after(minute)
        pet.advance(to: now, timeZone: tokyo)
        if seen.last != pet.stage { seen.append(pet.stage) }
        guard pet.phase == .alive else { break }
        guard minute % (pet.grade <= .baby ? 5 : every) == 0 else { continue }
        visit(&pet, now: now, play: play, scold: scold, extraPlay: minute % 120 == 0)
    }
    return (pet, seen)
}

@Suite("ウィジェットの ペット：時間と 進化")
struct VPetLifeTests {
    @Test("ボタンを 押すまで 時間は すすまない")
    func waitsForStart() {
        var pet = VPet()
        pet.advance(to: after(100_000), timeZone: tokyo)
        #expect(pet.phase == .waiting)
        #expect(pet.ageMinutes == 0)
        pet.press(.select, now: morning)
        #expect(pet.phase == .waiting)
        pet.press(.confirm, now: morning)
        #expect(pet.phase == .alive && pet.stage == .egg && pet.generation == 1)
    }

    @Test("何回に わけて すすめても 同じ 結果に なる")
    func advanceIsComposable() {
        for seed in 1 ... 20 {
            let start = hatched(seed: UInt64(seed))
            let once = start.advanced(to: after(2000), timeZone: tokyo)
            var many = start
            var minute = 0.0
            while minute < 2000 {
                minute = min(2000, minute + 7.35)
                many.advance(to: morning.addingTimeInterval(minute * 60), timeZone: tokyo)
            }
            many.advance(to: after(2000), timeZone: tokyo)
            #expect(once == many)
        }
    }

    @Test("5 分で かえり、1 時間で 成長期に なる")
    func hatchAndGrow() {
        let pet = hatched()
        #expect(pet.advanced(to: after(4), timeZone: tokyo).stage == .egg)
        let baby = pet.advanced(to: after(5), timeZone: tokyo)
        #expect(baby.stage == .baby && baby.hunger == 1)
        #expect(baby.advanced(to: after(66), timeZone: tokyo).stage == .rookie)
    }

    @Test("ていねいに 育てると 完成期まで いき、寿命で おわる")
    func goodCare() {
        for seed in 1 ... 12 {
            let life = raise(seed: UInt64(seed), days: 14, every: 45)
            #expect(life.seen.count == 5, "\(seed): \(life.seen)")
            #expect(life.seen.last == .pixelDragon || life.seen.last == .mechaKnight, "\(seed): \(life.seen)")
            #expect(life.pet.phase == .gone && life.pet.cause == .age)
            #expect((7 ... 10).contains(life.pet.ageDays), "\(life.pet.ageDays)")
        }
    }

    @Test("育て方で 進化先が かわる")
    func branches() {
        let trained = raise(seed: 3, days: 2, every: 30)
        #expect(trained.pet.stage == .championPower)
        let gentle = raise(seed: 3, days: 2, every: 30, play: false)
        #expect(gentle.pet.stage == .championGuard)
        var pet = hatched()
        pet.stage = .rookie
        pet.mistakes = 4
        #expect(pet.nextStage() == .cyberWolf)
        pet.stage = .championPower
        pet.mistakes = 5
        #expect(pet.nextStage() == .phantomGhost)
    }

    @Test("朝・昼・夜の 1 日 3 回でも 育つ")
    func casualCare() {
        for seed in 1 ... 12 {
            var pet = hatched(seed: UInt64(seed))
            // さいしょの 1 時間は 10 分ごとに 見る
            var visits = Array(stride(from: 10, through: 70, by: 10))
            for day in 0 ..< 5 {
                visits += [4 * 60 + 30, 10 * 60, 13 * 60 + 5, 24 * 60].map { $0 + day * 1440 }
            }
            for minute in visits {
                let now = after(minute)
                pet.advance(to: now, timeZone: tokyo)
                visit(&pet, now: now, play: false, scold: true)
            }
            #expect(pet.phase == .alive, "\(seed) \(String(describing: pet.cause))")
            #expect(pet.grade == .final, "\(seed) \(pet.stage)")
        }
    }

    @Test("ほうっておくと 1 日 もつが、3 日で しぬ")
    func neglect() {
        for seed in 1 ... 20 {
            var pet = hatched(seed: UInt64(seed))
            pet.stage = .rookie
            #expect(pet.advanced(to: after(24 * 60), timeZone: tokyo).phase == .alive, "\(seed)")
            let end = pet.advanced(to: after(3 * 24 * 60), timeZone: tokyo)
            #expect(end.phase == .gone && end.cause != .age)
            #expect(end.records.count == 1)
        }
    }

    @Test("夜は 寝て、おなかも ごきげんも へらない。電気の けし忘れだけ ミスに なる")
    func night() {
        var pet = hatched()
        pet.stage = .rookie
        let evening = after(13 * 60 + 1) // 21:01
        pet.clock = evening
        pet.advance(to: after(2, evening), timeZone: tokyo)
        #expect(pet.asleep && pet.needs == [.light] && pet.isCalling)
        let before = (pet.hunger, pet.mood, pet.mistakes)
        let dark = {
            var copy = pet
            copy.choose(.light, now: evening)
            return copy.advanced(to: after(9 * 60, evening), timeZone: tokyo)
        }()
        #expect((dark.hunger, dark.mood, dark.mistakes) == before && !dark.isCalling)
        #expect(pet.advanced(to: after(9 * 60, evening), timeZone: tokyo).mistakes == before.2 + 1)
        let woke = dark.advanced(to: after(10 * 60, evening), timeZone: tokyo)
        #expect(!woke.asleep && !woke.lightOff)
    }

    @Test("時計を もどしても こわれない")
    func clockBack() {
        var pet = hatched().advanced(to: after(300), timeZone: tokyo)
        let age = pet.ageMinutes
        pet.advance(to: after(-5000), timeZone: tokyo)
        #expect(pet.ageMinutes == age)
        pet.advance(to: after(-4990), timeZone: tokyo)
        #expect(pet.ageMinutes == age + 10)
    }
}

@Suite("ウィジェットの ペット：お世話と ボタン")
struct VPetCareTests {
    private func child() -> VPet {
        var pet = hatched()
        pet.stage = .rookie
        pet.weight = 15
        return pet
    }

    @Test("3 つの ボタンで ごはんと おやつを えらべる")
    func buttons() {
        var pet = child()
        pet.hunger = 1
        pet.press(.select, now: morning)
        #expect(pet.cursor == .food)
        pet.press(.confirm, now: morning)
        #expect(pet.screen == .food)
        pet.press(.confirm, now: morning)
        #expect(pet.hunger == 2 && pet.weight == 16)
        pet.press(.select, now: morning)
        pet.mood = 1
        pet.press(.confirm, now: morning)
        #expect(pet.mood == 2 && pet.weight == 18)
        pet.press(.cancel, now: morning)
        #expect(pet.screen == .home && pet.cursor == nil)
        for expected in [VPetMenu.food, .light, .play, .medicine, .toilet, .status, .scold, .food] {
            pet.press(.select, now: morning)
            #expect(pet.cursor == expected)
        }
    }

    @Test("いま いる お世話に カーソルが あう・2 分で もとの 画面に もどる")
    func cursorHint() {
        var pet = child()
        pet.poop = 1
        pet.press(.select, now: morning)
        #expect(pet.cursor == .toilet)
        pet.press(.confirm, now: morning)
        #expect(pet.poop == 0 && pet.flushFrame(at: morning) == 0)
        pet.choose(.status, now: morning)
        #expect(pet.screen == .status)
        #expect(pet.advanced(to: after(2), timeZone: tokyo).screen == .home)
    }

    @Test("おなか いっぱい・おやつの たべすぎ・くすり")
    func foodAndMedicine() {
        var pet = child()
        pet.choose(.food, now: morning)
        pet.press(.confirm, now: morning)
        #expect(pet.hunger == 4 && pet.weight == 15)
        pet.press(.select, now: morning)
        for _ in 0 ..< 5 {
            pet.press(.confirm, now: morning)
        }
        #expect(pet.sick && pet.needs.first == .medicine)
        pet.choose(.food, now: morning)
        #expect(pet.screen == .home)
        pet.choose(.medicine, now: morning)
        #expect(pet.sick)
        pet.choose(.medicine, now: morning)
        #expect(!pet.sick)
    }

    @Test("わがままは しかると しつけが 上がる。用も ないのに しかると きらわれる")
    func discipline() {
        var pet = child()
        pet.tantrum = true
        #expect(pet.isCalling && pet.needs.isEmpty)
        pet.choose(.food, now: morning)
        #expect(pet.screen == .home)
        pet.choose(.scold, now: morning)
        #expect(pet.discipline == 20 && !pet.tantrum)
        pet.choose(.scold, now: morning)
        #expect(pet.discipline == 20 && pet.mood == 3)
    }

    @Test("あそびは 3 回で おわり、とっくんは 1 時間に 1 回だけ 数える")
    func game() {
        var pet = child()
        for _ in 0 ..< 10 {
            pet.choose(.play, now: morning)
            for _ in 0 ..< 3 {
                pet.press(.select, now: morning)
            }
            #expect(pet.game?.isOver == true)
        }
        #expect(pet.training == 1 && pet.weight >= 15)
        pet.press(.confirm, now: morning)
        #expect(pet.screen == .home && pet.game == nil)
    }

    @Test("めちゃくちゃに 押しても 数が はみ出さない")
    func monkey() throws {
        var pet = VPet()
        var now = morning
        var random = SystemRandomNumberGenerator()
        for _ in 0 ..< 20000 {
            now = now.addingTimeInterval(Double(Int.random(in: 0 ... 1500, using: &random)))
            pet.advance(to: now, timeZone: tokyo)
            if Bool.random(using: &random) {
                try pet.press(#require([.select, .confirm, .cancel].randomElement(using: &random)), now: now)
            } else {
                try pet.choose(#require(VPetMenu.allCases.randomElement(using: &random)), now: now)
            }
            var clean = pet
            clean.sanitize()
            #expect(clean == pet)
        }
        #expect(pet.generation > 1)
    }
}

@Suite("ウィジェットの ペット：予告と セーブ")
struct VPetStoreTests {
    @Test("タイムラインの 予告は 本番と 同じ")
    func timelineMatches() {
        let pet = hatched().advanced(to: after(200), timeZone: tokyo)
        let entries = pet.timeline(from: after(200), timeZone: tokyo)
        #expect(entries.count > 8 && entries.count <= 41)
        for entry in entries {
            #expect(entry.pet == pet.advanced(to: entry.date, timeZone: tokyo) || entry.date < after(201))
        }
        #expect(zip(entries, entries.dropFirst()).allSatisfy { $0.date < $1.date })
    }

    @Test("お知らせは これから おきる ことだけ・時間の 順")
    func alerts() {
        var pet = hatched().advanced(to: after(120), timeZone: tokyo)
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
        try store.save(hatched())
        #expect(store.load() == hatched())
        try Data(#"{"phase":"alive","stage":"rookie","hunger":99,"poop":-3,"weight":1}"#.utf8).write(to: store.petURL)
        let old = store.load()
        #expect(old.phase == .alive && old.hunger == 4 && old.poop == 0 && old.weight == 5 && old.mood == 4)
        try Data("こわれた".utf8).write(to: store.petURL)
        #expect(store.load().phase == .waiting)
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
    private func grown() -> VPet {
        var pet = VPet.sample
        pet.stage = .cyberWolf
        pet.clock = morning
        return pet
    }

    @Test("おとなで 元気な 時だけ ひっこせる")
    func onlyGrown() {
        #expect(VPet().moveBlock != nil)
        #expect(VPet.sample.moveBlock != nil)
        #expect(grown().moveBlock == nil)
        let changes: [(inout VPet) -> Void] = [{ $0.sick = true }, { $0.asleep = true }, { $0.phase = .gone }]
        for change in changes {
            var pet = grown()
            change(&pet)
            let before = pet
            let moved = pet.moveOut()
            #expect(!moved)
            #expect(pet == before)
        }
    }

    @Test("ひっこすと 時間が とまり、つぎの たまごに しても 記録は のこる")
    func keepsRecordUntilConfirmed() throws {
        var pet = grown()
        let first = pet.moveOut(id: "a")
        #expect(first)
        #expect(pet.phase == .moved && pet.records.last?.cause == .moved)
        let second = pet.moveOut(id: "b")
        #expect(!second)
        #expect(pet.alerts(from: morning, timeZone: tokyo).isEmpty)
        let still = pet.advanced(to: after(3 * 1440), timeZone: tokyo)
        #expect(still.phase == .moved && still.moves == pet.moves)
        pet.press(.confirm, now: after(5))
        #expect(pet.phase == .alive && pet.stage == .egg)
        let read = try #require(VPetStore.decode(JSONEncoder().encode(pet)))
        #expect(read.moves == [VPetMove(id: "a", stage: .cyberWolf)])
        pet.confirmMoves(["x"])
        #expect(pet.moves.count == 1)
        pet.confirmMoves(["a"])
        #expect(pet.moves.isEmpty)
    }
}

@Suite("ウィジェットの ペット：バランス")
struct VPetBalanceTests {
    private func finals(every: Int, play: Bool, scold: Bool) -> (stages: [PulsarEvolutionStage], days: Double) {
        let lives = (100 ..< 130).map { raise(seed: UInt64($0), days: 14, every: every, play: play, scold: scold) }
        return (lives.map(\.pet.stage), Double(lives.map(\.pet.ageDays).reduce(0, +)) / Double(lives.count))
    }

    @Test("こまめに 育てるほど 強く 長生き・雑だと ゴーストで 短命")
    func careMatters() {
        let best = finals(every: 30, play: true, scold: true)
        let normal = finals(every: 240, play: true, scold: true)
        let rough = finals(every: 480, play: false, scold: false)
        #expect(best.stages.count { $0 == .pixelDragon } >= 24)
        #expect(normal.stages.count { $0 == .mechaKnight } >= 24)
        #expect(rough.stages.count { $0 == .phantomGhost } >= 24)
        #expect(best.days > normal.days && normal.days > rough.days)
    }
}
