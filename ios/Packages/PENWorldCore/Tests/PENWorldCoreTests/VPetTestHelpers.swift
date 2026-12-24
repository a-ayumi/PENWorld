import Foundation
@testable import PENWorldCore

let tokyo = TimeZone(secondsFromGMT: 9 * 3600)!
/// 2026-01-05 の 朝 8:00（日本）
let morning = Date(timeIntervalSince1970: 1_767_567_600)

func after(_ minutes: Int, _ from: Date = morning) -> Date {
    from.addingTimeInterval(Double(minutes) * 60)
}

func planted(_ family: VPetFamily = .forest, seed: UInt64 = 7) -> VPet {
    var pet = VPet()
    pet.start(family, now: morning, seed: seed)
    return pet
}

func grown(_ family: VPetFamily = .forest, _ index: Int = 1) -> VPet {
    var pet = planted(family)
    pet.form = VPetForm(family, index)
    return pet
}

/// どう 育てるか
struct Care {
    var food: VPetFood = .meat
    var train = true
    var pat = true
}

/// 見本どおりに 押す
func playPerfect(_ pet: inout VPet, now: Date) {
    pet.press(.play, now: now)
    let keys: [VPetSignal: VPetKey] = [.wave: .wave, .spike: .spike, .block: .block]
    for signal in pet.game?.pattern ?? [] {
        pet.press(keys[signal]!, now: now)
    }
    pet.press(.back, now: now)
}

/// 1 回 見に いって、いる お世話を ぜんぶ する
func visit(_ pet: inout VPet, now: Date, care: Care) {
    guard pet.phase == .alive else { return }
    while pet.careTitle != nil {
        pet.press(.care, now: now)
    }
    guard !pet.asleep, pet.grade > .seed else { return }
    if pet.hunger < VPetLimit.gauge {
        pet.press(.food, now: now)
        while pet.hunger < VPetLimit.gauge {
            pet.press(VPetKey(rawValue: care.food.rawValue)!, now: now)
        }
        pet.press(.back, now: now)
    }
    if care.pat { pet.press(.pat, now: now) }
    if care.train { playPerfect(&pet, now: now) }
}

/// `every` 分ごとに 見に いく（うまれたての 間は 5 分ごと）
func raise(
    _ family: VPetFamily = .forest,
    seed: UInt64,
    days: Int,
    every: Int,
    care: Care = Care()
) -> (pet: VPet, seen: [VPetForm]) {
    var pet = planted(family, seed: seed)
    var seen: [VPetForm] = []
    for minute in 1 ... (days * 1440) {
        let now = after(minute)
        pet.advance(to: now, timeZone: tokyo)
        if let form = pet.form, seen.last != form { seen.append(form) }
        guard pet.phase == .alive else { break }
        guard minute % (pet.grade <= .baby ? 5 : every) == 0 else { continue }
        visit(&pet, now: now, care: care)
    }
    return (pet, seen)
}
