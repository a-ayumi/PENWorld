import PENWorldCore
import SwiftUI

/// トイレ水流し演出（右から左へ 1-bit 波ドットが画面を洗い流す）
struct PendulumFlushWaveOverlay: View {
    let frameIndex: Int

    var body: some View {
        Canvas { ctx, size in
            let progress = CGFloat(frameIndex + 1) / 4.0
            let waveX = size.width * (1.0 - progress)
            let px: CGFloat = 4
            let waveWidth: CGFloat = px * 5

            var yPos: CGFloat = 0
            var row = 0
            while yPos < size.height {
                let jitter: CGFloat = (row % 2 == 0) ? 0 : px
                let rect = CGRect(x: waveX + jitter, y: yPos, width: waveWidth, height: px)
                ctx.fill(Path(rect), with: .color(PendulumTheme.lcdInk.opacity(0.82)))
                let foam = CGRect(x: waveX + waveWidth + jitter, y: yPos, width: px * 2, height: px)
                ctx.fill(Path(foam), with: .color(PendulumTheme.lcdInk.opacity(0.32)))
                yPos += px
                row += 1
            }
        }
    }
}

/// 押すたびに左→中→右と止まる 3 連ドットスロット液晶
struct PendulumSlotOverlay: View {
    let care: PulsarPetCareState
    let compact: Bool

    var body: some View {
        VStack(spacing: compact ? 3 : 6) {
            HStack(spacing: compact ? 4 : 8) {
                reelBox(index: 0, stopped: care.slotPhase >= 2)
                reelBox(index: 1, stopped: care.slotPhase >= 3)
                reelBox(index: 2, stopped: care.slotPhase >= 4)
            }

            Text(care.slotResultLabel.isEmpty ? "PUSH B!" : care.slotResultLabel)
                .font(.system(size: compact ? 9 : 11, weight: .black, design: .monospaced))
                .foregroundStyle(PendulumTheme.lcdInk)
        }
        .padding(.horizontal, compact ? 6 : 10)
        .padding(.vertical, compact ? 4 : 6)
        .background(PendulumTheme.lcdLight.opacity(0.92))
        .overlay(Rectangle().stroke(PendulumTheme.lcdInk, lineWidth: 1.5))
    }

    private func reelBox(index: Int, stopped: Bool) -> some View {
        let rawVal = index < care.slotReels.count ? care.slotReels[index] : 0
        let symbol = PulsarSlotSymbol(rawValue: rawVal) ?? .seven
        let boxSize: CGFloat = compact ? 24 : 36
        return ZStack {
            Rectangle()
                .fill(stopped ? PendulumTheme.lcdInk : PendulumTheme.lcdDark)
                .frame(width: boxSize, height: boxSize)
                .overlay(Rectangle().stroke(PendulumTheme.lcdInk, lineWidth: 1.5))

            Text(stopped ? symbol.glyph : "?")
                .font(.system(size: compact ? 13 : 19, weight: .black, design: .monospaced))
                .foregroundStyle(stopped ? PendulumTheme.lcdLight : PendulumTheme.lcdInk)
        }
    }
}

/// ハートアイコン確定時に表示するレトロ液晶ステータス画面（Cボタンで戻る）
struct PendulumStatusOverlay: View {
    let care: PulsarPetCareState
    let stage: PulsarEvolutionStage
    let compact: Bool

    var body: some View {
        VStack(spacing: compact ? 3 : 5) {
            Text(stage.displayName)
                .font(.system(size: compact ? 9 : 11, weight: .black, design: .monospaced))
                .foregroundStyle(PendulumTheme.lcdLight)
                .padding(.horizontal, 6)
                .padding(.vertical, 2)
                .background(PendulumTheme.lcdInk)

            HStack(spacing: 8) {
                Text(care.powerProgressText)
                Text("F:\(care.feedCount) T:\(care.trainCount)")
            }
            .font(.system(size: compact ? 8.5 : 10, weight: .bold, design: .monospaced))
            .foregroundStyle(PendulumTheme.lcdInk)

            Text("MOOD \(String(repeating: "★", count: max(0, min(5, care.mood))))")
                .font(.system(size: compact ? 8 : 9.5, weight: .bold, design: .monospaced))
                .foregroundStyle(PendulumTheme.lcdInk)
        }
        .padding(.horizontal, compact ? 6 : 10)
        .padding(.vertical, compact ? 4 : 6)
        .background(PendulumTheme.lcdLight.opacity(0.95))
        .overlay(Rectangle().stroke(PendulumTheme.lcdInk, lineWidth: 1.5))
    }
}
