import Foundation
@testable import PENWorldCore
import Testing

@Suite("ウィジェットの ペット：すがた")
struct VPetFormTests {
    @Test("42 種。番号は かさならず、知らない 名前は 読めない")
    func table() {
        #expect(VPetForm.all.count == 42)
        #expect(Set(VPetForm.all.map(\.rawValue)).count == 42 && Set(VPetForm.all.map(\.name)).count == 42)
        for form in VPetForm.all {
            #expect(VPetForm(rawValue: form.rawValue) == form)
        }
        #expect(VPetForm(rawValue: "pixelDragon") == nil)
        #expect((try? JSONDecoder().decode([VPetForm].self, from: Data(#"["konomi"]"#.utf8)))?.first?.name == "コノミ")
        #expect((try? JSONDecoder().decode([VPetForm].self, from: Data(#"["x"]"#.utf8))) == nil)
    }

    @Test("どの すがたにも なれる。ぬしは それ以上 かわらない")
    func reachable() {
        for family in VPetFamily.allCases {
            var seen = [VPetForm(family, 0)]
            for form in seen where form.grade == .baby {
                var queue = [form]
                while let one = queue.popLast() {
                    for next in VPetAxis.allCases.compactMap(one.next) where !seen.contains(next) {
                        #expect(next.grade.rawValue == one.grade.rawValue + 1)
                        seen.append(next)
                        queue.append(next)
                    }
                }
            }
            #expect(seen.count == family.line.count)
        }
    }
}

@Suite("ウィジェットの ペット：時間と 育ち")
struct VPetLifeTests {
    @Test("たねを えらぶまで 時間は すすまない")
    func waitsForStart() {
        var pet = VPet()
        pet.advance(to: after(100_000), timeZone: tokyo)
        #expect(pet.phase == .waiting && pet.ageMinutes == 0)
        pet.press(.pat, now: morning)
        #expect(pet.phase == .waiting)
        #expect(pet.keys(wide: false) == [.seed0, .seed1, .seed2])
        pet.press(.seed1, now: morning)
        #expect(pet.phase == .alive && pet.form == nil && pet.family == .volcano && pet.generation == 1)
    }

    @Test("何回に わけて すすめても 同じ 結果に なる")
    func advanceIsComposable() {
        for seed in 1 ... 20 {
            let start = planted(seed: UInt64(seed))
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

    @Test("5 分で かえり（あたためると 3 分まで はやく）、1 時間で こどもに なる")
    func hatchAndGrow() {
        let pet = planted(.cat)
        #expect(pet.advanced(to: after(4), timeZone: tokyo).form == nil)
        let baby = pet.advanced(to: after(5), timeZone: tokyo)
        #expect(baby.form?.rawValue == "kedama" && baby.hunger == 1 && baby.found.count == 1)
        #expect(baby.advanced(to: after(66), timeZone: tokyo).grade == .child)
        var warm = pet
        for _ in 0 ..< 20 {
            warm.press(.pat, now: morning)
        }
        #expect(warm.advanced(to: after(1), timeZone: tokyo).form == nil)
        #expect(warm.advanced(to: after(2), timeZone: tokyo).grade == .baby)
    }

    @Test("ていねいに 育てると ぬしまで いき、寿命で おわる")
    func goodCare() {
        for seed in 1 ... 12 {
            let life = raise(seed: UInt64(seed), days: 16, every: 60)
            #expect(life.seen.count == 4 && life.seen.last?.grade == .elder, "\(seed): \(life.seen)")
            #expect(life.pet.phase == .gone && life.pet.cause == .age)
            #expect((10 ... 12).contains(life.pet.ageDays), "\(life.pet.ageDays)")
            #expect(life.pet.found == life.seen)
        }
    }

    @Test("食べた ものと とっくんで 行き先が かわる")
    func branches() {
        func last(_ family: VPetFamily, _ food: VPetFood) -> [String] {
            raise(family, seed: 3, days: 5, every: 60, care: Care(food: food)).seen.map(\.rawValue)
        }
        #expect(last(.volcano, .meat) == ["hinokoro", "moguma", "dokango", "yougan"])
        #expect(last(.volcano, .bean) == ["hinokoro", "moguma", "iwayoro", "yougan"])
        #expect(last(.volcano, .berry) == ["hinokoro", "moguma", "hinohitsuji", "yougan"])
    }

    @Test("きずなが たりないと、おとなの まま ぬしに ならない")
    func bondGate() {
        var pet = grown(.forest, 3)
        pet.stageMinutes = 48 * 60
        pet.ageMinutes = 73 * 60
        pet.bond = 49
        #expect(pet.advanced(to: after(1), timeZone: tokyo).grade == .adult)
        pet.bond = 50
        #expect(pet.advanced(to: after(1), timeZone: tokyo).grade == .elder)
    }

    @Test("朝・昼・夜の 1 日 3 回でも おとなに 育つ")
    func casualCare() {
        for seed in 1 ... 12 {
            var pet = planted(seed: UInt64(seed))
            // さいしょの 1 時間は 10 分ごとに 見る
            var visits = Array(stride(from: 10, through: 70, by: 10))
            for day in 0 ..< 4 {
                visits += [4 * 60 + 30, 10 * 60, 13 * 60 + 5, 24 * 60].map { $0 + day * 1440 }
            }
            for minute in visits {
                let now = after(minute)
                pet.advance(to: now, timeZone: tokyo)
                visit(&pet, now: now, care: Care(train: false))
            }
            let state = "\(seed) \(pet.ageMinutes / 60)h ミス\(pet.neglect) きずな\(pet.bond)"
            #expect(pet.phase == .alive && pet.grade >= .adult, "\(state)")
        }
    }

    @Test("ほうっておくと 1 日 もつが、3 日で しぬ")
    func neglect() {
        for seed in 1 ... 20 {
            var pet = grown()
            pet.seed = UInt64(seed)
            #expect(pet.advanced(to: after(24 * 60), timeZone: tokyo).phase == .alive, "\(seed)")
            let end = pet.advanced(to: after(3 * 24 * 60), timeZone: tokyo)
            #expect(end.phase == .gone && end.cause != .age && end.neglect > 0)
            #expect(end.records.count == 1)
            #expect(end.offers.count == 3 && Set(end.offers).count == 3 && end.offers[0] == .forest)
        }
    }

    @Test("夜は 寝て、おなかも きげんも へらない。もうふを かけると 朝 ごきげん")
    func night() {
        var pet = grown()
        let evening = after(13 * 60 + 1) // 21:01
        pet.clock = evening
        pet.mood = 3
        pet.advance(to: after(2, evening), timeZone: tokyo)
        #expect(pet.asleep && pet.careTitle == "もうふ" && !pet.isCalling)
        let hunger = pet.hunger
        var warm = pet
        warm.press(.care, now: evening)
        #expect(warm.tucked && warm.careTitle == nil)
        #expect(warm.advanced(to: after(9 * 60, evening), timeZone: tokyo).hunger == hunger)
        // 7:00 に おきる
        let woke = warm.advanced(to: after(10 * 60, evening), timeZone: tokyo)
        #expect(!woke.asleep && !woke.tucked && woke.mood == 4 && woke.bond == 2)
        #expect(pet.advanced(to: after(10 * 60, evening), timeZone: tokyo).mood == 3)
    }

    @Test("時計を もどしても こわれない")
    func clockBack() {
        var pet = planted().advanced(to: after(300), timeZone: tokyo)
        let age = pet.ageMinutes
        pet.advance(to: after(-5000), timeZone: tokyo)
        #expect(pet.ageMinutes == age)
        pet.advance(to: after(-4990), timeZone: tokyo)
        #expect(pet.ageMinutes == age + 10)
    }

    @Test("つぎの 子は 前の 子の 力と きずなを すこし 引きつぐ")
    func inherits() {
        var pet = grown(.cat, 5)
        pet.spirit = 40
        pet.bond = 90
        pet.found = [VPetForm(.cat, 5)]
        pet.leave(.age)
        pet.press(.seed0, now: after(5))
        #expect(pet.family == .cat && pet.generation == 2 && pet.spirit == 3 && pet.power == 0 && pet.bond == 9)
        #expect(pet.found.count == 1 && pet.records.count == 1)
    }
}

@Suite("ウィジェットの ペット：お世話と キー")
struct VPetCareTests {
    @Test("キーの 場所は かわらない。ごはんは 2 回・そうじは 1 回で すむ")
    func keys() {
        var pet = grown()
        pet.nature = .calm
        pet.favorite = .berry
        #expect(pet.keys(wide: true) == [.food, .play, .care, .status])
        #expect(pet.keys(wide: false) == [.food, .play])
        pet.noise = 2
        pet.hunger = 2
        #expect(pet.keys(wide: true) == [.food, .play, .care, .status])
        #expect(pet.keys(wide: false) == [.food, .care] && pet.isWanted(.care))
        pet.press(.care, now: morning)
        #expect(pet.noise == 0)
        pet.press(.food, now: morning)
        #expect(pet.keys(wide: false) == [.meat, .bean, .berry])
        pet.press(.bean, now: morning)
        // つづけて あげられる
        #expect(pet.hunger == 3 && pet.guarding == 1 && pet.fuel == .guarding && pet.screen == .food)
        pet.press(.pat, now: morning)
        #expect(pet.screen == .home)
    }

    @Test("ようすは 3 ページ めくると とじる・2 分で もとの 画面に もどる")
    func status() {
        var pet = grown()
        for page in 0 ..< 3 {
            pet.press(.status, now: morning)
            #expect(pet.screen == .status && pet.statusPage == page)
        }
        pet.press(.status, now: morning)
        #expect(pet.screen == .home)
        pet.press(.food, now: morning)
        #expect(pet.advanced(to: after(2), timeZone: tokyo).screen == .home)
    }

    @Test("おなか いっぱいなら ことわる。すきな ものは なつく")
    func food() {
        var pet = grown()
        pet.nature = .calm
        pet.favorite = .berry
        pet.press(.berry, now: morning)
        #expect(pet.act == .refuse && pet.spirit == 0 && pet.bond == 0)
        pet.hunger = 2
        pet.press(.berry, now: morning)
        #expect(pet.favoriteKnown && pet.bond == 2)
        pet.press(.berry, now: morning)
        #expect(pet.bond == 2 && pet.hunger == 4)
    }

    @Test("なでると なつく。つづけて なでても きずなは ふえない")
    func pats() {
        var pet = grown()
        pet.nature = .calm
        for _ in 0 ..< 30 {
            pet.press(.pat, now: morning)
        }
        #expect(pet.bond == 2)
        pet.advance(to: after(30), timeZone: tokyo)
        pet.press(.pat, now: after(30))
        #expect(pet.bond == 4)
    }

    @Test("ねがいを かなえると きずなが 大きく ふえる")
    func wishes() {
        var pet = grown()
        pet.wish = .food(.bean)
        #expect(pet.isWanted(.food) && pet.isWanted(.bean) && !pet.isWanted(.meat))
        pet.press(.bean, now: morning)
        #expect(pet.wish == nil && pet.bond == 6)
        pet.wish = .play
        playPerfect(&pet, now: morning)
        #expect(pet.wish == nil && pet.bond == 15)
        pet.wish = .pat
        #expect(pet.advanced(to: after(61), timeZone: tokyo).wish != .pat)
    }

    @Test("びょうきの 時は ごはんも とっくんも ことわる。てあてで なおる")
    func sickness() {
        var pet = grown()
        pet.sick = true
        pet.press(.food, now: morning)
        #expect(pet.screen == .home && pet.act == .sad)
        pet.press(.play, now: morning)
        #expect(pet.screen == .home)
        pet.press(.care, now: morning)
        #expect(!pet.sick && pet.act == .heal)
    }

    @Test("とっくん：3 秒で 見本が かくれ、食べた ものの 力が のびる。のびるのは 1 時間に 1 回")
    func game() throws {
        var pet = grown()
        pet.nature = .calm
        pet.fuel = .spirit
        pet.press(.play, now: morning)
        let game = try #require(pet.game)
        #expect(game.pattern.count == 3 && game.isShowing(at: morning))
        #expect(!game.isShowing(at: morning.addingTimeInterval(3)))
        let hide = pet.timeline(from: morning, timeZone: tokyo).first { $0.pet.game?.isShowing(at: $0.date) == false }
        #expect(try #require(hide).date.timeIntervalSince(morning) < 3.2)
        playPerfect(&pet, now: morning)
        #expect(pet.spirit == 3)
        playPerfect(&pet, now: morning)
        #expect(pet.spirit == 3 && pet.screen == .home)
        #expect(grown(.forest, 3).keys(wide: true).count == 4)
    }

    @Test("はしご：のぼると 上に だけ いて、よぶと おりる。時間が たつと 自分で おりる")
    func ladder() {
        var pet = grown()
        pet.hunger = 1
        pet.press(.ladder, now: morning)
        #expect(pet.isUp && pet.keys(wide: false) == [.ladder] && pet.isWanted(.ladder))
        // 上に いる 間も お世話できる
        pet.press(.pat, now: morning)
        #expect(pet.isUp)
        let stay = Int(VPetLimit.atticStay / 60)
        #expect(pet.advanced(to: after(stay - 1), timeZone: tokyo).isUp)
        #expect(!pet.advanced(to: after(stay), timeZone: tokyo).isUp)
        #expect(pet.timeline(from: morning, timeZone: tokyo).contains { !$0.pet.isUp })
        var called = pet
        called.press(.ladder, now: morning)
        #expect(!called.isUp && called.activeAct(at: morning)?.act == .descend)
        pet.press(.food, now: morning)
        #expect(!pet.isUp && pet.screen == .food)
    }

    @Test("ねて いる・ぐあいが わるい・たねの 間は のぼらない。いなく なれば 屋根裏も からに なる")
    func ladderLimits() {
        var asleep = grown()
        asleep.asleep = true
        var sick = grown()
        sick.sick = true
        for start in [asleep, sick, planted()] {
            var pet = start
            pet.press(.ladder, now: morning)
            #expect(!pet.isUp)
        }
        var pet = grown()
        pet.press(.ladder, now: morning)
        // 上で ねても、よべば おりて くる
        pet.asleep = true
        var called = pet
        called.press(.ladder, now: morning)
        #expect(!called.isUp && called.asleep)
        var shut = pet
        shut.returnFromAttic(now: morning)
        #expect(!shut.isUp && shut.activeMarks(at: morning) == [.miss])
        pet.leave(.age)
        #expect(!pet.isUp)
    }

    @Test("お世話の 動きは コマ送りで 出て、おわると もどる")
    func motion() {
        var pet = grown()
        pet.hunger = 1
        pet.press(.meat, now: morning)
        let frames = pet.timeline(from: morning, timeZone: tokyo).prefix(8).map { $0.pet.activeAct(at: $0.date)?.frame }
        #expect(frames.prefix(6).map(\.self) == [.eat, .eat2, .eat, .eat2, .glad, nil])
        #expect(pet.activeNote(at: after(1)) == nil)
    }

    @Test("めちゃくちゃに 押しても 数が はみ出さない")
    func monkey() throws {
        var pet = VPet()
        var now = morning
        var random = SystemRandomNumberGenerator()
        for _ in 0 ..< 20000 {
            now = now.addingTimeInterval(Double(Int.random(in: 0 ... 1500, using: &random)))
            pet.advance(to: now, timeZone: tokyo)
            try pet.press(#require(VPetKey.allCases.randomElement(using: &random)), now: now)
            var clean = pet
            clean.sanitize()
            clean.found = pet.found
            #expect(clean == pet)
            #expect(!pet.keys(wide: true).isEmpty && pet.keys(wide: false).count <= 3)
        }
        #expect(pet.generation > 1)
    }
}
