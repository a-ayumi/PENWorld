import Foundation
@testable import PENWorldCore
import Testing

@Suite("評価の おねがい")
struct VPetReviewAskTests {
    private func day(_ count: Int) -> Date {
        after(count * 1440)
    }

    /// `count` 日 つづけて ひらいた あと
    private func opened(_ count: Int, with pet: VPet) -> (ask: VPetReviewAsk, last: Bool) {
        var ask = VPetReviewAsk()
        var last = false
        for index in 0 ..< count {
            last = ask.opened(with: pet, now: day(index), timeZone: tokyo)
        }
        return (ask, last)
    }

    @Test("3 日目に ひらいた 時から。おなじ 日に 何回 ひらいても 1 日")
    func thirdDay() {
        #expect(!opened(1, with: grown(.forest, 3)).last)
        #expect(!opened(2, with: grown(.forest, 3)).last)
        #expect(opened(3, with: grown(.forest, 3)).last)

        var ask = VPetReviewAsk()
        for minute in 0 ..< 10 {
            let isGoodTime = ask.opened(with: grown(.forest, 3), now: after(minute), timeZone: tokyo)
            #expect(!isGoodTime)
        }
        #expect(ask.openedDays == 1)
        let early = ask.takeTurn(now: morning)
        #expect(!early)
    }

    @Test("おとなに なる 前・こまって いる 時・いなく なった 時は おねがい しない")
    func notNow() {
        var baby = grown(.forest, 3)
        baby.form = nil
        #expect(!opened(3, with: baby).last)

        var hungry = grown(.forest, 3)
        hungry.hunger = 0
        #expect(!opened(3, with: hungry).last)

        var sick = grown(.forest, 3)
        sick.sick = true
        #expect(!opened(3, with: sick).last)

        var gone = grown(.forest, 3)
        gone.phase = .gone
        #expect(!opened(30, with: gone).last)
    }

    @Test("ウィジェットを つかわない 人は 7 日目から")
    func gardenOnly() {
        #expect(!opened(6, with: VPet()).last)
        #expect(opened(7, with: VPet()).last)
    }

    @Test("1 回 おねがい したら 122 日 あける。1 年に 3 回まで")
    func gap() {
        var ask = opened(3, with: grown(.forest, 3)).ask
        var asked: [Int] = []
        for index in 3 ..< 368 {
            if ask.opened(with: grown(.forest, 3), now: day(index), timeZone: tokyo), ask.takeTurn(now: day(index)) {
                asked.append(index)
            }
        }
        #expect(asked == [3, 125, 247])
    }

    @Test("おわらせた あとも 記録が のこる")
    func saved() throws {
        var ask = opened(3, with: grown(.forest, 3)).ask
        let first = ask.takeTurn(now: day(2))
        #expect(first)
        var loaded = try JSONDecoder().decode(VPetReviewAsk.self, from: JSONEncoder().encode(ask))
        #expect(loaded == ask)
        let second = loaded.takeTurn(now: day(3))
        #expect(!second)
    }
}
