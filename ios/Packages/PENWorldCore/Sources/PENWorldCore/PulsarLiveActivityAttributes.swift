#if canImport(ActivityKit) && os(iOS)
    import ActivityKit
    import Foundation

    public struct PulsarLiveActivityAttributes: ActivityAttributes {
        /// 送るのは さわった・時間が たったと いう しるしだけ。ようすは 描く 時に App Group の ペットから 読む
        public struct ContentState: Codable, Hashable, Sendable {
            public let walkStep: Int
            public let updatedAt: Date

            public init(walkStep: Int = 0, updatedAt: Date = Date()) {
                self.walkStep = walkStep
                self.updatedAt = updatedAt
            }
        }

        public let appName: String

        public init(appName: String = "PULSAR") {
            self.appName = appName
        }
    }
#endif
