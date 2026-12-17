import ActivityKit
import Foundation
import Observation
import PENWorldCore
import UIKit

/// Dynamic Island / ロック画面のペンデュラム型ライブアクティビティを管理
@MainActor
@Observable
final class LiveActivityManager {
    private(set) var isActive: Bool = false
    private(set) var lastStatusMessage: String = ""

    private let simulator = PulsarWidgetSimulator()
    private let store = PulsarSnapshotStore()
    private var walkTask: Task<Void, Never>?
    private var latestSnapshot: PulsarWidgetSnapshot?
    private var stepCounter: Int = 0

    init() {
        isActive = !Activity<PulsarLiveActivityAttributes>.activities.isEmpty
    }

    func updateIfActive(with snapshot: PulsarWidgetSnapshot) {
        latestSnapshot = snapshot
        guard !Activity<PulsarLiveActivityAttributes>.activities.isEmpty else {
            isActive = false
            return
        }
        let state = makeContentState(from: snapshot)
        Task {
            for activity in Activity<PulsarLiveActivityAttributes>.activities {
                await activity.update(ActivityContent(state: state, staleDate: Date().addingTimeInterval(15 * 60)))
            }
        }
        isActive = true
        ensureWalkLoopRunning()
    }

    func startOrUpdate(with snapshot: PulsarWidgetSnapshot) {
        latestSnapshot = snapshot
        guard ActivityAuthorizationInfo().areActivitiesEnabled else {
            lastStatusMessage = "設定でライブアクティビティを許可してください"
            isActive = false
            return
        }

        let state = makeContentState(from: snapshot)
        let content = ActivityContent(state: state, staleDate: Date().addingTimeInterval(15 * 60))

        if !Activity<PulsarLiveActivityAttributes>.activities.isEmpty {
            Task {
                for activity in Activity<PulsarLiveActivityAttributes>.activities {
                    await activity.update(content)
                }
            }
            isActive = true
            lastStatusMessage = "Dynamic Island を更新しました"
            ensureWalkLoopRunning()
            return
        }

        do {
            _ = try Activity.request(
                attributes: PulsarLiveActivityAttributes(appName: "PULSAR"),
                content: content,
                pushType: nil
            )
            isActive = true
            lastStatusMessage = "Dynamic Island にモンスターが登場しました"
            ensureWalkLoopRunning()
        } catch {
            isActive = false
            lastStatusMessage = "Dynamic Island の起動に失敗: \(error.localizedDescription)"
        }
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

    func toggle(with snapshot: PulsarWidgetSnapshot?) {
        if isActive {
            stopAll()
        } else {
            startOrUpdate(with: snapshot ?? PulsarWidgetSnapshot.sample())
        }
    }

    /// Dynamic Island 内でモンスターがトコトコ歩くステップ更新ループ
    private func ensureWalkLoopRunning() {
        guard walkTask == nil else { return }
        walkTask = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(3))
                guard let self, isActive else { break }
                guard let snapshot = latestSnapshot ?? store.loadSnapshot() else { continue }
                stepCounter += 1
                let state = makeContentState(from: snapshot)
                for activity in Activity<PulsarLiveActivityAttributes>.activities {
                    await activity.update(ActivityContent(state: state, staleDate: Date().addingTimeInterval(15 * 60)))
                }
            }
            await MainActor.run { [weak self] in
                self?.walkTask = nil
            }
        }
    }

    private func makeContentState(from snapshot: PulsarWidgetSnapshot) -> PulsarLiveActivityAttributes.ContentState {
        let now = Date()
        let scene = simulator.simulate(snapshot: snapshot, at: now)
        let care = store.loadCareState().aged(to: now)
        let spriteKey = snapshot.primaryPet?.sprite ?? ""
        let idlePNG = compactSpritePNG(for: spriteKey, snapshot: snapshot)
        let walkPNG = compactSpritePNG(for: "\(spriteKey):walk", snapshot: snapshot)

        return PulsarLiveActivityAttributes.ContentState(
            spriteKey: spriteKey,
            petSpritePNG: idlePNG,
            petSpriteWalkPNG: walkPNG,
            walkStep: care.walkStep + stepCounter,
            activityMark: care.needsClean ? "!" : (scene.primaryActivity?.mark ?? care.lastActionMark),
            hunger: care.hunger,
            power: care.power,
            needsClean: care.needsClean,
            lastAction: care.lastAction,
            weather: snapshot.weather,
            updatedAt: now
        )
    }

    /// ActivityKit 4KB 制限内に 2 コマ分を確実に収めるため 28×28 PNG (約 600B) に最近傍縮小
    private func compactSpritePNG(for key: String, snapshot: PulsarWidgetSnapshot) -> Data? {
        let stage = store.loadCareState().evolutionStage
        let bundledName = key.hasSuffix(":walk") ? stage.walkResourceName : stage.idleResourceName
        let image: UIImage? = if let url = Bundle.main.url(forResource: bundledName, withExtension: "png"),
                                 let bundled = UIImage(contentsOfFile: url.path)
        {
            bundled
        } else if let dataURL = snapshot.sprites[key],
                  let decoded = PulsarSnapshotStore.decodeDataURL(dataURL),
                  let img = UIImage(data: decoded)
        {
            img
        } else if let rawData = store.loadSpriteData(for: key), let img = UIImage(data: rawData) {
            img
        } else {
            nil
        }
        guard let image else { return nil }

        let targetSize = CGSize(width: 28, height: 28)
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1.0
        format.opaque = false
        let renderer = UIGraphicsImageRenderer(size: targetSize, format: format)
        let resized = renderer.image { ctx in
            ctx.cgContext.interpolationQuality = .none
            image.draw(in: CGRect(origin: .zero, size: targetSize))
        }
        guard let png = resized.pngData(), png.count <= 1400 else { return nil }
        return png
    }
}
