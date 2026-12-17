import Foundation

public enum PulsarCareActionKind: String, Codable, Sendable {
    case feed
    case train
    case trainJackpot
    case clean

    public var sfSymbol: String {
        switch self {
        case .feed: "fork.knife"
        case .train, .trainJackpot: "bolt.fill"
        case .clean: "sparkles"
        }
    }
}

public enum PulsarEvolutionStage: String, Codable, Sendable, CaseIterable {
    case egg
    case baby
    case rookie
    case championPower
    case championGuard

    public var idleResourceName: String {
        switch self {
        case .egg: "evo_egg_idle"
        case .baby: "evo_baby_idle"
        case .rookie: "monster_idle"
        case .championPower: "evo_power_idle"
        case .championGuard: "evo_guard_idle"
        }
    }

    public var walkResourceName: String {
        switch self {
        case .egg: "evo_egg_walk"
        case .baby: "evo_baby_walk"
        case .rookie: "monster_walk"
        case .championPower: "evo_power_walk"
        case .championGuard: "evo_guard_walk"
        }
    }

    public var walkFontName: String {
        switch self {
        case .egg: "PulsarWalkEgg"
        case .baby: "PulsarWalkBaby"
        case .rookie: "PulsarWalkRookie"
        case .championPower: "PulsarWalkPower"
        case .championGuard: "PulsarWalkGuard"
        }
    }
}

public enum PendulumShellSkin: String, Codable, Sendable, CaseIterable {
    case steelBlue
    case clearIce
    case retroIvory
    case crimson
    case stealthBlack

    public var displayName: String {
        switch self {
        case .steelBlue: "初代スチール"
        case .clearIce: "クリアスケルトン"
        case .retroIvory: "レトロアイボリー"
        case .crimson: "クリムゾン"
        case .stealthBlack: "ステルスブラック"
        }
    }
}

public enum PulsarSlotSymbol: Int, Codable, Sendable, CaseIterable {
    case seven = 0
    case star = 1
    case heart = 2
    case meat = 3
    case shield = 4

    public var glyph: String {
        switch self {
        case .seven: "7"
        case .star: "★"
        case .heart: "♥"
        case .meat: "M"
        case .shield: "D"
        }
    }
}

public struct PulsarPendingAction: Codable, Sendable, Equatable {
    public let kind: PulsarCareActionKind
    public let at: Date

    public init(kind: PulsarCareActionKind, at: Date = Date()) {
        self.kind = kind
        self.at = at
    }
}

/// ウィジェット & Dynamic Island で育てるペンデュラム風育成ステート
public struct PulsarPetCareState: Codable, Sendable, Equatable {
    public var hunger: Int
    public var mood: Int
    public var power: Int
    public var careCount: Int
    public var feedCount: Int
    public var trainCount: Int
    public var walkStep: Int
    public var needsClean: Bool
    public var lastAction: PulsarCareActionKind?
    public var lastActionMark: String
    public var lastUpdatedAt: Date
    public var pendingAppActions: [PulsarPendingAction]

    /// 3連スロット特訓ステート（0=通常, 1=全回転, 2=1番目停止, 3=2番目停止, 4=結果表示）
    public var slotPhase: Int
    public var slotReels: [Int]
    public var slotResultLabel: String
    public var slotUpdatedAt: Date?

    /// トイレ水流し演出トリガー時刻
    public var flushTriggeredAt: Date?

    /// 筐体着せ替えスキン
    public var shellSkin: PendulumShellSkin

    public init(
        hunger: Int = 4,
        mood: Int = 4,
        power: Int = 10,
        careCount: Int = 0,
        feedCount: Int = 0,
        trainCount: Int = 0,
        walkStep: Int = 0,
        needsClean: Bool = false,
        lastAction: PulsarCareActionKind? = nil,
        lastActionMark: String = "♪",
        lastUpdatedAt: Date = Date(),
        pendingAppActions: [PulsarPendingAction] = [],
        slotPhase: Int = 0,
        slotReels: [Int] = [0, 1, 2],
        slotResultLabel: String = "",
        slotUpdatedAt: Date? = nil,
        flushTriggeredAt: Date? = nil,
        shellSkin: PendulumShellSkin = .steelBlue
    ) {
        self.hunger = hunger
        self.mood = mood
        self.power = power
        self.careCount = careCount
        self.feedCount = feedCount
        self.trainCount = trainCount
        self.walkStep = walkStep
        self.needsClean = needsClean
        self.lastAction = lastAction
        self.lastActionMark = lastActionMark
        self.lastUpdatedAt = lastUpdatedAt
        self.pendingAppActions = pendingAppActions
        self.slotPhase = slotPhase
        self.slotReels = slotReels
        self.slotResultLabel = slotResultLabel
        self.slotUpdatedAt = slotUpdatedAt
        self.flushTriggeredAt = flushTriggeredAt
        self.shellSkin = shellSkin
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        hunger = try container.decodeIfPresent(Int.self, forKey: .hunger) ?? 4
        mood = try container.decodeIfPresent(Int.self, forKey: .mood) ?? 4
        power = try container.decodeIfPresent(Int.self, forKey: .power) ?? 10
        careCount = try container.decodeIfPresent(Int.self, forKey: .careCount) ?? 0
        feedCount = try container.decodeIfPresent(Int.self, forKey: .feedCount) ?? 0
        trainCount = try container.decodeIfPresent(Int.self, forKey: .trainCount) ?? 0
        walkStep = try container.decodeIfPresent(Int.self, forKey: .walkStep) ?? 0
        needsClean = try container.decodeIfPresent(Bool.self, forKey: .needsClean) ?? false
        lastAction = try container.decodeIfPresent(PulsarCareActionKind.self, forKey: .lastAction)
        lastActionMark = try container.decodeIfPresent(String.self, forKey: .lastActionMark) ?? "♪"
        lastUpdatedAt = try container.decodeIfPresent(Date.self, forKey: .lastUpdatedAt) ?? Date()
        pendingAppActions = try container.decodeIfPresent([PulsarPendingAction].self, forKey: .pendingAppActions) ?? []
        slotPhase = try container.decodeIfPresent(Int.self, forKey: .slotPhase) ?? 0
        slotReels = try container.decodeIfPresent([Int].self, forKey: .slotReels) ?? [0, 1, 2]
        slotResultLabel = try container.decodeIfPresent(String.self, forKey: .slotResultLabel) ?? ""
        slotUpdatedAt = try container.decodeIfPresent(Date.self, forKey: .slotUpdatedAt)
        flushTriggeredAt = try container.decodeIfPresent(Date.self, forKey: .flushTriggeredAt)
        shellSkin = try container.decodeIfPresent(PendulumShellSkin.self, forKey: .shellSkin) ?? .steelBlue
    }

    /// 育成進行に応じた現在の進化段階（4段階＋成熟期2分岐）
    public var evolutionStage: PulsarEvolutionStage {
        if power >= 30 {
            return trainCount >= feedCount ? .championPower : .championGuard
        }
        if power >= 14 || careCount >= 4 {
            return .rookie
        }
        if careCount >= 2 {
            return .baby
        }
        return .rookie
    }

    public func aged(to now: Date) -> PulsarPetCareState {
        var copy = self
        let elapsedHours = max(0, now.timeIntervalSince(lastUpdatedAt) / 3600.0)
        let hungerDrop = Int(floor(elapsedHours / 3.0))
        if hungerDrop > 0 {
            copy.hunger = max(0, copy.hunger - hungerDrop)
        }
        let moodDrop = Int(floor(elapsedHours / 3.0))
        if moodDrop > 0 {
            copy.mood = max(0, copy.mood - moodDrop)
        }
        if elapsedHours >= 2.5 {
            copy.needsClean = true
        }
        // スロット表示は45秒経過で通常LCDへ自動復帰
        if copy.slotPhase > 0, let slotTime = copy.slotUpdatedAt, now.timeIntervalSince(slotTime) > 45 {
            copy.slotPhase = 0
            copy.slotResultLabel = ""
        }
        return copy
    }

    public mutating func apply(_ action: PulsarCareActionKind, now: Date = Date()) {
        let current = aged(to: now)
        hunger = current.hunger
        mood = current.mood
        needsClean = current.needsClean
        slotPhase = current.slotPhase

        switch action {
        case .feed:
            slotPhase = 0
            slotResultLabel = ""
            hunger = min(5, hunger + 2)
            mood = min(5, mood + 1)
            feedCount += 1
            lastActionMark = "♥"
            lastAction = .feed
            appendPending(.feed, at: now)
        case .train, .trainJackpot:
            applySlotStep(now: now)
        case .clean:
            slotPhase = 0
            slotResultLabel = ""
            let wasDirty = needsClean
            needsClean = false
            flushTriggeredAt = now
            mood = min(5, mood + (wasDirty ? 2 : 1))
            lastActionMark = "♪"
            lastAction = .clean
            appendPending(.clean, at: now)
        }

        careCount += 1
        walkStep += 1
        lastUpdatedAt = now
    }

    /// 押すたびに左→中→右と止まる3連スロット特訓
    private mutating func applySlotStep(now: Date) {
        let symbolCount = PulsarSlotSymbol.allCases.count
        if slotReels.count != 3 {
            slotReels = [0, 1, 2]
        }

        if slotPhase == 0 || slotPhase >= 4 {
            // おなか 0 では特訓不可（連打エクスプロイト防止）
            guard hunger > 0 else {
                slotPhase = 0
                slotResultLabel = "HUNGRY"
                lastActionMark = "?"
                lastAction = .train
                return
            }
            hunger = max(0, hunger - 1)
            slotPhase = 1
            slotResultLabel = "PUSH B!"
            slotUpdatedAt = now
            lastActionMark = "!"
            lastAction = .train
            return
        }

        let seed = Int(now.timeIntervalSince1970 * 1000) ^ (walkStep * 31) ^ (careCount * 17)
        let rolled = abs(seed) % symbolCount

        if slotPhase == 1 {
            slotReels[0] = rolled
            slotPhase = 2
            slotResultLabel = "STOP 2"
            slotUpdatedAt = now
            return
        }

        if slotPhase == 2 {
            // 少し揃いやすい気持ちいい補正（30% で左リールに吸着）
            slotReels[1] = (abs(seed / 7) % 10 < 3) ? slotReels[0] : rolled
            slotPhase = 3
            slotResultLabel = "STOP 3"
            slotUpdatedAt = now
            return
        }

        // slotPhase == 3: 3本目停止＆判定
        let thirdRoll = (slotReels[0] == slotReels[1] && abs(seed / 13) % 10 < 3) ? slotReels[0] : rolled
        slotReels[2] = thirdRoll
        slotPhase = 4
        slotUpdatedAt = now
        trainCount += 1
        resolveSlotOutcome(now: now)
    }

    private mutating func resolveSlotOutcome(now: Date) {
        if slotReels[0] == slotReels[1], slotReels[1] == slotReels[2] {
            power = min(999, power + 6)
            mood = min(5, mood + 2)
            slotResultLabel = "JACKPOT +6"
            lastActionMark = "★"
            lastAction = .trainJackpot
            appendPending(.trainJackpot, at: now)
        } else if slotReels[0] == slotReels[1] || slotReels[1] == slotReels[2] || slotReels[0] == slotReels[2] {
            power = min(999, power + 3)
            mood = min(5, mood + 1)
            slotResultLabel = "GREAT +3"
            lastActionMark = "!"
            lastAction = .train
            appendPending(.train, at: now)
        } else {
            power = min(999, power + 1)
            slotResultLabel = "HIT +1"
            lastActionMark = "♪"
            lastAction = .train
            appendPending(.train, at: now)
        }
    }

    private mutating func appendPending(_ kind: PulsarCareActionKind, at now: Date) {
        pendingAppActions.append(PulsarPendingAction(kind: kind, at: now))
        if pendingAppActions.count > 20 {
            pendingAppActions.removeFirst(pendingAppActions.count - 20)
        }
    }

    /// 掃除水流しアニメーションの進行度（0〜3、非アクティブなら nil）
    public func flushWaveFrame(at now: Date) -> Int? {
        guard let triggered = flushTriggeredAt else { return nil }
        let elapsed = now.timeIntervalSince(triggered)
        guard elapsed >= 0, elapsed < 2.6 else { return nil }
        return min(3, Int(elapsed / 0.7))
    }

    public var hungerHearts: String {
        let filled = max(0, min(5, hunger))
        return String(repeating: "♥", count: filled) + String(repeating: "♡", count: 5 - filled)
    }
}
