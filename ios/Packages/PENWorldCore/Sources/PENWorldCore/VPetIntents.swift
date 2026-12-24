#if canImport(AppIntents) && os(iOS)
    import ActivityKit
    import AppIntents
    import Foundation
    import UserNotifications
    import WidgetKit

    /// ウィジェットの キー・ペットに さわる
    public struct VPetKeyIntent: LiveActivityIntent {
        public static let title: LocalizedStringResource = "PULSAR の お世話"
        public static let description = IntentDescription("ごはん・とっくん・なでる などの お世話を します。")
        public static let isDiscoverable = false

        @Parameter(title: "お世話")
        public var key: String

        public init() {}

        public init(_ key: VPetKey) {
            self.key = key.rawValue
        }

        public func perform() async throws -> some IntentResult {
            if let input = VPetKey(rawValue: key) {
                await VPetSync.run { $0.press(input, now: $1) }
            }
            return .result()
        }
    }

    /// ペットを かえた あとに、ウィジェット・Dynamic Island・通知を そろえる
    public enum VPetSync {
        static func run(_ change: @Sendable (inout VPet, Date) -> Void) async {
            let now = Date()
            guard let pet = try? VPetStore().update(now: now, { change(&$0, now) }) else { return }
            WidgetCenter.shared.reloadTimelines(ofKind: PulsarConstants.widgetKind)
            await updateActivities(now: now)
            await scheduleAlerts(for: pet, now: now)
        }

        public static func updateActivities(step: Int? = nil, now: Date = Date()) async {
            for activity in Activity<PulsarLiveActivityAttributes>.activities {
                let state = PulsarLiveActivityAttributes.ContentState(
                    walkStep: step ?? activity.content.state.walkStep + 1,
                    updatedAt: now
                )
                await activity.update(ActivityContent(state: state, staleDate: now.addingTimeInterval(15 * 60)))
            }
        }

        private static let alertIDs = (0 ..< 5).map { "pulsar.vpet.\($0)" }

        /// このまま ほうっておくと おきる ことを、先に 予約して おく（端末の 中だけの 通知）
        public static func scheduleAlerts(for pet: VPet, now: Date = Date()) async {
            let center = UNUserNotificationCenter.current()
            // まえの 版の 予約も けす
            center.removePendingNotificationRequests(withIdentifiers: alertIDs + ["pulsar.care.hunger", "pulsar.care.clean"])
            for (id, alert) in zip(alertIDs, pet.alerts(from: now, limit: alertIDs.count)) {
                let content = UNMutableNotificationContent()
                content.title = pet.name
                content.body = alert.kind.body
                content.sound = .default
                let trigger = UNTimeIntervalNotificationTrigger(
                    timeInterval: max(1, alert.at.timeIntervalSince(now)),
                    repeats: false
                )
                try? await center.add(UNNotificationRequest(identifier: id, content: content, trigger: trigger))
            }
        }
    }
#endif
