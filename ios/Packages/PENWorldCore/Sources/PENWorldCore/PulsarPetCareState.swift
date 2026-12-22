import Foundation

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

    /// 上=メニュー選択 / 中=確定 / 下=戻る の状態
    public var selectedMenu: PendulumMenuItem?
    public var showingStatus: Bool

    /// 着せ替え＆表示カスタマイズ
    public var shellSkin: PendulumShellSkin
    public var colorMode: PendulumLCDColorMode
    public var customMonster: PulsarEvolutionStage?

    /// 1タップ操作の即時フィードバック表示（レトロ液晶トースト）
    public var lastFeedbackText: String
    public var feedbackAt: Date?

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
        selectedMenu: PendulumMenuItem? = nil,
        showingStatus: Bool = false,
        shellSkin: PendulumShellSkin = .steelBlue,
        colorMode: PendulumLCDColorMode = .color,
        customMonster: PulsarEvolutionStage? = nil,
        lastFeedbackText: String = "",
        feedbackAt: Date? = nil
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
        self.selectedMenu = selectedMenu
        self.showingStatus = showingStatus
        self.shellSkin = shellSkin
        self.colorMode = colorMode
        self.customMonster = customMonster
        self.lastFeedbackText = lastFeedbackText
        self.feedbackAt = feedbackAt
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
        selectedMenu = try container.decodeIfPresent(PendulumMenuItem.self, forKey: .selectedMenu)
        showingStatus = try container.decodeIfPresent(Bool.self, forKey: .showingStatus) ?? false
        shellSkin = try container.decodeIfPresent(PendulumShellSkin.self, forKey: .shellSkin) ?? .steelBlue
        colorMode = try container.decodeIfPresent(PendulumLCDColorMode.self, forKey: .colorMode) ?? .color
        customMonster = try container.decodeIfPresent(PulsarEvolutionStage.self, forKey: .customMonster)
        lastFeedbackText = try container.decodeIfPresent(String.self, forKey: .lastFeedbackText) ?? ""
        feedbackAt = try container.decodeIfPresent(Date.self, forKey: .feedbackAt)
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
        if copy.slotPhase > 0, let slotTime = copy.slotUpdatedAt, now.timeIntervalSince(slotTime) > 45 {
            copy.slotPhase = 0
            copy.slotResultLabel = ""
        }
        return copy
    }

    /// 本家ペンデュラムの 3 ボタン操作（上=選択 / 中=確定 / 下=戻る）
    public mutating func handleButton(_ input: PendulumButtonInput, now: Date = Date()) {
        let current = aged(to: now)
        hunger = current.hunger
        mood = current.mood
        needsClean = current.needsClean
        slotPhase = current.slotPhase

        switch input {
        case .menuSelect:
            showingStatus = false
            slotPhase = 0
            slotResultLabel = ""
            selectedMenu = selectedMenu?.next ?? .status
            walkStep += 1
            lastUpdatedAt = now
        case .confirm:
            handleConfirmButton(now: now)
        case .cancel:
            showingStatus = false
            slotPhase = 0
            slotResultLabel = ""
            selectedMenu = nil
            lastUpdatedAt = now
        }
    }

    private mutating func handleConfirmButton(now: Date) {
        if slotPhase > 0, slotPhase < 4 {
            apply(.train, now: now)
            return
        }
        guard let menu = selectedMenu else {
            selectedMenu = .feed
            lastUpdatedAt = now
            return
        }
        switch menu {
        case .status:
            showingStatus.toggle()
            lastUpdatedAt = now
        case .feed:
            showingStatus = false
            apply(.feed, now: now)
        case .train:
            showingStatus = false
            apply(.train, now: now)
        case .clean:
            showingStatus = false
            apply(.clean, now: now)
            selectedMenu = nil
        }
    }

    public mutating func apply(_ action: PulsarCareActionKind, now: Date = Date()) {
        let beforeStage = evolutionStage
        let current = aged(to: now)
        hunger = current.hunger
        mood = current.mood
        needsClean = current.needsClean
        slotPhase = current.slotPhase

        switch action {
        case .feed:
            showingStatus = false
            slotPhase = 0
            slotResultLabel = ""
            hunger = min(5, hunger + 2)
            mood = min(5, mood + 1)
            feedCount += 1
            if feedCount % 2 == 0 {
                power = min(999, power + 1)
            }
            lastActionMark = "♥"
            lastAction = .feed
            lastFeedbackText = "FEED +2"
            feedbackAt = now
            appendPending(.feed, at: now)
        case .train, .trainJackpot:
            showingStatus = false
            applySlotStep(now: now)
        case .clean:
            applyCleanAction(now: now)
        }

        careCount += 1
        walkStep += 1
        lastUpdatedAt = now

        if evolutionStage != beforeStage {
            lastFeedbackText = "EVOLVED!"
            feedbackAt = now
        }
    }

    private mutating func applyCleanAction(now: Date) {
        if slotPhase > 0 {
            slotPhase = 0
            slotResultLabel = ""
            lastFeedbackText = "CLOSE"
            feedbackAt = now
        } else if needsClean {
            showingStatus = false
            needsClean = false
            flushTriggeredAt = now
            mood = min(5, mood + 2)
            power = min(999, power + 1)
            lastActionMark = "♪"
            lastAction = .clean
            lastFeedbackText = "CLEAN +1"
            feedbackAt = now
            appendPending(.clean, at: now)
        } else {
            showingStatus.toggle()
            flushTriggeredAt = now
            mood = min(5, mood + 1)
            lastActionMark = "♪"
            lastAction = .clean
            lastFeedbackText = showingStatus ? "STATUS" : "PET +1"
            feedbackAt = now
            appendPending(.clean, at: now)
        }
    }

    private mutating func applySlotStep(now: Date) {
        let symbolCount = PulsarSlotSymbol.allCases.count
        if slotReels.count != 3 { slotReels = [0, 1, 2] }

        if slotPhase == 0 || slotPhase >= 4 {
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
            slotReels[1] = (abs(seed / 7) % 10 < 3) ? slotReels[0] : rolled
            slotPhase = 3
            slotResultLabel = "STOP 3"
            slotUpdatedAt = now
            return
        }

        slotReels[2] = (slotReels[0] == slotReels[1] && abs(seed / 13) % 10 < 3) ? slotReels[0] : rolled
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

public extension PulsarPetCareState {
    /// 育成進行またはカスタム指定に応じた表示モンスター（ウィジェット単体で究極体まで進化完結）
    var evolutionStage: PulsarEvolutionStage {
        if let customMonster { return customMonster }
        if power >= 60 {
            return trainCount >= feedCount ? .pixelDragon : .phantomGhost
        }
        if power >= 30 {
            return trainCount >= feedCount ? .championPower : .championGuard
        }
        if power >= 14 || careCount >= 4 {
            return .rookie
        }
        if careCount >= 1 {
            return .baby
        }
        return .rookie
    }

    /// 次の進化に必要なパワー目標（究極体は nil）
    var nextEvolutionPower: Int? {
        if customMonster != nil { return nil }
        if power < 14 { return 14 }
        if power < 30 { return 30 }
        if power < 60 { return 60 }
        return nil
    }

    /// 液晶下部に表示する進化進捗テキスト
    var powerProgressText: String {
        if let target = nextEvolutionPower {
            return "P:\(power)/\(target)"
        }
        return "P:\(power) MAX"
    }

    /// 直近の操作フィードバック（10秒間のみ液晶表示）
    func activeFeedback(at now: Date) -> String? {
        guard !lastFeedbackText.isEmpty, let at = feedbackAt, now.timeIntervalSince(at) >= 0,
              now.timeIntervalSince(at) < 10 else { return nil }
        return lastFeedbackText
    }
}
