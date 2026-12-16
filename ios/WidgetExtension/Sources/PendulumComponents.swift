import AppIntents
import PENWorldCore
import SwiftUI
import UIKit

enum PendulumTheme {
    static let shellTop = Color(red: 0.14, green: 0.21, blue: 0.35)
    static let shellBottom = Color(red: 0.08, green: 0.12, blue: 0.21)
    static let brickLight = Color(red: 0.24, green: 0.33, blue: 0.50)
    static let brickShadow = Color(red: 0.04, green: 0.06, blue: 0.12)
    static let cageSilver = Color(red: 0.78, green: 0.83, blue: 0.89)
    static let accentGold = Color(red: 0.96, green: 0.75, blue: 0.18)
    static let accentGoldDark = Color(red: 0.68, green: 0.46, blue: 0.06)
    static let lcdLight = Color(red: 0.66, green: 0.74, blue: 0.58)
    static let lcdDark = Color(red: 0.54, green: 0.63, blue: 0.46)
    static let lcdInk = Color(red: 0.10, green: 0.16, blue: 0.10)
}

/// デジモンペンデュラム特有のレンガ調エンボス外装＋上部通信端子＋ケージ枠
struct PendulumShellBackground: View {
    var body: some View {
        ZStack {
            LinearGradient(
                colors: [PendulumTheme.shellTop, PendulumTheme.shellBottom],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )

            // 象徴的なレンガ／ブロック調の立体エンボス模様
            Canvas { ctx, size in
                let brickW: CGFloat = 24
                let brickH: CGFloat = 12
                var row = 0
                var yPos: CGFloat = 0
                while yPos < size.height {
                    let xOffset: CGFloat = (row % 2 == 0) ? 0 : brickW / 2
                    var xPos: CGFloat = -xOffset
                    while xPos < size.width {
                        let rect = CGRect(x: xPos + 1, y: yPos + 1, width: brickW - 2, height: brickH - 2)
                        ctx.stroke(Path(rect), with: .color(PendulumTheme.brickShadow.opacity(0.45)), lineWidth: 1)
                        var highlight = Path()
                        highlight.move(to: CGPoint(x: rect.minX, y: rect.maxY - 0.5))
                        highlight.addLine(to: CGPoint(x: rect.minX, y: rect.minY))
                        highlight.addLine(to: CGPoint(x: rect.maxX, y: rect.minY))
                        ctx.stroke(highlight, with: .color(PendulumTheme.brickLight.opacity(0.28)), lineWidth: 0.8)
                        xPos += brickW
                    }
                    yPos += brickH
                    row += 1
                }
            }

            // メタリック外枠ケージ
            RoundedRectangle(cornerRadius: 20)
                .strokeBorder(
                    LinearGradient(
                        colors: [
                            PendulumTheme.cageSilver.opacity(0.9),
                            PendulumTheme.cageSilver.opacity(0.35),
                            PendulumTheme.cageSilver.opacity(0.8),
                        ],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    ),
                    lineWidth: 4
                )
                .padding(3)

            // 上部中央のバトル通信用メタル端子 (2 ピン)
            VStack {
                HStack(spacing: 10) {
                    metalProng
                    metalProng
                }
                .padding(.horizontal, 10)
                .padding(.vertical, 2)
                .background(Color.black.opacity(0.55), in: RoundedRectangle(cornerRadius: 4))
                .padding(.top, 2)
                Spacer()
            }

            // 四隅の金属ボルト
            VStack {
                HStack {
                    screwBolt
                    Spacer()
                    screwBolt
                }
                Spacer()
                HStack {
                    screwBolt
                    Spacer()
                    screwBolt
                }
            }
            .padding(11)
        }
    }

    private var metalProng: some View {
        RoundedRectangle(cornerRadius: 1.5)
            .fill(LinearGradient(colors: [.white, PendulumTheme.cageSilver, .gray], startPoint: .top, endPoint: .bottom))
            .frame(width: 8, height: 4)
    }

    private var screwBolt: some View {
        Circle()
            .fill(
                RadialGradient(
                    colors: [.white.opacity(0.95), PendulumTheme.cageSilver, Color.black.opacity(0.55)],
                    center: .topLeading,
                    startRadius: 0.5,
                    endRadius: 5
                )
            )
            .frame(width: 7.5, height: 7.5)
            .overlay(Circle().stroke(Color.black.opacity(0.5), lineWidth: 0.7))
    }
}

/// 実機ペンデュラムの背景シート風のドット柄（山並み・雲・草・格子・地面ライン）
struct PendulumLCDBackgroundPattern: View {
    let compact: Bool

    private struct MountainPeak {
        let startRatio: CGFloat
        let endRatio: CGFloat
        let heightRatio: CGFloat
    }

    var body: some View {
        Canvas { ctx, size in
            drawPixelGrid(ctx: &ctx, size: size)
            drawMountains(ctx: &ctx, size: size)
            drawClouds(ctx: &ctx, size: size)
            drawGroundAndGrass(ctx: &ctx, size: size)
        }
    }

    private func drawPixelGrid(ctx: inout GraphicsContext, size: CGSize) {
        let step: CGFloat = compact ? 5 : 6
        var gridPath = Path()
        var xPos: CGFloat = step
        while xPos < size.width {
            gridPath.move(to: CGPoint(x: xPos, y: 0))
            gridPath.addLine(to: CGPoint(x: xPos, y: size.height))
            xPos += step
        }
        var yPos: CGFloat = step
        while yPos < size.height {
            gridPath.move(to: CGPoint(x: 0, y: yPos))
            gridPath.addLine(to: CGPoint(x: size.width, y: yPos))
            yPos += step
        }
        ctx.stroke(gridPath, with: .color(PendulumTheme.lcdInk.opacity(0.065)), lineWidth: 0.6)
    }

    private func drawMountains(ctx: inout GraphicsContext, size: CGSize) {
        let horizon = size.height * 0.77
        let peaks = [
            MountainPeak(startRatio: 0.04, endRatio: 0.28, heightRatio: 0.22),
            MountainPeak(startRatio: 0.26, endRatio: 0.56, heightRatio: 0.30),
            MountainPeak(startRatio: 0.52, endRatio: 0.80, heightRatio: 0.24),
            MountainPeak(startRatio: 0.75, endRatio: 0.98, heightRatio: 0.27),
        ]
        for peak in peaks {
            let left = size.width * peak.startRatio
            let right = size.width * peak.endRatio
            let mid = (left + right) / 2
            let peakY = horizon - size.height * peak.heightRatio
            var mountain = Path()
            mountain.move(to: CGPoint(x: left, y: horizon))
            mountain.addLine(to: CGPoint(x: mid, y: peakY))
            mountain.addLine(to: CGPoint(x: right, y: horizon))
            mountain.closeSubpath()
            ctx.fill(mountain, with: .color(PendulumTheme.lcdInk.opacity(0.12)))
        }
    }

    private func drawClouds(ctx: inout GraphicsContext, size: CGSize) {
        let unit: CGFloat = compact ? 3 : 4
        let cloudOrigins = [
            CGPoint(x: size.width * 0.14, y: size.height * 0.27),
            CGPoint(x: size.width * 0.68, y: size.height * 0.23),
        ]
        for origin in cloudOrigins {
            let rects = [
                CGRect(x: origin.x, y: origin.y, width: unit * 6, height: unit * 1.6),
                CGRect(x: origin.x + unit, y: origin.y - unit * 1.4, width: unit * 3.5, height: unit * 1.5),
            ]
            for rect in rects {
                ctx.fill(Path(rect), with: .color(PendulumTheme.lcdInk.opacity(0.12)))
            }
        }
    }

    private func drawGroundAndGrass(ctx: inout GraphicsContext, size: CGSize) {
        let groundY = size.height * 0.77
        var ground = Path()
        ground.move(to: CGPoint(x: 6, y: groundY))
        ground.addLine(to: CGPoint(x: size.width - 6, y: groundY))
        ctx.stroke(ground, with: .color(PendulumTheme.lcdInk.opacity(0.38)), style: StrokeStyle(lineWidth: 1.5, dash: [4, 3]))

        let unit: CGFloat = compact ? 2.5 : 3.5
        for ratio in [0.14, 0.36, 0.64, 0.86] {
            let grassX = size.width * ratio
            let grassY = groundY - unit * 1.6
            ctx.fill(
                Path(CGRect(x: grassX, y: grassY, width: unit, height: unit * 1.6)),
                with: .color(PendulumTheme.lcdInk.opacity(0.22))
            )
            ctx.fill(
                Path(CGRect(x: grassX + unit * 1.4, y: grassY + unit * 0.4, width: unit, height: unit * 1.2)),
                with: .color(PendulumTheme.lcdInk.opacity(0.18))
            )
        }
    }
}

struct PendulumLCDWindow: View {
    let snapshot: PulsarWidgetSnapshot
    let scene: PulsarSimulatedScene
    let care: PulsarPetCareState
    let walkStep: Int
    let compact: Bool
    let store: PulsarSnapshotStore

    var body: some View {
        let pose = PulsarWalkPose.forStep(walkStep)

        GeometryReader { geo in
            ZStack {
                LinearGradient(colors: [PendulumTheme.lcdLight, PendulumTheme.lcdDark], startPoint: .top, endPoint: .bottom)
                PendulumLCDBackgroundPattern(compact: compact)

                VStack(spacing: 0) {
                    topIconBar
                    Spacer()
                    bottomStatBar
                }

                walkingMonsterArea(size: geo.size, pose: pose)
            }
        }
        .clipShape(RoundedRectangle(cornerRadius: 7))
        .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.black.opacity(0.75), lineWidth: 3))
        .padding(4)
        .background(
            LinearGradient(
                colors: [PendulumTheme.accentGold, PendulumTheme.accentGoldDark],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            ),
            in: RoundedRectangle(cornerRadius: 11)
        )
        .overlay(RoundedRectangle(cornerRadius: 11).stroke(Color.black.opacity(0.55), lineWidth: 1.5))
    }

    private var topIconBar: some View {
        HStack {
            lcdIcon("heart.fill", active: care.hunger <= 2)
            Spacer()
            lcdIcon("fork.knife", active: care.lastAction == .feed)
            Spacer()
            lcdIcon("bolt.fill", active: care.lastAction == .train)
            Spacer()
            lcdIcon("sparkles", active: care.needsClean || care.lastAction == .clean)
        }
        .padding(.horizontal, compact ? 8 : 14)
        .padding(.top, compact ? 4 : 7)
    }

    private func walkingMonsterArea(size: CGSize, pose: PulsarWalkPose) -> some View {
        let spriteSize: CGFloat = compact ? 48 : 88
        let walkX = CGFloat(pose.offsetX) * (size.width * 0.44)
        let groundY = size.height * 0.77
        let centerY = groundY - spriteSize * 0.44 + CGFloat(pose.hopY)

        return ZStack(alignment: .topTrailing) {
            petSpriteLCD(size: spriteSize, pose: pose)

            Text(care.needsClean ? "!" : (scene.primaryActivity?.mark ?? care.lastActionMark))
                .font(.system(size: compact ? 10 : 14, weight: .black, design: .monospaced))
                .foregroundStyle(PendulumTheme.lcdInk)
                .offset(x: compact ? 8 : 12, y: -4)
        }
        .position(x: size.width / 2 + walkX, y: centerY)
    }

    private var bottomStatBar: some View {
        HStack(spacing: 4) {
            Text(compact ? "♥\(care.hunger)" : care.hungerHearts)
                .font(.system(size: compact ? 8.5 : 11, weight: .black, design: .monospaced))
                .foregroundStyle(PendulumTheme.lcdInk)
            Spacer()
            if !compact {
                lcdIcon("bell.fill", active: care.needsClean || care.hunger <= 1)
                Spacer()
            }
            HStack(spacing: 2) {
                Image(systemName: "bolt.fill")
                    .font(.system(size: compact ? 7.5 : 9.5, weight: .black))
                Text("\(care.power)")
                    .font(.system(size: compact ? 8.5 : 11, weight: .black, design: .monospaced))
            }
            .foregroundStyle(PendulumTheme.lcdInk)
        }
        .padding(.horizontal, compact ? 7 : 12)
        .padding(.bottom, compact ? 4 : 6)
    }

    private func lcdIcon(_ systemName: String, active: Bool) -> some View {
        Image(systemName: systemName)
            .font(.system(size: compact ? 8 : 11, weight: .black))
            .foregroundStyle(PendulumTheme.lcdInk.opacity(active ? 0.95 : 0.22))
    }

    @ViewBuilder
    private func petSpriteLCD(size: CGFloat, pose: PulsarWalkPose) -> some View {
        let baseKey = snapshot.primaryPet?.sprite ?? ""
        let walkKey = "\(baseKey):walk"
        let chosenData: Data? = if pose.useWalkFrame, let walkData = store.loadSpriteData(for: walkKey) {
            walkData
        } else {
            store.loadSpriteData(for: baseKey)
        }

        if let spriteData = chosenData, let uiImg = UIImage(data: spriteData) {
            ZStack {
                Image(uiImage: uiImg)
                    .renderingMode(.template)
                    .interpolation(.none)
                    .resizable()
                    .scaledToFit()
                    .foregroundStyle(PendulumTheme.lcdInk.opacity(0.24))
                    .frame(width: size, height: size)
                    .scaleEffect(x: pose.facingRight ? -1 : 1, y: 1)
                    .offset(x: 2.5, y: 2.5)

                Image(uiImage: uiImg)
                    .interpolation(.none)
                    .resizable()
                    .scaledToFit()
                    .frame(width: size, height: size)
                    .scaleEffect(x: pose.facingRight ? -1 : 1, y: 1)
            }
        } else {
            Image(systemName: "pawprint.fill")
                .font(.system(size: size * 0.55, weight: .black))
                .foregroundStyle(PendulumTheme.lcdInk)
                .frame(width: size, height: size)
        }
    }
}

struct PendulumButtonStyle {
    let letter: String
    let symbol: String
    let topColor: Color
    let bottomColor: Color
    let size: CGFloat

    static func buttonA(size: CGFloat) -> PendulumButtonStyle {
        PendulumButtonStyle(
            letter: "A",
            symbol: "fork.knife",
            topColor: Color(red: 1.0, green: 0.84, blue: 0.28),
            bottomColor: Color(red: 0.84, green: 0.56, blue: 0.08),
            size: size
        )
    }

    static func buttonB(size: CGFloat) -> PendulumButtonStyle {
        PendulumButtonStyle(
            letter: "B",
            symbol: "bolt.fill",
            topColor: Color(red: 0.98, green: 0.42, blue: 0.34),
            bottomColor: Color(red: 0.72, green: 0.16, blue: 0.14),
            size: size
        )
    }

    static func buttonC(size: CGFloat) -> PendulumButtonStyle {
        PendulumButtonStyle(
            letter: "C",
            symbol: "sparkles",
            topColor: Color(red: 0.34, green: 0.84, blue: 0.88),
            bottomColor: Color(red: 0.12, green: 0.52, blue: 0.60),
            size: size
        )
    }
}

struct PendulumPhysicalButton<I: AppIntent>: View {
    let intent: I
    let style: PendulumButtonStyle

    var body: some View {
        Button(intent: intent) {
            VStack(spacing: 3) {
                ZStack {
                    // ボタン周りのくぼみ（リセス）
                    Circle()
                        .fill(Color.black.opacity(0.45))
                        .frame(width: style.size + 6, height: style.size + 6)
                        .overlay(Circle().stroke(PendulumTheme.cageSilver.opacity(0.3), lineWidth: 1))

                    Circle()
                        .fill(
                            LinearGradient(
                                colors: [style.topColor, style.bottomColor],
                                startPoint: .topLeading,
                                endPoint: .bottomTrailing
                            )
                        )
                        .frame(width: style.size, height: style.size)
                        .overlay(Circle().stroke(Color.black.opacity(0.55), lineWidth: 1.5))
                        .overlay(Circle().stroke(Color.white.opacity(0.5), lineWidth: 1).padding(1.5))
                        .shadow(color: .black.opacity(0.55), radius: 2, x: 0, y: 2)

                    Text(style.letter)
                        .font(.system(size: style.size * 0.42, weight: .black, design: .monospaced))
                        .foregroundStyle(.black.opacity(0.84))
                }

                Image(systemName: style.symbol)
                    .font(.system(size: 8.5, weight: .bold))
                    .foregroundStyle(PendulumTheme.cageSilver)
            }
        }
        .buttonStyle(.plain)
    }
}
