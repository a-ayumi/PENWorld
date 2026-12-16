import AppIntents
import PENWorldCore
import SwiftUI
import UIKit

/// 初代デジモンペンデュラム 1.0 風マット成型プラスチック配色
enum PendulumTheme {
    static let shellTop = Color(red: 0.25, green: 0.31, blue: 0.40)
    static let shellBottom = Color(red: 0.17, green: 0.22, blue: 0.30)
    static let brickLight = Color(red: 0.35, green: 0.42, blue: 0.52)
    static let brickShadow = Color(red: 0.08, green: 0.11, blue: 0.16)
    static let frameOrange = Color(red: 0.78, green: 0.27, blue: 0.16)
    static let frameOrangeDark = Color(red: 0.56, green: 0.17, blue: 0.09)
    static let cageMetal = Color(red: 0.72, green: 0.76, blue: 0.80)
    static let rubberTop = Color(red: 0.27, green: 0.29, blue: 0.33)
    static let rubberBottom = Color(red: 0.14, green: 0.16, blue: 0.19)
    static let lcdLight = Color(red: 0.68, green: 0.75, blue: 0.59)
    static let lcdDark = Color(red: 0.60, green: 0.67, blue: 0.51)
    static let lcdInk = Color(red: 0.11, green: 0.16, blue: 0.11)
}

/// 1-bit ドット絵 V-Pet アイコン（SF Symbols を排除）
enum PixelIconKind {
    case heart
    case meat
    case dumbbell
    case flush
    case call

    var rows: [String] {
        switch self {
        case .heart:
            [
                ".##.##.",
                "#######",
                "#######",
                ".#####.",
                "..###..",
                "...#...",
            ]
        case .meat:
            [
                "..####.",
                ".######",
                "######.",
                "###.##.",
                "##.#...",
                "#..#...",
            ]
        case .dumbbell:
            [
                ".#...#.",
                "##...##",
                "#######",
                "##...##",
                ".#...#.",
            ]
        case .flush:
            [
                "..###..",
                ".#...#.",
                "###.###",
                ".#####.",
                "..###..",
                ".#####.",
            ]
        case .call:
            [
                "...#...",
                "..###..",
                "..###..",
                ".#####.",
                "#######",
                "...#...",
            ]
        }
    }
}

struct PixelBitmapIcon: View {
    let kind: PixelIconKind
    let pixelSize: CGFloat
    let active: Bool

    var body: some View {
        let rows = kind.rows
        let cols = rows.first?.count ?? 7
        Canvas { ctx, _ in
            let color = PendulumTheme.lcdInk.opacity(active ? 0.92 : 0.20)
            for (rowIdx, row) in rows.enumerated() {
                for (colIdx, char) in row.enumerated() where char == "#" {
                    let rect = CGRect(
                        x: CGFloat(colIdx) * pixelSize,
                        y: CGFloat(rowIdx) * pixelSize,
                        width: pixelSize,
                        height: pixelSize
                    )
                    ctx.fill(Path(rect), with: .color(color))
                }
            }
        }
        .frame(width: CGFloat(cols) * pixelSize, height: CGFloat(rows.count) * pixelSize)
    }
}

/// マット成型レンガ外装＋上部バトル通信ピン＋四隅ボルト
struct PendulumShellBackground: View {
    var body: some View {
        ZStack {
            LinearGradient(
                colors: [PendulumTheme.shellTop, PendulumTheme.shellBottom],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )

            Canvas { ctx, size in
                let brickW: CGFloat = 22
                let brickH: CGFloat = 11
                var row = 0
                var yPos: CGFloat = 0
                while yPos < size.height {
                    let xOffset: CGFloat = (row % 2 == 0) ? 0 : brickW / 2
                    var xPos: CGFloat = -xOffset
                    while xPos < size.width {
                        let rect = CGRect(x: xPos + 1, y: yPos + 1, width: brickW - 2, height: brickH - 2)
                        ctx.stroke(Path(rect), with: .color(PendulumTheme.brickShadow.opacity(0.42)), lineWidth: 1)
                        var highlight = Path()
                        highlight.move(to: CGPoint(x: rect.minX, y: rect.maxY - 0.5))
                        highlight.addLine(to: CGPoint(x: rect.minX, y: rect.minY))
                        highlight.addLine(to: CGPoint(x: rect.maxX, y: rect.minY))
                        ctx.stroke(highlight, with: .color(PendulumTheme.brickLight.opacity(0.32)), lineWidth: 0.8)
                        xPos += brickW
                    }
                    yPos += brickH
                    row += 1
                }
            }

            RoundedRectangle(cornerRadius: 18)
                .strokeBorder(PendulumTheme.cageMetal.opacity(0.55), lineWidth: 2.5)
                .padding(3)

            // 上部 2 ピン通信端子
            VStack {
                HStack(spacing: 10) {
                    metalProng
                    metalProng
                }
                .padding(.horizontal, 10)
                .padding(.vertical, 2)
                .background(Color.black.opacity(0.55), in: RoundedRectangle(cornerRadius: 3))
                .padding(.top, 2)
                Spacer()
            }

            // 四隅ボルト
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
            .padding(10)
        }
    }

    private var metalProng: some View {
        Rectangle()
            .fill(LinearGradient(colors: [.white, PendulumTheme.cageMetal, .gray], startPoint: .top, endPoint: .bottom))
            .frame(width: 8, height: 3.5)
    }

    private var screwBolt: some View {
        Circle()
            .fill(PendulumTheme.cageMetal.opacity(0.85))
            .frame(width: 6.5, height: 6.5)
            .overlay(
                Rectangle()
                    .fill(Color.black.opacity(0.55))
                    .frame(width: 4.5, height: 1)
                    .rotationEffect(.degrees(-35))
            )
            .overlay(Circle().stroke(Color.black.opacity(0.45), lineWidth: 0.7))
    }
}

/// 滑らかなベクター三角形を使わず、すべて整数ピクセル段差で描く 90 年代背景シート
struct PendulumLCDBackgroundPattern: View {
    let compact: Bool

    var body: some View {
        Canvas { ctx, size in
            let px: CGFloat = compact ? 3 : 4
            drawPixelGrid(ctx: &ctx, size: size, step: px * 2)
            drawSteppedRidgeline(ctx: &ctx, size: size, px: px)
            drawPixelClouds(ctx: &ctx, size: size, px: px)
            drawGroundLine(ctx: &ctx, size: size, px: px)
        }
    }

    private func drawPixelGrid(ctx: inout GraphicsContext, size: CGSize, step: CGFloat) {
        var path = Path()
        var xPos: CGFloat = step
        while xPos < size.width {
            path.move(to: CGPoint(x: xPos, y: 0))
            path.addLine(to: CGPoint(x: xPos, y: size.height))
            xPos += step
        }
        var yPos: CGFloat = step
        while yPos < size.height {
            path.move(to: CGPoint(x: 0, y: yPos))
            path.addLine(to: CGPoint(x: size.width, y: yPos))
            yPos += step
        }
        ctx.stroke(path, with: .color(PendulumTheme.lcdInk.opacity(0.055)), lineWidth: 0.5)
    }

    private func drawSteppedRidgeline(ctx: inout GraphicsContext, size: CGSize, px: CGFloat) {
        let horizon = floor((size.height * 0.77) / px) * px
        let cols = Int(ceil(size.width / px))
        let profile: [Int] = [
            1, 2, 3, 4, 5, 4, 3, 2, 2, 3, 5, 6, 7, 8, 7, 6, 4, 3, 2, 2,
            3, 4, 5, 6, 5, 4, 3, 2, 3, 4, 6, 7, 6, 5, 3, 2, 1, 2, 3, 2,
        ]
        for col in 0 ..< cols {
            let idx = (col * profile.count) / max(1, cols)
            let steps = profile[idx % profile.count]
            let height = CGFloat(steps) * px
            let rect = CGRect(x: CGFloat(col) * px, y: horizon - height, width: px, height: height)
            ctx.fill(Path(rect), with: .color(PendulumTheme.lcdInk.opacity(0.11)))
        }
    }

    private func drawPixelClouds(ctx: inout GraphicsContext, size: CGSize, px: CGFloat) {
        let origins = [
            CGPoint(x: floor((size.width * 0.14) / px) * px, y: floor((size.height * 0.25) / px) * px),
            CGPoint(x: floor((size.width * 0.66) / px) * px, y: floor((size.height * 0.21) / px) * px),
        ]
        for origin in origins {
            ctx.fill(
                Path(CGRect(x: origin.x, y: origin.y, width: px * 7, height: px * 2)),
                with: .color(PendulumTheme.lcdInk.opacity(0.11))
            )
            ctx.fill(
                Path(CGRect(x: origin.x + px, y: origin.y - px, width: px * 4, height: px)),
                with: .color(PendulumTheme.lcdInk.opacity(0.11))
            )
        }
    }

    private func drawGroundLine(ctx: inout GraphicsContext, size: CGSize, px: CGFloat) {
        let groundY = floor((size.height * 0.77) / px) * px
        let cols = Int(ceil(size.width / px))
        for col in 0 ..< cols where col % 3 != 2 {
            ctx.fill(
                Path(CGRect(x: CGFloat(col) * px, y: groundY, width: px, height: px * 0.5)),
                with: .color(PendulumTheme.lcdInk.opacity(0.38))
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
        .clipShape(RoundedRectangle(cornerRadius: 4))
        .overlay(RoundedRectangle(cornerRadius: 4).stroke(Color.black.opacity(0.84), lineWidth: 2.5))
        .padding(3.5)
        .background(
            LinearGradient(
                colors: [PendulumTheme.frameOrange, PendulumTheme.frameOrangeDark],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            ),
            in: RoundedRectangle(cornerRadius: 7)
        )
        .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.black.opacity(0.62), lineWidth: 1.2))
        .padding(compact ? 4.5 : 6)
        .background(PendulumCageFrame(compact: compact))
    }

    private var topIconBar: some View {
        let px: CGFloat = compact ? 1.3 : 1.8
        return HStack {
            PixelBitmapIcon(kind: .heart, pixelSize: px, active: care.hunger <= 2)
            Spacer()
            PixelBitmapIcon(kind: .meat, pixelSize: px, active: care.lastAction == .feed)
            Spacer()
            PixelBitmapIcon(kind: .dumbbell, pixelSize: px, active: care.lastAction == .train)
            Spacer()
            PixelBitmapIcon(kind: .flush, pixelSize: px, active: care.needsClean || care.lastAction == .clean)
        }
        .padding(.horizontal, compact ? 8 : 14)
        .padding(.top, compact ? 5 : 7)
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
        let px: CGFloat = compact ? 1.2 : 1.6
        return HStack(spacing: 4) {
            Text(compact ? "♥\(care.hunger)" : care.hungerHearts)
                .font(.system(size: compact ? 8.5 : 10.5, weight: .black, design: .monospaced))
                .foregroundStyle(PendulumTheme.lcdInk)
            Spacer()
            if !compact {
                PixelBitmapIcon(kind: .call, pixelSize: px, active: care.needsClean || care.hunger <= 1)
                Spacer()
            }
            Text("P:\(care.power)")
                .font(.system(size: compact ? 8.5 : 10.5, weight: .black, design: .monospaced))
                .foregroundStyle(PendulumTheme.lcdInk)
        }
        .padding(.horizontal, compact ? 7 : 12)
        .padding(.bottom, compact ? 4 : 6)
    }

    @ViewBuilder
    private func petSpriteLCD(size: CGFloat, pose: PulsarWalkPose) -> some View {
        let bundledName = pose.useWalkFrame ? "monster_walk" : "monster_idle"
        let baseKey = snapshot.primaryPet?.sprite ?? ""
        let walkKey = "\(baseKey):walk"
        let uiImage: UIImage? = if let url = Bundle.main.url(forResource: bundledName, withExtension: "png"),
                                   let bundled = UIImage(contentsOfFile: url.path)
        {
            bundled
        } else if pose.useWalkFrame, let walkData = store.loadSpriteData(for: walkKey), let img = UIImage(data: walkData) {
            img
        } else if let idleData = store.loadSpriteData(for: baseKey), let img = UIImage(data: idleData) {
            img
        } else {
            nil
        }

        if let uiImg = uiImage {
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
            PixelBitmapIcon(kind: .heart, pixelSize: 3, active: true)
        }
    }
}

/// ペンデュラム特有の段差ケージ状液晶フレーム（四隅ラグ・側面リブ・ノッチ）
struct PendulumCageFrame: View {
    let compact: Bool

    var body: some View {
        Canvas { ctx, size in
            let rect = CGRect(origin: .zero, size: size)
            let outer = Path(roundedRect: rect.insetBy(dx: 0.5, dy: 0.5), cornerRadius: compact ? 8 : 10)
            ctx.fill(outer, with: .color(PendulumTheme.cageMetal))
            ctx.stroke(outer, with: .color(Color.black.opacity(0.68)), lineWidth: 1.2)

            // 上辺・左辺のハイライトと下辺・右辺の段差シャドウ
            let innerRim = rect.insetBy(dx: 2, dy: 2)
            ctx.stroke(
                Path(roundedRect: innerRim, cornerRadius: compact ? 6.5 : 8.5),
                with: .color(Color.white.opacity(0.45)),
                lineWidth: 0.9
            )

            // 四隅の強化ケージラグ（ペンデュラム特有の張り出し角ブロック）
            let lugLen: CGFloat = compact ? 14 : 20
            let lugThick: CGFloat = compact ? 3.5 : 4.5
            let corners: [CGRect] = [
                CGRect(x: 1.5, y: 1.5, width: lugLen, height: lugThick),
                CGRect(x: 1.5, y: 1.5, width: lugThick, height: lugLen),
                CGRect(x: size.width - lugLen - 1.5, y: 1.5, width: lugLen, height: lugThick),
                CGRect(x: size.width - lugThick - 1.5, y: 1.5, width: lugThick, height: lugLen),
                CGRect(x: 1.5, y: size.height - lugThick - 1.5, width: lugLen, height: lugThick),
                CGRect(x: 1.5, y: size.height - lugLen - 1.5, width: lugThick, height: lugLen),
                CGRect(x: size.width - lugLen - 1.5, y: size.height - lugThick - 1.5, width: lugLen, height: lugThick),
                CGRect(x: size.width - lugThick - 1.5, y: size.height - lugLen - 1.5, width: lugThick, height: lugLen),
            ]
            for lug in corners {
                ctx.fill(Path(lug), with: .color(Color.white.opacity(0.32)))
            }

            // 上下辺のケージスリット（メカ的な凹みノッチ）
            let notchW: CGFloat = compact ? 10 : 14
            let notchH: CGFloat = compact ? 2.2 : 2.8
            let xPositions = [size.width * 0.30, size.width * 0.70]
            for xCenter in xPositions {
                let topNotch = CGRect(x: xCenter - notchW / 2, y: 1.4, width: notchW, height: notchH)
                let botNotch = CGRect(x: xCenter - notchW / 2, y: size.height - notchH - 1.4, width: notchW, height: notchH)
                ctx.fill(Path(topNotch), with: .color(Color.black.opacity(0.42)))
                ctx.fill(Path(botNotch), with: .color(Color.black.opacity(0.42)))
            }

            // 左右辺の中央ケージグリップノッチ
            let sideNotchH: CGFloat = compact ? 12 : 18
            let sideY = (size.height - sideNotchH) / 2
            ctx.fill(
                Path(CGRect(x: 1.4, y: sideY, width: notchH, height: sideNotchH)),
                with: .color(Color.black.opacity(0.42))
            )
            ctx.fill(
                Path(CGRect(x: size.width - notchH - 1.4, y: sideY, width: notchH, height: sideNotchH)),
                with: .color(Color.black.opacity(0.42))
            )
        }
    }
}

/// 実機ペンデュラムと同じ単色マットラバーの物理ボタン（文字刻印なし）
struct PendulumPhysicalButton<I: AppIntent>: View {
    let intent: I
    let actionLabel: String
    let size: CGFloat

    var body: some View {
        Button(intent: intent) {
            ZStack {
                Circle()
                    .fill(Color.black.opacity(0.55))
                    .frame(width: size + 6, height: size + 6)
                    .overlay(Circle().stroke(PendulumTheme.cageMetal.opacity(0.32), lineWidth: 0.9))

                Circle()
                    .fill(
                        LinearGradient(
                            colors: [PendulumTheme.rubberTop, PendulumTheme.rubberBottom],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        )
                    )
                    .frame(width: size, height: size)
                    .overlay(Circle().stroke(Color.black.opacity(0.78), lineWidth: 1.2))
                    .overlay(Circle().stroke(Color.white.opacity(0.20), lineWidth: 0.8).padding(1.5))
                    .shadow(color: .black.opacity(0.5), radius: 1.5, x: 0, y: 1.5)
            }
        }
        .buttonStyle(.plain)
        .accessibilityLabel(actionLabel)
    }
}
