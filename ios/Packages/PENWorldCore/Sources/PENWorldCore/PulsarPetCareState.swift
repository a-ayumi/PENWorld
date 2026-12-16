import Foundation

public enum PulsarCareActionKind: String, Codable, Sendable {
    case feed
    case train
    case clean

    public var sfSymbol: String {
        switch self {
        case .feed: "fork.knife"
        case .train: "bolt.fill"
        case .clean: "sparkles"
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
    public var walkStep: Int
    public var needsClean: Bool
    public var lastAction: PulsarCareActionKind?
    public var lastActionMark: String
    public var lastUpdatedAt: Date
    public var pendingAppActions: [PulsarPendingAction]

    public init(
        hunger: Int = 4,
        mood: Int = 4,
        power: Int = 10,
        careCount: Int = 0,
        walkStep: Int = 0,
        needsClean: Bool = false,
        lastAction: PulsarCareActionKind? = nil,
        lastActionMark: String = "♪",
        lastUpdatedAt: Date = Date(),
        pendingAppActions: [PulsarPendingAction] = []
    ) {
        self.hunger = hunger
        self.mood = mood
        self.power = power
        self.careCount = careCount
        self.walkStep = walkStep
        self.needsClean = needsClean
        self.lastAction = lastAction
        self.lastActionMark = lastActionMark
        self.lastUpdatedAt = lastUpdatedAt
        self.pendingAppActions = pendingAppActions
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        hunger = try container.decodeIfPresent(Int.self, forKey: .hunger) ?? 4
        mood = try container.decodeIfPresent(Int.self, forKey: .mood) ?? 4
        power = try container.decodeIfPresent(Int.self, forKey: .power) ?? 10
        careCount = try container.decodeIfPresent(Int.self, forKey: .careCount) ?? 0
        walkStep = try container.decodeIfPresent(Int.self, forKey: .walkStep) ?? 0
        needsClean = try container.decodeIfPresent(Bool.self, forKey: .needsClean) ?? false
        lastAction = try container.decodeIfPresent(PulsarCareActionKind.self, forKey: .lastAction)
        lastActionMark = try container.decodeIfPresent(String.self, forKey: .lastActionMark) ?? "♪"
        lastUpdatedAt = try container.decodeIfPresent(Date.self, forKey: .lastUpdatedAt) ?? Date()
        pendingAppActions = try container.decodeIfPresent([PulsarPendingAction].self, forKey: .pendingAppActions) ?? []
    }

    public func aged(to now: Date) -> PulsarPetCareState {
        var copy = self
        let elapsedHours = max(0, now.timeIntervalSince(lastUpdatedAt) / 3600.0)
        let hungerDrop = Int(floor(elapsedHours / 2.0))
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
        return copy
    }

    public mutating func apply(_ action: PulsarCareActionKind, now: Date = Date()) {
        let current = aged(to: now)
        hunger = current.hunger
        mood = current.mood
        needsClean = current.needsClean

        switch action {
        case .feed:
            hunger = min(5, hunger + 1)
            mood = min(5, mood + 1)
            lastActionMark = "♥"
        case .train:
            power = min(999, power + 2)
            hunger = max(0, hunger - 1)
            mood = min(5, mood + 1)
            lastActionMark = "!"
        case .clean:
            let wasDirty = needsClean
            needsClean = false
            mood = min(5, mood + (wasDirty ? 2 : 1))
            lastActionMark = "♪"
        }

        lastAction = action
        careCount += 1
        walkStep += 1
        lastUpdatedAt = now
        pendingAppActions.append(PulsarPendingAction(kind: action, at: now))
        if pendingAppActions.count > 20 {
            pendingAppActions.removeFirst(pendingAppActions.count - 20)
        }
    }

    public var hungerHearts: String {
        let filled = max(0, min(5, hunger))
        return String(repeating: "♥", count: filled) + String(repeating: "♡", count: 5 - filled)
    }
}
