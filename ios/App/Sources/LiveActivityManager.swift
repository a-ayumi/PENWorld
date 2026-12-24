import ActivityKit
import Foundation
import Observation
import PENWorldCore

/// Dynamic Island / ロック画面の 液晶ペットを 出す・動かす・しまう
@MainActor
@Observable
final class LiveActivityManager {
    private(set) var isActive = !Activity<PulsarLiveActivityAttributes>.activities.isEmpty
    private(set) var lastStatusMessage = ""
    private var walkTask: Task<Void, Never>?
    private var step = 0

    func startOrUpdate() {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else {
            lastStatusMessage = "設定でライブアクティビティを許可してください"
            isActive = false
            return
        }
        if Activity<PulsarLiveActivityAttributes>.activities.isEmpty {
            do {
                let content = ActivityContent(
                    state: PulsarLiveActivityAttributes.ContentState(),
                    staleDate: Date().addingTimeInterval(15 * 60)
                )
                _ = try Activity.request(attributes: PulsarLiveActivityAttributes(), content: content, pushType: nil)
                lastStatusMessage = "Dynamic Island に ペットが 登場しました"
            } catch {
                isActive = false
                lastStatusMessage = "Dynamic Island の起動に失敗: \(error.localizedDescription)"
                return
            }
        } else {
            refresh()
            lastStatusMessage = "Dynamic Island を更新しました"
        }
        isActive = true
        ensureWalkLoopRunning()
    }

    func refresh() {
        step += 1
        Task { [step] in await VPetSync.updateActivities(step: step) }
    }

    func stopAll() {
        walkTask?.cancel()
        walkTask = nil
        Task {
            for activity in Activity<PulsarLiveActivityAttributes>.activities {
                await activity.end(nil, dismissalPolicy: .immediate)
            }
        }
        isActive = false
        lastStatusMessage = "Dynamic Island を終了しました"
    }

    /// アプリが 動いて いる 間、3 秒ごとに 1 歩
    private func ensureWalkLoopRunning() {
        guard walkTask == nil else { return }
        walkTask = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(3))
                guard let self, isActive, !Task.isCancelled else { break }
                refresh()
            }
            self?.walkTask = nil
        }
    }
}
