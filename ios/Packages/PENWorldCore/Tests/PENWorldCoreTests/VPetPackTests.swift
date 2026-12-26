import Foundation
@testable import PENWorldCore
import Testing

@Suite("せかいパック")
struct VPetPackTests {
    static let hasPack = !VPetPack.all.isEmpty

    @Test("形の おかしい 目録・かさなる 番号は 入れない")
    func parse() throws {
        let line = (0 ..< 6).map { ["n\($0)", "ナ\($0)"] }
        func one(_ id: String, _ line: [[String]]) -> VPetPack {
            VPetPack(
                id: id, product: "p", name: "n", lead: "l", items: [],
                family: .init(title: "t", icon: ["#"], blanket: "FFFFFF", line: line)
            )
        }
        func read(_ packs: [VPetPack]) throws -> [String] {
            try VPetPack.parse(JSONEncoder().encode(packs)).map(\.id)
        }
        #expect(try read([one("a", line), one("b", line)]) == ["a"])
        #expect(try read([one("forest", line)]).isEmpty)
        #expect(try read([one("a", [["konomi", "x"]] + line.dropFirst())]).isEmpty)
        #expect(try read([one("a", Array(line.dropLast()))]).isEmpty)
        #expect(VPetPack.parse(Data("こわれた".utf8)).isEmpty)
        // 旅人の ふく だけの パック：系統は 無くて よい。ウィジェットの パックや すみかには できない
        func suits(widget: Bool? = nil, homes: [VPetPack.Scene]? = nil) -> VPetPack {
            VPetPack(id: "z", product: "p", name: "n", lead: "l", items: [], family: nil, widget: widget, homes: homes)
        }
        #expect(try read([suits(), one("a", line)]) == ["z", "a"] && suits().suitsOnly)
        #expect(try read([suits(widget: true)]).isEmpty)
        #expect(try read([suits(homes: [.init(id: "q", title: "t")])]).isEmpty)
        // コインの 物と かさなる 番号・すみかも 見る
        #expect(try read([one("snow", line), one("hoshioka", line)]).isEmpty)
        let scenes = VPetPack(
            id: "a", product: "p", name: "n", lead: "l", items: [],
            family: .init(title: "t", icon: ["#"], blanket: "FFFFFF", line: line),
            widget: true, homes: [.init(id: "ameyado", title: "x")]
        )
        #expect(scenes.widgetOnly && !one("a", line).widgetOnly)
        #expect(try read([scenes]).isEmpty)
        // まとめ買いの 番号は あっても 無くても 読める
        #expect(one("a", []).set == nil)
    }

    @Test("パックが 無い ビルドでは 何も かわらない", .enabled(if: !hasPack))
    func empty() {
        var pet = planted()
        let before = pet
        pet.setPacks(["sample", "circus"])
        #expect(pet == before && pet.collection == 42)
    }

    @Test("買うと つぎの たねに かならず ならぶ。いまの 子は そのまま", .enabled(if: hasPack))
    func offers() throws {
        let family = try #require(VPetFamily.packed.first)
        var waiting = VPet()
        #expect(!waiting.offers.contains(family))
        waiting.setPacks([family.rawValue, "x"])
        #expect(waiting.packs == [family.rawValue] && waiting.offers.last == family && waiting.offers.count == 3)
        #expect(waiting.collection == 48)
        for seed in 1 ... 40 {
            var pet = planted(seed: UInt64(seed))
            pet.leave(.age)
            #expect(!pet.offers.contains(family))
            pet = planted(seed: UInt64(seed))
            pet.setPacks([family.rawValue])
            #expect(pet.family == .forest && pet.phase == .alive)
            pet.leave(.age)
            #expect(pet.offers.contains(family) && Set(pet.offers).count == 3 && pet.offers[0] == .forest)
        }
    }

    @Test("パックの 子も ぬしまで 育ち、セーブと ひっこしが できる", .enabled(if: hasPack))
    func grows() throws {
        let family = try #require(VPetFamily.packed.first)
        var pet = VPet()
        pet.setPacks([family.rawValue])
        pet.press(.seed2, now: morning)
        #expect(pet.family == family && pet.phase == .alive && pet.packs == [family.rawValue])
        #expect(raise(family, seed: 104, days: 16, every: 60).seen.map(\.grade) == [.baby, .child, .adult, .elder])
        pet.form = VPetForm(family, 3)
        pet.found = [VPetForm(family, 3)]
        #expect(try VPetStore.decode(JSONEncoder().encode(pet)) == pet)
        let moved = pet.moveOut(id: "a")
        #expect(moved && pet.moves.first?.payload["form"] == family.line[3].id)
        #expect(Set(VPetForm.known.map(\.rawValue)).count == VPetForm.known.count)
    }

    @Test("返金：いまの 子は 消えず、つぎからは えらべない", .enabled(if: hasPack))
    func refund() throws {
        let family = try #require(VPetFamily.packed.first)
        var pet = grown(family, 3)
        pet.setPacks([family.rawValue])
        pet.chooseHome(VPetHome(family))
        #expect(pet.chosenHome == VPetHome(family))
        pet.setPacks([])
        #expect(pet.chosenHome == nil && pet.phase == .alive && pet.form == VPetForm(family, 3))
        pet.leave(.age)
        #expect(pet.offers.count == 3 && !pet.offers.contains(family))
    }
}
