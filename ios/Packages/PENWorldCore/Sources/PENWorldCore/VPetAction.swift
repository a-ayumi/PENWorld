import Foundation

public enum VPetScreen: String, Codable, Sendable {
    case home
    case food
    case status
    case game
}

/// 液晶の 上と 下に ならぶ アイコン
public enum VPetMenu: Int, Codable, Sendable, CaseIterable {
    case food
    case light
    case play
    case medicine
    case toilet
    case status
    case scold

    public var title: String {
        switch self {
        case .food: "ごはん"
        case .light: "でんき"
        case .play: "あそぶ"
        case .medicine: "くすり"
        case .toilet: "おそうじ"
        case .status: "ようす"
        case .scold: "しかる"
        }
    }
}

public enum VPetButton: String, Codable, Sendable {
    /// えらぶ / けってい / もどる
    case select
    case confirm
    case cancel
}

/// どっちを むくか あてる あそび（3 回）
public struct VPetGame: Codable, Sendable, Equatable {
    public internal(set) var round = 0
    public internal(set) var wins = 0
    /// さっき ペットが むいた ほう（右 = true）と あたったか
    public internal(set) var facedRight: Bool?
    public internal(set) var lastHit = false

    public init() {}

    public static let rounds = 3
    public var isOver: Bool {
        round >= Self.rounds
    }
}

public extension VPet {
    /// あたらしい たまごを うけとる
    mutating func startEgg(now: Date, seed newSeed: UInt64) {
        guard phase != .alive else { return }
        var egg = VPet()
        egg.phase = .alive
        egg.generation = generation + 1
        egg.records = records
        egg.moves = moves
        egg.skin = skin
        egg.colorMode = colorMode
        egg.clock = now
        egg.seed = newSeed
        self = egg
        say("たまごが とどいた", now)
    }

    /// 3 つの ボタン。さきに `advance(to:)` して おく
    mutating func press(_ button: VPetButton, now: Date) {
        idleMinutes = 0
        guard phase == .alive else {
            if button == .confirm { startEgg(now: now, seed: UInt64(max(1, now.timeIntervalSince1970 * 1000))) }
            return
        }
        switch screen {
        case .home: pressHome(button, now: now)
        case .food:
            switch button {
            case .select: snackSelected.toggle()
            case .confirm: eat(now: now)
            case .cancel: goHome()
            }
        case .status:
            if button == .cancel { goHome() } else { statusPage = (statusPage + 1) % 4 }
        case .game:
            switch button {
            case .select: guess(right: false, now: now)
            case .confirm: guess(right: true, now: now)
            case .cancel: goHome()
            }
        }
    }

    /// アイコンを じかに 押した
    mutating func choose(_ menu: VPetMenu, now: Date) {
        idleMinutes = 0
        guard phase == .alive else { return }
        let wasStatus = screen == .status
        goHome()
        guard grade > .egg || menu == .status else {
            say("まだ たまご", now)
            return
        }
        cursor = menu
        switch menu {
        case .food:
            if refuses(now) { return }
            screen = .food
        case .light: toggleLight(now: now)
        case .play:
            if refuses(now) { return }
            if hunger == 0 {
                say("おなか ぺこぺこ", now)
                return
            }
            screen = .game
            game = VPetGame()
        case .medicine: takeMedicine(now: now)
        case .toilet: clean(now: now)
        case .status: screen = wasStatus ? .home : .status
        case .scold: scold(now: now)
        }
    }

    func activeNote(at now: Date) -> String? {
        let passed = now.timeIntervalSince(noteAt)
        return !note.isEmpty && passed > -1 && passed < 4 ? note : nil
    }

    /// 水で ながす 演出の コマ（0 ..< 4）
    func flushFrame(at now: Date) -> Int? {
        let passed = now.timeIntervalSince(flushAt)
        return passed > -1 && passed < 2.4 ? min(3, max(0, Int(passed / 0.6))) : nil
    }
}

private extension VPet {
    mutating func say(_ text: String, _ now: Date) {
        note = text
        noteAt = now
    }

    mutating func pressHome(_ button: VPetButton, now: Date) {
        switch button {
        case .select:
            let all = VPetMenu.allCases
            // さいしょの 1 回は、いま いる お世話に あわせる
            cursor = cursor.map { all[($0.rawValue + 1) % all.count] } ?? needs.first ?? .food
        case .confirm:
            if let cursor { choose(cursor, now: now) } else { cursor = needs.first ?? .food }
        case .cancel: goHome()
        }
    }

    /// ごはんや あそびを ことわる 時
    mutating func refuses(_ now: Date) -> Bool {
        if asleep {
            say("ねているよ", now)
        } else if sick {
            say("ぐあいが わるそう", now)
        } else if tantrum {
            say("ぷいっ", now)
        } else {
            return false
        }
        return true
    }

    mutating func eat(now: Date) {
        if snackSelected {
            mood = min(VPetLimit.hearts, mood + 1)
            weight = min(99, weight + 2)
            snackRun += 1
            say("おやつ ♥+1", now)
            if snackRun >= 5 {
                fallSick()
                say("おなかが いたい…", now)
                goHome()
            }
            return
        }
        guard hunger < VPetLimit.hearts else {
            say("おなか いっぱい", now)
            return
        }
        if hunger == 0 { hungerClock = 0 }
        hunger += 1
        weight = min(99, weight + 1)
        snackRun = 0
        say("もぐもぐ", now)
    }

    mutating func toggleLight(now: Date) {
        guard asleep else {
            say("まだ ねむくない", now)
            return
        }
        lightOff.toggle()
        say(lightOff ? "おやすみ" : "まぶしい…", now)
    }

    mutating func takeMedicine(now: Date) {
        guard sick else {
            mood = max(0, mood - 1)
            say("げんきなのに…", now)
            return
        }
        medicineLeft -= 1
        if medicineLeft <= 0 {
            sick = false
            say("なおった！", now)
        } else {
            say("もう 1かい", now)
        }
    }

    mutating func clean(now: Date) {
        flushAt = now
        if poop > 0 {
            say("きれいに なった", now)
            poop = 0
        }
    }

    mutating func scold(now: Date) {
        if tantrum {
            tantrum = false
            discipline = min(100, discipline + 20)
            say("しつけ ↑", now)
        } else if asleep {
            say("ねているよ", now)
        } else {
            mood = max(0, mood - 1)
            say("なんで？", now)
        }
    }

    mutating func guess(right: Bool, now: Date) {
        guard var play = game, !play.isOver else {
            goHome()
            return
        }
        let faced = random(2) == 1
        play.facedRight = faced
        play.lastHit = faced == right
        play.round += 1
        if play.lastHit { play.wins += 1 }
        game = play
        guard play.isOver else { return }
        weight = max(VPetRule.of(grade).weight, weight - 1)
        if play.wins >= 2 {
            mood = min(VPetLimit.hearts, mood + 1)
            say("かち！ ♥+1", now)
        } else {
            say("まけ…", now)
        }
        // とっくんに 数えるのは 1 時間に 1 回（つづけて 遊んでも 進化は 早まらない）
        if ageMinutes - lastTrainAge >= VPetLimit.trainGap {
            training += 1
            lastTrainAge = ageMinutes
        }
    }
}
