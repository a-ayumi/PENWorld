#if canImport(AppIntents) && os(iOS)
    import ActivityKit
    import AppIntents
    import Foundation
    import UserNotifications
    import WidgetKit

    /// ロック画面・Dynamic Island の キーと、はしご。`LiveActivityIntent` は アプリを うらで 起こしてから 動くので おそい。
    /// ウィジェットの ふだんの キーは `VPetTapIntent`（ウィジェットの 中だけで すむ）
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
                await VPetSync.press(input)
            }
            return .result()
        }
    }

    /// ペットを かえた あとに、ウィジェット・Dynamic Island・通知を そろえる
    public enum VPetSync {
        @discardableResult
        public static func press(_ key: VPetKey) async -> VPet? {
            let now = Date()
            let store = VPetStore()
            guard var pet = try? store.update(now: now, { $0.press(key, now: now) }) else { return nil }
            if await !syncAttic(for: pet, canOpen: true, now: now) {
                pet = (try? store.update(now: now) { $0.returnFromAttic(now: now) }) ?? pet
            }
            WidgetCenter.shared.reloadTimelines(ofKind: PulsarConstants.widgetKind)
            scheduleAlerts(for: pet, now: now)
            return pet
        }

        /// ウィジェットの ふだんの キー：保存だけ して すぐ もどる（待つ ことを しない。さわった ウィジェットは iPhone が 描きなおす）
        public static func tap(_ key: VPetKey) {
            let now = Date()
            guard let pet = try? VPetStore().update(now: now, { $0.press(key, now: now) }) else { return }
            scheduleAlerts(for: pet, now: now)
            // ほかの 大きさも おいて いる 時だけ、そちらも そろえる
            WidgetCenter.shared.getCurrentConfigurations { result in
                let mine = (try? result.get())?.filter { $0.kind == PulsarConstants.widgetKind } ?? []
                if mine.count > 1 { WidgetCenter.shared.reloadTimelines(ofKind: PulsarConstants.widgetKind) }
            }
        }

        /// アプリを ひらいた 時：屋根裏が もう しまわれて いたら、ペットを 下に もどす
        public static func settleAttic() async {
            let now = Date()
            let store = VPetStore()
            let pet = store.load().advanced(to: now)
            guard await !syncAttic(for: pet, canOpen: false, now: now) else { return }
            _ = try? store.update(now: now) { $0.returnFromAttic(now: now) }
            WidgetCenter.shared.reloadTimelines(ofKind: PulsarConstants.widgetKind)
        }

        /// 屋根裏（Dynamic Island と ロック画面）は、ペットが 上に いる 間だけ ある。上に いるのに 出せない 時は false
        private static func syncAttic(for pet: VPet, canOpen: Bool, now: Date) async -> Bool {
            let open = Activity<PulsarLiveActivityAttributes>.activities
                .filter { $0.activityState == .active || $0.activityState == .stale }
            guard let upAt = pet.upAt else {
                for activity in Activity<PulsarLiveActivityAttributes>.activities {
                    await activity.end(nil, dismissalPolicy: .immediate)
                }
                return true
            }
            let leaves = upAt.addingTimeInterval(VPetLimit.atticStay)
            if open.isEmpty {
                guard canOpen, ActivityAuthorizationInfo().areActivitiesEnabled else { return false }
                let content = ActivityContent(
                    state: PulsarLiveActivityAttributes.ContentState(updatedAt: now),
                    staleDate: leaves
                )
                return (try? Activity.request(attributes: PulsarLiveActivityAttributes(), content: content, pushType: nil)) != nil
            }
            for activity in open {
                let state = PulsarLiveActivityAttributes.ContentState(
                    walkStep: activity.content.state.walkStep + 1,
                    updatedAt: now
                )
                await activity.update(ActivityContent(state: state, staleDate: leaves))
            }
            return true
        }

        private static let alertIDs = (0 ..< 5).map { "pulsar.vpet.\($0)" }

        /// このまま ほうっておくと おきる ことを、先に 予約して おく（端末の 中だけの 通知・返事は 待たない）
        public static func scheduleAlerts(for pet: VPet, now: Date = Date()) {
            let center = UNUserNotificationCenter.current()
            let alerts = pet.alerts(from: now, limit: alertIDs.count)
            // 同じ 番号は 上書きに なるので、あまった 分と まえの 版の 予約だけ けす
            center.removePendingNotificationRequests(
                withIdentifiers: Array(alertIDs.dropFirst(alerts.count)) + ["pulsar.care.hunger", "pulsar.care.clean"]
            )
            for (id, alert) in zip(alertIDs, alerts) {
                let content = UNMutableNotificationContent()
                content.title = pet.name
                content.body = alert.kind.body
                content.sound = .default
                let trigger = UNTimeIntervalNotificationTrigger(
                    timeInterval: max(1, alert.at.timeIntervalSince(now)),
                    repeats: false
                )
                center.add(UNNotificationRequest(identifier: id, content: content, trigger: trigger))
            }
        }
    }
#endif
