#if canImport(ActivityKit) && os(iOS)
    import ActivityKit
    import Foundation

    public struct PulsarLiveActivityAttributes: ActivityAttributes {
        public struct ContentState: Codable, Hashable, Sendable {
            public let spriteKey: String
            /// 歩行 1 コマ目（待機）の軽量 PNG
            public let petSpritePNG: Data?
            /// 歩行 2 コマ目の軽量 PNG
            public let petSpriteWalkPNG: Data?
            public let walkStep: Int
            public let activityMark: String
            public let hunger: Int
            public let power: Int
            public let needsClean: Bool
            public let lastAction: PulsarCareActionKind?
            public let weather: PulsarWeather
            public let updatedAt: Date

            public init(
                spriteKey: String,
                petSpritePNG: Data? = nil,
                petSpriteWalkPNG: Data? = nil,
                walkStep: Int = 0,
                activityMark: String = "♪",
                hunger: Int = 4,
                power: Int = 10,
                needsClean: Bool = false,
                lastAction: PulsarCareActionKind? = nil,
                weather: PulsarWeather = .sun,
                updatedAt: Date = Date()
            ) {
                self.spriteKey = spriteKey
                self.petSpritePNG = petSpritePNG
                self.petSpriteWalkPNG = petSpriteWalkPNG
                self.walkStep = walkStep
                self.activityMark = activityMark
                self.hunger = hunger
                self.power = power
                self.needsClean = needsClean
                self.lastAction = lastAction
                self.weather = weather
                self.updatedAt = updatedAt
            }

            public var hungerHearts: String {
                let filled = max(0, min(5, hunger))
                return String(repeating: "♥", count: filled) + String(repeating: "♡", count: 5 - filled)
            }
        }

        public let appName: String

        public init(appName: String = "PULSAR") {
            self.appName = appName
        }
    }
#endif
