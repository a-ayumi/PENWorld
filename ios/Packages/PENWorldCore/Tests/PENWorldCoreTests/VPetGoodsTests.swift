import Foundation
@testable import PENWorldCore
import Testing

@Suite("なかまと すみかを ふやす")
struct VPetGoodsTests {
    @Test("コインの 系統は とどくまで 出ない。とどいたら つぎの たねに かならず ならぶ")
    func coins() {
        for seed in 1 ... 40 {
            var pet = planted(seed: UInt64(seed))
            pet.leave(.age)
            #expect(Set(pet.offers).isDisjoint(with: VPetFamily.coined))
            pet = planted(seed: UInt64(seed))
            pet.addGoods(["snow", "nazo", "circus"])
            #expect(pet.goods == ["snow"] && pet.family == .forest && pet.collection == 48)
            pet.leave(.age)
            #expect(pet.offers.contains(.snow) && !pet.offers.contains(.desert) && Set(pet.offers).count == 3)
        }
        // へらない・何回 とどいても 同じ
        var pet = VPet()
        pet.addGoods(["desert"])
        #expect(pet.offers == [.forest, .volcano, .desert])
        let before = pet
        pet.addGoods([])
        pet.addGoods(["desert"])
        #expect(pet == before)
    }

    @Test("コインの 子も ぬしまで 育つ。セーブと ひっこしが できる")
    func grows() throws {
        for family in VPetFamily.coined {
            #expect(raise(family, seed: 104, days: 16, every: 60).seen.map(\.grade) == [.baby, .child, .adult, .elder])
        }
        var pet = grown(.desert, 3)
        pet.addGoods(VPetGoods.all)
        pet.chooseHome(VPetHome(rawValue: "hoshioka"))
        pet.chooseNext(.snow)
        #expect(try VPetStore.decode(JSONEncoder().encode(pet)) == pet)
        let moved = pet.moveOut(id: "a")
        #expect(moved && pet.moves.first?.payload["form"] == "tsubomajiro" && pet.offers.contains(.snow))
        #expect(Set(VPetForm.known.map(\.name)).count == VPetForm.known.count)
    }

    @Test("すみか：もって いる 物だけ えらべる。えらばなければ ふるさと。つぎの 子にも のこる")
    func homes() {
        var pet = grown(.cat)
        #expect(pet.home.rawValue == "cat" && VPet().home.rawValue == "forest")
        pet.chooseHome(VPetHome(rawValue: "hoshioka"))
        #expect(pet.chosenHome == nil)
        pet.chooseHome(VPetHome(rawValue: "water"))
        #expect(pet.home.image == "home_water" && pet.home.cutImage(wide: true, night: true) == "cut_water_wide_night")
        pet.leave(.age)
        pet.press(.seed1, now: morning)
        #expect(pet.phase == .alive && pet.home.rawValue == "water")
        pet.chooseHome(nil)
        #expect(pet.home.rawValue == pet.family.rawValue)
        #expect(Set(VPetHome.known.map(\.rawValue)).count == VPetHome.known.count)
    }

    @Test("つぎの たねを えらんで おける。うえたら えらんだ しるしは 消える")
    func next() {
        for seed in 1 ... 20 {
            var pet = planted(seed: UInt64(seed))
            pet.chooseNext(.snow)
            #expect(pet.nextFamily == nil)
            pet.addGoods(VPetGoods.all)
            pet.chooseNext(.machine)
            pet.leave(.age)
            #expect(pet.offers.contains(.machine) && Set(pet.offers).count == 3)
            pet.start(.machine, now: morning, seed: 3)
            #expect(pet.family == .machine && pet.nextFamily == nil && pet.goods == VPetGoods.all)
        }
    }

    @Test("こわれた セーブ：知らない 物は すてて、ペットは 消えない")
    func broken() throws {
        let raw = #"{"phase":"alive","family":"cat","goods":["snow","x"],"homeID":"nazo","nextID":"hoshioka","# +
            #""offers":["desert","snow"]}"#
        let pet = try #require(VPetStore.decode(Data(raw.utf8)))
        #expect(pet.goods == ["snow"] && pet.home.rawValue == "cat" && pet.nextFamily == nil)
        #expect(pet.offers == [.snow, .forest, .volcano])
    }
}
