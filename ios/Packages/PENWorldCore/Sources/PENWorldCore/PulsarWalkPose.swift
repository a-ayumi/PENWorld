import Foundation

/// ペンデュラム液晶内を左右にトコトコ歩くための決定論的ポーズ計算
public struct PulsarWalkPose: Sendable, Equatable {
    /// -0.34 〜 +0.34 の正規化 X オフセット
    public let offsetX: Double
    /// 歩くときのぴょこぴょこ上下オフセット (pt)
    public let hopY: Double
    /// 右向きなら true、左向きなら false
    public let facingRight: Bool
    /// 歩行 2 コマ目スプライトを使うか
    public let useWalkFrame: Bool

    public init(offsetX: Double, hopY: Double, facingRight: Bool, useWalkFrame: Bool) {
        self.offsetX = offsetX
        self.hopY = hopY
        self.facingRight = facingRight
        self.useWalkFrame = useWalkFrame
    }

    public static func forStep(_ step: Int) -> PulsarWalkPose {
        let cycle = ((step % 8) + 8) % 8
        let positions: [Double] = [-0.30, -0.10, 0.10, 0.30, 0.30, 0.10, -0.10, -0.30]
        let facingRight = cycle < 4
        let useWalkFrame = (cycle % 2) == 1
        let hopY: Double = useWalkFrame ? -3.0 : 0.0
        return PulsarWalkPose(
            offsetX: positions[cycle],
            hopY: hopY,
            facingRight: facingRight,
            useWalkFrame: useWalkFrame
        )
    }
}
