import Foundation

/// ウィジェットの ペットの いのちの 状態
public enum VPetPhase: String, Codable, Sendable {
    /// たまごを 受けとる 前（ボタンを 押すまで 時間は すすまない）
    case waiting
    case alive
    case gone
    /// アプリの 箱庭へ ひっこした（つぎの たまごを まつ）
    case moved
}

public enum VPetCause: String, Codable, Sendable {
    case age
    case hunger
    case sickness
    case moved
}

/// 育ちの だんかい
public enum VPetGrade: Int, Codable, Sendable, Comparable {
    case egg
    case baby
    case child
    case adult
    case final

    public static func < (lhs: VPetGrade, rhs: VPetGrade) -> Bool {
        lhs.rawValue < rhs.rawValue
    }
}

public extension PulsarEvolutionStage {
    var grade: VPetGrade {
        switch self {
        case .egg: .egg
        case .baby: .baby
        case .rookie: .child
        case .championPower, .championGuard, .cyberWolf: .adult
        case .mechaKnight, .pixelDragon, .phantomGhost: .final
        }
    }
}

/// だんかいごとの 時計（分）。寝ている 間は どれも すすまない
struct VPetRule {
    let hunger: Int
    let mood: Int
    let poop: Int
    /// この だんかいで いる 長さ（寝ている 時間も ふくむ）
    let duration: Int
    let weight: Int

    static func of(_ grade: VPetGrade) -> VPetRule {
        switch grade {
        case .egg: VPetRule(hunger: 0, mood: 0, poop: 0, duration: 5, weight: 5)
        case .baby: VPetRule(hunger: 20, mood: 25, poop: 30, duration: 60, weight: 5)
        case .child: VPetRule(hunger: 110, mood: 120, poop: 170, duration: 24 * 60, weight: 15)
        case .adult: VPetRule(hunger: 140, mood: 150, poop: 200, duration: 48 * 60, weight: 25)
        case .final: VPetRule(hunger: 160, mood: 170, poop: 220, duration: .max, weight: 35)
        }
    }
}

public enum VPetLimit {
    public static let hearts = 4
    public static let poop = 4
    public static let sleepHour = 21
    public static let wakeHour = 7
    /// よびだしから ここまで ほうっておくと お世話ミス（分）
    public static let callGrace = 60
    static let lightGrace = 60
    static let sickGrace = 120
    /// うんちが 3 つ 以上の まま ここまで たつと びょうき（分）
    static let dirtyLimit = 90
    /// おなかが 0 の まま・びょうきの まま、起きている 時間で ここまで たつと しぬ（分）
    static let starveLimit = 12 * 60
    static let sicknessLimit = 16 * 60
    static let tantrumLength = 30
    static let trainGap = 60
    static let overweight = 20
    static let medicine = 2
}

public struct VPetRecord: Codable, Sendable, Equatable {
    public let stage: PulsarEvolutionStage
    public let days: Int
    public let generation: Int
    public let cause: VPetCause
}

/// ウィジェットだけで 育つ ペット。アプリの 箱庭とは つながって いない。
/// 時間は 1 分ずつ すすめる（`advance`）。くじも 状態の 中の 種から 引くので、何回に わけて すすめても 同じ 結果に なる
/// ＝ タイムラインや 通知の 予告が 本番と ずれない
public struct VPet: Codable, Sendable, Equatable {
    public internal(set) var phase: VPetPhase = .waiting
    public internal(set) var stage: PulsarEvolutionStage = .egg
    public internal(set) var generation = 0
    public internal(set) var ageMinutes = 0
    public internal(set) var hunger = VPetLimit.hearts
    public internal(set) var mood = VPetLimit.hearts
    public internal(set) var weight = 5
    public internal(set) var discipline = 0
    public internal(set) var poop = 0
    public internal(set) var sick = false
    public internal(set) var asleep = false
    public internal(set) var lightOff = false
    /// わがまま（用が ないのに よんで いる）。しかると しつけが 上がる
    public internal(set) var tantrum = false
    public internal(set) var cause: VPetCause?
    public internal(set) var records: [VPetRecord] = []
    /// 箱庭へ ひっこした 子の 記録。箱庭の セーブに 入ったと わかるまで のこす（`confirmMoves`）
    public internal(set) var moves: [VPetMove] = []

    /// この だんかいの お世話ミスと とっくんの 数（進化先を きめる）・これまでの ぜんぶ
    public internal(set) var mistakes = 0
    public internal(set) var training = 0
    public internal(set) var totalMistakes = 0

    public internal(set) var screen: VPetScreen = .home
    public internal(set) var cursor: VPetMenu?
    public internal(set) var snackSelected = false
    public internal(set) var statusPage = 0
    public internal(set) var game: VPetGame?
    public internal(set) var note = ""
    public internal(set) var noteAt = Date(timeIntervalSince1970: 0)
    public internal(set) var flushAt = Date(timeIntervalSince1970: 0)
    /// 進化してからの 分（はじめの 10 分は「しんか！」を 出す）
    public internal(set) var stageMinutes = 0

    public var skin: LcdShellSkin = .steelBlue
    public var colorMode: LcdColorMode = .color

    /// ここまで すすめた 時刻
    public internal(set) var clock = Date(timeIntervalSince1970: 0)
    var seed: UInt64 = 1
    var hungerClock = 0
    var moodClock = 0
    var poopClock = 0
    var hungerCall = 0
    var moodCall = 0
    var lightCall = 0
    var sickCall = 0
    var dirtyMinutes = 0
    var starveMinutes = 0
    var sickMinutes = 0
    var medicineLeft = 0
    var snackRun = 0
    var tantrumMinutes = 0
    var idleMinutes = 0
    var lastTrainAge = -VPetLimit.trainGap
    var lifespan = Int.max

    public init() {}

    /// ウィジェットを えらぶ 画面の 見本
    public static var sample: VPet {
        var pet = VPet()
        pet.phase = .alive
        pet.stage = .rookie
        pet.generation = 1
        pet.ageMinutes = 26 * 60
        pet.stageMinutes = 60
        pet.hunger = 3
        pet.weight = 16
        pet.clock = Date()
        return pet
    }

    public var grade: VPetGrade {
        stage.grade
    }

    public var ageDays: Int {
        ageMinutes / (24 * 60)
    }

    public var justEvolved: Bool {
        phase == .alive && grade >= .baby && stageMinutes < 10
    }

    /// お世話が いる こと（いそぐ 順）。わがままは ここに 出さない
    public var needs: [VPetMenu] {
        guard phase == .alive, grade > .egg else { return [] }
        var out: [VPetMenu] = []
        if sick { out.append(.medicine) }
        if asleep {
            if !lightOff { out.append(.light) }
            return out
        }
        if poop > 0 { out.append(.toilet) }
        if hunger <= 1 { out.append(.food) }
        if mood <= 1 { out.append(.play) }
        return out
    }

    /// よびだしの しるし（おなか・ごきげんが 空・びょうき・電気の けし忘れ・わがまま）
    public var isCalling: Bool {
        guard phase == .alive, grade > .egg else { return false }
        if sick { return true }
        if asleep { return !lightOff }
        return hunger == 0 || mood == 0 || tantrum
    }

    // MARK: - 時間

    /// `now` まで 1 分ずつ すすめる
    public mutating func advance(to now: Date, timeZone: TimeZone = .current) {
        guard phase == .alive else {
            clock = now
            return
        }
        let gap = now.timeIntervalSince(clock)
        if gap < 0 {
            // 端末の 時計が もどされた：そこから 数えなおす
            if gap < -300 { clock = now }
            return
        }
        let minutes = Int(min(gap / 60, 60 * 24 * 40))
        guard minutes > 0 else { return }
        let start = Int(clock.timeIntervalSince1970.rounded(.down))
        var offset = timeZone.secondsFromGMT(for: clock)
        for index in 1 ... minutes {
            let second = start + index * 60
            if index % 720 == 0 {
                offset = timeZone.secondsFromGMT(for: Date(timeIntervalSince1970: Double(second)))
            }
            let local = (second + offset) % 86400
            step(hour: ((local + 86400) % 86400) / 3600)
            if phase != .alive {
                clock = now
                return
            }
        }
        clock = clock.addingTimeInterval(Double(minutes) * 60)
    }

    public func advanced(to now: Date, timeZone: TimeZone = .current) -> VPet {
        var copy = self
        copy.advance(to: now, timeZone: timeZone)
        return copy
    }

    private mutating func step(hour: Int) {
        ageMinutes += 1
        stageMinutes += 1
        idleMinutes += 1
        if idleMinutes >= 2 { goHome() }
        let rule = VPetRule.of(grade)
        guard grade > .egg else {
            if stageMinutes >= rule.duration { evolve(to: .baby) }
            return
        }
        stepSleep(hour: hour)
        guard !asleep else { return }
        stepBody(rule)
        guard phase == .alive else { return }
        stepTrouble()
        guard phase == .alive else { return }
        if grade == .final {
            if ageMinutes >= lifespan { die(.age) }
        } else if stageMinutes >= rule.duration, !sick {
            evolve(to: nextStage())
        }
    }

    private mutating func stepSleep(hour: Int) {
        // 赤ちゃんの 1 時間は 夜でも 起きている
        let night = grade > .baby && (hour >= VPetLimit.sleepHour || hour < VPetLimit.wakeHour)
        if night != asleep {
            asleep = night
            lightOff = false
            lightCall = 0
            tantrum = false
        }
        if asleep, !lightOff { tickCall(\.lightCall, limit: VPetLimit.lightGrace) }
    }

    private mutating func stepBody(_ rule: VPetRule) {
        hungerClock += 1
        if hungerClock >= rule.hunger {
            hungerClock = 0
            hunger = max(0, hunger - 1)
        }
        moodClock += 1
        if moodClock >= rule.mood {
            moodClock = 0
            mood = max(0, mood - 1)
        }
        poopClock += 1
        if poopClock >= rule.poop {
            poopClock = 0
            poop = min(VPetLimit.poop, poop + 1)
        }
        if hunger == 0 {
            tickCall(\.hungerCall, limit: VPetLimit.callGrace)
            starveMinutes += 1
            if starveMinutes >= VPetLimit.starveLimit { die(.hunger) }
        } else {
            hungerCall = 0
            starveMinutes = 0
        }
        if mood == 0 { tickCall(\.moodCall, limit: VPetLimit.callGrace) } else { moodCall = 0 }
    }

    private mutating func stepTrouble() {
        dirtyMinutes = poop >= 3 ? dirtyMinutes + 1 : 0
        let roll = random(100_000)
        if sick {
            tickCall(\.sickCall, limit: VPetLimit.sickGrace)
            sickMinutes += 1
            if sickMinutes >= VPetLimit.sicknessLimit { die(.sickness) }
        } else if dirtyMinutes >= VPetLimit.dirtyLimit {
            fallSick()
        } else if grade > .baby {
            // ふつうは 起きている 時間で 4 日に 1 回ほど・太りすぎは 4 倍
            let heavy = weight >= VPetRule.of(grade).weight + VPetLimit.overweight
            if roll < (heavy ? 120 : 30) { fallSick() }
        }
        stepTantrum(roll)
    }

    private mutating func stepTantrum(_ roll: Int) {
        if tantrum {
            tantrumMinutes += 1
            if tantrumMinutes >= VPetLimit.tantrumLength || sick || hunger == 0 || mood == 0 {
                // ほうっておくと くせに なる
                if tantrumMinutes >= VPetLimit.tantrumLength { discipline = max(0, discipline - 5) }
                tantrum = false
            }
        } else if grade > .baby, !sick, hunger > 0, mood > 0, discipline < 100, roll >= 99700 {
            tantrum = true
            tantrumMinutes = 0
        }
    }

    /// 待たせた 分を 数え、ちょうど かぎりを こえた 時に 1 回だけ お世話ミス
    private mutating func tickCall(_ key: WritableKeyPath<VPet, Int>, limit: Int) {
        self[keyPath: key] += 1
        if self[keyPath: key] == limit { mistakes += 1 }
    }

    mutating func fallSick() {
        sick = true
        sickMinutes = 0
        sickCall = 0
        dirtyMinutes = 0
        snackRun = 0
        medicineLeft = VPetLimit.medicine
    }

    private mutating func die(_ why: VPetCause) {
        leave(why)
    }

    /// ウィジェットから いなくなる（しぬ・ひっこす）
    mutating func leave(_ why: VPetCause) {
        phase = why == .moved ? .moved : .gone
        cause = why
        goHome()
        asleep = false
        lightOff = false
        records.append(VPetRecord(stage: stage, days: ageDays, generation: generation, cause: why))
        records = Array(records.suffix(20))
    }

    // MARK: - 進化

    /// お世話ミス・とっくん・しつけで つぎの すがたが きまる
    func nextStage() -> PulsarEvolutionStage {
        switch stage {
        case .egg: return .baby
        case .baby: return .rookie
        case .rookie:
            if mistakes >= 4 { return .cyberWolf }
            return training >= 5 ? .championPower : .championGuard
        case .championPower, .championGuard, .cyberWolf:
            if mistakes >= 5 { return .phantomGhost }
            let trained = training >= 8
            if stage == .cyberWolf, mistakes > 2 || !trained { return .phantomGhost }
            return trained && discipline >= 50 ? .pixelDragon : .mechaKnight
        case .mechaKnight, .pixelDragon, .phantomGhost: return stage
        }
    }

    private mutating func evolve(to next: PulsarEvolutionStage) {
        totalMistakes += mistakes
        mistakes = 0
        training = 0
        stageMinutes = 0
        stage = next
        weight = max(weight, VPetRule.of(grade).weight)
        if next == .baby {
            // 生まれたては おなかが すいて いる
            hunger = 1
            mood = 1
        }
        if grade == .final {
            // 完成期で くらせる 長さ：6 日。お世話ミス 1 回で 6 時間 みじかく（1 日より 下には ならない）
            lifespan = ageMinutes + max(24 * 60, 6 * 24 * 60 - totalMistakes * 6 * 60)
        }
    }

    // MARK: - 道具

    /// 0 ..< limit。種は 状態と いっしょに セーブされる（SplitMix64）
    mutating func random(_ limit: Int) -> Int {
        seed &+= 0x9E37_79B9_7F4A_7C15
        var mixed = seed
        mixed = (mixed ^ (mixed >> 30)) &* 0xBF58_476D_1CE4_E5B9
        mixed = (mixed ^ (mixed >> 27)) &* 0x94D0_49BB_1331_11EB
        return Int((mixed ^ (mixed >> 31)) % UInt64(limit))
    }

    mutating func goHome() {
        screen = .home
        cursor = nil
        game = nil
        statusPage = 0
        snackSelected = false
    }
}
