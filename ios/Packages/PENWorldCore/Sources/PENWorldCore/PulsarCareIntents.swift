#if canImport(AppIntents) && os(iOS)
    import ActivityKit
    import AppIntents
    import Foundation
    import WidgetKit

    /// 上ボタン（A）：液晶上部のメニューアイコンを選択
    public struct PendulumSelectIntent: LiveActivityIntent {
        public static let title: LocalizedStringResource = "メニュー選択"
        public static let description = IntentDescription("ペンデュラム液晶のメニューアイコンを切り替えます。")

        public init() {}

        public func perform() async throws -> some IntentResult {
            await PulsarCareIntentRunner.executeButton(.menuSelect)
            return .result()
        }
    }

    /// 中央ボタン（B）：選択中メニューの確定・スロット停止
    public struct PendulumConfirmIntent: LiveActivityIntent {
        public static let title: LocalizedStringResource = "決定"
        public static let description = IntentDescription("選択中のメニューを実行、またはスロットを停止します。")

        public init() {}

        public func perform() async throws -> some IntentResult {
            await PulsarCareIntentRunner.executeButton(.confirm)
            return .result()
        }
    }

    /// 下ボタン（C）：戻る・キャンセル
    public struct PendulumCancelIntent: LiveActivityIntent {
        public static let title: LocalizedStringResource = "もどる"
        public static let description = IntentDescription("メニュー選択やスロットを閉じて通常画面へ戻ります。")

        public init() {}

        public func perform() async throws -> some IntentResult {
            await PulsarCareIntentRunner.executeButton(.cancel)
            return .result()
        }
    }

    public struct FeedPetIntent: LiveActivityIntent {
        public static let title: LocalizedStringResource = "ごはん"
        public static let description = IntentDescription("ペットにごはんをあげます。")

        public init() {}

        public func perform() async throws -> some IntentResult {
            await PulsarCareIntentRunner.execute(.feed)
            return .result()
        }
    }

    public struct TrainPetIntent: LiveActivityIntent {
        public static let title: LocalizedStringResource = "とっくん"
        public static let description = IntentDescription("ペンデュラム特訓でちからを上げます。")

        public init() {}

        public func perform() async throws -> some IntentResult {
            await PulsarCareIntentRunner.execute(.train)
            return .result()
        }
    }

    public struct CleanPetIntent: LiveActivityIntent {
        public static let title: LocalizedStringResource = "おそうじ"
        public static let description = IntentDescription("おそうじ・なでるを行います。")

        public init() {}

        public func perform() async throws -> some IntentResult {
            await PulsarCareIntentRunner.execute(.clean)
            return .result()
        }
    }

    enum PulsarCareIntentRunner {
        static func execute(_ action: PulsarCareActionKind) async {
            let store = PulsarSnapshotStore()
            let now = Date()
            let care = (try? store.performCareAction(action, now: now)) ?? store.loadCareState()
            await syncAfterCare(care: care, now: now, store: store)
        }

        static func executeButton(_ input: PendulumButtonInput) async {
            let store = PulsarSnapshotStore()
            let now = Date()
            let care = (try? store.performButton(input, now: now)) ?? store.loadCareState()
            await syncAfterCare(care: care, now: now, store: store)
        }

        private static func syncAfterCare(care: PulsarPetCareState, now: Date, store: PulsarSnapshotStore) async {
            WidgetCenter.shared.reloadAllTimelines()

            let activities = Activity<PulsarLiveActivityAttributes>.activities
            guard !activities.isEmpty else { return }

            let snapshot = store.loadSnapshot()
            for activity in activities {
                let prev = activity.content.state
                let updated = PulsarLiveActivityAttributes.ContentState(
                    spriteKey: snapshot?.primaryPet?.sprite ?? prev.spriteKey,
                    petSpritePNG: prev.petSpritePNG,
                    petSpriteWalkPNG: prev.petSpriteWalkPNG,
                    walkStep: prev.walkStep + 1,
                    activityMark: care.lastActionMark,
                    hunger: care.hunger,
                    power: care.power,
                    needsClean: care.needsClean,
                    lastAction: care.lastAction,
                    weather: snapshot?.weather ?? prev.weather,
                    updatedAt: now
                )
                await activity.update(ActivityContent(state: updated, staleDate: now.addingTimeInterval(15 * 60)))
            }
        }
    }
#endif
