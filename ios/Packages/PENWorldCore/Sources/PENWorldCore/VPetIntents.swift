#if canImport(AppIntents) && os(iOS)
    import ActivityKit
    import AppIntents
    import Foundation
    import UserNotifications
    import WidgetKit

    /// 本体の 3 つの ボタン（えらぶ / けってい / もどる）
    public struct VPetButtonIntent: LiveActivityIntent {
        public static let title: LocalizedStringResource = "液晶ペットの ボタン"
        public static let description = IntentDescription("えらぶ・けってい・もどる の ボタンを 押します。")
        public static let isDiscoverable = false

        @Parameter(title: "ボタン")
        public var button: String

        public init() {}

        public init(_ button: VPetButton) {
            self.button = button.rawValue
        }

        public func perform() async throws -> some IntentResult {
            if let input = VPetButton(rawValue: button) {
                await VPetSync.run { $0.press(input, now: $1) }
            }
            return .result()
        }
    }

    /// 液晶の アイコンを じかに 押す
    public struct VPetMenuIntent: LiveActivityIntent {
        public static let title: LocalizedStringResource = "液晶ペットの お世話"
        public static let description = IntentDescription("ごはん・そうじ などの お世話を します。")
        public static let isDiscoverable = false

        @Parameter(title: "お世話")
        public var menu: Int

        public init() {}

        public init(_ menu: VPetMenu) {
            self.menu = menu.rawValue
        }

        public func perform() async throws -> some IntentResult {
            if let item = VPetMenu(rawValue: menu) {
                await VPetSync.run { $0.choose(item, now: $1) }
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
                content.title = pet.stage.displayName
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
