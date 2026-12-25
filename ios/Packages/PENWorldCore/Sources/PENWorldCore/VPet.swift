import Foundation

/// ウィジェットの ペットの いのちの 状態
public enum VPetPhase: String, Codable, Sendable {
    /// たねを えらぶ 前（えらぶまで 時間は すすまない）
    case waiting
    case alive
    case gone
    /// アプリの 箱庭へ ひっこした（つぎの たねを まつ）
    case moved
}

public enum VPetCause: String, Codable, Sendable {
    case age
    case hunger
    case sickness
    case moved
}

/// だんかいごとの 時計（分）。寝ている 間は どれも すすまない
struct VPetRule {
    let hunger: Int
    let mood: Int
    let noise: Int
    /// この だんかいで いる 長さ（寝ている 時間も ふくむ）
    let duration: Int

    static func of(_ grade: VPetGrade) -> VPetRule {
        switch grade {
        case .seed: VPetRule(hunger: 0, mood: 0, noise: 0, duration: 5)
        case .baby: VPetRule(hunger: 16, mood: 20, noise: 30, duration: 60)
        case .child: VPetRule(hunger: 90, mood: 120, noise: 170, duration: 24 * 60)
        case .adult: VPetRule(hunger: 115, mood: 150, noise: 200, duration: 48 * 60)
        case .elder: VPetRule(hunger: 130, mood: 170, noise: 220, duration: .max)
        }
    }
}

public enum VPetLimit {
    /// 屋根裏（Dynamic Island）に いられる 秒。iPhone が 8 時間で かたづける 前に おりる
    public static let atticStay = 7.5 * 3600
    /// おなか・きげんの 目もり
    public static let gauge = 5
    public static let noise = 4
    public static let bond = 100
    /// ぬしに なるのに いる きずな
    public static let elderBond = 50
    public static let sleepHour = 21
    public static let wakeHour = 7
    static let day = 24 * 60
    /// おなか・きげんが 空の まま ここまで ほうっておくと、きずなが へる（分）
    public static let callGrace = 60
    static let sickGrace = 120
    /// ノイズが 3 つ 以上の まま ここまで たつと びょうき（分）
    static let dirtyLimit = 90
    /// おなかが 空の まま・びょうきの まま、起きている 時間で ここまで たつと しぬ（分）
    static let starveLimit = 12 * 60
    static let sicknessLimit = 16 * 60
    static let wishLength = 60
    static let trainGap = 60
    static let patGap = 30
    static let growth = 99
}

public struct VPetRecord: Codable, Sendable, Equatable {
    public let form: VPetForm
    public let days: Int
    public let generation: Int
    public let cause: VPetCause
}

/// ウィジェットだけで 育つ ペット。アプリの 箱庭とは つながって いない。
/// 時間は 1 分ずつ すすめる（`advance`）。くじも 状態の 中の 種から 引くので、何回に わけて すすめても 同じ 結果に なる
/// ＝ タイムラインや 通知の 予告が 本番と ずれない
public struct VPet: Codable, Sendable, Equatable {
    public internal(set) var phase: VPetPhase = .waiting
    public internal(set) var family: VPetFamily = .forest
    /// nil = まだ たね
    public internal(set) var form: VPetForm?
    public internal(set) var generation = 0
    public internal(set) var ageMinutes = 0
    /// この すがたに なってからの 分
    public internal(set) var stageMinutes = 0
    public internal(set) var hunger = VPetLimit.gauge
    public internal(set) var mood = VPetLimit.gauge
    /// へやに たまる ノイズ
    public internal(set) var noise = 0
    public internal(set) var sick = false
    public internal(set) var asleep = false
    /// もうふを かけて もらった
    public internal(set) var tucked = false
    public internal(set) var wish: VPetWish?
    public internal(set) var cause: VPetCause?

    /// きずな。長生きと、ぬしに なれるかを きめる
    public internal(set) var bond = 0
    public internal(set) var power = 0
    public internal(set) var guarding = 0
    public internal(set) var spirit = 0
    /// さいごに 食べた ものの 力。とっくんで のびるのは これ
    public internal(set) var fuel: VPetAxis = .power
    public internal(set) var nature: VPetNature = .calm
    public internal(set) var favorite: VPetFood = .meat
    public internal(set) var favoriteKnown = false
    /// ほうっておいた 回数（1 回で 寿命が 6 時間 みじかく なる）
    public internal(set) var neglect = 0

    /// えらべる たね・これまでに 会った すがた・記録
    public internal(set) var offers: [VPetFamily] = [.forest, .volcano, .cat]
    public internal(set) var found: [VPetForm] = []
    public internal(set) var records: [VPetRecord] = []
    /// もって いる せかいパック（アプリが StoreKit で たしかめて 入れる・`setPacks`）
    public internal(set) var packs: [String] = []
    /// 箱庭の コインで ふやした 系統と すみか（`addGoods`）
    public internal(set) var goods: [String] = []
    /// えらんだ すみか（nil = その子の ふるさと）と、つぎの たねに ならべる 系統。読む 時は `home` / `nextFamily`
    var homeID: String?
    var nextID: String?
    /// 箱庭へ ひっこした 子の 記録。箱庭の セーブに 入ったと わかるまで のこす（`confirmMoves`）
    public internal(set) var moves: [VPetMove] = []

    public internal(set) var screen: VPetScreen = .home
    public internal(set) var statusPage = 0
    public internal(set) var game: VPetGame?
    /// さっき した ことの 動き
    public internal(set) var act: VPetAct?
    public internal(set) var note = ""
    public internal(set) var marks: [VPetMark] = []
    public internal(set) var actAt = Date(timeIntervalSince1970: 0)

    /// はしごを のぼって 屋根裏（Dynamic Island）へ 行った 時刻。下に いる 時は nil
    public internal(set) var upAt: Date?

    public var skin: LcdShellSkin = .steelBlue
    public var colorMode: LcdColorMode = .color

    /// ここまで すすめた 時刻
    public internal(set) var clock = Date(timeIntervalSince1970: 0)
    var seed: UInt64 = 1
    var hungerClock = 0
    var moodClock = 0
    var noiseClock = 0
    var hungerCall = 0
    var moodCall = 0
    var sickCall = 0
    var dirtyMinutes = 0
    var starveMinutes = 0
    var sickMinutes = 0
    var wishMinutes = 0
    var idleMinutes = 0
    var lastTrainAge = -VPetLimit.trainGap
    var lastPatAge = -VPetLimit.patGap
    var lastTreatAge = -VPetLimit.patGap
    /// たねを あたためた 回数
    var warmth = 0

    public init() {}

    /// ウィジェットを えらぶ 画面の 見本
    public static var sample: VPet {
        var pet = VPet()
        pet.phase = .alive
        pet.family = .volcano
        pet.form = VPetForm(.volcano, 1)
        pet.generation = 1
        pet.ageMinutes = 26 * 60
        pet.stageMinutes = 60
        pet.hunger = 4
        pet.bond = 30
        pet.clock = Date()
        return pet
    }

    public var grade: VPetGrade {
        form?.grade ?? .seed
    }

    /// 屋根裏に いる（ウィジェットには いない）
    public var isUp: Bool {
        upAt != nil
    }

    public var name: String {
        form?.name ?? "ほしのたね"
    }

    public var ageDays: Int {
        ageMinutes / VPetLimit.day
    }

    public var justEvolved: Bool {
        phase == .alive && grade >= .baby && stageMinutes < 10
    }

    /// いちばん のびて いる 力（おなじなら ちから → まもり → こころ）
    public var topAxis: VPetAxis {
        if power >= guarding, power >= spirit { return .power }
        return guarding >= spirit ? .guarding : .spirit
    }

    public func value(_ axis: VPetAxis) -> Int {
        switch axis {
        case .power: power
        case .guarding: guarding
        case .spirit: spirit
        }
    }

    /// 寿命（分）。きずなが つよいほど・ぬしに なると のび、ほうっておくほど みじかい
    var lifespan: Int {
        let days = 5 * VPetLimit.day + bond * VPetLimit.day / 25 + (grade == .elder ? 3 * VPetLimit.day : 0)
        return max(4 * VPetLimit.day, days - neglect * 6 * 60)
    }

    /// お世話が いる こと（いそぐ 順）
    public var needs: [VPetNeed] {
        guard phase == .alive, grade > .seed else { return [] }
        var out: [VPetNeed] = []
        if sick { out.append(.heal) }
        if asleep { return out }
        if noise > 0 { out.append(.clean) }
        if hunger <= 1 { out.append(.food) }
        if mood <= 1 { out.append(.play) }
        return out
    }

    /// こまって いる（よびだす）
    public var isCalling: Bool {
        guard phase == .alive, grade > .seed else { return false }
        return sick || (!asleep && (hunger == 0 || mood == 0 || noise >= 3))
    }

    // MARK: - 時間

    /// `now` まで 1 分ずつ すすめる
    public mutating func advance(to now: Date, timeZone: TimeZone = .current) {
        if let upAt, !(-300 ..< VPetLimit.atticStay).contains(now.timeIntervalSince(upAt)) { self.upAt = nil }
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
        guard grade > .seed else {
            if stageMinutes >= rule.duration { hatch() }
            return
        }
        stepSleep(hour: hour)
        guard !asleep else { return }
        stepBody(rule)
        guard phase == .alive else { return }
        stepTrouble()
        guard phase == .alive else { return }
        if grade >= .adult, ageMinutes >= lifespan {
            leave(.age)
        } else if stageMinutes >= rule.duration, !sick, grade < .adult || bond >= VPetLimit.elderBond,
                  let next = form?.next(topAxis) { evolve(to: next) }
    }

    private mutating func stepSleep(hour: Int) {
        // うまれたての 1 時間は 夜でも 起きている
        let night = grade > .baby && (hour >= VPetLimit.sleepHour || hour < VPetLimit.wakeHour)
        guard night != asleep else { return }
        asleep = night
        wish = nil
        if !night, tucked {
            mood = min(VPetLimit.gauge, mood + 1)
            addBond(2)
        }
        tucked = false
    }

    private mutating func stepBody(_ rule: VPetRule) {
        hungerClock += 1
        if hungerClock >= rule.hunger * hungerPace / 100 {
            hungerClock = 0
            hunger = max(0, hunger - 1)
        }
        moodClock += 1
        if moodClock >= rule.mood * moodPace / 100 {
            moodClock = 0
            mood = max(0, mood - 1)
        }
        noiseClock += 1
        if noiseClock >= rule.noise {
            noiseClock = 0
            noise = min(VPetLimit.noise, noise + 1)
        }
        if hunger == 0 {
            tickCall(\.hungerCall, limit: VPetLimit.callGrace)
            starveMinutes += 1
            if starveMinutes >= VPetLimit.starveLimit { leave(.hunger) }
        } else {
            hungerCall = 0
            starveMinutes = 0
        }
        if mood == 0 { tickCall(\.moodCall, limit: VPetLimit.callGrace) } else { moodCall = 0 }
    }

    private var hungerPace: Int {
        switch nature {
        case .hungry: 85
        case .calm: 115
        default: 100
        }
    }

    private var moodPace: Int {
        switch nature {
        case .playful: 85
        case .lonely: 90
        case .calm: 115
        case .tidy: noise > 0 ? 70 : 105
        case .hungry: 100
        }
    }

    private mutating func stepTrouble() {
        dirtyMinutes = noise >= 3 ? dirtyMinutes + 1 : 0
        let roll = random(100_000)
        if sick {
            tickCall(\.sickCall, limit: VPetLimit.sickGrace)
            sickMinutes += 1
            if sickMinutes >= VPetLimit.sicknessLimit { leave(.sickness) }
        } else if dirtyMinutes >= VPetLimit.dirtyLimit || (grade > .baby && roll < 30) {
            // ふつうは 起きている 時間で 4 日に 1 回ほど
            sick = true
            sickMinutes = 0
            sickCall = 0
            dirtyMinutes = 0
        }
        stepWish(roll)
    }

    /// 起きている 5〜6 時間に 1 回ほど、なにかを ほしがる
    private mutating func stepWish(_ roll: Int) {
        if wish != nil {
            wishMinutes += 1
            if wishMinutes >= VPetLimit.wishLength || sick { wish = nil }
        } else if grade > .baby, !sick, hunger > 0, mood > 0, roll >= 99700 {
            wish = switch random(4) {
            case 0: .play
            case 1: .pat
            default: .food(VPetFood.allCases[random(3)])
            }
            wishMinutes = 0
        }
    }

    /// 待たせた 分を 数え、ちょうど かぎりを こえた 時に 1 回だけ きずなが へる
    private mutating func tickCall(_ key: WritableKeyPath<VPet, Int>, limit: Int) {
        self[keyPath: key] += 1
        guard self[keyPath: key] == limit else { return }
        neglect += 1
        addBond(-6)
    }

    mutating func addBond(_ amount: Int) {
        bond = min(VPetLimit.bond, max(0, bond + amount))
    }

    mutating func grow(_ axis: VPetAxis, _ amount: Int) {
        switch axis {
        case .power: power = min(VPetLimit.growth, power + amount)
        case .guarding: guarding = min(VPetLimit.growth, guarding + amount)
        case .spirit: spirit = min(VPetLimit.growth, spirit + amount)
        }
    }

    /// ウィジェットから いなくなる（しぬ・ひっこす）。つぎに えらべる たねも きまる
    mutating func leave(_ why: VPetCause) {
        phase = why == .moved ? .moved : .gone
        cause = why
        goHome()
        upAt = nil
        asleep = false
        tucked = false
        wish = nil
        if let form {
            records.append(VPetRecord(form: form, days: ageDays, generation: generation, cause: why))
            records = Array(records.suffix(20))
        }
        drawOffers()
    }

    // MARK: - 育つ

    private mutating func hatch() {
        nature = VPetNature.allCases[random(VPetNature.allCases.count)]
        favorite = VPetFood.allCases[random(VPetFood.allCases.count)]
        evolve(to: VPetForm(family, 0))
        // 生まれたては おなかが すいて いる
        hunger = 1
        mood = 2
    }

    private mutating func evolve(to next: VPetForm) {
        form = next
        stageMinutes = 0
        // のびた 力は 半分 のこる：つぎの 育て方で 行き先を かえられる
        if next.grade > .baby {
            power /= 2
            guarding /= 2
            spirit /= 2
        }
        if !found.contains(next) { found.append(next) }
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
        game = nil
        statusPage = 0
    }
}
