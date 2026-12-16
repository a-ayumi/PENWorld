#if canImport(AppIntents) && os(iOS)
    import ActivityKit
    import AppIntents
    import Foundation
    import WidgetKit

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
                    lastAction: action,
                    weather: snapshot?.weather ?? prev.weather,
                    updatedAt: now
                )
                await activity.update(ActivityContent(state: updated, staleDate: now.addingTimeInterval(15 * 60)))
            }
        }
    }
#endif
