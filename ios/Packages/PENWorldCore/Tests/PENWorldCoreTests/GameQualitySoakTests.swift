import Foundation
@testable import PENWorldCore
import Testing

@Suite("ゲーム品質ソークテスト＆バランス検証 (Game Quality QA)")
struct GameQualitySoakTests {
    @Test("カジュアルプレイヤー（1日3回お世話 × 7日間）で破綻・ソフトロックしない")
    func casualSevenDaySoak() {
        let start = Date(timeIntervalSince1970: 1_760_000_000)
        var state = PulsarPetCareState(lastUpdatedAt: start)

        for day in 0 ..< 7 {
            let morning = start.addingTimeInterval(Double(day * 24 + 8) * 3600)
            state.apply(.feed, now: morning)
            #expect(state.hunger >= 1 && state.hunger <= 5)

            // 昼: 目押し3連スロット（開始 → 1 → 2 → 3停止）
            let noon = start.addingTimeInterval(Double(day * 24 + 13) * 3600)
            for tap in 0 ..< 4 {
                state.apply(.train, now: noon.addingTimeInterval(Double(tap) * 2))
            }
            #expect(state.slotPhase == 4)
            #expect(state.power > 10 && state.power <= 999)

            // 夜: トイレ水流し掃除
            let night = start.addingTimeInterval(Double(day * 24 + 21) * 3600)
            state.apply(.clean, now: night)
            #expect(!state.needsClean)
            #expect(state.flushWaveFrame(at: night.addingTimeInterval(0.8)) == 1)
            #expect(state.mood >= 1 && state.mood <= 5)
        }

        #expect(state.pendingAppActions.count <= 20)
    }

    @Test("おなか 0 のときはスロット特訓を開始できない（連打エクスプロイト防止）")
    func hungryBlocksSlotSpam() {
        let now = Date(timeIntervalSince1970: 1_760_000_000)
        var state = PulsarPetCareState(hunger: 0, power: 10, lastUpdatedAt: now)
        state.apply(.train, now: now)
        #expect(state.slotPhase == 0)
        #expect(state.power == 10)
        #expect(state.slotResultLabel == "HUNGRY")
        #expect(state.pendingAppActions.isEmpty)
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

        state.apply(.clean, now: after48h)
        state.apply(.feed, now: after48h.addingTimeInterval(5))
        state.apply(.feed, now: after48h.addingTimeInterval(10))

        #expect(!state.needsClean)
        #expect(state.hunger >= 2)
        #expect(state.mood >= 3)
    }

    @Test("成熟期への進化分岐・全9種モンスター・モノクロ液晶フォント名を検証")
    func evolutionBranchingAndSkins() {
        let powerPet = PulsarPetCareState(power: 32, feedCount: 2, trainCount: 5)
        #expect(powerPet.evolutionStage == .championPower)

        let guardPet = PulsarPetCareState(power: 32, feedCount: 6, trainCount: 2)
        #expect(guardPet.evolutionStage == .championGuard)

        #expect(PendulumShellSkin.allCases.count == 5)
        #expect(PulsarEvolutionStage.allCases.count == 9)
        #expect(PulsarEvolutionStage.cyberWolf.walkFontName(colorMode: .color) == "PulsarWalkWolf")
        #expect(PulsarEvolutionStage.cyberWolf.walkFontName(colorMode: .monochrome) == "PulsarMonoWolf")
    }

    @Test("本家3ボタン操作（上=メニュー選択 / 中=確定 / 下=戻る）が仕様通り動く")
    func threeButtonVPetNavigation() {
        let now = Date(timeIntervalSince1970: 1_760_000_000)
        var state = PulsarPetCareState(hunger: 3, lastUpdatedAt: now)

        // 上ボタン1回: ステータス選択 → 中ボタンでステータス表示 → 下ボタンで戻る
        state.handleButton(.menuSelect, now: now)
        #expect(state.selectedMenu == .status)
        state.handleButton(.confirm, now: now.addingTimeInterval(1))
        #expect(state.showingStatus == true)
        state.handleButton(.cancel, now: now.addingTimeInterval(2))
        #expect(state.showingStatus == false)
        #expect(state.selectedMenu == nil)

        // 上ボタン2回: ごはん選択 → 中ボタンでごはん実行
        state.handleButton(.menuSelect, now: now.addingTimeInterval(3))
        state.handleButton(.menuSelect, now: now.addingTimeInterval(4))
        #expect(state.selectedMenu == .feed)
        state.handleButton(.confirm, now: now.addingTimeInterval(5))
        #expect(state.hunger == 5)

        // 上ボタン1回: 特訓選択 → 中ボタンでスロット開始 → 下ボタンでキャンセル復帰
        state.handleButton(.menuSelect, now: now.addingTimeInterval(6))
        #expect(state.selectedMenu == .train)
        state.handleButton(.confirm, now: now.addingTimeInterval(7))
        #expect(state.slotPhase == 1)
        state.handleButton(.cancel, now: now.addingTimeInterval(8))
        #expect(state.slotPhase == 0)
        #expect(state.selectedMenu == nil)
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
        #expect(encoded.count < 4096)
    }
}
