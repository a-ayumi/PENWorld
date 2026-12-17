import Foundation
@testable import PENWorldCore
import Testing

@Suite("ゲーム品質ソークテスト＆バランス検証 (Game Quality QA)")
struct GameQualitySoakTests {
    @Test("カジュアルプレイヤー（1日3回お世話 × 7日間）で破綻・ソフトロックしない")
    func casualSevenDaySoak() {
        let start = Date(timeIntervalSince1970: 1_760_000_000)
        var state = PulsarPetCareState(lastUpdatedAt: start)
        var current = start

        for day in 0 ..< 7 {
            // 朝: ごはん / 昼: 特訓 / 夜: おそうじ
            current = start.addingTimeInterval(Double(day * 24 + 8) * 3600)
            state.apply(.feed, now: current)
            #expect(state.hunger >= 1 && state.hunger <= 5)

            current = start.addingTimeInterval(Double(day * 24 + 13) * 3600)
            state.apply(.train, now: current)
            #expect(state.power > 10 && state.power <= 999)

            current = start.addingTimeInterval(Double(day * 24 + 21) * 3600)
            state.apply(.clean, now: current)
            #expect(!state.needsClean)
            #expect(state.mood >= 1 && state.mood <= 5)
        }

        // 7日間で無理なく成長し、キューも上限20件以内に収まっていること
        #expect(state.careCount == 21)
        #expect(state.power == 24)
        #expect(state.pendingAppActions.count <= 20)
    }

    @Test("ヘビープレイヤー（連打100回）で上限超過・キュー肥大化が起きない")
    func heavyGrinderBoundedness() {
        let start = Date(timeIntervalSince1970: 1_760_000_000)
        var state = PulsarPetCareState(lastUpdatedAt: start)

        for idx in 0 ..< 100 {
            let tick = start.addingTimeInterval(Double(idx) * 30)
            let action: PulsarCareActionKind = switch idx % 3 {
            case 0: .feed
            case 1: .train
            default: .clean
            }
            state.apply(action, now: tick)
            #expect(state.hunger >= 0 && state.hunger <= 5)
            #expect(state.mood >= 0 && state.mood <= 5)
            #expect(state.power >= 0 && state.power <= 999)
            #expect(state.pendingAppActions.count <= 20)
        }
    }

    @Test("48時間放置後の復帰でソフトロックせず3アクション以内に回復できる")
    func neglectRecoveryNoSoftLock() {
        let start = Date(timeIntervalSince1970: 1_760_000_000)
        var state = PulsarPetCareState(lastUpdatedAt: start)
        let after48h = start.addingTimeInterval(48 * 3600)

        let decayed = state.aged(to: after48h)
        #expect(decayed.hunger == 0)
        #expect(decayed.mood == 0)
        #expect(decayed.needsClean == true)

        // 復帰後: おそうじ + ごはん2回で即座に健全状態へ復帰
        state.apply(.clean, now: after48h)
        state.apply(.feed, now: after48h.addingTimeInterval(5))
        state.apply(.feed, now: after48h.addingTimeInterval(10))

        #expect(!state.needsClean)
        #expect(state.hunger >= 2)
        #expect(state.mood >= 3)
    }

    @Test("歩行ポーズとシーンシミュレータの境界値・文字化け耐性を検証")
    func walkPoseAndSceneBounds() {
        let sample = PulsarWidgetSnapshot.sample()
        let simulator = PulsarWidgetSimulator()
        let forbiddenTofu: Set<Character> = ["⚡", "✨", "🍙", "💩", "⟲", "⟳"]

        for step in 0 ..< 60 {
            let pose = PulsarWalkPose.forStep(step)
            #expect(pose.offsetX >= -0.4 && pose.offsetX <= 0.4)
            #expect(pose.hopY >= -6 && pose.hopY <= 6)

            let date = Date(timeIntervalSince1970: 1_760_000_000 + Double(step) * 120)
            let scene = simulator.simulate(snapshot: sample, at: date)
            for placed in scene.placedCreatures {
                #expect(placed.spot.u >= 0.0 && placed.spot.u <= 1.0)
                #expect(placed.spot.v >= 0.0 && placed.spot.v <= 1.0)
            }
            if let mark = scene.primaryActivity?.mark {
                for char in mark {
                    #expect(!forbiddenTofu.contains(char))
                }
            }
        }
    }

    @Test("Live Activity 相当の 2 コマ PNG ペイロードが ActivityKit 4KB 制限内に収まる")
    func liveActivityPayloadBudget() throws {
        struct PayloadEnvelope: Encodable {
            let spriteKey: String
            let petSpritePNG: Data
            let petSpriteWalkPNG: Data
            let walkStep: Int
            let activityMark: String
            let hunger: Int
            let power: Int
            let needsClean: Bool
            let weather: String
            let updatedAt: Date
        }
        // 28x28 PNG 相当のダミーデータ（各 1200 bytes）を2フレーム同梱して検証
        let dummyFrame = Data(repeating: 0xAB, count: 1200)
        let payload = PayloadEnvelope(
            spriteKey: "cyber_dino",
            petSpritePNG: dummyFrame,
            petSpriteWalkPNG: dummyFrame,
            walkStep: 42,
            activityMark: "♪",
            hunger: 4,
            power: 22,
            needsClean: false,
            weather: "sunny",
            updatedAt: Date()
        )
        let encoded = try JSONEncoder().encode(payload)
        // Base64 膨張を含めても ActivityKit 4096 bytes 上限を下回ること
        #expect(encoded.count < 4096)
    }
}
