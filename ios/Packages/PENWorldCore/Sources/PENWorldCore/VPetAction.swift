import Foundation

public enum VPetScreen: String, Codable, Sendable {
    case home
    case food
    case status
    case game
}

/// いる お世話
public enum VPetNeed: String, Codable, Sendable {
    case heal
    case clean
    case food
    case play

    public var title: String {
        switch self {
        case .heal: "てあて"
        case .clean: "ノイズそうじ"
        case .food: "ごはん"
        case .play: "とっくん"
        }
    }
}

/// 押せる もの。1 回 押せば すぐ そのことが おきる（カーソルは ない）
public enum VPetKey: String, Codable, Sendable, CaseIterable {
    case food
    case play
    /// いま いちばん いる お世話
    case care
    case status
    /// ペットに さわる
    case pat
    /// はしご：屋根裏（Dynamic Island）へ のぼる・おりる
    case ladder
    case back
    case meat
    case bean
    case berry
    case wave
    case spike
    case block
    case seed0
    case seed1
    case seed2

    static let seeds: [VPetKey] = [.seed0, .seed1, .seed2]
}

/// お世話の あとの 動き（0.5 秒で 1 コマ）
public enum VPetAct: String, Codable, Sendable {
    case eat
    case glad
    case refuse
    case sad
    case clean
    case heal
    case climb
    case descend

    public static let beat = 0.5

    /// どの コマを 出すか（`VPetFrame` の 番号）
    var frames: [VPetFrame] {
        switch self {
        case .eat: [.eat, .eat2, .eat, .eat2, .glad]
        case .glad: [.glad, .jump, .glad2, .jump, .glad]
        case .refuse: [.angry, .angry, .angry]
        case .sad: [.hurt, .worry, .worry, .worry]
        case .clean: [.idle, .idle2, .idle, .glad, .glad2]
        case .heal: [.worry, .worry, .glad, .jump, .glad2]
        case .climb: [.step, .step2, .jump]
        case .descend: [.jump, .step2, .step, .glad]
        }
    }
}

/// お知らせの しるし。ウィジェットには 言葉を 出さない（言葉は 読み上げの ため だけ）
public enum VPetMark: String, Codable, Sendable {
    case heart
    case star
    case food
    case meat
    case bean
    case berry
    case rise
    case good
    case miss

    /// 力は、それが のびる 食べもので あらわす
    static func of(_ axis: VPetAxis) -> VPetMark {
        switch axis {
        case .power: .meat
        case .guarding: .bean
        case .spirit: .berry
        }
    }
}

/// お世話の あとの 動きの、いまの コマ
public struct VPetMotion: Sendable, Equatable {
    public let act: VPetAct
    public let frame: VPetFrame
    public let beat: Int
}

/// 絵の コマ（`tools/widget/build.py` の ならび。8 × 2）
public enum VPetFrame: Int, Codable, Sendable {
    case idle, idle2, step, step2, jump, eat, eat2, sleep
    case attack, hurt, hungry, hungry2, glad, glad2, angry, worry
}

/// はどう あわせ：はじめに 見える なみの 順番を おぼえて、同じ 順に 押す
public struct VPetGame: Codable, Sendable, Equatable {
    public internal(set) var pattern: [VPetSignal]
    public internal(set) var input: [VPetSignal] = []
    public internal(set) var shownAt: Date

    /// なみが 見えて いる 長さ（秒）
    public static let look = 3.0

    public var isOver: Bool { input.count >= pattern.count }
    public var hits: Int { zip(pattern, input).count { $0 == $1 } }
    public var isPerfect: Bool { isOver && hits == pattern.count }

    /// いま 見本が 見えて いるか（1 つ でも 押したら かくす）
    public func isShowing(at now: Date) -> Bool {
        input.isEmpty && now.timeIntervalSince(shownAt) < Self.look
    }
}

public extension VPet {
    /// ならべる キー。場所は いつも 同じ（`wide` = 4 つ ならぶ 大きさ）
    func keys(wide: Bool) -> [VPetKey] {
        guard phase == .alive else { return VPetKey.seeds }
        guard grade > .seed else { return wide ? [.pat, .status] : [.pat] }
        if isUp { return wide ? [.ladder, .status] : [.ladder] }
        switch screen {
        case .food: return [.meat, .bean, .berry] + (wide ? [.back] : [])
        case .game:
            if game?.isOver != false { return [.play, .back] }
            return [.wave, .spike, .block] + (wide ? [.back] : [])
        case .home, .status:
            if wide { return [.food, .play, .care, .status] }
            return [.food, careTitle == nil ? .play : .care]
        }
    }

    /// 「おせわ」キーで する こと（ない 時は nil）
    var careTitle: String? {
        if needs.contains(.heal) { return "てあて" }
        if needs.contains(.clean) { return "そうじ" }
        return asleep && !tucked ? "もうふ" : nil
    }

    func title(of key: VPetKey) -> String {
        switch key {
        case .food: "ごはん"
        case .play: screen == .game ? "もういちど" : "とっくん"
        case .care: careTitle ?? "おせわ"
        case .status: "ようす"
        case .pat: phase == .alive && grade == .seed ? "あたためる" : "なでる"
        case .ladder: isUp ? "はしごで よびもどす" : "はしごを のぼる"
        case .back: "もどる"
        case .meat: VPetFood.meat.title
        case .bean: VPetFood.bean.title
        case .berry: VPetFood.berry.title
        case .wave: "なみ"
        case .spike: "とげ"
        case .block: "しかく"
        case .seed0, .seed1, .seed2: offer(key)?.title ?? ""
        }
    }

    func offer(_ key: VPetKey) -> VPetFamily? {
        VPetKey.seeds.firstIndex(of: key).flatMap { offers.indices.contains($0) ? offers[$0] : nil }
    }

    /// 目だたせる キー（いま いる こと）
    func isWanted(_ key: VPetKey) -> Bool {
        switch key {
        case .food: needs.contains(.food) || wish?.food != nil
        case .play: needs.contains(.play) || wish == .play
        case .care: careTitle != nil
        case .ladder: isUp && (!needs.isEmpty || wish != nil)
        case .meat, .bean, .berry: wish?.food?.rawValue == key.rawValue
        default: false
        }
    }

    /// 押した。さきに `advance(to:)` して おく
    mutating func press(_ key: VPetKey, now: Date) {
        idleMinutes = 0
        guard phase == .alive else {
            if let family = offer(key) { start(family, now: now, seed: UInt64(max(1, now.timeIntervalSince1970 * 1000))) }
            return
        }
        guard grade > .seed else {
            pressSeed(key, now: now)
            return
        }
        // 下で する ことは、おりて きてから
        if key == .food || key == .play { upAt = nil }
        switch key {
        case .food: enter(.food, now: now)
        case .play: enter(.game, now: now)
        case .care: careFor(now: now)
        case .status: turnStatus()
        case .pat: pat(now: now)
        case .ladder: useLadder(now: now)
        case .back: goHome()
        case .meat: eat(.meat, now: now)
        case .bean: eat(.bean, now: now)
        case .berry: eat(.berry, now: now)
        case .wave: signal(.wave, now: now)
        case .spike: signal(.spike, now: now)
        case .block: signal(.block, now: now)
        case .seed0, .seed1, .seed2: break
        }
    }

    /// あたらしい たねを えらぶ
    mutating func start(_ family: VPetFamily, now: Date, seed newSeed: UInt64) {
        guard phase != .alive else { return }
        var next = VPet()
        next.phase = .alive
        next.family = family
        next.generation = generation + 1
        next.offers = offers
        next.found = found
        next.records = records
        next.moves = moves
        next.packs = packs
        next.goods = goods
        next.homeID = homeID
        next.nextID = nextID == family.rawValue ? nil : nextID
        next.skin = skin
        next.colorMode = colorMode
        next.clock = now
        next.seed = newSeed
        // 前の 子から：とくいな 力と、きずなの 1 わり
        if form != nil {
            next.grow(topAxis, 3)
            next.bond = bond / 10
        }
        self = next
        say("たねが ひかった！", .glad, now, [.star])
    }

    /// 屋根裏へ 行けなかった（ライブアクティビティが 出せない・もう 無い）
    mutating func returnFromAttic(now: Date) {
        guard isUp else { return }
        upAt = nil
        say("うえには いけないみたい", .refuse, now, [.miss])
    }

    func activeNote(at now: Date) -> String? {
        let passed = now.timeIntervalSince(actAt)
        return !note.isEmpty && passed > -1 && passed < 4 ? note : nil
    }

    /// お知らせの 絵
    func activeMarks(at now: Date) -> [VPetMark] {
        if activeNote(at: now) != nil, !marks.isEmpty { return marks }
        return justEvolved && screen == .home ? [.star] : []
    }

    /// お世話の あとの 動きの、いまの コマ（おわったら nil）
    func activeAct(at now: Date) -> VPetMotion? {
        guard let act else { return nil }
        let passed = now.timeIntervalSince(actAt)
        guard passed > -1 else { return nil }
        let beat = max(0, Int(passed / VPetAct.beat + 0.01))
        return beat < act.frames.count ? VPetMotion(act: act, frame: act.frames[beat], beat: beat) : nil
    }
}

public extension VPetWish {
    var food: VPetFood? {
        if case let .food(food) = self { return food }
        return nil
    }
}

private extension VPet {
    mutating func say(_ text: String, _ motion: VPetAct?, _ now: Date, _ signs: [VPetMark] = []) {
        note = text
        marks = signs
        act = motion
        actAt = now
    }

    mutating func pressSeed(_ key: VPetKey, now: Date) {
        switch key {
        case .status: turnStatus()
        case .pat:
            // あたためると 1 分 はやく かえる（3 分まで）
            if warmth < 3 {
                warmth += 1
                stageMinutes += 1
            }
            say("ぽかぽか…", .glad, now, [.heart])
        default: goHome()
        }
    }

    /// よぶ 時は いつでも おりて くる。ねて いる・ぐあいが わるい 時は のぼらない
    mutating func useLadder(now: Date) {
        if isUp {
            goHome()
            upAt = nil
            say("ただいま！", .descend, now)
        } else if !refuses(now) {
            goHome()
            upAt = now
            say("よいしょ…", .climb, now)
        }
    }

    mutating func turnStatus() {
        if screen != .status {
            goHome()
            screen = .status
        } else if statusPage < 2 {
            statusPage += 1
        } else {
            goHome()
        }
    }

    /// ごはんや とっくんを ことわる 時
    mutating func refuses(_ now: Date) -> Bool {
        if asleep {
            say("すやすや…", nil, now)
        } else if sick {
            say("ぐったり…", .sad, now)
        } else {
            return false
        }
        goHome()
        return true
    }

    mutating func enter(_ next: VPetScreen, now: Date) {
        if refuses(now) { return }
        if screen == next, next == .food {
            goHome()
            return
        }
        goHome()
        if next == .game {
            guard hunger > 0 else {
                say("おなか ぺこぺこ", .sad, now, [.food])
                return
            }
            let length = grade == .elder ? 5 : grade == .adult ? 4 : 3
            game = VPetGame(pattern: (0 ..< length).map { _ in VPetSignal.allCases[random(3)] }, shownAt: now)
            act = nil
            note = ""
        }
        screen = next
    }

    mutating func eat(_ food: VPetFood, now: Date) {
        if refuses(now) { return }
        screen = .food
        let wished = wish == .food(food)
        guard hunger < VPetLimit.gauge || wished else {
            say("おなか いっぱい", .refuse, now)
            return
        }
        if hunger == 0 { hungerClock = 0 }
        hunger = min(VPetLimit.gauge, hunger + 1)
        fuel = food.axis
        grow(food.axis, 1)
        if wished {
            grantWish(now: now, .eat)
        } else if food == favorite {
            favoriteKnown = true
            mood = min(VPetLimit.gauge, mood + 1)
            if ageMinutes - lastTreatAge >= VPetLimit.patGap {
                lastTreatAge = ageMinutes
                addBond(nature == .hungry ? 3 : 2)
            }
            say("だいこうぶつ！", .eat, now, [.heart, .of(food.axis), .rise])
        } else {
            say("もぐもぐ \(food.axis.title)↑", .eat, now, [.of(food.axis), .rise])
        }
    }

    mutating func grantWish(now: Date, _ motion: VPetAct) {
        wish = nil
        mood = min(VPetLimit.gauge, mood + 1)
        addBond(6)
        say("ねがいが かなった！", motion, now, [.star, .heart, .rise])
    }

    mutating func pat(now: Date) {
        if screen != .home {
            // 画面を ひらいて いる 時は、さわると とじる
            goHome()
            return
        }
        guard !asleep else {
            say("すやすや…", nil, now)
            return
        }
        if wish == .pat {
            grantWish(now: now, .glad)
            return
        }
        guard ageMinutes - lastPatAge >= VPetLimit.patGap else {
            say("えへへ", .glad, now)
            return
        }
        lastPatAge = ageMinutes
        mood = min(VPetLimit.gauge, mood + 2)
        addBond(nature == .lonely ? 3 : 2)
        say("きずな ↑", .glad, now, [.heart, .rise])
    }

    mutating func careFor(now: Date) {
        goHome()
        if sick {
            sick = false
            sickCall = 0
            say("げんきに なった！", .heal, now)
        } else if !asleep, noise > 0 {
            noise = 0
            dirtyMinutes = 0
            say("すっきり！", .clean, now)
        } else if asleep, !tucked {
            tucked = true
            say("おやすみ…", nil, now)
        } else {
            say(asleep ? "すやすや…" : "いまは だいじょうぶ", nil, now, asleep ? [] : [.good])
        }
    }

    mutating func signal(_ value: VPetSignal, now: Date) {
        guard screen == .game, var play = game, !play.isOver else { return }
        play.input.append(value)
        game = play
        guard play.isOver else { return }
        let wished = wish == .play
        // 力が のびるのは 1 時間に 1 回（つづけて やっても 進化は 早まらない）
        let counts = ageMinutes - lastTrainAge >= VPetLimit.trainGap
        if counts { lastTrainAge = ageMinutes }
        if play.hits > 0 { mood = min(VPetLimit.gauge, mood + (play.isPerfect ? 2 : 1)) }
        if play.isPerfect {
            if counts {
                grow(fuel, nature == .playful ? 4 : 3)
                addBond(3)
            }
            say(counts ? "かんぺき！ \(fuel.title)↑↑" : "かんぺき！", .glad, now, counts ? [.star, .of(fuel), .rise, .rise] : [.star])
        } else {
            if counts { grow(fuel, 1) }
            say("\(play.hits)/\(play.pattern.count) あたり", play.hits > 0 ? .glad : .sad, now, counts ? [.of(fuel), .rise] : [])
        }
        if wished { grantWish(now: now, .glad) }
    }
}
